import type { FormatId } from '../engine/types';

export interface ToolFaq { q: string; a: string }

export interface ToolDef {
  slug: string;
  kind: 'convert' | 'compress' | 'resize' | 'crop' | 'rotate';
  /** Accepted input formats (all must be supported inputs). */
  from: FormatId[];
  /** Fixed output format for conversion tools (must be a supported output). */
  to?: FormatId;
  title: string;
  h1: string;
  metaDescription: string;
  intro: string;
  keywords: string[];
  sections: { heading: string; body: string }[];
  faq: ToolFaq[];
  related: string[];
}

const privacyFaq: ToolFaq = {
  q: 'Are my images uploaded to a server?',
  a: 'No. ImageKitly decodes, converts and encodes your files inside your browser, using Web Workers and WebAssembly. The image data is never sent to ImageKitly or anyone else. Closing the tab discards everything.',
};

export const TOOLS: ToolDef[] = [
  {
    slug: 'jpg-to-png', kind: 'convert', from: ['jpeg'], to: 'png',
    title: 'JPG to PNG Converter', h1: 'Convert JPG to PNG online',
    metaDescription: 'Convert JPG and JPEG images to PNG for free, in your browser. No upload, no sign-up. Batch convert and download as a ZIP.',
    intro: 'Turn JPG photos into lossless PNG files without sending them anywhere.',
    keywords: ['jpg to png', 'jpeg to png converter', 'convert jpg to png online'],
    sections: [
      { heading: 'What happens when you convert JPG to PNG', body: 'PNG stores every pixel exactly as decoded, so the conversion itself adds no further quality loss. Be aware that it cannot undo the loss already baked into the JPEG, and the PNG will usually be several times larger than the JPG.' },
      { heading: 'When PNG is the right choice', body: 'Choose PNG when you will keep editing the image, need a lossless master copy, or want to place the picture on a transparent background later. For photographs you only need to publish, WebP or AVIF are normally far smaller.' },
    ],
    faq: [
      { q: 'Will converting JPG to PNG make my image sharper?', a: 'No. It preserves what the JPG already contains. It cannot restore detail that JPEG compression removed.' },
      { q: 'Why is my PNG bigger than the JPG?', a: 'PNG is lossless and does not use the photographic compression JPEG relies on. Use WebP or AVIF if file size matters more than lossless storage.' },
      privacyFaq,
    ],
    related: ['png-to-jpg', 'jpg-to-webp', 'compress-image'],
  },
  {
    slug: 'png-to-jpg', kind: 'convert', from: ['png'], to: 'jpeg',
    title: 'PNG to JPG Converter', h1: 'Convert PNG to JPG online',
    metaDescription: 'Convert PNG images to smaller JPG files for free. Choose quality and a background colour for transparent areas. Runs privately in your browser.',
    intro: 'Make PNG images much smaller by saving them as high-quality JPG.',
    keywords: ['png to jpg', 'png to jpeg converter', 'convert png to jpg'],
    sections: [
      { heading: 'Transparency and JPG', body: 'JPG cannot store transparency. ImageKitly flattens transparent areas onto a background colour of your choice (white by default) and tells you when it did so.' },
      { heading: 'Choosing a quality', body: 'A quality of 80–90 is visually very close to the original for most photographs. Lower values make smaller files but can show blocky artefacts around sharp edges and text.' },
    ],
    faq: [
      { q: 'What happens to transparent areas?', a: 'They are filled with the background colour you pick, because JPG has no alpha channel.' },
      { q: 'Is PNG to JPG lossless?', a: 'No. JPG is a lossy format. Use a higher quality setting to keep the difference invisible, or stay with PNG or lossless WebP for exact pixels.' },
      privacyFaq,
    ],
    related: ['jpg-to-png', 'png-to-webp', 'compress-image'],
  },
  {
    slug: 'jpg-to-webp', kind: 'convert', from: ['jpeg'], to: 'webp',
    title: 'JPG to WebP Converter', h1: 'Convert JPG to WebP online',
    metaDescription: 'Convert JPG to WebP to cut file size for faster websites. Free, private, in-browser conversion with quality control and batch ZIP download.',
    intro: 'WebP files are typically noticeably smaller than JPG at similar visual quality.',
    keywords: ['jpg to webp', 'jpeg to webp converter', 'convert jpg to webp'],
    sections: [
      { heading: 'Why switch to WebP', body: 'WebP is supported by all current browsers and usually reaches a similar look to JPEG at a smaller size, which helps page speed. Results vary by picture, so ImageKitly shows the real before and after size.' },
      { heading: 'Compatibility', body: 'Some older desktop software and email clients cannot open WebP. If you need a file to work everywhere, keep a JPG copy.' },
    ],
    faq: [
      { q: 'Is WebP always smaller than JPG?', a: 'Usually, but not always. The result panel shows the exact sizes, and warns you if the WebP came out larger.' },
      { q: 'Can I convert many JPG files at once?', a: 'Yes. Add as many images as you like and download them together as a ZIP.' },
      privacyFaq,
    ],
    related: ['png-to-webp', 'webp-to-jpg', 'jpg-to-avif'],
  },
  {
    slug: 'png-to-webp', kind: 'convert', from: ['png'], to: 'webp',
    title: 'PNG to WebP Converter', h1: 'Convert PNG to WebP online',
    metaDescription: 'Convert PNG to WebP and keep transparency. Choose lossless or lossy WebP, see the real size saving, and download privately from your browser.',
    intro: 'Shrink PNG graphics and screenshots while keeping transparency.',
    keywords: ['png to webp', 'convert png to webp', 'png to webp converter'],
    sections: [
      { heading: 'Lossless or lossy', body: 'Pick Lossless to keep every pixel exactly (often smaller than PNG for graphics and screenshots) or Lossy for much smaller files from photographic PNGs. Transparency is preserved either way.' },
      { heading: 'Best for', body: 'Website images, app assets and product photos with transparent backgrounds.' },
    ],
    faq: [
      { q: 'Does WebP keep transparency?', a: 'Yes. WebP supports a full alpha channel in both lossy and lossless modes.' },
      { q: 'Which mode should I choose?', a: 'Lossless for logos, UI and screenshots; Lossy (quality 75–85) for photographs.' },
      privacyFaq,
    ],
    related: ['jpg-to-webp', 'webp-to-png', 'png-to-avif'],
  },
  {
    slug: 'webp-to-jpg', kind: 'convert', from: ['webp'], to: 'jpeg',
    title: 'WebP to JPG Converter', h1: 'Convert WebP to JPG online',
    metaDescription: 'Convert WebP images to JPG so they open in any app. Free, private, runs in your browser with quality and background colour options.',
    intro: 'Save WebP images as widely compatible JPG files.',
    keywords: ['webp to jpg', 'webp to jpeg', 'convert webp to jpg'],
    sections: [
      { heading: 'Why convert WebP to JPG', body: 'Some editors, printers, forms and older apps still reject WebP. JPG opens virtually everywhere.' },
      { heading: 'Transparent WebP', body: 'If your WebP has transparency it will be flattened onto the background colour you choose, since JPG cannot store it. Use PNG instead to keep transparency.' },
    ],
    faq: [
      { q: 'Will I lose quality?', a: 'JPG is lossy, so a small amount of re-compression is unavoidable. A quality of 90 or above keeps the difference very hard to see.' },
      { q: 'What about animated WebP?', a: 'Only the first frame is converted and you are told about it.' },
      privacyFaq,
    ],
    related: ['webp-to-png', 'jpg-to-webp', 'compress-image'],
  },
  {
    slug: 'webp-to-png', kind: 'convert', from: ['webp'], to: 'png',
    title: 'WebP to PNG Converter', h1: 'Convert WebP to PNG online',
    metaDescription: 'Convert WebP to PNG and keep transparency. Free, private, no upload: everything runs in your browser.',
    intro: 'Open WebP images anywhere by saving them as lossless PNG.',
    keywords: ['webp to png', 'convert webp to png', 'webp to png converter'],
    sections: [
      { heading: 'Transparency is kept', body: 'PNG supports transparency, so cut-out images and logos stay transparent.' },
      { heading: 'File size', body: 'PNG is lossless, so the file is often larger than the WebP it came from. That is normal.' },
    ],
    faq: [
      { q: 'Is the conversion lossless?', a: 'Converting to PNG does not lose further quality. If the WebP itself was lossy, its existing loss remains.' },
      privacyFaq,
    ],
    related: ['webp-to-jpg', 'png-to-webp', 'png-to-ico'],
  },
  {
    slug: 'jpg-to-avif', kind: 'convert', from: ['jpeg'], to: 'avif',
    title: 'JPG to AVIF Converter', h1: 'Convert JPG to AVIF online',
    metaDescription: 'Convert JPG to AVIF for very small image files. Private in-browser conversion with quality control. AVIF encoding is slower than other formats.',
    intro: 'AVIF can produce some of the smallest files for photographs.',
    keywords: ['jpg to avif', 'convert jpg to avif', 'jpeg to avif converter'],
    sections: [
      { heading: 'What to expect', body: 'AVIF often beats both JPEG and WebP on size at the same visual quality, but encoding is CPU-intensive: large photos can take several seconds each on a phone.' },
      { heading: 'Compatibility', body: 'AVIF displays in current Chrome, Edge, Firefox and Safari 16+. Keep a JPG or WebP fallback for older software.' },
    ],
    faq: [
      { q: 'Why is AVIF slow?', a: 'It uses a very thorough compression algorithm. ImageKitly runs it in a background worker so the page stays responsive.' },
      { q: 'Which quality should I use?', a: 'Around 50–65 is usually a good balance for photographs; AVIF quality numbers are not the same scale as JPEG.' },
      privacyFaq,
    ],
    related: ['png-to-avif', 'avif-to-jpg', 'jpg-to-webp'],
  },
  {
    slug: 'png-to-avif', kind: 'convert', from: ['png'], to: 'avif',
    title: 'PNG to AVIF Converter', h1: 'Convert PNG to AVIF online',
    metaDescription: 'Convert PNG to AVIF and keep transparency while cutting file size. Free, private conversion in your browser.',
    intro: 'Cut PNG file sizes dramatically with AVIF, transparency included.',
    keywords: ['png to avif', 'convert png to avif', 'png to avif converter'],
    sections: [
      { heading: 'Transparency', body: 'AVIF supports alpha, so transparent PNGs stay transparent.' },
      { heading: 'Sharp graphics', body: 'For flat logos and screenshots AVIF at moderate quality can show soft edges. Check the before/after slider, or choose lossless WebP/PNG for crisp graphics.' },
    ],
    faq: [
      { q: 'Is AVIF lossless here?', a: 'No. ImageKitly writes lossy AVIF. For lossless output choose PNG or WebP (lossless).' },
      privacyFaq,
    ],
    related: ['jpg-to-avif', 'png-to-webp', 'avif-to-jpg'],
  },
  {
    slug: 'avif-to-jpg', kind: 'convert', from: ['avif'], to: 'jpeg',
    title: 'AVIF to JPG Converter', h1: 'Convert AVIF to JPG online',
    metaDescription: 'Convert AVIF images to JPG so they open everywhere. Free and private: files are processed in your browser and never uploaded.',
    intro: 'Make AVIF images usable in any app by saving them as JPG.',
    keywords: ['avif to jpg', 'avif to jpeg converter', 'convert avif to jpg'],
    sections: [
      { heading: 'Browser support needed', body: 'Reading AVIF relies on your browser’s own decoder, so it works in current Chrome, Edge, Firefox and Safari 16 or newer. If your browser cannot open AVIF you will see a clear message.' },
      { heading: 'Transparent AVIF', body: 'Transparency is flattened onto a background colour you choose because JPG has no alpha channel.' },
    ],
    faq: [
      { q: 'Why did my AVIF fail to open?', a: 'Your browser may be too old to decode AVIF. Update it, or try another browser.' },
      privacyFaq,
    ],
    related: ['jpg-to-avif', 'webp-to-jpg', 'compress-image'],
  },
  {
    slug: 'heic-to-jpg', kind: 'convert', from: ['heic'], to: 'jpeg',
    title: 'HEIC to JPG Converter', h1: 'Convert HEIC to JPG online',
    metaDescription: 'Convert iPhone HEIC and HEIF photos to JPG for free. Private: photos are decoded in your browser and never uploaded. Batch and ZIP supported.',
    intro: 'Open iPhone photos anywhere by converting HEIC to JPG, privately.',
    keywords: ['heic to jpg', 'heif to jpg', 'convert iphone photos to jpg'],
    sections: [
      { heading: 'Your photos stay on your device', body: 'Personal photos are sensitive. ImageKitly decodes HEIC with a WebAssembly build of libheif running in your browser, so the files never leave your device.' },
      { heading: 'What is supported', body: 'Standard HEIC/HEIF photos from iPhones and many Android phones. Multi-image files use the main image, and metadata such as location is removed in the converted JPG.' },
    ],
    faq: [
      { q: 'Does it work with Live Photos?', a: 'The still image is converted. The video part is not.' },
      { q: 'Is location data kept?', a: 'No. Metadata, including GPS location, is not copied from HEIC to JPG.' },
      privacyFaq,
    ],
    related: ['jpg-to-png', 'compress-image', 'resize-image'],
  },
  {
    slug: 'svg-to-png', kind: 'convert', from: ['svg'], to: 'png',
    title: 'SVG to PNG Converter', h1: 'Convert SVG to PNG online',
    metaDescription: 'Convert SVG vector files to high-resolution PNG. Choose the size, keep transparency. Scripts and external links in SVGs are removed for safety.',
    intro: 'Rasterise SVG logos and icons to crisp PNG at the size you need.',
    keywords: ['svg to png', 'convert svg to png', 'svg to png converter'],
    sections: [
      { heading: 'Pick your output size', body: 'SVG has no fixed pixel size, so set the width you want (for example 1024 or 2048 px) in the resize options. By default the image is rendered at least 1024 px on its longest side.' },
      { heading: 'Safety', body: 'SVG files can contain scripts and links to other sites. ImageKitly strips scripts, event handlers, foreign content and external references before drawing the file, and tells you what it removed.' },
    ],
    faq: [
      { q: 'Is transparency kept?', a: 'Yes. Transparent areas of the SVG stay transparent in the PNG.' },
      { q: 'Why does my SVG look different?', a: 'External fonts and linked images are blocked for privacy, so text may render with a fallback font. Convert text to outlines in your vector editor for exact results.' },
      privacyFaq,
    ],
    related: ['png-to-ico', 'resize-image', 'png-to-webp'],
  },
  {
    slug: 'png-to-ico', kind: 'convert', from: ['png'], to: 'ico',
    title: 'PNG to ICO Converter', h1: 'Convert PNG to ICO (favicon) online',
    metaDescription: 'Create ICO favicons and Windows icons from PNG. Multiple sizes in one file (16–256 px), transparency kept, processed privately in your browser.',
    intro: 'Make a multi-size favicon.ico from any PNG in seconds.',
    keywords: ['png to ico', 'favicon generator', 'convert png to ico'],
    sections: [
      { heading: 'What goes in the ICO', body: 'The icon contains 16, 32, 48 and 256 px images generated from your PNG. Non-square pictures are centred on a transparent square.' },
      { heading: 'Start with a large square PNG', body: 'A 512×512 px or larger square source gives the sharpest small sizes.' },
    ],
    faq: [
      { q: 'Does the ICO keep transparency?', a: 'Yes. Each entry is stored as a PNG with its alpha channel.' },
      { q: 'Will it work as a website favicon?', a: 'Yes. Place it at your site root as favicon.ico, or link it with a link rel="icon" tag.' },
      privacyFaq,
    ],
    related: ['svg-to-png', 'resize-image', 'png-to-webp'],
  },
  {
    slug: 'compress-image', kind: 'compress', from: ['jpeg', 'png', 'webp', 'avif', 'gif', 'bmp', 'tiff', 'heic', 'jxl', 'tga', 'svg', 'ico'],
    title: 'Image Compressor', h1: 'Compress images online without uploading',
    metaDescription: 'Compress JPG, PNG, WebP and AVIF images with lossless, lossy, smart or target-size modes. See real before and after sizes. Free and private.',
    intro: 'Reduce image file size and see exactly what you saved.',
    keywords: ['image compressor online', 'compress image', 'reduce image size'],
    sections: [
      { heading: 'Four ways to compress', body: 'Lossless removes only wasted bytes or metadata. Lossy trades a little detail for much smaller files. Smart looks at the picture and picks a sensible format and quality. Custom gives you full control, including a target size in KB or MB.' },
      { heading: 'Honest results', body: 'Compression results depend on the picture, and a particular size can never be guaranteed without quality loss. With a target size ImageKitly tries several qualities and reports the best result it actually achieved.' },
    ],
    faq: [
      { q: 'Which mode keeps the best quality?', a: 'Lossless. For JPG it only removes metadata; for PNG and WebP it keeps every pixel.' },
      { q: 'Can I hit an exact file size?', a: 'ImageKitly searches for the highest quality that fits your target and tells you if the target cannot be met.' },
      privacyFaq,
    ],
    related: ['resize-image', 'jpg-to-webp', 'png-to-webp'],
  },
  {
    slug: 'resize-image', kind: 'resize', from: ['jpeg', 'png', 'webp', 'avif', 'gif', 'bmp', 'tiff', 'heic', 'jxl', 'tga', 'svg', 'ico'],
    title: 'Image Resizer', h1: 'Resize images online',
    metaDescription: 'Resize images by pixels or percent with presets for social media, ecommerce and web. Keep aspect ratio, bulk resize, download ZIP. Free and private.',
    intro: 'Resize photos to exact dimensions with high-quality Lanczos resampling.',
    keywords: ['image resizer', 'resize image online', 'resize photo'],
    sections: [
      { heading: 'Keep the proportions', body: 'With aspect ratio locked, enter one dimension and the other follows. Unlock it to stretch to exact dimensions.' },
      { heading: 'Avoid enlarging', body: 'Making an image bigger cannot add real detail and tends to look soft. Enlarging is off by default; you can enable it and ImageKitly will warn you.' },
    ],
    faq: [
      { q: 'What resampling is used?', a: 'A Lanczos-3 filter, with transparency handled so edges do not get dark halos.' },
      privacyFaq,
    ],
    related: ['compress-image', 'crop-image', 'rotate-image'],
  },
  {
    slug: 'crop-image', kind: 'crop', from: ['jpeg', 'png', 'webp', 'avif', 'gif', 'bmp', 'tiff', 'heic', 'jxl', 'tga', 'svg', 'ico'],
    title: 'Image Cropper', h1: 'Crop images online',
    metaDescription: 'Crop images with a draggable selection and fixed aspect ratios (1:1, 4:3, 16:9). Free, private, in-browser image cropper.',
    intro: 'Crop to any shape or a fixed ratio, then export in the format you want.',
    keywords: ['crop image online', 'image cropper', 'crop photo'],
    sections: [
      { heading: 'Precise cropping', body: 'Drag the selection or its corners, or lock a ratio such as 1:1 for avatars or 16:9 for video thumbnails. The crop is applied to the full-resolution original, not the preview.' },
    ],
    faq: [{ q: 'Is the crop applied to the original quality?', a: 'Yes. Cropping happens on the full-size decoded image before encoding.' }, privacyFaq],
    related: ['rotate-image', 'resize-image', 'compress-image'],
  },
  {
    slug: 'rotate-image', kind: 'rotate', from: ['jpeg', 'png', 'webp', 'avif', 'gif', 'bmp', 'tiff', 'heic', 'jxl', 'tga', 'svg', 'ico'],
    title: 'Rotate Image', h1: 'Rotate and flip images online',
    metaDescription: 'Rotate images by 90°, 180° or 270° and flip horizontally or vertically. Free, private, in-browser tool.',
    intro: 'Fix sideways photos and mirror images in a couple of clicks.',
    keywords: ['rotate image online', 'flip image', 'rotate photo'],
    sections: [
      { heading: 'Lossless rotation limits', body: 'Rotating re-encodes the picture, so JPG, WebP and AVIF outputs go through a new lossy encode. Choose PNG for a rotation with no further loss.' },
    ],
    faq: [{ q: 'Is rotation lossy?', a: 'It is lossless in PNG. For lossy formats it triggers one more encode; use a high quality to keep it invisible.' }, privacyFaq],
    related: ['crop-image', 'resize-image', 'compress-image'],
  },
];

export const toolBySlug = (slug: string): ToolDef | undefined => TOOLS.find((t) => t.slug === slug);
export const toolPath = (t: ToolDef): string => `/tools/${t.slug}`;
