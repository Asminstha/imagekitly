import assert from 'node:assert/strict';
import test from 'node:test';
import { ROUTES } from '../src/config/routes';
import { SIZE_PRESETS } from '../src/config/presets';
import { PLANS, getEntitlements } from '../src/config/entitlements';
import { TOOLS, toolPath } from '../src/config/tools';
import { FORMATS } from '../src/engine/formats';
import { DEFAULT_SETTINGS, outputFileName, safeStem, targetBytesOf, toProcessOptions } from '../src/utils/settings';

test('every dedicated tool page only promises conversions the engine can really do', () => {
  assert.ok(TOOLS.length >= 16);
  for (const t of TOOLS) {
    for (const f of t.from) assert.ok(FORMATS[f].input, `${t.slug}: ${f} is not a supported input`);
    if (t.to) assert.ok(FORMATS[t.to].output, `${t.slug}: ${t.to} is not a supported output`);
    if (t.kind === 'convert') assert.ok(t.to, `${t.slug} needs a target format`);
    assert.ok(t.sections.length >= 1 && t.faq.length >= 1 && t.metaDescription.length > 60 && t.metaDescription.length <= 200, `${t.slug} content/meta length`);
    for (const r of t.related) assert.ok(TOOLS.some((x) => x.slug === r), `${t.slug}: related ${r} does not exist`);
  }
  assert.equal(new Set(TOOLS.map((t) => t.slug)).size, TOOLS.length, 'unique slugs');
  const required = ['jpg-to-png', 'png-to-jpg', 'jpg-to-webp', 'png-to-webp', 'webp-to-jpg', 'webp-to-png', 'jpg-to-avif', 'png-to-avif', 'avif-to-jpg', 'heic-to-jpg', 'svg-to-png', 'png-to-ico', 'compress-image', 'resize-image', 'crop-image', 'rotate-image'];
  for (const s of required) assert.ok(TOOLS.some((t) => t.slug === s), `missing tool ${s}`);
});

test('route table: unique paths, unique titles, sensible meta lengths, tool pages included', () => {
  const paths = ROUTES.map((r) => r.path);
  assert.equal(new Set(paths).size, paths.length);
  assert.equal(new Set(ROUTES.map((r) => r.title)).size, ROUTES.length, 'titles unique');
  for (const r of ROUTES) {
    assert.ok(r.path.startsWith('/'));
    assert.ok(r.title.length <= 100, `${r.path} title length ${r.title.length}`);
    assert.ok(r.description.length >= 40 && r.description.length <= 200, `${r.path} description length ${r.description.length}`);
  }
  for (const t of TOOLS) assert.ok(paths.includes(toolPath(t)));
  for (const p of ['/', '/convert', '/compress', '/resize', '/editor', '/bulk', '/tools', '/pricing', '/about', '/contact', '/privacy', '/terms', '/cookies']) assert.ok(paths.includes(p), p);
});

test('size presets are sane', () => {
  assert.ok(SIZE_PRESETS.every((p) => p.width > 0 && p.height > 0 && p.width <= 4096 && p.height <= 4096));
  assert.deepEqual([...new Set(SIZE_PRESETS.map((p) => p.group))].sort(), ['Ecommerce', 'Social', 'Thumbnail', 'Website']);
});

test('entitlements: free by default, no feature is silently premium-unlocked', () => {
  const e = getEntitlements();
  assert.equal(e.plan.id, 'free'); assert.equal(e.status, 'none');
  assert.equal(e.can('cloudStorage'), false);
  assert.ok(PLANS.premium.limits.maxFilesPerBatch > PLANS.free.limits.maxFilesPerBatch);
  assert.ok(PLANS.free.limits.maxFilesPerBatch >= 50, 'free plan allows a useful batch size');
});

test('settings → engine options mapping: every control reaches the engine', () => {
  const o = toProcessOptions({
    ...DEFAULT_SETTINGS, outputFormat: 'webp', mode: 'custom', quality: 72.4, targetEnabled: true, targetValue: 1.5, targetUnit: 'MB',
    allowResizeForTarget: true, limitEnabled: true, maxWidth: 1600, maxHeight: 0, resizeMode: 'dimensions', width: 800, height: undefined,
    keepAspect: true, allowUpscale: true, metadata: 'keep', background: '#112233', effort: 7,
  });
  assert.equal(o.outputFormat, 'webp'); assert.equal(o.quality, 72);
  assert.equal(o.targetBytes, 1.5 * 1024 * 1024); assert.equal(o.allowResizeForTarget, true);
  assert.equal(o.maxWidth, 1600); assert.equal(o.maxHeight, undefined);
  assert.deepEqual(o.resize, { mode: 'dimensions', width: 800, height: undefined, keepAspect: true, allowUpscale: true, fit: 'inside' });
  assert.equal(o.metadata, 'keep'); assert.equal(o.background, '#112233'); assert.equal(o.effort, 7);
  // disabled toggles must not leak
  const off = toProcessOptions({ ...DEFAULT_SETTINGS, targetEnabled: false, targetValue: 50, limitEnabled: false, maxWidth: 10, resizeMode: 'none', width: 5 });
  assert.equal(off.targetBytes, undefined); assert.equal(off.maxWidth, undefined); assert.equal(off.resize, undefined);
  // percent + per-item override
  const p = toProcessOptions({ ...DEFAULT_SETTINGS, resizeMode: 'percent', percent: 25 }, { outputFormat: 'png', quality: 10 });
  assert.deepEqual(p.resize, { mode: 'percent', percent: 25, keepAspect: true, allowUpscale: false });
  assert.equal(p.outputFormat, 'png'); assert.equal(p.quality, 10);
  assert.equal(targetBytesOf({ targetEnabled: true, targetValue: 0, targetUnit: 'KB' }), undefined);
  assert.equal(toProcessOptions({ ...DEFAULT_SETTINGS, resizeMode: 'dimensions' }).resize, undefined, 'dimensions mode without values is a no-op');
});

test('output file names are safe and never overwrite the original name', () => {
  assert.equal(outputFileName('photo.jpg', 'webp', false), 'photo.webp');
  assert.equal(outputFileName('photo.jpg', 'jpg', true), 'photo-optimized.jpg');
  for (const hostile of ['../../etc/passwd', '..\\..\\win.ini', '/abs/path.png', '.hidden', 'con:aux.png']) {
    const n = outputFileName(hostile, 'png', false);
    assert.ok(!/[\\/:*?"<>|]/.test(n) && !n.startsWith('.') && n.endsWith('.png'), `unsafe output name for ${hostile}: ${n}`);
  }
  assert.equal(safeStem('a:b*c?d"e<f>g|h\u0000i'), 'a_b_c_d_e_f_g_hi');
  assert.equal(safeStem('...'), 'image');
  assert.equal(safeStem('   '), 'image');
  assert.equal(Array.from(safeStem('x'.repeat(300))).length, 100);
  assert.equal(outputFileName('noext', 'png', false), 'noext.png');
  assert.equal(outputFileName('my.photo.final.png', 'jpg', false), 'my.photo.final.jpg');
});

// ── crop maths ───────────────────────────────────────────────────────────────────────────
import { dragRect, refitToAspect, rectForAspect, roundRect, scaleRect } from '../src/utils/cropMath';

test('crop maths: move stays inside bounds; corner drags respect anchor, bounds, minimum size and aspect', () => {
  const b = { width: 400, height: 300 };
  const r = { x: 100, y: 100, width: 100, height: 100 };
  assert.deepEqual(dragRect(r, 'move', 1000, 1000, b, null), { x: 300, y: 200, width: 100, height: 100 });
  assert.deepEqual(dragRect(r, 'move', -1000, -1000, b, null), { x: 0, y: 0, width: 100, height: 100 });
  // free se-drag: anchor (100,100) stays fixed
  assert.deepEqual(dragRect(r, 'se', 50, 20, b, null), { x: 100, y: 100, width: 150, height: 120 });
  // nw-drag anchors at the se corner (200,200)
  assert.deepEqual(dragRect(r, 'nw', -50, -30, b, null), { x: 50, y: 70, width: 150, height: 130 });
  // cannot leave the image
  const big = dragRect(r, 'se', 9999, 9999, b, null);
  assert.ok(big.x + big.width <= 400 && big.y + big.height <= 300 && big.x === 100 && big.y === 100);
  // dragging past the anchor flips the rectangle instead of producing negative sizes
  const flipped = dragRect(r, 'se', -150, -150, b, null);
  assert.ok(flipped.width >= 16 && flipped.height >= 16 && flipped.x >= 0 && flipped.y >= 0);
  // aspect lock 16:9: exact ratio always, inside bounds, for every corner and many drags
  for (const h of ['nw', 'ne', 'sw', 'se'] as const) {
    for (const [dx, dy] of [[30, 5], [-60, 40], [200, 200], [-300, -300], [5, 90], [0, 0]] as const) {
      const out = dragRect({ x: 120, y: 90, width: 160, height: 90 }, h, dx, dy, b, 16 / 9);
      assert.ok(Math.abs(out.width / out.height - 16 / 9) < 1e-6, `ratio ${h} ${dx},${dy}: ${out.width}/${out.height}`);
      assert.ok(out.x >= -1e-6 && out.y >= -1e-6 && out.x + out.width <= 400 + 1e-6 && out.y + out.height <= 300 + 1e-6, `bounds ${h} ${dx},${dy}: ${JSON.stringify(out)}`);
      assert.ok(out.width >= 15.99 && out.height >= 8.99, 'not collapsed');
    }
  }
});

test('crop maths: aspect helpers', () => {
  const b = { width: 400, height: 300 };
  const sq = rectForAspect(b, 1, 0.8);
  assert.equal(sq.width, sq.height); assert.deepEqual([sq.x, sq.y], [(400 - sq.width) / 2, (300 - sq.height) / 2]);
  const wide = rectForAspect(b, 16 / 9, 1);
  assert.ok(Math.abs(wide.width / wide.height - 16 / 9) < 1e-9 && wide.width <= 400 && wide.height <= 300);
  const tall = rectForAspect(b, 9 / 16, 1);
  assert.ok(tall.height <= 300 && Math.abs(tall.width / tall.height - 9 / 16) < 1e-9);
  const free = rectForAspect(b, null, 0.5);
  assert.deepEqual(free, { x: 100, y: 75, width: 200, height: 150 });
  const re = refitToAspect({ x: 10, y: 10, width: 300, height: 100 }, 1, b);
  assert.ok(Math.abs(re.width - re.height) < 1e-9 && re.x >= 0 && re.y >= 0 && re.x + re.width <= 400 && re.y + re.height <= 300);
  assert.deepEqual(refitToAspect({ x: 1, y: 2, width: 3, height: 4 }, null, b), { x: 1, y: 2, width: 3, height: 4 });
  assert.deepEqual(roundRect(scaleRect({ x: 10.4, y: 20.6, width: 99.5, height: 0.2 }, 2)), { x: 21, y: 41, width: 199, height: 1 });
});
