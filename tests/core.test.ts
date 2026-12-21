import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { decodeBmp, encodeBmp } from '../src/engine/codecs/bmp';
import { buildIco, decodeIco, parseIco } from '../src/engine/codecs/ico';
import { decodeTga } from '../src/engine/codecs/tga';
import { extractJpegMetadata, injectJpegMetadata, isCompleteJpeg, readExifOrientation, stripJpegMetadata } from '../src/engine/jpegMeta';
import { probe } from '../src/engine/probe';
import { detectFormat } from '../src/engine/sniff';
import { defaultSvgRasterSize, getSvgSize, sanitizeSvg } from '../src/engine/svg';
import { DEFAULT_LIMITS, mimeAgrees, validateBytes } from '../src/engine/validate';
import { buildZip, crc32, uniqueNames } from '../src/engine/zip';
import { ImageError } from '../src/engine/types';
import { animatedGif, jpegWithExif, photo, same, tiny4x2, toAvif, toGif, toJpeg, toPng, toTiff, toWebp, transparentLogo } from './helpers/fixtures';
import { nodeBackend } from './helpers/nodeBackend';

const rejects = async (fn: () => unknown, code: string) => {
  await assert.rejects(async () => { await fn(); }, (e: unknown) => e instanceof ImageError && e.code === code, `expected ImageError(${code})`);
};

// ── signature detection & probing ───────────────────────────────────────────────────────
test('detects formats by content, not by file name', async () => {
  const img = photo(64, 48);
  const cases: [string, Uint8Array][] = [
    ['jpeg', await toJpeg(img)], ['png', await toPng(img)], ['webp', await toWebp(img)],
    ['avif', await toAvif(img)], ['gif', await toGif(img)], ['tiff', await toTiff(img)],
    ['bmp', encodeBmp(img)],
  ];
  for (const [fmt, bytes] of cases) {
    assert.equal(detectFormat(bytes, 'misleading-name.txt').format, fmt, fmt);
  }
  // a PNG renamed .jpg is still a PNG
  assert.equal(detectFormat(await toPng(img), 'photo.jpg').format, 'png');
});

test('probe reads dimensions, alpha and animation without decoding', async () => {
  const img = photo(123, 77);
  const expect = async (bytes: Uint8Array, name: string, w = 123, h = 77) => {
    const p = probe(bytes, name);
    assert.equal(p.width, w, `${name} width`); assert.equal(p.height, h, `${name} height`);
  };
  await expect(await toJpeg(img), 'a.jpg');
  await expect(await toPng(img), 'a.png');
  await expect(await toWebp(img), 'a.webp');
  await expect(await toAvif(img), 'a.avif');
  await expect(await toTiff(img), 'a.tiff');
  await expect(await toGif(img), 'a.gif');
  await expect(encodeBmp(img), 'a.bmp');
  assert.equal(probe(await toPng(transparentLogo()), 'l.png').hasAlpha, true);
  const opaquePng = new Uint8Array(await sharp(Buffer.from(photo(8, 8).data), { raw: { width: 8, height: 8, channels: 4 } }).removeAlpha().png().toBuffer());
  assert.equal(probe(opaquePng, 'p.png').hasAlpha, false);
  assert.equal(probe(animatedGif(), 'x.gif').animated, true);
  assert.equal(probe(await toGif(photo(16, 16)), 'x.gif').animated, false);
});

test('recognises camera RAW and refuses it with a clear message', async () => {
  const fakeCr2 = new Uint8Array(64); fakeCr2.set([0x49, 0x49, 0x2a, 0, 0x10, 0, 0, 0, 0x43, 0x52]);
  assert.equal(detectFormat(fakeCr2, 'IMG_0001.CR2').format, 'raw');
  const tiffLike = await toTiff(photo(16, 16));
  assert.equal(detectFormat(tiffLike, 'DSC_0001.NEF').format, 'raw');
  assert.equal(detectFormat(tiffLike, 'plain.tif').format, 'tiff');
  await assert.rejects(async () => validateBytes(fakeCr2, 'IMG_0001.CR2'), /RAW/);
});

// ── validation & decompression-bomb guard ───────────────────────────────────────────────
test('validation rejects empty, unknown, oversized and pixel-bomb files before decoding', async () => {
  await rejects(() => validateBytes(new Uint8Array(0), 'a.png'), 'empty');
  await rejects(() => validateBytes(new TextEncoder().encode('hello world, not an image at all'), 'a.png'), 'unsupported');
  await rejects(() => validateBytes(new Uint8Array(2048), 'a.png', { ...DEFAULT_LIMITS, maxFileBytes: 1024 }), 'too-large');
  // 10000×10000 flat PNG compresses to a tiny file but would need 400 MB of RGBA
  const bomb = await sharp({ create: { width: 10000, height: 10000, channels: 3, background: '#fff' } }).png({ compressionLevel: 9 }).toBuffer();
  assert.ok(bomb.length < 1_000_000, 'bomb file is small');
  await rejects(() => validateBytes(new Uint8Array(bomb), 'bomb.png'), 'too-many-pixels');
  const ok = validateBytes(await toPng(photo(40, 40)), 'ok.png');
  assert.equal(ok.format, 'png');
});

test('MIME type agreement check', () => {
  assert.equal(mimeAgrees('image/png', 'png'), true);
  assert.equal(mimeAgrees('image/jpg', 'jpeg'), true);
  assert.equal(mimeAgrees('image/png', 'jpeg'), false);
  assert.equal(mimeAgrees('', 'png'), undefined);
  assert.equal(mimeAgrees('application/octet-stream', 'heic'), undefined);
});

// ── SVG sanitiser ───────────────────────────────────────────────────────────────────────
test('SVG sanitiser removes scripts, handlers, external references and entities', () => {
  const evil = `<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY x "boom">]>
  <svg width="100" height="50" onload="alert(1)">
    <script>alert('x')</script>
    <foreignObject><iframe src="https://evil.example"></iframe></foreignObject>
    <rect width="10" height="10" fill="url(https://evil.example/x)" onclick="steal()"/>
    <image href="https://evil.example/track.png"/>
    <a href="javascript:alert(1)"><circle r="5" style="fill:red;background:url(http://evil.example/a.png)"/></a>
    <use href="#ok"/>
    <style>@import url(http://evil.example/a.css); .a{fill:blue}</style>
    <![CDATA[ <script>bad()</script> ]]>
  </svg>`;
  const { svg, removed } = sanitizeSvg(evil);
  for (const bad of ['script', 'foreignObject', 'iframe', 'onload', 'onclick', 'evil.example', 'javascript:', '<!DOCTYPE', '<!ENTITY', 'CDATA', '@import']) {
    assert.ok(!svg.toLowerCase().includes(bad.toLowerCase()), `output still contains ${bad}: ${svg}`);
  }
  assert.ok(svg.includes('xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.includes('<rect'));
  assert.ok(svg.includes('href="#ok"'), 'internal references are kept');
  assert.ok(svg.includes('.a{fill:blue}'));
  assert.ok(removed.length >= 5);
});

test('SVG sanitiser keeps harmless artwork and rejects non-SVG', () => {
  const good = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 12"><defs><linearGradient id="g"><stop offset="0" stop-color="#f00"/></linearGradient></defs><path d="M0 0L24 12" fill="url(#g)"/><text x="1" y="5">Hi &amp; bye</text></svg>';
  const { svg, removed } = sanitizeSvg(good);
  assert.equal(removed.length, 0);
  assert.ok(svg.includes('fill="url(#g)"') && svg.includes('Hi &amp; bye'));
  assert.deepEqual(getSvgSize(svg), { width: 24, height: 12 });
  assert.throws(() => sanitizeSvg('<html><body>nope</body></html>'), (e: unknown) => e instanceof ImageError);
  const r = defaultSvgRasterSize({ width: 24, height: 12 });
  assert.equal(r.width, 1024); assert.equal(r.height, 512);
});

// ── ZIP ─────────────────────────────────────────────────────────────────────────────────
test('crc32 matches the standard check value', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('ZIP archives are valid (verified with Python zipfile) and names are de-duplicated', async () => {
  const names = uniqueNames(['a.png', 'a.png', 'b/c.jpg', 'A.png']);
  assert.deepEqual(names, ['a.png', 'a-1.png', 'b_c.jpg', 'A-2.png']);
  const files = [
    { name: 'one.jpg', data: await toJpeg(photo(32, 32)) },
    { name: 'one.jpg', data: await toPng(photo(16, 16)) },
    { name: 'ünïcode ✓.webp', data: await toWebp(photo(24, 24)) },
  ];
  const zip = buildZip(files, new Date(2026, 0, 15, 10, 30, 0));
  const dir = mkdtempSync(join(tmpdir(), 'ikz-'));
  const path = join(dir, 'test.zip');
  writeFileSync(path, zip);
  const py = spawnSync('python3', ['-c', `
import zipfile, sys, json, zlib
z = zipfile.ZipFile(sys.argv[1])
bad = z.testzip()
out = {"bad": bad, "names": z.namelist(), "sizes": [i.file_size for i in z.infolist()], "crcs": [zlib.crc32(z.read(i)) & 0xffffffff for i in z.infolist()], "dates": [list(i.date_time) for i in z.infolist()]}
print(json.dumps(out))`, path], { encoding: 'utf8' });
  assert.equal(py.status, 0, py.stderr);
  const info = JSON.parse(py.stdout);
  assert.equal(info.bad, null);
  assert.deepEqual(info.names, ['one.jpg', 'one-1.jpg', 'ünïcode ✓.webp']);
  assert.deepEqual(info.sizes, files.map((f) => f.data.length));
  assert.deepEqual(info.crcs, files.map((f) => crc32(f.data)));
  assert.deepEqual(info.dates[0], [2026, 1, 15, 10, 30, 0]);
  assert.throws(() => buildZip([]), (e: unknown) => e instanceof ImageError);
});

// ── custom codecs ───────────────────────────────────────────────────────────────────────
test('BMP round-trips exactly (24-bit opaque, 32-bit with alpha)', () => {
  const opaque = tiny4x2();
  const a = decodeBmp(encodeBmp(opaque));
  assert.equal(a.width, 4); assert.equal(a.height, 2);
  assert.ok(same(a.data, opaque.data));
  const logo = transparentLogo(33, 17);
  const b = decodeBmp(encodeBmp(logo));
  assert.ok(same(b.data, logo.data));
  assert.equal(encodeBmp(opaque)[28], 24); assert.equal(encodeBmp(logo)[28], 32);
});

test('ICO builds PNG entries and decodes back to the largest one', async () => {
  const sizes = [16, 32, 48];
  const entries = [];
  for (const s of sizes) entries.push({ width: s, height: s, png: await toPng(photo(s, s, s)) });
  const ico = buildIco(entries);
  assert.equal(detectFormat(ico, 'a.ico').format, 'ico');
  const parsed = parseIco(ico);
  assert.deepEqual(parsed.map((p) => p.width), sizes);
  assert.ok(parsed.every((p) => p.isPng));
  const raw = await decodeIco(ico, (png) => nodeBackend.decode(png, 'png'));
  assert.equal(raw.width, 48);
  assert.equal(probe(ico, 'a.ico').width, 48);
});

test('ICO with a classic DIB entry (32-bit BGRA + AND mask) decodes', async () => {
  // build a 2×2 DIB manually: header 40, height doubled, 32 bpp, then AND mask
  const w = 2; const h = 2;
  const dib = new Uint8Array(40 + w * h * 4 + 4 * h);
  const dv = new DataView(dib.buffer);
  dv.setUint32(0, 40, true); dv.setInt32(4, w, true); dv.setInt32(8, h * 2, true); dv.setUint16(12, 1, true); dv.setUint16(14, 32, true);
  // bottom row first: (B,G,R,A)
  const px = [[0, 0, 255, 255], [0, 255, 0, 255], [255, 0, 0, 128], [255, 255, 255, 0]];
  px.forEach((p, i) => dib.set(p, 40 + i * 4));
  const ico = new Uint8Array(6 + 16 + dib.length);
  const idv = new DataView(ico.buffer);
  idv.setUint16(2, 1, true); idv.setUint16(4, 1, true);
  ico[6] = w; ico[7] = h; idv.setUint16(10, 1, true); idv.setUint16(12, 32, true); idv.setUint32(14, dib.length, true); idv.setUint32(18, 22, true);
  ico.set(dib, 22);
  const raw = await decodeIco(ico, () => { throw new Error('should not need PNG'); });
  assert.equal(raw.width, 2);
  // bottom-up: first stored row is the BOTTOM row
  assert.deepEqual([...raw.data.slice(8, 12)], [255, 0, 0, 255]);   // row 1 (bottom), x0 = red
  assert.deepEqual([...raw.data.slice(0, 4)], [0, 0, 255, 128]);     // row 0 (top), x0 = blue @ alpha 128
});

test('TGA decodes uncompressed and RLE truecolour with correct orientation', () => {
  // 2×2, 24-bit, bottom-left origin: rows stored bottom-first
  const head = (type: number) => [0, 0, type, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 2, 0, 24, 0];
  const bottom = [255, 0, 0, 0, 255, 0];  // BGR: blue, green
  const top = [0, 0, 255, 255, 255, 255]; // red, white
  const raw = decodeTga(Uint8Array.from([...head(2), ...bottom, ...top]));
  assert.deepEqual([...raw.data.slice(0, 4)], [255, 0, 0, 255]);   // top-left red
  assert.deepEqual([...raw.data.slice(8, 12)], [0, 0, 255, 255]);  // bottom-left blue
  // RLE: one raw packet of 2 px (bottom row) + one run packet of 2 px (top row, all red)
  const rle = Uint8Array.from([...head(10), 0x01, ...bottom, 0x81, 0, 0, 255]);
  const r2 = decodeTga(rle);
  assert.deepEqual([...r2.data.slice(0, 8)], [255, 0, 0, 255, 255, 0, 0, 255]);
  assert.deepEqual([...r2.data.slice(8, 12)], [0, 0, 255, 255]);
  assert.equal(detectFormat(Uint8Array.from([...head(2), ...bottom, ...top]), 'x.tga').format, 'tga');
  assert.throws(() => decodeTga(Uint8Array.from([...head(2), 1, 2, 3])), (e: unknown) => e instanceof ImageError);
});

// ── JPEG metadata ───────────────────────────────────────────────────────────────────────
test('JPEG metadata: strip removes EXIF/GPS losslessly but keeps orientation; extract/inject round-trips', async () => {
  const original = await jpegWithExif(photo(96, 64), 6);
  assert.equal(readExifOrientation(original), 6);
  assert.ok(Buffer.from(original).includes('Test Photographer'));

  const stripped = stripJpegMetadata(original);
  assert.ok(isCompleteJpeg(stripped));
  assert.ok(!Buffer.from(stripped).includes('Test Photographer'), 'copyright string removed');
  assert.ok(!Buffer.from(stripped).includes('GPS'), 'no GPS');
  assert.equal(readExifOrientation(stripped), 6, 'orientation flag kept so the picture does not turn sideways');
  assert.ok(stripped.length < original.length);

  // pixel data is untouched: decoded pixels identical (sharp applies the same orientation to both)
  const a = await nodeBackend.decode(original, 'jpeg');
  const b = await nodeBackend.decode(stripped, 'jpeg');
  assert.equal(a.width, b.width);
  assert.ok(same(a.data, b.data));

  const segs = extractJpegMetadata(original);
  assert.ok(segs.length >= 1);
  const plain = await toJpeg(photo(96, 64));
  const injected = injectJpegMetadata(plain, segs);
  assert.ok(isCompleteJpeg(injected));
  assert.equal(readExifOrientation(injected), 1, 'orientation reset because pixels are already upright');
  assert.ok(Buffer.from(injected).includes('Test Photographer'));
  const meta = await sharp(Buffer.from(injected)).metadata();
  assert.equal(meta.width, 96);
});

test('JPEG without EXIF orientation is stripped without adding anything', async () => {
  const plain = await toJpeg(photo(40, 40));
  const s = stripJpegMetadata(plain);
  assert.ok(isCompleteJpeg(s));
  assert.ok(s.length <= plain.length);
  assert.equal(readExifOrientation(s), 1);
  assert.equal(isCompleteJpeg(plain.subarray(0, plain.length - 40)), false, 'truncated JPEG detected');
});
