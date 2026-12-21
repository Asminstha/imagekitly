# Known limitations
- Output formats: JPEG, PNG, WebP, AVIF, BMP, ICO only. GIF/TIFF/SVG/HEIC/JXL/TGA are input-only; animation is not preserved.
- Camera RAW is not supported (rejected clearly).
- Default limits: 100 MB and 50 MP per image, reduced adaptively on low-memory devices.
- Target size is best-effort; the UI reports honestly when it was not met.
- Ads, payments and premium are not implemented (by design).
- Contact email is a placeholder until `VITE_CONTACT_EMAIL` is set.
- See docs/TESTING.md for what is unverified.
