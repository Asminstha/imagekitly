# Testing report

| Suite | Command | Result (this build environment) |
|---|---|---|
| Engine strict typecheck | `tsc -p tsconfig.engine.json` | clean |
| Unit/integration (60 tests) | `npm test` | 60/60 pass (sharp reference backend; includes assistant, sensitive-data filter, structured data) |
| App typecheck with stand-in third-party typings | `tsc -p tsconfig.shimcheck.json` | clean |
| E2E in real Chromium (19 tests) | `npm run test:e2e` | 19/19 pass against a bundle built with esbuild and stand-in router/motion/icon shims |

## What the e2e covers
Preloader (logo, slogan, removal); go-to-top; help assistant (answers, links, sensitive text hidden, no outbound requests); guide page and its JSON-LD. Plus:
Headline text; navigation of all pages; 404; PNG→JPEG (magic bytes, dimensions, smaller size, no third-party requests); multi-file ZIP validity; exact resize; target-size compression ≤ target; rejection of text, fake PNG and RAW; content-based detection of renamed files; per-tool input restriction; SVG sanitising (script not executed, real PNG); editor rotate+export; tool search; pricing has no purchase controls; theme/landmarks; remove/clear; no uncaught errors.

## NOT verified in this environment (no network)
- Real `npm install`, `vite build`, real React/Router/Framer/Lucide typings.
- WASM codecs (MozJPEG, libwebp, libavif, OxiPNG, libheif, libjxl, UTIF): never executed. Browser tests used native canvas fallbacks; AVIF/HEIC/JXL/TIFF browser paths are untested.
- Tailwind output / visual design / responsive layout / dark mode appearance.
- Firefox, Safari, Edge; real mobile devices.
- GitHub push, Cloudflare deployment, live site.
Run `npm install && npm run build && npm test && npm run test:e2e` locally first and fix anything that surfaces.
