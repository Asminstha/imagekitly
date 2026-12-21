# Secure deployment checklist (GitHub + Cloudflare Pages)

1. **Repo:** private or public, no secrets needed. `.env` is git-ignored; only `VITE_*` public values exist (`VITE_SITE_URL`, `VITE_CONTACT_EMAIL`, optional `VITE_ALLOW_AI_CRAWLERS=false`). Anything prefixed `VITE_` is public in the bundle; never put a secret there.
2. **GitHub:** enable branch protection on `main`, require the CI workflow, enable Dependabot alerts, secret scanning and 2FA for all maintainers.
3. **Cloudflare Pages:** build `npm run build`, output `dist`, Node 20. Set the two env vars. Do not add `404.html`.
4. **HTTPS:** Cloudflare issues it automatically. Turn on "Always Use HTTPS". Keep HSTS (`_headers`). Only add `preload` to HSTS once you are sure every subdomain is HTTPS.
5. **Verify headers after deploy:** `curl -sI https://YOUR-SITE/ | grep -iE "content-security|strict-transport|x-frame|permissions"`; scan with securityheaders.com and Mozilla Observatory. Check the Network tab: zero requests to other origins during a conversion.
6. **Search:** submit `https://YOUR-SITE/sitemap.xml` to Google Search Console and Bing Webmaster Tools. Check `/robots.txt`, `/llms.txt` and `/.well-known/security.txt` load.
7. **Before enabling ads or analytics:** the CSP must be relaxed for the vendor, and Privacy/Cookie pages and a consent banner must be updated. Until then keep `ADS.enabled=false`.
8. **Routine:** merge Dependabot PRs after CI passes; re-run `npm audit`; renew `security.txt` (it expires about 11 months after each build, so rebuild at least yearly).
