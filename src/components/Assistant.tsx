import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MAX_INPUT_CHARS, reply } from '../assistant/engine';
import { SUGGESTIONS } from '../assistant/knowledge';
import type { KbLink } from '../assistant/knowledge';
import { cx } from './ui';
import { Lock, MessageCircle, Send, Trash2, X } from './icons';

interface Msg { id: number; role: 'user' | 'bot'; text: string; links?: KbLink[] }

const WELCOME: Msg = {
  id: 0, role: 'bot',
  text: 'Hi! I can help you use ImageKitly: converting, compressing, resizing, formats, privacy and limits. Ask a question or pick one below.',
};

/**
 * Help assistant. It is NOT an AI service: replies come from the knowledge base in src/assistant and are produced on the
 * device. Nothing typed here is sent over the network, written to storage or logged; messages live in React state only.
 * Text is rendered as plain text (never as HTML).
 */
export default function Assistant() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([WELCOME]);
  const [value, setValue] = useState('');
  const nextId = useRef(1);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  useEffect(() => { const el = logRef.current; if (el) el.scrollTop = el.scrollHeight; }, [msgs, open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); launcherRef.current?.focus(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const ask = (raw: string) => {
    const r = reply(raw);
    if (r.kind === 'empty') return;
    // A flagged message is replaced before it is stored, so the sensitive text never stays in state or on screen.
    const shown = r.kind === 'sensitive' ? 'Message hidden: it looked like sensitive information.' : raw.trim().slice(0, MAX_INPUT_CHARS);
    setMsgs((m) => [...m, { id: nextId.current++, role: 'user', text: shown }, { id: nextId.current++, role: 'bot', text: r.text, links: r.links }]);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); const v = value; setValue(''); ask(v); };
  const clear = () => { setMsgs([WELCOME]); setValue(''); inputRef.current?.focus(); };

  return (
    <>
      {open ? (
        <section aria-label="ImageKitly help assistant" className="fixed bottom-4 right-4 z-50 flex h-[min(34rem,calc(100vh-2rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-line bg-bg shadow-2xl">
          <header className="flex items-start justify-between gap-2 border-b border-line bg-surface px-4 py-3">
            <div>
              <h2 className="text-base font-bold">Help assistant</h2>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-muted"><Lock className="h-3 w-3" aria-hidden /> Built-in answers. Runs on your device; nothing is sent or saved.</p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button type="button" onClick={clear} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-surface2" aria-label="Clear conversation"><Trash2 className="h-4 w-4" aria-hidden /></button>
              <button type="button" onClick={() => { setOpen(false); launcherRef.current?.focus(); }} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-surface2" aria-label="Close help assistant"><X className="h-4 w-4" aria-hidden /></button>
            </div>
          </header>
          <div ref={logRef} role="log" aria-live="polite" aria-label="Conversation" className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {msgs.map((m) => (
              <div key={m.id} className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div className={cx('max-w-[88%] rounded-2xl px-3 py-2 text-sm leading-6', m.role === 'user' ? 'bg-ink text-bg' : 'border border-line bg-surface')}>
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  {m.links?.length ? (
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {m.links.map((l) => <li key={l.to + l.label}><Link to={l.to} className="inline-flex min-h-[32px] items-center rounded-md border border-line px-2 text-xs font-semibold text-accent-deep hover:bg-surface2">{l.label}</Link></li>)}
                    </ul>
                  ) : null}
                </div>
              </div>
            ))}
            {msgs.length === 1 ? (
              <ul className="flex flex-wrap gap-1.5" aria-label="Suggested questions">
                {SUGGESTIONS.map((s) => <li key={s}><button type="button" onClick={() => ask(s)} className="min-h-[36px] rounded-full border border-line bg-surface px-3 text-xs font-semibold hover:border-ink/40">{s}</button></li>)}
              </ul>
            ) : null}
          </div>
          <form onSubmit={submit} className="border-t border-line bg-surface p-3">
            <p className="mb-2 text-[11px] leading-4 text-muted">Please do not type passwords, card numbers or personal details. I only answer questions about ImageKitly and image formats.</p>
            <div className="flex gap-2">
              <input ref={inputRef} value={value} onChange={(e) => setValue(e.target.value)} maxLength={MAX_INPUT_CHARS} name="ik-help-question" aria-label="Ask a question" placeholder="Ask a question…"
                autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} className="input" />
              <button type="submit" disabled={!value.trim()} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-accent text-ink disabled:opacity-40" aria-label="Send question"><Send className="h-4 w-4" aria-hidden /></button>
            </div>
          </form>
        </section>
      ) : null}
      {!open ? (
        <button ref={launcherRef} type="button" onClick={() => setOpen(true)} aria-label="Open help assistant" aria-haspopup="true"
          className="fixed bottom-4 right-4 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-bg shadow-lg hover:opacity-90">
          <MessageCircle className="h-5 w-5" aria-hidden /> Help
        </button>
      ) : null}
    </>
  );
}
