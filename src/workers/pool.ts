import { ImageError, type Limits, type ProcessOptions, type Stage } from '../engine/types';
import type { WireResult, WorkerInput, WorkerRequest, WorkerResponse } from './protocol';

interface Slot { worker: Worker; busy: boolean }

export interface PoolJob {
  id: string;
  input: WorkerInput;
  options: ProcessOptions;
  limits: Limits;
}

/**
 * A small pool of dedicated module workers. Workers are created lazily. Cancelling a running
 * job terminates its worker (the only way to stop WASM mid-encode) and a fresh one is made on demand.
 * Because processing runs entirely in workers, the interface stays responsive.
 */
export class WorkerPool {
  private slots: Slot[] = [];
  constructor(private readonly size: number) {}

  private create(): Slot {
    const worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
    const slot: Slot = { worker, busy: false };
    this.slots.push(slot);
    return slot;
  }

  private acquire(): Slot | undefined {
    const free = this.slots.find((s) => !s.busy);
    if (free) return free;
    if (this.slots.length < this.size) return this.create();
    return undefined;
  }

  /** Run one job. The caller (BatchProcessor) keeps concurrency ≤ pool size. */
  run(job: PoolJob, signal: AbortSignal, onProgress?: (stage: Stage, percent: number) => void): Promise<WireResult> {
    return new Promise<WireResult>((resolve, reject) => {
      if (signal.aborted) { reject(new ImageError('cancelled', 'Cancelled.')); return; }
      const slot = this.acquire();
      if (!slot) { reject(new Error('No worker available.')); return; }
      slot.busy = true;

      const cleanup = () => {
        signal.removeEventListener('abort', onAbort);
        slot.worker.removeEventListener('message', onMessage);
        slot.worker.removeEventListener('error', onError);
        slot.busy = false;
      };
      const onAbort = () => {
        cleanup();
        slot.worker.terminate();
        this.slots = this.slots.filter((s) => s !== slot);
        reject(new ImageError('cancelled', 'Cancelled.'));
      };
      const onMessage = (ev: MessageEvent<WorkerResponse>) => {
        const m = ev.data;
        if (m.id !== job.id) return;
        if (m.type === 'progress') onProgress?.(m.stage, m.percent);
        else if (m.type === 'done') { cleanup(); resolve(m.result); }
        else { cleanup(); reject(m.code === 'unknown' ? new Error(m.message) : new ImageError(m.code, m.message)); }
      };
      const onError = (ev: ErrorEvent) => {
        cleanup();
        slot.worker.terminate();
        this.slots = this.slots.filter((s) => s !== slot);
        reject(new Error(ev.message || 'The image worker crashed (this can happen when the browser runs out of memory). Try a smaller image.'));
      };
      signal.addEventListener('abort', onAbort);
      slot.worker.addEventListener('message', onMessage);
      slot.worker.addEventListener('error', onError);

      const req: WorkerRequest = { type: 'process', id: job.id, input: job.input, options: job.options, limits: job.limits };
      const transfer = job.input.kind === 'bytes' ? [job.input.bytes] : [job.input.data];
      slot.worker.postMessage(req, transfer);
    });
  }

  dispose(): void {
    for (const s of this.slots) s.worker.terminate();
    this.slots = [];
  }
}
