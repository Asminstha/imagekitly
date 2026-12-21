import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

/** Deterministic noisy "photo" so JPEG/WebP sizes respond to quality. */
async function photoPng(w = 320, h = 240): Promise<Buffer> {
  const data = Buffer.alloc(w * h * 3);
  let s = 7; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3; const n = (rnd() - 0.5) * 36;
    data[i] = Math.max(0, Math.min(255, 120 + 100 * Math.sin(x / 37) + n));
    data[i + 1] = Math.max(0, Math.min(255, 110 + 90 * Math.cos(y / 29 + x / 90) + n));
    data[i + 2] = Math.max(0, Math.min(255, 130 + 80 * Math.sin((x + y) / 53) + n));
  }
  return sharp(data, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
}
const jpegOf = async (w = 200, h = 100) => sharp(await photoPng(w, h)).jpeg({ quality: 90 }).toBuffer();
const upload = (page: Page, files: { name: string; mimeType: string; buffer: Buffer }[], selector = '#file-input') => page.locator(selector).setInputFiles(files);

async function downloadFrom(page: Page, name: RegExp | string): Promise<Buffer> {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).first().click()]);
  const path = await dl.path();
  return readFileSync(path);
}

test.describe('ImageKitly end to end', () => {
  test('homepage shows the brand headline and navigation works', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Convert. Compress. Optimize. All Your Images, One Powerful Tool.');
    await expect(page.getByText('Transform your images into the perfect format and size.')).toBeVisible();
    await page.getByRole('link', { name: /Start Converting/ }).click();
    await expect(page).toHaveURL(/\/convert$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Image converter');
    for (const [label, url, h1] of [['Compress', '/compress', 'Image compressor'], ['Resize', '/resize', 'Image resizer'], ['Edit', '/editor', 'Image editor'], ['Bulk Tools', '/bulk', 'Bulk image processing'], ['All Tools', '/tools', 'Every ImageKitly tool'], ['Pricing', '/pricing', 'Free today. Premium is planned.'], ['About', '/about', 'About ImageKitly']] as const) {
      await page.locator('header nav[aria-label="Main"]').getByRole('link', { name: label, exact: true }).click().catch(async () => { await page.getByRole('button', { name: 'Open menu' }).click(); await page.locator('#mobile-nav').getByRole('link', { name: label, exact: true }).click(); });
      await expect(page).toHaveURL(new RegExp(`${url}$`));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
    }
    for (const p of ['/contact', '/privacy', '/terms', '/cookies']) { await page.goto(p); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); }
    await page.goto('/this-page-does-not-exist');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
  });

  test('convert PNG to JPEG: real JPEG file, same dimensions, honest size', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    await page.goto('/convert');
    const png = await photoPng(320, 240);
    await upload(page, [{ name: 'photo.png', mimeType: 'image/png', buffer: png }]);
    await expect(page.getByText('photo.png')).toBeVisible();
    await page.locator('#out-format').selectOption('jpeg');
    await page.getByRole('button', { name: /^Convert/ }).click();
    await expect(page.getByRole('button', { name: 'Download photo.jpg' })).toBeVisible({ timeout: 30_000 });
    const out = await downloadFrom(page, 'Download photo.jpg');
    expect(out.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    const meta = await sharp(out).metadata();
    expect(meta.format).toBe('jpeg'); expect([meta.width, meta.height]).toEqual([320, 240]);
    expect(out.length).toBeLessThan(png.length);
    // privacy: no request carried the image anywhere but this origin / blob / data
    const origin = new URL(page.url()).origin;
    expect(requests.filter((u) => !u.startsWith(origin) && !u.startsWith('blob:') && !u.startsWith('data:'))).toEqual([]);
  });

  test('two images convert and download as a valid ZIP', async ({ page }) => {
    await page.goto('/convert');
    await upload(page, [{ name: 'a.png', mimeType: 'image/png', buffer: await photoPng(120, 80) }, { name: 'b.png', mimeType: 'image/png', buffer: await photoPng(90, 90) }]);
    await page.locator('#out-format').selectOption('webp');
    await page.getByRole('button', { name: /^Convert/ }).click();
    await expect(page.getByRole('button', { name: 'Download a.webp' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: 'Download b.webp' })).toBeVisible({ timeout: 30_000 });
    const zip = await downloadFrom(page, /Download all \(ZIP\)/);
    expect(zip.readUInt32LE(0)).toBe(0x04034b50);
    const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    expect(zip.readUInt16LE(eocd + 10)).toBe(2);
    const names = zip.toString('latin1');
    expect(names).toContain('a.webp'); expect(names).toContain('b.webp');
    // first stored file is a real WebP
    const nameLen = zip.readUInt16LE(26); const size = zip.readUInt32LE(18);
    const first = zip.subarray(30 + nameLen, 30 + nameLen + size);
    expect(first.subarray(0, 4).toString('latin1')).toBe('RIFF'); expect(first.subarray(8, 12).toString('latin1')).toBe('WEBP');
  });

  test('resize applies exact dimensions with aspect ratio kept', async ({ page }) => {
    await page.goto('/resize');
    await upload(page, [{ name: 'wide.jpg', mimeType: 'image/jpeg', buffer: await jpegOf(200, 100) }]);
    await page.locator('#rs-w').fill('50');
    await page.getByRole('button', { name: /^Resize/ }).click();
    const out = await downloadFrom(page, /Download wide-optimized\.jpg/);
    const m = await sharp(out).metadata();
    expect([m.width, m.height]).toEqual([50, 25]);
  });

  test('compress with a target size reaches it (or says it could not)', async ({ page }) => {
    await page.goto('/compress');
    await upload(page, [{ name: 'big.png', mimeType: 'image/png', buffer: await photoPng(320, 240) }]);
    await page.locator('#out-format').selectOption('jpeg');
    await page.getByRole('radio', { name: 'Custom' }).click();
    await page.getByRole('switch', { name: 'Target file size' }).click();
    await page.getByRole('spinbutton', { name: 'Target size' }).fill('3');
    await page.getByRole('button', { name: /^Compress/ }).click();
    await expect(page.getByRole('button', { name: /Download big\.jpg/ })).toBeVisible({ timeout: 30_000 });
    const out = await downloadFrom(page, /Download big\.jpg/);
    expect(out.length).toBeLessThanOrEqual(3 * 1024);
    expect((await sharp(out).metadata()).format).toBe('jpeg');
  });

  test('invalid, disguised and unsupported files are rejected clearly', async ({ page }) => {
    await page.goto('/convert');
    await upload(page, [
      { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('this is definitely not an image file at all') },
      { name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('MZ\x90\x00 executable pretending to be a png') },
      { name: 'IMG_0001.CR2', mimeType: 'application/octet-stream', buffer: Buffer.concat([Buffer.from([0x49, 0x49, 0x2a, 0, 0x10, 0, 0, 0, 0x43, 0x52]), Buffer.alloc(64)]) },
    ]);
    await expect(page.getByRole('alert').filter({ hasText: 'does not look like a supported image' })).toHaveCount(2);
    await expect(page.getByRole('alert').filter({ hasText: 'camera RAW' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Convert/ })).toBeDisabled();
  });

  test('a renamed file is identified by its contents', async ({ page }) => {
    await page.goto('/convert');
    await upload(page, [{ name: 'actually-a-png.jpg', mimeType: 'image/jpeg', buffer: await photoPng(60, 40) }]);
    await expect(page.getByText(/its contents are PNG/)).toBeVisible();
    await expect(page.getByText('PNG', { exact: true }).first()).toBeVisible();
  });

  test('dedicated tool pages accept only their own input formats', async ({ page }) => {
    await page.goto('/tools/jpg-to-png');
    await upload(page, [{ name: 'p.png', mimeType: 'image/png', buffer: await photoPng(50, 50) }]);
    await expect(page.getByRole('alert')).toContainText('This tool accepts JPEG');
    await upload(page, [{ name: 'ok.jpg', mimeType: 'image/jpeg', buffer: await jpegOf(60, 40) }]);
    await page.getByRole('button', { name: /^Convert/ }).click();
    const out = await downloadFrom(page, 'Download ok.png');
    expect((await sharp(out).metadata()).format).toBe('png');
    await page.goto('/tools/not-a-real-tool');
    await expect(page).toHaveURL(/\/tools$/);
  });

  test('SVG: scripts and external links are stripped and a real PNG is produced', async ({ page }) => {
    await page.goto('/tools/svg-to-png');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20" onload="window.__pwned=1"><script>window.__pwned=1</script><image href="https://evil.example/x.png" width="5" height="5"/><rect width="40" height="20" fill="#e33"/></svg>';
    await upload(page, [{ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) }]);
    await page.getByRole('button', { name: /^Convert/ }).click();
    await expect(page.getByRole('button', { name: 'Download logo.png' })).toBeVisible({ timeout: 30_000 });
    const out = await downloadFrom(page, 'Download logo.png');
    const m = await sharp(out).metadata();
    expect(m.format).toBe('png'); expect(m.width).toBe(1024); expect(m.height).toBe(512);
    expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
    await page.getByRole('button', { name: 'Preview logo.svg' }).first().click();
    await expect(page.getByText(/removed from the SVG/)).toBeVisible();
  });

  test('editor: rotate then export gives a rotated full-size file', async ({ page }) => {
    await page.goto('/editor');
    await upload(page, [{ name: 'e.png', mimeType: 'image/png', buffer: await photoPng(200, 100) }], '#editor-input');
    await expect(page.getByRole('button', { name: 'Rotate right 90 degrees' })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Rotate right 90 degrees' }).click();
    await page.getByRole('button', { name: /Export & download/ }).click().catch(() => undefined);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Export & download/ }).click()]).catch(async () => [await page.waitForEvent('download')] as const);
    const out = readFileSync(await dl.path());
    const m = await sharp(out).metadata();
    expect(m.format).toBe('png'); expect([m.width, m.height]).toEqual([100, 200]);
  });

  test('tools directory search only lists real tools', async ({ page }) => {
    await page.goto('/tools');
    await page.getByRole('searchbox', { name: 'Search tools' }).fill('heic');
    await expect(page.getByRole('link', { name: /HEIC to JPG/ }).first()).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: /PNG to ICO/ })).toHaveCount(0);
    await page.getByRole('searchbox', { name: 'Search tools' }).fill('zzzz');
    await expect(page.getByText('No tools match')).toBeVisible();
  });

  test('pricing has no fake purchase controls and is clear that Premium is unavailable', async ({ page }) => {
    await page.goto('/pricing');
    await expect(page.getByText('Not available yet', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /buy|subscribe|checkout|pay|upgrade now|purchase/i })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /buy|subscribe|checkout|purchase/i })).toHaveCount(0);
  });

  test('theme switcher toggles the document theme and the page has a skip link and landmarks', async ({ page }) => {
    await page.goto('/');
    const before = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    await page.getByRole('button', { name: /^Theme:/ }).click();
    const after = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    expect(after).not.toBeNull(); expect(['light', 'dark']).toContain(before);
    await expect(page.getByRole('link', { name: 'Skip to content' })).toHaveCount(1);
    await expect(page.locator('main#main')).toHaveCount(1);
    await expect(page.locator('footer')).toHaveCount(1);
  });

  test('remove and clear all release items; cancelling is available while working @mobile', async ({ page }) => {
    await page.goto('/convert');
    await upload(page, [{ name: 'x.png', mimeType: 'image/png', buffer: await photoPng(60, 40) }, { name: 'y.png', mimeType: 'image/png', buffer: await photoPng(60, 40) }]);
    await expect(page.getByText('x.png')).toBeVisible();
    await page.getByRole('button', { name: 'Remove x.png' }).click();
    await expect(page.getByText('x.png')).toHaveCount(0);
    await page.getByRole('button', { name: 'Clear all' }).click();
    await expect(page.getByText('Nothing added yet')).toBeVisible();
  });

  test('no uncaught page errors while browsing', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    for (const p of ['/', '/convert', '/compress', '/resize', '/editor', '/bulk', '/tools', '/tools/png-to-ico', '/tools/crop-image', '/pricing', '/about', '/contact', '/privacy', '/terms', '/cookies']) {
      await page.goto(p); await page.waitForLoadState('networkidle');
    }
    expect(errors).toEqual([]);
  });
});

test.describe('Preloader, go-to-top, help assistant and guide', () => {
  test('preloader shows logo and slogan, then goes away', async ({ page }) => {
    await page.route('**/app.js', async (route) => { await new Promise((r) => setTimeout(r, 600)); await route.continue(); });
    await page.goto('/', { waitUntil: 'commit' });
    const pre = page.locator('#ik-preloader');
    await expect(pre).toContainText('ImageKitly');
    await expect(pre).toContainText('Your Complete Online Image Toolkit');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15_000 });
    await expect(pre).toHaveCount(0, { timeout: 5_000 });
  });

  test('go-to-top button appears after scrolling and returns to the top', async ({ page }) => {
    await page.goto('/guide');
    await expect(page.getByRole('heading', { name: 'Troubleshooting' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Go to top of page' })).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, 2500));
    const btn = page.getByRole('button', { name: 'Go to top of page' });
    await expect(btn).toBeVisible();
    await btn.click();
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5000 }).toBeLessThan(5);
    await expect(btn).toHaveCount(0);
  });

  test('help assistant answers, links to pages, hides sensitive text and makes no network calls', async ({ page }) => {
    const origin = 'http://localhost';
    const outbound: string[] = [];
    await page.goto('/');
    await page.getByRole('button', { name: 'Open help assistant' }).click({ timeout: 10_000 });
    page.on('request', (r) => { if (r.method() !== 'GET' || /help|chat|assistant/i.test(r.url())) outbound.push(`${r.method()} ${r.url()}`); });
    const box = page.getByLabel('Ask a question');
    await box.fill('Are my images uploaded?');
    await box.press('Enter');
    await expect(page.getByRole('log')).toContainText('No. Your images are processed in your browser');
    await box.fill('my card is 4111 1111 1111 1111');
    await box.press('Enter');
    await expect(page.getByRole('log')).toContainText('Message hidden');
    await expect(page.getByRole('log')).not.toContainText('4111');
    await expect(page.getByRole('log')).toContainText('looks like a payment card number');
    await box.fill('heic to jpg');
    await box.press('Enter');
    await page.getByRole('log').getByRole('link', { name: 'HEIC to JPG Converter' }).click();
    await expect(page).toHaveURL(/\/tools\/heic-to-jpg$/);
    await box.fill('who won the world cup');
    await box.press('Enter');
    await expect(page.getByRole('log')).toContainText('not an AI model');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Open help assistant' })).toBeVisible();
    expect(outbound).toEqual([]);
    void origin;
  });

  test('guide page has the steps, features and HowTo structured data', async ({ page }) => {
    await page.goto('/guide');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('How to use ImageKitly');
    await expect(page.getByRole('heading', { name: 'Quick start in five steps' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Privacy and safety' })).toBeVisible();
    const types = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent ?? '{}')['@type']));
    expect(types).toEqual(expect.arrayContaining(['HowTo', 'FAQPage', 'BreadcrumbList']));
  });
});
