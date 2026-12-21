import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ChangeEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Check, Info, Loader2, X } from "./icons";

export const cx = (...parts: (string | false | null | undefined)[]): string =>
  parts.filter(Boolean).join(" ");

/* ── Button ─────────────────────────────────────────────────────────────────────────── */
type Variant = "primary" | "secondary" | "ghost" | "danger" | "dark";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  // Dark ink text on the orange accent: white would fail contrast (3:1).
  primary:
    "bg-accent text-[#15161a] hover:brightness-95 active:brightness-90 shadow-[0_1px_0_rgb(255_255_255/0.35)_inset]",
  secondary: "bg-surface text-ink border border-line hover:border-ink/40",
  ghost: "text-ink hover:bg-surface2",
  danger: "bg-surface text-bad border border-bad/40 hover:bg-bad/10",
  dark: "bg-ink text-bg hover:opacity-90",
};
const SIZES: Record<Size, string> = {
  sm: "min-h-[36px] px-3 text-sm",
  md: "min-h-[44px] px-4 text-sm",
  lg: "min-h-[52px] px-6 text-base",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({
  variant = "secondary",
  size = "md",
  loading,
  icon,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cx(
        "inline-flex select-none items-center justify-center gap-2 rounded-lg font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}

/* ── Form controls ──────────────────────────────────────────────────────────────────── */
export function Field({
  label,
  hint,
  children,
  htmlFor,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  htmlFor?: string;
}) {
  const labelId = useId();
  const cls = "flex items-baseline justify-between gap-2 text-sm font-semibold";
  return (
    <div className="space-y-1.5">
      {htmlFor ? (
        <label htmlFor={htmlFor} className={cls}>
          {label}
        </label>
      ) : (
        <div id={labelId} className={cls}>
          {label}
        </div>
      )}
      {htmlFor ? (
        children
      ) : (
        <div role="group" aria-labelledby={labelId}>
          {children}
        </div>
      )}
      {hint ? <p className="text-xs leading-5 text-muted">{hint}</p> : null}
    </div>
  );
}

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}
export interface SelectProps<T extends string> extends Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "onChange" | "value"
> {
  value: T;
  onChange: (v: T) => void;
  options: SelectOption<T>[];
  groups?: { label: string; options: SelectOption<T>[] }[];
}

export function Select<T extends string>({
  value,
  onChange,
  options,
  groups,
  className,
  ...rest
}: SelectProps<T>) {
  return (
    <select
      className={cx("input appearance-none bg-[length:16px] pr-8", className)}
      value={value}
      onChange={(e: ChangeEvent<HTMLSelectElement>) =>
        onChange(e.target.value as T)
      }
      {...rest}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
      {groups?.map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

export function NumberInput({
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix,
  ...rest
}: {
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  id?: string;
  "aria-label"?: string;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <div className="relative">
      <input
        type="number"
        inputMode="decimal"
        className={cx("input", suffix && "pr-10")}
        min={min}
        max={max}
        step={step}
        value={value ?? ""}
        onChange={(e) => {
          const v = e.target.value;
          onChange(v === "" ? undefined : Number(v));
        }}
        {...rest}
      />
      {suffix ? (
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-muted">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}

export function Slider({
  value,
  onChange,
  min = 1,
  max = 100,
  step = 1,
  label,
  display,
  disabled,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  display?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className={cx("space-y-1", disabled && "opacity-50")}>
      <div className="flex items-baseline justify-between text-sm">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        <output htmlFor={id} className="font-mono text-sm tabular-nums">
          {display ?? value}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <div
      className={cx(
        "flex items-start justify-between gap-3",
        disabled && "opacity-50",
      )}
    >
      <div className="min-w-0">
        <div className="text-sm font-semibold">{label}</div>
        {description ? (
          <div className="text-xs leading-5 text-muted">{description}</div>
        ) : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative mt-0.5 h-7 w-12 shrink-0 rounded-full border transition-colors",
          checked ? "border-accent bg-accent" : "border-line bg-surface2",
        )}
      >
        <span
          className={cx(
            "absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-all",
            checked
              ? "left-6 ring-1 ring-ink/30"
              : "left-0.5 ring-1 ring-ink/20",
          )}
        />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; disabled?: boolean }[];
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg border border-line bg-surface2 p-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={cx(
            "min-h-[38px] rounded-md px-2 text-sm font-semibold transition disabled:opacity-40",
            value === o.value
              ? "bg-surface text-ink shadow-sm ring-1 ring-ink/15"
              : "text-muted hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex min-h-[32px] cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        className="h-5 w-5 accent-[rgb(var(--ik-accent))]"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}

/* ── Feedback ───────────────────────────────────────────────────────────────────────── */
export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "ok" | "warn" | "bad" | "accent";
}) {
  const tones = {
    neutral: "border-line bg-surface2 text-ink/80",
    ok: "border-ok/40 bg-ok/10 text-ok",
    warn: "border-warn/40 bg-warn/10 text-warn",
    bad: "border-bad/40 bg-bad/10 text-bad",
    accent: "border-accent/50 bg-accent-soft text-accent-deep",
  };
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function Progress({
  value,
  label,
  striped,
}: {
  value: number;
  label: string;
  striped?: boolean;
}) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      className="h-2 w-full overflow-hidden rounded-full bg-surface2"
    >
      <div
        className={cx(
          "h-full rounded-full bg-accent transition-[width] duration-300",
          striped && "progress-stripes animate-stripe",
        )}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("skeleton", className)} aria-hidden />;
}

export function Callout({
  tone = "info",
  children,
  title,
}: {
  tone?: "info" | "warn" | "bad" | "ok";
  children: ReactNode;
  title?: string;
}) {
  const tones = {
    info: "border-line bg-surface2",
    warn: "border-warn/40 bg-warn/10",
    bad: "border-bad/40 bg-bad/10",
    ok: "border-ok/40 bg-ok/10",
  };
  const Icon =
    tone === "warn" || tone === "bad"
      ? AlertTriangle
      : tone === "ok"
        ? Check
        : Info;
  const color =
    tone === "warn"
      ? "text-warn"
      : tone === "bad"
        ? "text-bad"
        : tone === "ok"
          ? "text-ok"
          : "text-muted";
  return (
    <div
      role={tone === "bad" ? "alert" : "note"}
      className={cx(
        "flex gap-2.5 rounded-lg border p-3 text-sm leading-6",
        tones[tone],
      )}
    >
      <Icon className={cx("mt-0.5 h-4 w-4 shrink-0", color)} aria-hidden />
      <div className="min-w-0">
        {title ? <div className="font-semibold">{title}</div> : null}
        {children}
      </div>
    </div>
  );
}

/* ── Tooltip (CSS only; works on hover and keyboard focus) ──────────────────────────── */
export function Tip({ text, children }: { text: string; children: ReactNode }) {
  const id = useId();
  return (
    <span className="group relative inline-flex">
      <span aria-describedby={id}>{children}</span>
      <span
        id={id}
        role="tooltip"
        className="pointer-events-none absolute -top-2 left-1/2 z-30 w-max max-w-[16rem] -translate-x-1/2 -translate-y-full rounded-md bg-ink px-2 py-1 text-xs font-medium text-bg opacity-0 shadow-pop transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
      >
        {text}
      </span>
    </span>
  );
}

/* ── Dialog (native <dialog>: focus trap and Esc handled by the browser) ────────────── */
export function Dialog({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      if (typeof d.showModal === "function") d.showModal();
      else d.setAttribute("open", "");
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cx(
        "m-auto w-[calc(100%-1rem)] rounded-2xl border border-line bg-surface p-0 text-ink shadow-pop",
        wide ? "max-w-5xl" : "max-w-lg",
      )}
    >
      {open ? (
        <div className="flex max-h-[92vh] flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
            <h2 id={titleId} className="truncate text-base font-bold">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="grid h-10 w-10 place-items-center rounded-lg hover:bg-surface2"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <div className="overflow-auto p-5">{children}</div>
        </div>
      ) : null}
    </dialog>
  );
}

/* ── Toasts ─────────────────────────────────────────────────────────────────────────── */
type ToastKind = "info" | "error" | "success";
interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}
const ToastCtx = createContext<
  ((message: string, kind?: ToastKind) => void) | null
>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counter = useRef(0);
  const push = useCallback((message: string, kind: ToastKind = "info") => {
    const id = ++counter.current;
    setToasts((t) => [...t.slice(-3), { id, message, kind }]);
    window.setTimeout(
      () => setToasts((t) => t.filter((x) => x.id !== id)),
      kind === "error" ? 8000 : 4500,
    );
  }, []);
  const value = useMemo(() => push, [push]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 mx-auto flex w-full max-w-md flex-col gap-2 px-4"
      >
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className={cx(
                "pointer-events-auto flex items-start gap-2 rounded-lg border p-3 text-sm shadow-pop",
                t.kind === "error"
                  ? "border-bad/50 bg-surface text-ink"
                  : "border-line bg-surface text-ink",
              )}
            >
              {t.kind === "error" ? (
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-bad"
                  aria-hidden
                />
              ) : t.kind === "success" ? (
                <Check
                  className="mt-0.5 h-4 w-4 shrink-0 text-ok"
                  aria-hidden
                />
              ) : (
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-muted"
                  aria-hidden
                />
              )}
              <span className="min-w-0 flex-1">{t.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast(): (message: string, kind?: ToastKind) => void {
  const v = useContext(ToastCtx);
  if (!v) throw new Error("useToast must be used inside <ToastProvider>");
  return v;
}

/** Collapsible section with a proper button + aria-expanded. */
export function Disclosure({
  title,
  children,
  defaultOpen = false,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className="rounded-lg border border-line">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-[44px] w-full items-center justify-between px-3 text-left text-sm font-semibold"
      >
        {title}
        <span
          aria-hidden
          className={cx(
            "font-mono text-lg transition-transform",
            open && "rotate-45",
          )}
        >
          +
        </span>
      </button>
      {open ? (
        <div id={id} className="space-y-4 border-t border-line p-3">
          {children}
        </div>
      ) : null}
    </div>
  );
}
