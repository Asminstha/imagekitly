/**
 * Generic batch scheduler: bounded concurrency, a memory budget, per-item and global
 * cancellation, retry. Independent from the UI and from how work is executed.
 */

export type JobStatus = 'queued' | 'running' | 'done' | 'error' | 'cancelled';

export interface BatchJob<T, R> {
  id: string;
  input: T;
  status: JobStatus;
  result?: R;
  error?: Error;
  /** Estimated working memory in bytes. */
  cost: number;
}

export interface BatchOptions<T, R> {
  concurrency: number;
  /** Total estimated bytes allowed in flight. At least one job always runs, even if it exceeds this. */
  memoryBudget: number;
  run: (input: T, signal: AbortSignal, id: string) => Promise<R>;
  estimateCost: (input: T) => number;
  onChange?: (job: BatchJob<T, R>) => void;
  onIdle?: () => void;
}

export class BatchProcessor<T, R> {
  private jobs = new Map<string, BatchJob<T, R>>();
  private order: string[] = [];
  private controllers = new Map<string, AbortController>();
  private inFlightCost = 0;
  private running = 0;
  private concurrency: number;

  constructor(private readonly opts: BatchOptions<T, R>) {
    this.concurrency = Math.max(1, opts.concurrency);
  }

  setConcurrency(n: number): void { this.concurrency = Math.max(1, n); this.pump(); }

  get(id: string): BatchJob<T, R> | undefined { return this.jobs.get(id); }
  get activeCount(): number { return this.running; }
  get pendingCount(): number { return this.order.filter((id) => this.jobs.get(id)?.status === 'queued').length; }

  /** Add or re-queue a job. Re-enqueueing an existing id retries it. */
  enqueue(id: string, input: T): void {
    const existing = this.jobs.get(id);
    if (existing?.status === 'running') return;
    const job: BatchJob<T, R> = { id, input, status: 'queued', cost: this.opts.estimateCost(input) };
    this.jobs.set(id, job);
    if (!this.order.includes(id)) this.order.push(id);
    this.opts.onChange?.(job);
    this.pump();
  }

  retry(id: string): void {
    const j = this.jobs.get(id);
    if (j && (j.status === 'error' || j.status === 'cancelled')) this.enqueue(id, j.input);
  }

  cancel(id: string): void {
    const j = this.jobs.get(id);
    if (!j) return;
    if (j.status === 'queued') { j.status = 'cancelled'; this.opts.onChange?.(j); this.checkIdle(); }
    else if (j.status === 'running') this.controllers.get(id)?.abort();
  }

  cancelAll(): void { for (const id of [...this.order]) this.cancel(id); }

  remove(id: string): void {
    this.cancel(id);
    this.jobs.delete(id);
    this.order = this.order.filter((x) => x !== id);
  }

  private pump(): void {
    for (const id of this.order) {
      if (this.running >= this.concurrency) break;
      const job = this.jobs.get(id);
      if (!job || job.status !== 'queued') continue;
      const fits = this.running === 0 || this.inFlightCost + job.cost <= this.opts.memoryBudget;
      if (!fits) continue; // try a smaller job further down the queue
      this.start(job);
    }
    this.checkIdle();
  }

  private start(job: BatchJob<T, R>): void {
    const ctrl = new AbortController();
    this.controllers.set(job.id, ctrl);
    job.status = 'running';
    this.running++;
    this.inFlightCost += job.cost;
    this.opts.onChange?.(job);
    this.opts.run(job.input, ctrl.signal, job.id).then(
      (res) => {
        if (ctrl.signal.aborted) job.status = 'cancelled';
        else { job.status = 'done'; job.result = res; }
      },
      (err: unknown) => {
        if (ctrl.signal.aborted) job.status = 'cancelled';
        else { job.status = 'error'; job.error = err instanceof Error ? err : new Error(String(err)); }
      },
    ).finally(() => {
      this.running--;
      this.inFlightCost -= job.cost;
      this.controllers.delete(job.id);
      this.opts.onChange?.(job);
      this.pump();
    });
  }

  private checkIdle(): void {
    if (this.running === 0 && this.pendingCount === 0) this.opts.onIdle?.();
  }
}
