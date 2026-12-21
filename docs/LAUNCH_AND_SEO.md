# Launch and SEO plan (all free)

## 0. Do this first, on your own computer (required)
```bash
npm install
cp .env.example .env        # fill VITE_SITE_URL later, once you know the final address
npm run build && npm test && npx playwright install chromium && npm run test:e2e
npm run preview             # click through every page and convert a few real images yourself
```
Fix anything that fails. The sandbox could not run the real build or the WebAssembly codecs, so this step is the real test. Do not announce the site before it passes.

## 1. Free hosting: Cloudflare Pages
1. Create a free GitHub account (turn on 2FA) and a new repository. Push the project:
   `git init && git add . && git commit -m "ImageKitly" && git branch -M main && git remote add origin https://github.com/YOU/imagekitly.git && git push -u origin main`
   (`.env` is git-ignored. No secrets exist in this project.)
2. Create a free Cloudflare account (turn on 2FA). Workers & Pages -> Create -> Pages -> Connect to Git -> pick the repo.
3. Framework preset: none. Build command `npm run build`. Output directory `dist`. Set environment variable `NODE_VERSION=20`.
4. Add variables `VITE_SITE_URL` (for example `https://imagekitly.pages.dev`, no trailing slash) and `VITE_CONTACT_EMAIL` (an address you really read). Deploy.
5. Your free address is `https://<project-name>.pages.dev` with HTTPS included. Pick a project name close to `imagekitly`; if taken, use `imagekitly-app` or similar.
6. After the first deploy, check headers: `curl -sI https://YOUR-SITE/ | grep -i -E "content-security|strict-transport|x-frame"`; then scan at securityheaders.com. Open DevTools -> Network and convert an image: there must be no requests to other sites.
7. Do not add a `404.html`.

## 2. Domain name
- **Free and safe:** the `*.pages.dev` address above (HTTPS, no registration, works with all SEO steps). Alternatives of the same kind: `*.github.io` (GitHub Pages), `*.netlify.app`.
- **Free custom names:** a few free subdomain programs exist (for example `eu.org` for individuals, `is-a.dev` for developer sites, `js.org` for open-source JavaScript projects). They have approval rules and can take weeks or be refused; read each program's current rules first. Avoid "free .com/.tk-style" offers: free TLDs have been abused, are often blocked by email and security filters, and can be taken away.
- **Real own domain:** costs money (a .com is roughly 10 USD per year at a registrar that sells at cost, such as Cloudflare Registrar). Nothing is bought on your behalf here. When you buy one: Pages project -> Custom domains -> add it, then change `VITE_SITE_URL` and redeploy, so canonical URLs, sitemap and structured data use it.
- Changing address later costs rankings, so pick the final one before you promote the site.

## 3. On-page SEO already built
Unique title, description, canonical and Open Graph per page; JSON-LD; sitemap; robots; llms.txt; one h1 per page; answer-first intros and FAQs; internal links between related tools; fast static HTML per route.
Still needed from you: real content depth over time (more guides), your real contact email, and the final domain in `VITE_SITE_URL`.

## 4. Keywords (targets, not guaranteed rankings; check volume and competition in Google Search Console and free tools before investing)
Main: image converter, online image converter, image compressor, compress image online, image resizer, resize image online, free image editor online.
Conversion pairs (one page each, already built): jpg to png, png to jpg, jpg to webp, png to webp, webp to jpg, webp to png, jpg to avif, png to avif, avif to jpg, heic to jpg, svg to png, png to ico.
Long-tail / question style (good for guide pages and answer engines): compress image to 100kb, compress image to 200kb, reduce image size without losing quality, convert heic to jpg without uploading, convert images without uploading, private image converter no upload, bulk image converter zip, how to make a favicon from png, resize image for instagram / youtube thumbnail, remove exif gps from photo, which image format is best for websites.
Similar sites to study (for ideas, never copy): Squoosh, TinyPNG, iLoveIMG, Convertio, CloudConvert, ezgif. Your angle: free, no upload, no account, no watermark.
Ideas for next pages: "compress image to 100kb", "compress image to 200kb", "heic vs jpg", "webp vs png vs jpg", "how to remove photo location data". Add each as a real tool preset or guide section, never as thin duplicate pages.

## 5. Off-page SEO (cannot be automated, no shortcuts, no paid link schemes)
1. Google Search Console: add your site, verify (DNS or an HTML tag), submit `/sitemap.xml`. Do the same in Bing Webmaster Tools.
2. Google Business Profile is not relevant (no physical business).
3. Launch posts written honestly: Product Hunt, Hacker News "Show HN", Reddit communities that allow self-promotion (read each rule; r/webdev, r/SideProject), Dev.to or Hashnode article about "how I built a private in-browser image converter", Indie Hackers.
4. Directories: AlternativeTo, Product Hunt, SaaSHub, "free tools" lists. Free listings only.
5. Make the repository public with a clear README and licence so developers can link and star it (check dependency licences first).
6. Earn links with useful, linkable assets: a format comparison guide, a "WebP vs JPG file size test" using your own measured numbers, a free favicon guide.
7. Answer questions on Stack Overflow / Reddit / Quora when genuinely helpful and link only where relevant.
8. Avoid: buying links, link farms, fake reviews, spammy comments. These get sites penalised.
9. Track: Search Console (queries, pages, indexing), and optional privacy-friendly analytics only if you update the privacy and cookie pages first.
Expect weeks to months before meaningful traffic.

## 6. Ongoing safety
Keep GitHub and Cloudflare 2FA on; merge Dependabot PRs after CI passes; re-run `npm audit`; rebuild at least yearly so `security.txt` does not expire; review the Privacy, Terms and Cookies pages with a legal professional before promoting the site, especially before enabling ads.
