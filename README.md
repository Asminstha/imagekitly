# ImageKitly — Your Complete Online Image Toolkit

Privacy-first image converter, compressor, resizer and editor. Everything runs **in your browser** (Web Workers + WebAssembly codecs). Images are never uploaded. No server, database, account or paid service is required.

## Quick start
```bash
npm install
cp .env.example .env     # set VITE_SITE_URL and VITE_CONTACT_EMAIL
npm run dev              # http://localhost:5173
npm run build            # typecheck + vite build + per-route SEO pages + sitemap
npm run preview          # serve dist/
npm test                 # engine/unit tests (tsx --test)
npx playwright install chromium && npm run build && npm run test:e2e
```

## Extras
- **Preloader** (logo + slogan): static HTML/CSS in `index.html` + `public/preloader.{css,js}`; removed by `src/utils/preloader.ts` once the app renders (8 s failsafe, respects reduced motion, hidden without JS).
- **Go-to-top** button: `src/components/GoToTop.tsx`.
- **Help assistant**: `src/assistant/*` + `src/components/Assistant.tsx`. A local rule-based guide (not an AI model): no network, no storage, plain-text rendering, 300-char limit, sensitive-data filter. Edit answers in `src/assistant/knowledge.ts`.
- **Guide page** `/guide` (content in `src/config/guide.ts`) with HowTo/FAQ structured data.
- **SEO / answer-engine / generative-engine optimisation:** per-route static HTML head, canonical, Open Graph + Twitter large image, JSON-LD (Organization, WebSite, WebApplication, HowTo, FAQPage, BreadcrumbList, speakable), `sitemap.xml`, `robots.txt` (AI crawlers allowed; `VITE_ALLOW_AI_CRAWLERS=false` to disallow), `llms.txt`, keyword-targeted titles and descriptions.
- **Security:** see `SECURITY.md` and `docs/DEPLOY_SECURELY.md`; CI in `.github/workflows/ci.yml`; Dependabot.

## Structure
- `src/engine/` – DOM-free engine (validation, sniffing, codecs, resize, filters, target-size search, batch scheduler, pipeline). `formats.ts` is the single source of truth for supported formats.
- `src/workers/` – engine worker + pool. `src/app`, `pages`, `components`, `hooks`, `config` – the React UI.
- `scripts/postbuild.ts` – per-route HTML with SEO tags/JSON-LD, `sitemap.xml`, `robots.txt`.
- `public/_headers` (strict CSP), `public/_redirects` (SPA fallback).

## Formats (see About page → format matrix, generated from `formats.ts`)
- **Input:** JPEG, PNG, WebP, AVIF, GIF*, BMP, TIFF*, SVG*, ICO, HEIC*, JXL*, TGA
- **Output:** JPEG, PNG, WebP, AVIF, BMP, ICO
- \* input only; animated inputs use the first frame and the user is warned. Camera RAW is recognised and rejected with a clear message.
- Transparency is never dropped silently when converting to JPEG/BMP: it is flattened onto a chosen background and a warning is shown. Metadata is stripped or kept as the user chooses and reported.

## Deploy (GitHub + Cloudflare Pages, free)
1. `git init && git add . && git commit -m "ImageKitly" && git remote add origin <your repo> && git push -u origin main`
2. Cloudflare dashboard → Workers & Pages → Create → Pages → connect the repo.
3. Build command `npm run build`, output directory `dist`, Node 20+.
4. Environment variables: `VITE_SITE_URL` (your final URL, no trailing slash), `VITE_CONTACT_EMAIL`.
5. Do **not** add a `404.html` (Cloudflare would stop treating the site as an SPA). `_redirects` and `_headers` are picked up automatically.
6. Buying a custom domain is optional and up to you; the `*.pages.dev` URL works.

## Ads and payments
Ads are **disabled** (`ADS.enabled=false`; `AdSlot` renders nothing). Enabling a network requires loosening the CSP in `public/_headers` and a privacy/cookie-page update. Premium is a seam only (`src/config/entitlements.ts`); there is no checkout and the Pricing page says so.

## Licences to review before launch
`libheif-js` (LGPL-3.0), `@jsquash/*` wrap MozJPEG, libwebp, libavif, OxiPNG, libjxl (BSD/Apache/MIT-style). Verify with `npm run audit` / your own licence review. Legal pages are templates: have the owner review them and replace the placeholder contact email.

## Roadmap
JXL/TIFF/GIF output, animated output, camera RAW (LibRaw WASM), PWA/offline, real premium + payments, API.
