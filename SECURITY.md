# Security policy

## Reporting a vulnerability
Please email the address in `/.well-known/security.txt` (set by `VITE_CONTACT_EMAIL` at build time). Do not attach private images. We aim to acknowledge reports within a few working days.

## Design summary
- **No server-side processing of user data.** Images are decoded, processed and encoded in the browser (Web Workers, WebAssembly). The site has no API, database, accounts or secrets.
- **Strict CSP** (`public/_headers`): scripts only from the same origin (plus `wasm-unsafe-eval` for codecs), no third-party scripts, fonts, frames or connections, `frame-ancestors 'none'`, `object-src 'none'`.
- **Input hardening:** signature sniffing (extension and MIME are not trusted), size and pixel limits, decompression-bomb guard, SVG allow-list sanitiser (no scripts, event handlers or external references), re-decode verification of lossless output.
- **Help assistant:** rule-based and local. No network calls, no storage, plain-text rendering only, input length limit, and a sensitive-data filter that discards messages that look like card numbers, emails, phone numbers, passwords or API keys.
- **Headers:** HSTS, nosniff, X-Frame-Options, COOP/CORP, restrictive Permissions-Policy, Referrer-Policy.
- **Supply chain:** few runtime dependencies, Dependabot, `npm audit` in CI. Review licences (notably LGPL `libheif-js`) before launch.

## Known limits
- `style-src 'unsafe-inline'` is used because React/Framer Motion set inline styles.
- The sensitive-data filter is heuristic; it can miss or over-match.
- Not independently penetration-tested. Verify with your own review and a header scanner after deploying.
