import { ImageError } from './types';

export interface TrailPoint { quality: number; bytes: number }
export interface SearchResult {
  bytes: Uint8Array;
  quality: number;
  /** True only if the output is ≤ the target. */
  met: boolean;
  iterations: number;
  trail: TrailPoint[];
}

export interface SearchOptions {
  minQuality?: number;
  maxQuality?: number;
  maxIterations?: number;
  signal?: { aborted: boolean };
}

/**
 * Iterative encode to approach a byte target.
 * 1. If max quality already fits, use it.
 * 2. If even min quality is too big, return the smallest we could make with met=false.
 * 3. Otherwise binary-search the highest quality whose output still fits.
 * Never claims success it did not achieve.
 */
export async function searchQuality(
  encodeAt: (quality: number) => Promise<Uint8Array>,
  targetBytes: number,
  opts: SearchOptions = {},
): Promise<SearchResult> {
  const lo0 = opts.minQuality ?? 5;
  const hi0 = opts.maxQuality ?? 95;
  const maxIter = opts.maxIterations ?? 8;
  const trail: TrailPoint[] = [];
  const check = () => { if (opts.signal?.aborted) throw new ImageError('cancelled', 'Cancelled.'); };

  const run = async (q: number) => { check(); const b = await encodeAt(q); trail.push({ quality: q, bytes: b.length }); return b; };

  const top = await run(hi0);
  if (top.length <= targetBytes) return { bytes: top, quality: hi0, met: true, iterations: trail.length, trail };
  const bottom = await run(lo0);
  if (bottom.length > targetBytes) return { bytes: bottom, quality: lo0, met: false, iterations: trail.length, trail };

  let lo = lo0; let hi = hi0;
  let best = { bytes: bottom, quality: lo0 };
  while (hi - lo > 1 && trail.length < maxIter + 2) {
    const mid = Math.round((lo + hi) / 2);
    const b = await run(mid);
    if (b.length <= targetBytes) { lo = mid; best = { bytes: b, quality: mid }; } else hi = mid;
  }
  return { ...best, met: true, iterations: trail.length, trail };
}
