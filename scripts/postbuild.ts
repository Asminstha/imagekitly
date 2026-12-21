/**
 * Post-build step (runs after `vite build`):
 *  - writes a static copy of index.html for every route with correct <title>, description, canonical,
 *    Open Graph / Twitter tags, JSON-LD and a <noscript> summary, so crawlers and link previews work without JS
 *  - writes sitemap.xml and robots.txt
 *
 * Do NOT create dist/404.html: Cloudflare Pages then treats the site as an SPA and serves /index.html for
 * unknown paths (the client router shows the in-app 404 page).
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { ROUTES, type RouteMeta } from '../src/config/routes';
import { SITE } from '../src/config/site';
import { buildStructuredData } from '../src/config/structured';

const dist = resolve(process.argv[2] ?? 'dist');
const siteUrl = (process.env.VITE_SITE_URL ?? '').replace(/\/$/, '');
const abs = (p: string) => (siteUrl ? `${siteUrl}${p}` : p);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jsonLd = (o: unknown) => JSON.stringify(o).replace(/</g, '\\u003c');

const structured = (r: RouteMeta): object[] => buildStructuredData(r, abs);

function render(template: string, r: RouteMeta): string {
  const url = abs(r.path);
  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(r.title)}</title>`);
  html = html.replace(/<meta name="description"[^>]*>/, '');
  const head = [
    `<meta name="description" content="${esc(r.description)}" />`,
    `<meta name="robots" content="${r.indexable === false ? 'noindex, nofollow' : 'index, follow'}" />`,
    siteUrl ? `<link rel="canonical" href="${esc(url)}" />` : '',
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE.name}" />`,
    `<meta property="og:title" content="${esc(r.title)}" />`,
    `<meta property="og:description" content="${esc(r.description)}" />`,
    siteUrl ? `<meta property="og:url" content="${esc(url)}" />` : '',
    siteUrl ? `<meta property="og:image" content="${esc(abs('/og-image.png'))}" />` : '',
    siteUrl ? `<meta name="twitter:image" content="${esc(abs('/og-image.png'))}" />` : '',
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(r.title)}" />`,
    `<meta name="twitter:description" content="${esc(r.description)}" />`,
    ...structured(r).map((o) => `<script type="application/ld+json" data-ik-ld="1">${jsonLd(o)}</script>`),
  ].filter(Boolean).join('\n    ');
  html = html.replace('</head>', `    ${head}\n  </head>`);
  html = html.replace(/<noscript>[\s\S]*?<\/noscript>/, `<noscript><h1>${esc(r.title)}</h1><p>${esc(r.summary)} ImageKitly needs JavaScript and WebAssembly to convert images privately in your browser.</p></noscript>`);
  return html;
}

const templatePath = join(dist, 'index.html');
if (!existsSync(templatePath)) { console.error(`postbuild: ${templatePath} not found. Run "vite build" first.`); process.exit(1); }
const template = readFileSync(templatePath, 'utf8');

for (const r of ROUTES) {
  const file = r.path === '/' ? templatePath : join(dist, r.path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, render(template, r));
}

const today = new Date().toISOString().slice(0, 10);
const indexable = ROUTES.filter((r) => r.indexable !== false);
writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexable.map((r) => `  <url><loc>${esc(abs(r.path))}</loc><lastmod>${today}</lastmod><priority>${r.priority.toFixed(1)}</priority></url>`).join('\n')}\n</urlset>\n`);
// robots.txt: search and AI answer crawlers are welcome by default (public marketing pages only; nothing private exists on the site).
// Set VITE_ALLOW_AI_CRAWLERS=false to ask AI crawlers not to use the site.
const allowAi = (process.env.VITE_ALLOW_AI_CRAWLERS ?? 'true').toLowerCase() !== 'false';
const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Bytespider'];
const robots = [
  'User-agent: *', 'Allow: /', '',
  ...AI_BOTS.flatMap((b) => [`User-agent: ${b}`, allowAi ? 'Allow: /' : 'Disallow: /', '']),
  siteUrl ? `Sitemap: ${siteUrl}/sitemap.xml` : '# Set VITE_SITE_URL at build time to publish an absolute Sitemap line.',
].join('\n') + '\n';
writeFileSync(join(dist, 'robots.txt'), robots);

// llms.txt: a concise, accurate map of the site for AI assistants (llmstxt.org format). Generated from the same route table as the sitemap.
const line = (r: RouteMeta) => `- [${r.title.split(' | ')[0]?.split(' — ')[0] ?? r.path}](${abs(r.path)}): ${r.description}`;
const core = indexable.filter((r) => ['/convert', '/compress', '/resize', '/editor', '/bulk', '/tools'].includes(r.path));
const toolPages = indexable.filter((r) => r.path.startsWith('/tools/'));
const info = indexable.filter((r) => ['/guide', '/pricing', '/about', '/contact', '/privacy'].includes(r.path));
writeFileSync(join(dist, 'llms.txt'), [
  `# ${SITE.name}`, '', `> ${SITE.tagline}. ${SITE.description}`, '',
  'Key facts:',
  '- Free to use, no account, no watermark. A Premium plan is planned but not available.',
  '- Images are processed locally in the browser (WebAssembly and Web Workers) and are not uploaded.',
  '- Can open JPEG, PNG, WebP, AVIF, GIF, BMP, TIFF, SVG, ICO, HEIC, JPEG XL and TGA (animated files: first frame only). Camera RAW is not supported.',
  '- Can save as JPEG, PNG, WebP, AVIF, BMP and ICO.', '',
  '## Tools', ...core.map(line), '', '## Converters and single-purpose tools', ...toolPages.map(line), '', '## Help and policies', ...info.map(line), '',
].join('\n'));

// security.txt (RFC 9116) is only written when a real contact address is configured; no placeholder is published.
const contact = (process.env.VITE_CONTACT_EMAIL ?? '').trim();
if (contact && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
  const exp = new Date(Date.now() + 330 * 86400_000).toISOString();
  mkdirSync(join(dist, '.well-known'), { recursive: true });
  writeFileSync(join(dist, '.well-known', 'security.txt'), `Contact: mailto:${contact}\nExpires: ${exp}\nPreferred-Languages: en\n${siteUrl ? `Canonical: ${siteUrl}/.well-known/security.txt\n` : ''}`);
} else console.warn('postbuild: VITE_CONTACT_EMAIL not set, so no .well-known/security.txt was written.');

if (!siteUrl) console.warn('postbuild: VITE_SITE_URL is not set. Canonical URLs and the sitemap contain relative URLs; set it before deploying.');
console.log(`postbuild: wrote ${ROUTES.length} route pages, sitemap.xml (${indexable.length} URLs) and robots.txt in ${dist}`);
