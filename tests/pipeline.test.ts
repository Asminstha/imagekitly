import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import { analyzeImage, recommend } from '../src/engine/analyze';
import { BatchProcessor } from '../src/engine/batch';
import { encodeBmp } from '../src/engine/codecs/bmp';
import { adjustColors, applyEdits, cropRaw, flipRaw, rotateRaw } from '../src/engine/filters';
import { FORMAT_LIST, FORMATS } from '../src/engine/formats';
import { isCompleteJpeg, readExifOrientation } from '../src/engine/jpegMeta';
import { decodeWith, processImage } from '../src/engine/pipeline';
import { computeTargetSize, resizeRaw } from '../src/engine/resize';
import { searchQuality } from '../src/engine/targetSize';
import { ImageError, type ProcessOptions } from '../src/engine/types';
import { animatedGif, jpegWithExif, photo, same, screenshot, tiny4x2, toAvif, toGif, toJpeg, toPng, toTiff, toWebp, transparentLogo } from './helpers/fixtures';
import { nodeBackend } from './helpers/nodeBackend';

const base: ProcessOptions = { outputFormat: 'same', mode: 'custom', quality: 80, metadata: 'strip', background: '#ffffff' };
const run = (bytes: Uint8Array, name: string, o: Partial<ProcessOptions> = {}, ctx = {}) =>
  processImage({ kind: 'bytes', bytes, name }, { ...base, ...o }, nodeBackend, ctx);
const code = (c: string) => (e: unknown) => e instanceof ImageError && e.code === c;

// ── conversion between formats (verify real output files) ────────────────────────────────
test('converts between every supported input/output pair and the output really is that format', async () => {
  const img = photo(96, 64);
  const inputs: [string, Uint8Array][] = [
    ['a.jpg', await toJpeg(img)], ['a.png', await toPng(img)], ['a.webp', await toWebp(img)],
    ['a.avif', await toAvif(img)], ['a.tif', await toTiff(img)], ['a.gif', await toGif(img)], ['a.bmp', encodeBmp(img)],
  ];
  const outs = FORMAT_LIST.filter((f) => f.output && f.id !== 'ico').map((f) => f.id);
  for (const [name, bytes] of inputs) {
    for (const out of outs) {
      const r = await run(bytes, name, { outputFormat: out });
      const meta = await sharp(Buffer.from(r.bytes)).metadata().catch(() => null);
      if (out === 'bmp') assert.equal(r.bytes[0], 0x42, `${name}→bmp`);
      else assert.equal(meta?.format === 'heif' ? 'avif' : meta?.format === 'jpeg' ? 'jpeg' : meta?.format, out, `${name}→${out}`);
      assert.equal(r.width, 96); assert.equal(r.height, 64);
      assert.equal(r.outputFormat, out);
      assert.equal(r.verified, true, `${name}→${out} verified`);
    }
  }
});

test('ICO output contains the requested PNG sizes and non-square sources are padded', async () => {
  const r = await run(await toPng(transparentLogo(100, 60)), 'logo.png', { outputFormat: 'ico', icoSizes: [16, 32, 48] });
  assert.equal(r.outputFormat, 'ico');
  assert.equal(r.verified, true);
  assert.ok(r.notes.some((n) => n.includes('not square')));
  const { parseIco } = await import('../src/engine/codecs/ico');
  assert.deepEqual(parseIco(r.bytes).map((e) => e.width), [16, 32, 48]);
});

// ── transparency, metadata honesty ───────────────────────────────────────────────────────
test('PNG→JPEG flattens transparency onto the chosen colour and says so', async () => {
  const r = await run(await toPng(transparentLogo()), 'l.png', { outputFormat: 'jpeg', background: '#00ff00' });
  assert.equal(r.transparencyFlattened, true);
  assert.ok(r.warnings.some((w) => /flattened/.test(w)));
  const px = await nodeBackend.decode(r.bytes, 'jpeg');
  // corner is outside the circle → should be (near) green
  assert.ok(px.data[1]! > 200 && px.data[0]! < 60 && px.data[2]! < 60, `corner pixel ${[...px.data.slice(0, 3)]}`);
});

test('transparency is preserved PNG→WebP and PNG→PNG; alpha channel survives', async () => {
  const src = await toPng(transparentLogo());
  for (const out of ['webp', 'png'] as const) {
    const r = await run(src, 'l.png', { outputFormat: out, mode: out === 'png' ? 'lossless' : 'lossless' });
    assert.equal(r.transparencyFlattened, false);
    const d = await nodeBackend.decode(r.bytes, out);
    assert.equal(d.data[3], 0, `${out} corner alpha`);
    assert.equal(d.data[(64 * 128 + 64) * 4 + 3], 255, `${out} centre alpha`);
  }
});

test('metadata: JPEG→JPEG keep copies EXIF, strip removes it; other conversions warn instead of lying', async () => {
  const src = await jpegWithExif(photo(80, 60), 1);
  const keep = await run(src, 'a.jpg', { outputFormat: 'jpeg', metadata: 'keep', quality: 85 });
  assert.equal(keep.metadataKept, true);
  assert.ok(Buffer.from(keep.bytes).includes('Test Photographer'));
  const strip = await run(src, 'a.jpg', { outputFormat: 'jpeg', metadata: 'strip', quality: 85 });
  assert.equal(strip.metadataKept, false);
  assert.ok(!Buffer.from(strip.bytes).includes('Test Photographer'));
  const toWebpKeep = await run(src, 'a.jpg', { outputFormat: 'webp', metadata: 'keep' });
  assert.equal(toWebpKeep.metadataKept, false);
  assert.ok(toWebpKeep.warnings.some((w) => /only be kept for JPEG/.test(w)));
});

// ── lossless / lossy honesty ─────────────────────────────────────────────────────────────
test('lossless JPEG optimisation never touches pixels and refuses pixel-changing operations', async () => {
  const src = await jpegWithExif(photo(120, 90), 6);
  const r = await run(src, 'a.jpg', { outputFormat: 'jpeg', mode: 'lossless', metadata: 'strip' });
  assert.equal(r.lossless, true); assert.ok(isCompleteJpeg(r.bytes));
  assert.equal(readExifOrientation(r.bytes), 6);
  assert.ok(same((await nodeBackend.decode(src, 'jpeg')).data, (await nodeBackend.decode(r.bytes, 'jpeg')).data));
  assert.ok(r.bytes.length < src.length);
  await assert.rejects(run(src, 'a.jpg', { outputFormat: 'jpeg', mode: 'lossless', resize: { mode: 'percent', percent: 50, keepAspect: true, allowUpscale: false } }), code('unsupported-operation'));
  await assert.rejects(run(src, 'a.jpg', { outputFormat: 'jpeg', mode: 'lossless', edits: { rotate: 90 } }), code('unsupported-operation'));
  await assert.rejects(run(src, 'a.jpg', { outputFormat: 'avif', mode: 'lossless' }), code('unsupported-operation'));
});

test('lossless PNG / WebP are pixel-exact (verified independently of the pipeline)', async () => {
  const img = screenshot(200, 120);
  const src = await toPng(img);
  for (const out of ['png', 'webp'] as const) {
    const r = await run(src, 's.png', { outputFormat: out, mode: 'lossless' });
    assert.equal(r.lossless, true);
    const back = await nodeBackend.decode(r.bytes, out);
    assert.ok(same(back.data, img.data), `${out} lossless round trip`);
  }
});

test('lossy: lower quality gives smaller files, and the larger-than-original case is reported honestly', async () => {
  const src = await toPng(photo(200, 150));
  const hi = await run(src, 'p.png', { outputFormat: 'jpeg', quality: 95 });
  const lo = await run(src, 'p.png', { outputFormat: 'jpeg', quality: 30 });
  assert.ok(lo.bytes.length < hi.bytes.length);
  assert.equal(lo.quality, 30);
  assert.equal(lo.lossless, false);
  // tiny, already highly-compressed JPEG → lossless PNG is bigger: must say so
  const small = await toJpeg(photo(64, 48), 40);
  const bigger = await run(small, 's.jpg', { outputFormat: 'png', mode: 'lossless' });
  assert.equal(bigger.larger, true);
  assert.ok(bigger.warnings.some((w) => /larger than the original/.test(w)));
  const quality = await run(await toPng(photo(40, 40)), 'a.png', { outputFormat: 'png', quality: 10 });
  assert.ok(quality.notes.some((n) => /always lossless/.test(n)), 'PNG tells the user quality was ignored');
});

// ── target size ──────────────────────────────────────────────────────────────────────────
test('target size: finds the highest quality that fits, and reports honestly when it cannot', async () => {
  const src = await toPng(photo(320, 240));
  const full = await run(src, 'p.png', { outputFormat: 'jpeg', quality: 95 });
  const target = Math.round(full.bytes.length * 0.5);
  const r = await run(src, 'p.png', { outputFormat: 'jpeg', targetBytes: target });
  assert.equal(r.targetMet, true);
  assert.ok(r.bytes.length <= target, `${r.bytes.length} ≤ ${target}`);
  assert.ok(r.quality! < 95 && r.quality! > 5);
  assert.ok(r.bytes.length > target * 0.6, 'does not undershoot wildly');
  // impossible target (300 bytes for a 320×240 photo; q5 alone is ~727 B) → best effort, met=false, loud warning
  const imp = await run(src, 'p.png', { outputFormat: 'jpeg', targetBytes: 300 });
  assert.equal(imp.targetMet, false);
  assert.ok(imp.warnings.some((w) => /Could not reach/.test(w)));
  // allowing resize gets closer
  const rs = await run(src, 'p.png', { outputFormat: 'jpeg', targetBytes: 400, allowResizeForTarget: true });
  assert.ok(rs.width < 320 && rs.bytes.length <= 400 && rs.targetMet === true, `resize fallback: ${rs.width}px, ${rs.bytes.length} B`);
  const noRs = await run(src, 'p.png', { outputFormat: 'jpeg', targetBytes: 4000, allowResizeForTarget: true });
  assert.equal(noRs.width, 320, 'resize is only a last resort: quality alone reaches 4 KB');
  assert.ok(rs.warnings.some((w) => /scaled down/.test(w)));
  // lossless output cannot be steered: says so
  const ll = await run(src, 'p.png', { outputFormat: 'png', targetBytes: 1000 });
  assert.ok(ll.warnings.some((w) => /can only be steered/.test(w)));
});

test('searchQuality is monotone-search correct on a synthetic size curve', async () => {
  const sizeAt = (q: number) => 1000 + q * 100; // strictly increasing
  const calls: number[] = [];
  const enc = async (q: number) => { calls.push(q); return new Uint8Array(sizeAt(q)); };
  const r = await searchQuality(enc, 6000);
  assert.equal(r.met, true);
  assert.equal(r.quality, 50);               // 1000 + 5000 = 6000 ≤ 6000; 51 → 6100 too big
  assert.ok(calls.length <= 11);
  const ctl = { aborted: false };
  await assert.rejects(searchQuality(async (q) => { ctl.aborted = true; return new Uint8Array(sizeAt(q)); }, 6000, { signal: ctl }), code('cancelled'));
});

// ── resize ───────────────────────────────────────────────────────────────────────────────
test('computeTargetSize: aspect ratio, fit-in-box, percent, upscale clamp and max dimensions', () => {
  const k = (spec: Parameters<typeof computeTargetSize>[2], mw?: number, mh?: number) => computeTargetSize(1000, 500, spec, mw, mh);
  assert.deepEqual(pick(k({ mode: 'dimensions', width: 500, keepAspect: true, allowUpscale: false })), [500, 250]);
  assert.deepEqual(pick(k({ mode: 'dimensions', height: 100, keepAspect: true, allowUpscale: false })), [200, 100]);
  assert.deepEqual(pick(k({ mode: 'dimensions', width: 300, height: 300, keepAspect: true, allowUpscale: false })), [300, 150]);
  assert.deepEqual(pick(k({ mode: 'dimensions', width: 300, height: 300, keepAspect: false, allowUpscale: false })), [300, 300]);
  assert.deepEqual(pick(k({ mode: 'percent', percent: 25, keepAspect: true, allowUpscale: false })), [250, 125]);
  const up = k({ mode: 'dimensions', width: 2000, keepAspect: true, allowUpscale: false });
  assert.deepEqual(pick(up), [1000, 500]); assert.equal(up.clamped, true);
  const up2 = k({ mode: 'dimensions', width: 2000, keepAspect: true, allowUpscale: true });
  assert.deepEqual(pick(up2), [2000, 1000]); assert.equal(up2.upscaled, true);
  assert.deepEqual(pick(k(undefined, 400, 400)), [400, 200]);
  assert.deepEqual(pick(computeTargetSize(10, 10, { mode: 'dimensions', width: 1, height: 1, keepAspect: false, allowUpscale: false })), [1, 1]);
});
function pick(t: { width: number; height: number }) { return [t.width, t.height]; }

test('resize through the pipeline gives exact dimensions, warns on upscale, never silently enlarges', async () => {
  const src = await toPng(photo(200, 100));
  const down = await run(src, 'p.png', { outputFormat: 'webp', resize: { mode: 'dimensions', width: 100, keepAspect: true, allowUpscale: false } });
  assert.deepEqual([down.width, down.height], [100, 50]);
  assert.deepEqual([down.originalWidth, down.originalHeight], [200, 100]);
  assert.equal((await sharp(Buffer.from(down.bytes)).metadata()).width, 100);
  const up = await run(src, 'p.png', { outputFormat: 'png', resize: { mode: 'dimensions', width: 400, keepAspect: true, allowUpscale: true } });
  assert.deepEqual([up.width, up.height], [400, 200]);
  assert.ok(up.warnings.some((w) => /Enlarging/.test(w)));
  const blocked = await run(src, 'p.png', { outputFormat: 'png', resize: { mode: 'dimensions', width: 400, keepAspect: true, allowUpscale: false } });
  assert.deepEqual([blocked.width, blocked.height], [200, 100]);
  const max = await run(src, 'p.png', { outputFormat: 'png', maxWidth: 50 });
  assert.deepEqual([max.width, max.height], [50, 25]);
});

test('Lanczos resampler preserves flat colour, is close to libvips, and does not bleed colour from transparent pixels', async () => {
  const flat = { width: 40, height: 40, data: new Uint8ClampedArray(40 * 40 * 4).map((_, i) => (i % 4 === 3 ? 255 : 123)) };
  const small = resizeRaw(flat, 13, 17);
  assert.ok(small.data.every((v, i) => (i % 4 === 3 ? v === 255 : Math.abs(v - 123) <= 1)));
  const img = photo(200, 120);
  const mine = resizeRaw(img, 80, 48);
  const ref = await sharp(Buffer.from(img.data.buffer), { raw: { width: 200, height: 120, channels: 4 } }).resize(80, 48, { kernel: 'lanczos3' }).raw().toBuffer();
  let sum = 0; for (let i = 0; i < ref.length; i += 4) for (let c = 0; c < 3; c++) sum += Math.abs(mine.data[i + c]! - ref[i + c]!);
  const mae = sum / (ref.length / 4 * 3);
  assert.ok(mae < 3, `mean abs error vs libvips ${mae.toFixed(2)}`);
  // red opaque pixel next to fully-transparent BLACK: result must stay red where visible
  const edge = { width: 2, height: 1, data: Uint8ClampedArray.from([255, 0, 0, 255, 0, 0, 0, 0]) };
  const e = resizeRaw(edge, 1, 1);
  assert.ok(e.data[0]! >= 250 && e.data[1]! <= 5, `premultiplied resize keeps colour (${[...e.data]})`);
});

test('resize "cover" centre-crops to the exact frame (social presets) and never silently enlarges', async () => {
  const src = await toPng(photo(200, 100));
  const r = await run(src, 'p.png', { outputFormat: 'png', mode: 'lossless', resize: { mode: 'dimensions', width: 50, height: 50, keepAspect: true, allowUpscale: false, fit: 'cover' } });
  assert.deepEqual([r.width, r.height], [50, 50]);
  assert.ok(r.notes.some((n) => /Cropped from the centre/.test(n)));
  // the centre of the source must be what survives: compare with an explicit crop+resize
  const expected = resizeRaw(cropRaw(photo(200, 100), { x: 50, y: 0, width: 100, height: 100 }), 50, 50);
  const got = await nodeBackend.decode(r.bytes, 'png');
  assert.ok(same(got.data, expected.data), 'cover == centre crop then resize');
  // portrait frame from landscape
  const p = await run(src, 'p.png', { outputFormat: 'png', mode: 'lossless', resize: { mode: 'dimensions', width: 40, height: 80, keepAspect: true, allowUpscale: false, fit: 'cover' } });
  assert.deepEqual([p.width, p.height], [40, 80]);
  // target larger than the source and upscaling off → keeps the aspect, clamps size, says so
  const big = await run(src, 'p.png', { outputFormat: 'png', mode: 'lossless', resize: { mode: 'dimensions', width: 1000, height: 1000, keepAspect: true, allowUpscale: false, fit: 'cover' } });
  assert.deepEqual([big.width, big.height], [100, 100]);
  // JPEG lossless fast path must refuse cover (it changes pixels)
  const jpg = await toJpeg(photo(120, 90));
  await assert.rejects(run(jpg, 'a.jpg', { outputFormat: 'jpeg', mode: 'lossless', resize: { mode: 'dimensions', width: 50, height: 50, keepAspect: true, allowUpscale: false, fit: 'cover' } }), code('unsupported-operation'));
});

// ── geometry & edits ─────────────────────────────────────────────────────────────────────
test('rotate / flip / crop are pixel-exact', () => {
  const t = tiny4x2(); // 4×2
  const r90 = rotateRaw(t, 90);
  assert.deepEqual([r90.width, r90.height], [2, 4]);
  assert.deepEqual([...r90.data.slice(0, 4)], [0, 255, 255, 255]);        // top-left of rotated = old bottom-left
  assert.ok(same(rotateRaw(rotateRaw(rotateRaw(rotateRaw(t, 90), 90), 90), 90).data, t.data));
  assert.ok(same(rotateRaw(rotateRaw(t, 180), 180).data, t.data));
  const fh = flipRaw(t, true, false);
  assert.deepEqual([...fh.data.slice(0, 4)], [255, 255, 0, 255]);
  assert.ok(same(flipRaw(flipRaw(t, true, true), true, true).data, t.data));
  const c = cropRaw(t, { x: 1, y: 1, width: 2, height: 1 });
  assert.deepEqual([c.width, c.height], [2, 1]);
  assert.deepEqual([...c.data.slice(0, 4)], [255, 0, 255, 255]);
  const clamped = cropRaw(t, { x: 3, y: 1, width: 10, height: 10 });
  assert.deepEqual([clamped.width, clamped.height], [1, 1]);
});

test('colour edits behave: grayscale, brightness, contrast, saturation, opacity, background', () => {
  const t = tiny4x2();
  const g = adjustColors(t, { grayscale: true });
  for (let i = 0; i < g.data.length; i += 4) assert.ok(g.data[i] === g.data[i + 1] && g.data[i + 1] === g.data[i + 2]);
  const bright = adjustColors(t, { brightness: 50 });
  assert.ok(bright.data[24]! > t.data[24]!);
  assert.ok(same(adjustColors(t, {}).data, t.data));
  const desat = adjustColors(t, { saturation: -100 });
  assert.equal(desat.data[0], desat.data[1]);
  const half = applyEdits(t, { opacity: 50 });
  assert.equal(half.data[3], 128 - 1 + 1 > 0 ? half.data[3] : 0); assert.ok(half.data[3]! >= 127 && half.data[3]! <= 128);
  const flat = applyEdits({ width: 1, height: 1, data: Uint8ClampedArray.from([255, 0, 0, 0]) }, { background: '#0000ff' });
  assert.deepEqual([...flat.data], [0, 0, 255, 255]);
});

test('editor ops through the pipeline: rotate 90 swaps dimensions, crop then resize applies in order', async () => {
  const src = await toPng(photo(100, 60));
  const r = await run(src, 'p.png', { outputFormat: 'png', mode: 'lossless', edits: { rotate: 90 } });
  assert.deepEqual([r.width, r.height], [60, 100]);
  const c = await run(src, 'p.png', { outputFormat: 'png', mode: 'lossless', crop: { x: 10, y: 10, width: 50, height: 40 }, resize: { mode: 'dimensions', width: 25, keepAspect: true, allowUpscale: false } });
  assert.deepEqual([c.width, c.height], [25, 20]);
  assert.deepEqual([c.originalWidth, c.originalHeight], [100, 60]);
});

// ── analysis & smart optimisation ────────────────────────────────────────────────────────
test('smart analysis distinguishes photos, screenshots, and transparent graphics and recommends sensibly', async () => {
  const p = analyzeImage(photo(320, 240));
  const s = analyzeImage(screenshot(320, 240));
  const l = analyzeImage(transparentLogo());
  assert.equal(p.kind, 'photo'); assert.ok(['screenshot', 'graphic'].includes(s.kind)); assert.equal(l.hasAlpha, true);
  const facts = { format: 'png' as const, animated: false, bytes: 1, width: 1, height: 1 };
  assert.equal(recommend(p, facts).format, 'webp');
  assert.equal(recommend(s, facts).format, 'png'); assert.equal(recommend(s, facts).lossless, true);
  assert.equal(recommend(analyzeImage({ ...photo(200, 200) , data: photoWithAlpha() }), facts).format, 'webp');
  const r = recommend(p, facts);
  assert.ok(r.reason.length > 30 && r.alternatives.every((a) => FORMATS[a.format].output));
  // never recommends a format without an encoder
  assert.ok(recommend(p, facts, (f) => f === 'png').alternatives.every((a) => a.format === 'png'));
});
function photoWithAlpha(): Uint8ClampedArray { const d = photo(200, 200).data; for (let i = 3; i < d.length; i += 4) if ((i >> 2) % 7 === 0) d[i] = 0; return d; }

test('smart mode produces a real, verified output and explains the choice', async () => {
  const shot = await run(await toPng(screenshot(300, 200)), 's.png', { outputFormat: 'auto', mode: 'smart' });
  assert.equal(shot.outputFormat, 'png'); assert.equal(shot.lossless, true);
  assert.ok(shot.notes.some((n) => /Smart choice/.test(n)));
  const ph = await run(await toPng(photo(300, 200)), 'p.png', { outputFormat: 'auto', mode: 'smart' });
  assert.equal(ph.outputFormat, 'webp'); assert.equal(ph.lossless, false);
  assert.ok(ph.bytes.length < (await toPng(photo(300, 200))).length);
});

test('formats that cannot be written fall back to a recommended format with a note', async () => {
  const r = await run(await toGif(photo(32, 32)), 'a.gif', { outputFormat: 'same' });
  assert.notEqual(r.outputFormat, 'gif');
  assert.ok(r.notes.some((n) => /cannot be written/.test(n)));
  await assert.rejects(run(await toPng(photo(8, 8)), 'a.png', { outputFormat: 'gif' as never }), code('unsupported-operation'));
});

// ── animation, corrupt & hostile input ───────────────────────────────────────────────────
test('animated GIF input is processed as first frame and the user is warned', async () => {
  const r = await processImage({ kind: 'bytes', bytes: animatedGif(), name: 'anim.gif' }, { ...base, outputFormat: 'png', mode: 'lossless', verify: false },
    { ...nodeBackend, decode: async () => ({ width: 1, height: 1, data: Uint8ClampedArray.from([255, 0, 0, 255]) }) });
  assert.ok(r.warnings.some((w) => /animated/.test(w) && /first frame/.test(w)));
});

test('corrupt, truncated and garbage files fail with clear typed errors, never crash', async () => {
  const good = await toPng(photo(64, 64));
  await assert.rejects(run(good.subarray(0, 60), 't.png'), (e: unknown) => e instanceof ImageError && ['corrupt', 'too-many-pixels', 'unsupported'].includes(e.code));
  const flipped = new Uint8Array(good); for (let i = 40; i < 200; i++) flipped[i] = flipped[i]! ^ 0xff;
  await assert.rejects(run(flipped, 'f.png'), (e: unknown) => e instanceof ImageError && e.code === 'corrupt');
  const jpg = await toJpeg(photo(64, 64));
  await assert.rejects(run(jpg.subarray(0, 30), 't.jpg', { outputFormat: 'png' }), (e: unknown) => e instanceof ImageError);
  await assert.rejects(run(new Uint8Array(500).map((_, i) => i * 7), 'noise.png'), code('unsupported'));
  await assert.rejects(run(new Uint8Array(0), 'empty.png'), code('empty'));
  await assert.rejects(decodeWith(nodeBackend, new Uint8Array([0x42, 0x4d, 1, 2, 3]), 'bmp'), code('corrupt'));
});

test('large image handling: a decompression bomb is rejected before decode; a large legal image works', async () => {
  const bomb = await sharp({ create: { width: 9000, height: 9000, channels: 3, background: '#000' } }).png({ compressionLevel: 9 }).toBuffer();
  let decodeCalled = false;
  await assert.rejects(processImage({ kind: 'bytes', bytes: new Uint8Array(bomb), name: 'bomb.png' }, base,
    { ...nodeBackend, decode: async (...a) => { decodeCalled = true; return nodeBackend.decode(...a); } }), code('too-many-pixels'));
  assert.equal(decodeCalled, false, 'never decoded');
  const big = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: { r: 10, g: 120, b: 200 } } }).jpeg().toBuffer();
  const r = await run(new Uint8Array(big), 'big.jpg', { outputFormat: 'webp', resize: { mode: 'dimensions', width: 600, keepAspect: true, allowUpscale: false } });
  assert.deepEqual([r.width, r.height], [600, 400]);
});

// ── cancellation & progress ──────────────────────────────────────────────────────────────
test('cancelling a job before or during processing throws "cancelled" and reports progress stages in order', async () => {
  const src = await toPng(photo(100, 80));
  const ctl = { aborted: true };
  await assert.rejects(run(src, 'a.png', {}, { signal: ctl }), code('cancelled'));
  const stages: string[] = [];
  const c2 = { aborted: false };
  await assert.rejects(run(src, 'a.png', { outputFormat: 'jpeg' }, { signal: c2, onProgress: (s: string) => { stages.push(s); if (s === 'resize') c2.aborted = true; } }), code('cancelled'));
  assert.deepEqual(stages.slice(0, 4), ['validate', 'decode', 'edit', 'resize']);
  const all: string[] = [];
  await run(src, 'a.png', { outputFormat: 'jpeg' }, { onProgress: (s: string) => all.push(s) });
  assert.deepEqual(all, ['validate', 'decode', 'edit', 'resize', 'encode', 'verify', 'done']);
});

// ── batch processing ─────────────────────────────────────────────────────────────────────
test('batch: respects concurrency and memory budget, supports retry, cancel, and keeps going after failures', async () => {
  let active = 0; let peak = 0; let peakCost = 0; let cost = 0;
  const done: string[] = []; const idle: number[] = [];
  const costs: Record<string, number> = { a: 40, b: 40, c: 40, d: 40, big: 500 };
  let failOnce = true;
  const bp = new BatchProcessor<string, string>({
    concurrency: 3, memoryBudget: 100,
    estimateCost: (id) => costs[id] ?? 10,
    run: async (id, signal) => {
      active++; cost += costs[id] ?? 10; peak = Math.max(peak, active); peakCost = Math.max(peakCost, cost);
      try {
        await new Promise((r) => setTimeout(r, 15));
        if (signal.aborted) throw new ImageError('cancelled', 'x');
        if (id === 'b' && failOnce) { failOnce = false; throw new Error('boom'); }
        done.push(id); return id.toUpperCase();
      } finally { active--; cost -= costs[id] ?? 10; }
    },
    onIdle: () => idle.push(1),
  });
  for (const id of ['a', 'b', 'c', 'd']) bp.enqueue(id, id);
  await new Promise((r) => setTimeout(r, 200));
  assert.ok(peak <= 2, `memory budget (100) with cost 40 allows 2 at once, saw ${peak}`);
  assert.equal(bp.get('b')?.status, 'error');
  assert.deepEqual(['a', 'c', 'd'].map((i) => bp.get(i)?.status), ['done', 'done', 'done'], 'one failure does not stop the batch');
  bp.retry('b'); await new Promise((r) => setTimeout(r, 60));
  assert.equal(bp.get('b')?.status, 'done'); assert.equal(bp.get('b')?.result, 'B');
  // an oversized job still runs (alone) instead of deadlocking
  bp.enqueue('big', 'big'); await new Promise((r) => setTimeout(r, 60));
  assert.equal(bp.get('big')?.status, 'done');
  // cancel queued + running
  for (const id of ['x1', 'x2', 'x3', 'x4']) bp.enqueue(id, id);
  bp.cancelAll(); await new Promise((r) => setTimeout(r, 80));
  assert.ok(['x1', 'x2', 'x3', 'x4'].every((i) => bp.get(i)?.status === 'cancelled'));
  assert.ok(idle.length >= 1);
  assert.ok(peakCost <= 500);
});

test('real batch of mixed images through the pipeline: results are independent, correct and verified', async () => {
  const files: [string, Uint8Array][] = [
    ['one.jpg', await toJpeg(photo(120, 80, 1))], ['two.png', await toPng(transparentLogo(64, 64))],
    ['three.webp', await toWebp(photo(90, 90, 3))], ['broken.png', new Uint8Array(100).fill(7)], ['five.bmp', encodeBmp(tiny4x2())],
  ];
  const bp = new BatchProcessor<[string, Uint8Array], Awaited<ReturnType<typeof run>>>({
    concurrency: 2, memoryBudget: 1e9, estimateCost: ([, b]) => b.length * 8,
    run: ([n, b]) => run(b, n, { outputFormat: 'webp', resize: { mode: 'dimensions', width: 32, keepAspect: true, allowUpscale: false } }),
  });
  files.forEach((f) => bp.enqueue(f[0], f));
  await new Promise((r) => setTimeout(r, 1500));
  const st = Object.fromEntries(files.map(([n]) => [n, bp.get(n)?.status]));
  assert.deepEqual(st, { 'one.jpg': 'done', 'two.png': 'done', 'three.webp': 'done', 'broken.png': 'error', 'five.bmp': 'done' });
  assert.equal(bp.get('one.jpg')!.result!.width, 32);
  assert.equal(bp.get('one.jpg')!.result!.height, 21);
  assert.equal(bp.get('five.bmp')!.result!.width, 4, 'small images are not upscaled');
  assert.ok(bp.get('two.png')!.result!.verified);
});

// ── honesty of the format table ──────────────────────────────────────────────────────────
test('format table never advertises what the engine cannot do', () => {
  for (const f of FORMAT_LIST) {
    if (f.id === 'raw') { assert.equal(f.input, false); assert.equal(f.output, false); }
    if (f.output) assert.ok(['jpeg', 'png', 'webp', 'avif', 'bmp', 'ico'].includes(f.id), `${f.id} claims output`);
  }
  assert.deepEqual(FORMAT_LIST.filter((f) => f.output).map((f) => f.id).sort(), ['avif', 'bmp', 'ico', 'jpeg', 'png', 'webp']);
});
