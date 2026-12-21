import { SITE } from './site';
import { TOOLS, toolPath, type ToolDef } from './tools';
import { FORMATS } from '../engine/formats';
import { QUICK_START, GUIDE_FAQ } from './guide';

/** Route table shared by the app (client-side SEO) and scripts/postbuild.ts (static head tags, sitemap). */
export interface RouteMeta {
  path: string;
  title: string;
  description: string;
  /** Short plain-text summary placed in <noscript> for crawlers and no-JS users. */
  summary: string;
  priority: number;
  indexable?: boolean;
  /** FAQ entries for FAQPage structured data. */
  faq?: { q: string; a: string }[];
  /** Pick a schema.org type. */
  schema?: 'WebApplication' | 'WebPage' | 'AboutPage' | 'ContactPage';
  /** Search/answer-engine keywords (JSON-LD only; the meta keywords tag is ignored by search engines). */
  keywords?: string[];
  /** Feature list for WebApplication structured data. */
  features?: string[];
  /** HowTo structured data for step-by-step answers. */
  howTo?: { name: string; steps: { name: string; text: string }[] };
  /** Mark the h1 / [data-speakable] elements as suitable for voice assistants. */
  speakable?: boolean;
}

export const HOME_KEYWORDS = ['image converter', 'online image converter', 'image compressor', 'compress image online', 'image resizer', 'resize image online', 'jpg to png', 'png to jpg', 'webp converter', 'avif converter', 'heic to jpg', 'svg to png', 'compress image to 100kb', 'private image converter', 'no upload image tools', 'free image editor online', 'bulk image converter'];

function toolHowTo(t: ToolDef): RouteMeta['howTo'] {
  const from = t.from.map((f) => FORMATS[f].label).join('/');
  const to = t.to ? FORMATS[t.to].label : undefined;
  const verb = t.kind === 'convert' ? `convert ${from} to ${to}` : t.kind === 'compress' ? 'compress an image' : t.kind === 'resize' ? 'resize an image' : t.kind === 'crop' ? 'crop an image' : 'rotate an image';
  return {
    name: `How to ${verb} online`,
    steps: [
      { name: 'Add your image', text: `Drag your ${from} file onto the page or choose it from your device. It stays on your device.` },
      { name: 'Check the settings', text: t.kind === 'convert' ? `The output is ${to}. Adjust quality or background colour if you want.` : 'Choose the options you need. The defaults work for most images.' },
      { name: 'Process the image', text: 'Press the action button and wait for the progress bar to finish.' },
      { name: 'Download the result', text: 'Download the file and check the size and preview.' },
    ],
  };
}

export const HOME_FAQ: { q: string; a: string }[] = [
  { q: 'Is ImageKitly free?', a: 'Yes. Converting, compressing, resizing and editing are free, with no account and no watermark. A premium plan with extra workflow features is planned; the core tools will stay free.' },
  { q: 'Are my images uploaded?', a: 'No. All processing happens in your browser with WebAssembly and Web Workers. Your images are not sent to ImageKitly servers.' },
  { q: 'Which formats can I convert?', a: 'You can open JPG, PNG, WebP, AVIF, GIF, BMP, TIFF, SVG, ICO, HEIC/HEIF, JPEG XL and TGA files. You can save as JPG, PNG, WebP, AVIF, BMP or ICO. Camera RAW files are not supported yet.' },
  { q: 'Can I compress to a specific file size?', a: 'You can set a target size in KB or MB for JPG, WebP and AVIF. ImageKitly tries multiple quality levels and reports the best result it achieved. A target cannot be guaranteed without quality loss.' },
  { q: 'Does it work on my phone?', a: 'Yes. The interface is responsive. Very large images may be limited on phones because browsers have strict memory limits; you will see a clear message if a file is too large.' },
  { q: 'What happens to animated GIFs?', a: 'Animated files are detected. Only the first frame is processed and the output is a still image. You are warned when this happens.' },
];

const base = (path: string, title: string, description: string, summary: string, priority: number, extra: Partial<RouteMeta> = {}): RouteMeta =>
  ({ path, title, description, summary, priority, ...extra });

export const ROUTES: RouteMeta[] = [
  base('/', `${SITE.name} — ${SITE.tagline} | Free Online Image Converter & Compressor`,
    'Free online image converter, compressor and resizer. Convert JPG, PNG, WebP, AVIF and HEIC, compress to a target size, resize and edit, all privately in your browser.',
    'ImageKitly converts, compresses, resizes and edits images privately in your browser. No upload, no sign-up.', 1, { faq: HOME_FAQ, schema: 'WebApplication', keywords: HOME_KEYWORDS, speakable: true,
      features: ['Convert JPG, PNG, WebP, AVIF, BMP and ICO', 'Open HEIC, TIFF, SVG, GIF and more', 'Compress to a target file size', 'Resize with social media and ecommerce presets', 'Crop, rotate and adjust images', 'Bulk processing with ZIP download', 'Private: no upload, no account'] }),
  base('/convert', 'Free Online Image Converter — JPG, PNG, WebP, AVIF | ImageKitly',
    'Convert images between JPG, PNG, WebP, AVIF, BMP and ICO. Open HEIC, TIFF, SVG, GIF and more. Batch convert and download a ZIP. Private, in your browser.',
    'Convert images between formats. Drag and drop files, pick an output format and download.', 0.9, { schema: 'WebApplication' }),
  base('/compress', 'Image Compressor Online — Lossless, Lossy & Target Size | ImageKitly',
    'Compress images online with lossless, lossy, smart or custom modes and a target size in KB or MB. See real before and after file sizes. No upload.',
    'Compress images with lossless, lossy, smart and target-size modes.', 0.9, { schema: 'WebApplication' }),
  base('/resize', 'Image Resizer Online — Pixels, Percent & Presets | ImageKitly',
    'Resize images by pixels or percentage with social media, ecommerce and website presets. Keep aspect ratio, resize in bulk, no upload.',
    'Resize images to exact dimensions or presets, in bulk.', 0.9, { schema: 'WebApplication' }),
  base('/editor', 'Online Image Editor — Crop, Rotate, Adjust | ImageKitly',
    'Crop, rotate, flip and adjust brightness, contrast, saturation, blur and sharpness. Undo and redo, then export as JPG, PNG, WebP or AVIF. Private.',
    'Edit a single image: crop, rotate, flip, colour adjustments, background and export.', 0.8, { schema: 'WebApplication' }),
  base('/bulk', 'Bulk Image Converter, Compressor & Resizer | ImageKitly',
    'Process many images at once: convert, compress and resize in batches, retry failures and download everything as one ZIP. Runs in your browser.',
    'Batch convert, compress and resize many images and download a ZIP.', 0.8, { schema: 'WebApplication' }),
  base('/tools', 'All Image Tools — Converters, Compressor, Resizer | ImageKitly',
    'Browse every ImageKitly tool: JPG, PNG, WebP, AVIF, HEIC and SVG converters, plus compressing, resizing, cropping and rotating.',
    'A searchable directory of every ImageKitly image tool.', 0.8, { schema: 'WebPage' }),
  base('/guide', 'How to Use ImageKitly — Guide to Converting, Compressing & Resizing Images',
    'Step-by-step guide to ImageKitly: convert, compress to a target size, resize, crop and edit images, process in bulk, and keep your files private. Tips and troubleshooting.',
    'A complete guide to every ImageKitly feature, with steps, tips, privacy notes and troubleshooting.', 0.85,
    { schema: 'WebPage', faq: GUIDE_FAQ, speakable: true, keywords: ['how to convert images', 'how to compress an image', 'how to resize an image', 'image tools guide', 'private image converter'], howTo: { name: 'How to convert, compress or resize an image with ImageKitly', steps: QUICK_START } }),
  ...TOOLS.map((t) => base(toolPath(t), `${t.title} — Free & Private | ${SITE.name}`, t.metaDescription, t.intro, 0.7, { faq: t.faq, schema: 'WebApplication', keywords: t.keywords, howTo: toolHowTo(t) })),
  base('/pricing', 'Pricing — Free Image Tools, Premium Coming Soon | ImageKitly',
    'ImageKitly is free with no account. See what is included free and what the planned Premium plan will add.',
    'ImageKitly is free. Premium with extra workflow features is planned.', 0.5, { schema: 'WebPage' }),
  base('/about', 'About ImageKitly — Private, In-Browser Image Tools',
    'Why ImageKitly exists: image tools that work privately in your browser, with honest results and no mandatory account.',
    'About ImageKitly and how it works.', 0.4, { schema: 'AboutPage' }),
  base('/contact', 'Contact ImageKitly', 'Get in touch with the ImageKitly team for feedback, bug reports or business enquiries.', 'Contact the ImageKitly team.', 0.3, { schema: 'ContactPage' }),
  base('/privacy', 'Privacy Policy | ImageKitly', 'How ImageKitly handles your images and data: processed locally in your browser and not uploaded.', 'Privacy policy.', 0.2),
  base('/terms', 'Terms of Use | ImageKitly', 'The terms that apply when you use ImageKitly.', 'Terms of use.', 0.2),
  base('/cookies', 'Cookie Policy | ImageKitly', 'What browser storage ImageKitly uses and how to control it.', 'Cookie policy.', 0.2),
];

export const routeMeta = (path: string): RouteMeta | undefined => ROUTES.find((r) => r.path === path);

export const NOT_FOUND_META: RouteMeta = {
  path: '/404', title: `Page not found | ${SITE.name}`, description: 'This page does not exist.', summary: 'Page not found.', priority: 0, indexable: false,
};
