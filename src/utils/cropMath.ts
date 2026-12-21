export interface Rect { x: number; y: number; width: number; height: number }
export type Handle = 'move' | 'nw' | 'ne' | 'sw' | 'se';
export interface Bounds { width: number; height: number }

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Largest centred rectangle with the given aspect ratio (width/height) inside bounds. null = whole image. */
export function rectForAspect(b: Bounds, aspect: number | null, inset = 1): Rect {
  const full = { x: 0, y: 0, width: b.width, height: b.height };
  if (!aspect) {
    const w = b.width * inset; const h = b.height * inset;
    return { x: (b.width - w) / 2, y: (b.height - h) / 2, width: w, height: h };
  }
  let w = b.width * inset; let h = w / aspect;
  if (h > b.height * inset) { h = b.height * inset; w = h * aspect; }
  if (w <= 0 || h <= 0) return full;
  return { x: (b.width - w) / 2, y: (b.height - h) / 2, width: w, height: h };
}

/**
 * Apply a pointer drag of (dx, dy) to a crop rectangle.
 * - 'move' translates and keeps the rectangle inside the bounds.
 * - corner handles resize against the opposite (anchored) corner; with an aspect ratio the
 *   result keeps that ratio exactly and is scaled down to stay inside the bounds.
 */
export function dragRect(start: Rect, handle: Handle, dx: number, dy: number, b: Bounds, aspect: number | null, minSize = 16): Rect {
  if (handle === 'move') {
    return { ...start, x: clamp(start.x + dx, 0, b.width - start.width), y: clamp(start.y + dy, 0, b.height - start.height) };
  }
  const east = handle === 'ne' || handle === 'se';
  const south = handle === 'sw' || handle === 'se';
  const ax = east ? start.x : start.x + start.width;        // anchor = opposite corner
  const ay = south ? start.y : start.y + start.height;
  const cx = clamp((east ? start.x + start.width : start.x) + dx, 0, b.width);
  const cy = clamp((south ? start.y + start.height : start.y) + dy, 0, b.height);
  let w = Math.abs(cx - ax); let h = Math.abs(cy - ay);
  const sx = cx >= ax ? 1 : -1; const sy = cy >= ay ? 1 : -1;
  // room available from the anchor in the direction of the drag
  const maxW = sx > 0 ? b.width - ax : ax;
  const maxH = sy > 0 ? b.height - ay : ay;
  if (aspect) {
    // follow whichever axis the user moved proportionally more
    if (w / aspect >= h) h = w / aspect; else w = h * aspect;
    const k = Math.min(1, maxW / w, maxH / h);
    w *= k; h *= k;
    const minK = Math.max(minSize / w, minSize / h, 1);
    if (minK > 1) { w *= minK; h *= minK; }
    if (w > maxW + 1e-6 || h > maxH + 1e-6) { const k2 = Math.min(maxW / w, maxH / h); w *= k2; h *= k2; }
  } else {
    w = clamp(w, Math.min(minSize, maxW), maxW);
    h = clamp(h, Math.min(minSize, maxH), maxH);
  }
  return { x: sx > 0 ? ax : ax - w, y: sy > 0 ? ay : ay - h, width: w, height: h };
}

/** Re-fit an existing rectangle to a new aspect ratio, keeping its centre and staying inside bounds. */
export function refitToAspect(r: Rect, aspect: number | null, b: Bounds): Rect {
  if (!aspect) return r;
  const cx = r.x + r.width / 2; const cy = r.y + r.height / 2;
  let w = r.width; let h = w / aspect;
  if (h > r.height * 1.0001 && Math.abs(h - r.height) > 0.5) { h = r.height; w = h * aspect; }
  const maxW = 2 * Math.min(cx, b.width - cx); const maxH = 2 * Math.min(cy, b.height - cy);
  const k = Math.min(1, maxW / w, maxH / h);
  w *= k; h *= k;
  return { x: cx - w / 2, y: cy - h / 2, width: w, height: h };
}

export function scaleRect(r: Rect, k: number): Rect {
  return { x: r.x * k, y: r.y * k, width: r.width * k, height: r.height * k };
}

export function roundRect(r: Rect): Rect {
  return { x: Math.round(r.x), y: Math.round(r.y), width: Math.max(1, Math.round(r.width)), height: Math.max(1, Math.round(r.height)) };
}
