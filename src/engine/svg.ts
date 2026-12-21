import { ImageError } from './types';

/**
 * Allow-list SVG sanitiser (no DOM needed, so it also runs in workers and Node).
 *
 * It re-serialises the document from a tokenizer and only emits known-safe elements and
 * attributes. Scripts, foreignObject, event handlers, external references (href/src/url()),
 * DOCTYPE/entity declarations, processing instructions and CDATA are removed.
 *
 * Defence in depth: we additionally only ever render SVG through an <img> element, where
 * browsers already block scripts and external loads.
 */

const ALLOWED_ELEMENTS = new Set([
  'svg', 'g', 'defs', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
  'text', 'tspan', 'textpath', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask',
  'pattern', 'symbol', 'use', 'title', 'desc', 'style', 'filter', 'marker', 'a', 'switch',
  'fegaussianblur', 'feoffset', 'feblend', 'fecolormatrix', 'fecomposite', 'feflood', 'femerge',
  'femergenode', 'femorphology', 'fedropshadow', 'fecomponenttransfer', 'fefunca', 'fefuncb',
  'fefuncg', 'fefuncr', 'feturbulence', 'fedisplacementmap', 'fediffuselighting',
  'fespecularlighting', 'fedistantlight', 'fepointlight', 'fespotlight', 'feconvolvematrix',
  'fetile', 'image',
]);

const DROP_ATTRS = new Set(['src', 'srcset', 'formaction', 'action', 'xml:base', 'requiredextensions', 'ping']);
const DATA_IMAGE = /^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+$/i;

const TOKEN = new RegExp(
  [
    '<!--[\\s\\S]*?-->',
    '<!\\[CDATA\\[[\\s\\S]*?\\]\\]>',
    '<!DOCTYPE(?:[^>\\[]|\\[[\\s\\S]*?\\])*>',
    '<\\?[\\s\\S]*?\\?>',
    '<\\/([A-Za-z][\\w:.-]*)\\s*>',
    '<([A-Za-z][\\w:.-]*)((?:"[^"]*"|\'[^\']*\'|[^>"\'])*)>',
    '<',
    '[^<]+',
  ].join('|'),
  'g',
);
const ATTR = /([^\s=\/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;

export function sanitizeCss(css: string): string {
  return css
    .replace(/@import[^;]*;?/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, 'none')
    .replace(/(javascript|vbscript):/gi, '')
    .replace(/behavior\s*:[^;}]*/gi, '')
    .replace(/-moz-binding\s*:[^;}]*/gi, '')
    .replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (m, _q, u: string) => {
      const t = u.trim();
      return t.startsWith('#') || DATA_IMAGE.test(t) ? m : 'none';
    });
}

export interface SanitizedSvg { svg: string; removed: string[] }

export function sanitizeSvg(input: string, maxBytes = 10 * 1024 * 1024): SanitizedSvg {
  if (input.length > maxBytes) throw new ImageError('too-large', 'SVG file is too large.');
  const removed = new Set<string>();
  const out: string[] = [];
  const stack: string[] = [];
  let skip = 0;
  let sawRoot = false;
  let rootDone = false;

  TOKEN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TOKEN.exec(input)) !== null) {
    const tok = m[0];
    const closeName = m[1];
    const openName = m[2];

    if (closeName !== undefined) {
      if (skip > 0) { skip--; continue; }
      const lc = closeName.toLowerCase();
      const idx = stack.lastIndexOf(lc);
      if (idx < 0) continue;
      while (stack.length > idx) {
        const n = stack.pop()!;
        out.push(`</${n === lc ? closeName : n}>`);
        if (stack.length === 0) rootDone = true;
      }
      continue;
    }

    if (openName !== undefined) {
      const attrText = m[3] ?? '';
      const selfClosing = /\/\s*$/.test(attrText);
      const lc = openName.toLowerCase();
      if (skip > 0) { if (!selfClosing) skip++; continue; }
      if (rootDone) continue;
      if (!ALLOWED_ELEMENTS.has(lc) || (!sawRoot && lc !== 'svg')) {
        removed.add(`<${lc}> element`);
        if (!selfClosing) skip = 1;
        if (!sawRoot) throw new ImageError('svg-unsafe', 'This file does not have an <svg> root element.');
        continue;
      }
      sawRoot = true;
      const attrs: string[] = [];
      let hasXmlns = false;
      ATTR.lastIndex = 0;
      let a: RegExpExecArray | null;
      const body = selfClosing ? attrText.replace(/\/\s*$/, '') : attrText;
      while ((a = ATTR.exec(body)) !== null) {
        const name = a[1]!;
        const value = a[2] ?? a[3] ?? a[4] ?? '';
        const ln = name.toLowerCase();
        if (!/^[A-Za-z_:][\w:.-]*$/.test(name)) continue;
        if (ln.startsWith('on')) { removed.add(`${ln} attribute`); continue; }
        if (DROP_ATTRS.has(ln)) { removed.add(`${ln} attribute`); continue; }
        if (ln === 'href' || ln === 'xlink:href') {
          const v = value.trim();
          if (v.startsWith('#') || (lc === 'image' && DATA_IMAGE.test(v))) attrs.push(` ${name}="${escAttr(value)}"`);
          else removed.add('external reference');
          continue;
        }
        if (ln === 'style') { attrs.push(` ${name}="${escAttr(sanitizeCss(value))}"`); continue; }
        if (/url\(\s*['"]?\s*(?!#)/i.test(value) || /(javascript|vbscript):/i.test(value)) { removed.add('external or script reference'); continue; }
        if (ln === 'xmlns') hasXmlns = true;
        attrs.push(` ${name}="${escAttr(value)}"`);
      }
      if (lc === 'svg' && stack.length === 0 && !hasXmlns) attrs.unshift(' xmlns="http://www.w3.org/2000/svg"');
      out.push(`<${openName}${attrs.join('')}${selfClosing ? '/' : ''}>`);
      if (!selfClosing) stack.push(lc);
      else if (stack.length === 0) rootDone = true;
      continue;
    }

    // comments, CDATA, DOCTYPE, processing instructions
    if (tok.startsWith('<!') || tok.startsWith('<?')) {
      if (tok.startsWith('<!DOCTYPE')) removed.add('DOCTYPE / entity declarations');
      else if (tok.startsWith('<?')) { if (!/^<\?xml\s/i.test(tok)) removed.add('processing instruction'); }
      else if (tok.startsWith('<![CDATA[')) removed.add('CDATA section');
      continue;
    }
    if (tok === '<') continue;

    // text
    if (skip > 0 || stack.length === 0) continue;
    const top = stack[stack.length - 1];
    out.push(top === 'style' ? sanitizeCss(tok) : tok);
  }

  if (!sawRoot) throw new ImageError('svg-unsafe', 'This file does not have an <svg> root element.');
  while (stack.length) out.push(`</${stack.pop()}>`);
  return { svg: out.join(''), removed: [...removed] };
}

function escAttr(v: string): string {
  return v.replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function parseLength(v: string | undefined): number | null {
  if (!v) return null;
  const m = /^\s*([0-9]*\.?[0-9]+)\s*(px)?\s*$/i.exec(v);
  return m ? parseFloat(m[1]!) : null;
}

/** Natural size of an SVG from width/height (px) or viewBox. */
export function getSvgSize(svg: string): { width: number; height: number } | null {
  const tag = /<svg\b((?:"[^"]*"|'[^']*'|[^>"'])*)>/i.exec(svg);
  if (!tag) return null;
  const attrs: Record<string, string> = {};
  const body = tag[1]!;
  ATTR.lastIndex = 0;
  let a: RegExpExecArray | null;
  while ((a = ATTR.exec(body)) !== null) attrs[a[1]!.toLowerCase()] = a[2] ?? a[3] ?? a[4] ?? '';
  const w = parseLength(attrs['width']);
  const h = parseLength(attrs['height']);
  const vb = (attrs['viewbox'] ?? '').trim().split(/[\s,]+/).map(Number);
  const hasVb = vb.length === 4 && vb.every((n) => Number.isFinite(n)) && vb[2]! > 0 && vb[3]! > 0;
  if (w && h) return { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) };
  if (hasVb) {
    const vw = vb[2]!; const vh = vb[3]!;
    if (w) return { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round((w * vh) / vw)) };
    if (h) return { width: Math.max(1, Math.round((h * vw) / vh)), height: Math.max(1, Math.round(h)) };
    return { width: Math.round(vw), height: Math.round(vh) };
  }
  return null;
}

/** Pixel size at which an SVG should be rasterised when the user has not chosen a size. */
export function defaultSvgRasterSize(natural: { width: number; height: number } | null): { width: number; height: number } {
  const n = natural ?? { width: 300, height: 150 };
  const longest = Math.max(n.width, n.height);
  const scale = longest < 1024 ? 1024 / longest : longest > 4096 ? 4096 / longest : 1;
  return { width: Math.max(1, Math.round(n.width * scale)), height: Math.max(1, Math.round(n.height * scale)) };
}
