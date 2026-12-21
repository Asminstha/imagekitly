import { FORMATS, formatByExtension } from '../engine/formats';
import type { FormatId } from '../engine/types';
import { toolPath, TOOLS } from '../config/tools';
import { KB, type KbLink } from './knowledge';
import { detectSensitive } from './sensitive';

export const MAX_INPUT_CHARS = 300;

export interface Reply {
  kind: 'answer' | 'conversion' | 'sensitive' | 'smalltalk' | 'unknown' | 'empty';
  text: string;
  links: KbLink[];
}

const RAW_EXTS = new Set(['raw', 'cr2', 'cr3', 'nef', 'arw', 'dng', 'orf', 'rw2', 'raf', 'srw']);
const SYNONYMS: [RegExp, string][] = [
  [/\b(pic|pics|picture|pictures|photo|photos|img|imgs)\b/g, 'image'],
  [/\b(jpeg)\b/g, 'jpg'],
  [/\b(transform|change|turn|switch)\b/g, 'convert'],
  [/\b(decrease|lower|minimi[sz]e|squeeze)\b/g, 'reduce'],
];

function normalise(text: string): string {
  let t = ` ${text.toLowerCase().replace(/[^\p{L}\p{N}\s'+-]/gu, ' ').replace(/\s+/g, ' ').trim()} `;
  for (const [re, to] of SYNONYMS) t = t.replace(re, to);
  return t;
}

const stem = (w: string) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

function scoreEntry(norm: string, tokens: Set<string>, keys: string[]): number {
  let score = 0;
  for (const raw of keys) {
    const k = normalise(raw).trim();
    if (!k) continue;
    if (k.includes(' ')) { if (norm.includes(` ${k} `) || norm.includes(k)) score += 3; }
    else if (tokens.has(k) || tokens.has(stem(k))) score += 2;
  }
  return score;
}

function formatFromWord(word: string): FormatId | 'raw' | null {
  const w = word.toLowerCase().replace(/^\./, '');
  if (RAW_EXTS.has(w)) return 'raw';
  if (w === 'heif') return 'heic';
  if (w === 'tif') return 'tiff';
  if (w === 'jpeg') return 'jpeg';
  return formatByExtension(w);
}

/** "heic to jpg", "convert png into webp", "jpg -> avif", "svg2png" */
function conversionIntent(text: string): Reply | null {
  const m = text.toLowerCase().match(/\b\.?([a-z0-9]{2,5})\s*(?:to|into|->|→|2|as)\s*\.?([a-z0-9]{2,5})\b/);
  if (!m) return null;
  const from = formatFromWord(m[1]!); const to = formatFromWord(m[2]!);
  if (!from || !to || from === to) return null;
  const fromName = (m[1]!).toUpperCase();
  if (from === 'raw') return { kind: 'conversion', text: `${fromName} is a camera RAW format and ImageKitly cannot open it yet. Export the photo as JPG or TIFF from your camera software, then convert that.`, links: [{ to: '/convert', label: 'Image converter' }] };
  if (to === 'raw') return { kind: 'conversion', text: `ImageKitly cannot create camera RAW files.`, links: [{ to: '/convert', label: 'Image converter' }] };
  if (!FORMATS[from].input) return { kind: 'conversion', text: `ImageKitly cannot open ${FORMATS[from].label} files.`, links: [{ to: '/about#formats', label: 'Supported formats' }] };
  if (!FORMATS[to].output) {
    const outs = Object.values(FORMATS).filter((f) => f.output).map((f) => f.label).join(', ');
    return { kind: 'conversion', text: `${FORMATS[from].label} can be opened, but ImageKitly cannot save as ${FORMATS[to].label}. You can save as: ${outs}.`, links: [{ to: '/convert', label: 'Image converter' }] };
  }
  const tool = TOOLS.find((t) => t.kind === 'convert' && t.to === to && t.from.includes(from));
  const extra = FORMATS[from].alpha && !FORMATS[to].alpha ? ` ${FORMATS[from].label} can hold transparency but ${FORMATS[to].label} cannot, so transparent areas are filled with a background colour you choose.` : '';
  const anim = FORMATS[from].animation.startsWith('Input') ? ` Only the first frame of animated files is used.` : '';
  return {
    kind: 'conversion',
    text: `Yes, you can convert ${FORMATS[from].label} to ${FORMATS[to].label}. ${tool ? `Use the ${tool.title}` : 'Use the Image converter'}, add your file, and download the result.${extra}${anim} It happens in your browser, so the file is not uploaded.`,
    links: [tool ? { to: toolPath(tool), label: tool.title } : { to: '/convert', label: 'Image converter' }, { to: '/convert', label: 'All conversions' }],
  };
}

const GREETING = /^\s*(hi|hello|hey|hola|namaste|good (morning|afternoon|evening)|yo)\b[\s!.?]*$/i;
const THANKS = /^\s*(thanks|thank you|thx|ty|cheers|great|ok|okay|cool)\b[\s!.?]*$/i;

const UNKNOWN: Reply = {
  kind: 'unknown',
  text: 'I could not find an answer to that. I can help with using ImageKitly (converting, compressing, resizing, editing, privacy, limits and pricing) and with general questions about image formats and sizes. I am not an AI model, so I cannot answer unrelated questions. Try rewording, read the guide, or contact us.',
  links: [{ to: '/guide', label: 'Read the guide' }, { to: '/contact', label: 'Contact' }],
};

export function reply(input: string): Reply {
  const text = input.trim();
  if (!text) return { kind: 'empty', text: 'Type a question about using ImageKitly.', links: [] };
  if (text.length > MAX_INPUT_CHARS) return { kind: 'unknown', text: `Please keep questions under ${MAX_INPUT_CHARS} characters.`, links: [] };
  const kind = detectSensitive(text);
  if (kind) return { kind: 'sensitive', text: `That looks like ${kind}. I have not kept it and I did not use it. Please do not type personal or confidential details here, because I do not need them. I only answer questions about using ImageKitly.`, links: [{ to: '/privacy', label: 'How we handle data' }] };
  if (GREETING.test(text)) return { kind: 'smalltalk', text: 'Hello! Ask me how to convert, compress, resize or edit images, or about privacy and supported formats.', links: [] };
  if (THANKS.test(text)) return { kind: 'smalltalk', text: 'You are welcome. Ask me anything else about ImageKitly.', links: [] };
  const conv = conversionIntent(text);
  if (conv) return conv;
  const norm = normalise(text);
  const tokens = new Set(norm.split(' ').filter(Boolean));
  let best: { score: number; i: number } = { score: 0, i: -1 };
  KB.forEach((e, i) => { const s = scoreEntry(norm, tokens, e.keys); if (s > best.score) best = { score: s, i }; });
  if (best.i < 0 || best.score < 2) return UNKNOWN;
  const e = KB[best.i]!;
  return { kind: 'answer', text: e.a, links: e.links ?? [] };
}
