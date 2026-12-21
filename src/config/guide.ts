import { INPUT_FORMATS, OUTPUT_FORMATS } from '../engine/formats';

export interface GuideStep { name: string; text: string }

export const QUICK_START: GuideStep[] = [
  { name: 'Choose a tool', text: 'Open Convert, Compress, Resize, Edit or Bulk Tools from the menu, or pick a dedicated page such as JPG to PNG or HEIC to JPG.' },
  { name: 'Add your images', text: 'Drag images onto the drop area or press the button to choose files. You can add many at once. Files are checked by their contents, not only by name.' },
  { name: 'Adjust the settings', text: 'Pick the output format, quality mode, size or target file size. The defaults are sensible, so you can skip this step.' },
  { name: 'Run it', text: 'Press the action button. Processing happens on your device, with a progress bar for each image and a Cancel button.' },
  { name: 'Download', text: 'Download each result, or all of them as one ZIP file. Compare before and after and check the real file sizes first.' },
];

export interface Feature { title: string; body: string; to: string; cta: string }

export const FEATURES: Feature[] = [
  { title: 'Convert formats', body: `Open ${INPUT_FORMATS.length} image formats and save as ${OUTPUT_FORMATS.map((f) => f.label).join(', ')}. HEIC from iPhones and SVG graphics are supported as inputs.`, to: '/convert', cta: 'Open the converter' },
  { title: 'Compress images', body: 'Lossless, lossy, smart and custom modes, including a target file size in KB or MB. You always see the real before and after sizes.', to: '/compress', cta: 'Open the compressor' },
  { title: 'Resize images', body: 'Set exact pixels or a percentage, keep the aspect ratio, or choose presets for Instagram, YouTube, product photos, website heroes and thumbnails.', to: '/resize', cta: 'Open the resizer' },
  { title: 'Edit images', body: 'Crop with handles or numbers, rotate, flip, adjust brightness, contrast, saturation, blur and sharpness, fill backgrounds, with undo and redo.', to: '/editor', cta: 'Open the editor' },
  { title: 'Process in bulk', body: 'Handle many files at once with controlled concurrency, per-image overrides, retry for failures and a single ZIP download.', to: '/bulk', cta: 'Open bulk tools' },
  { title: 'Private by design', body: 'Images are processed in your browser and are not uploaded. There are no accounts, no tracking cookies and no ads right now.', to: '/privacy', cta: 'Read the privacy policy' },
];

export const TOOL_GUIDES: { id: string; title: string; steps: string[]; tip: string; to: string }[] = [
  { id: 'convert', title: 'Convert an image', to: '/convert', steps: ['Add one or more images.', 'Choose the output format (for example JPG, PNG, WebP or AVIF).', 'For JPG or WebP, choose a quality preset or set it yourself.', 'Press Convert, then download.'], tip: 'Converting a transparent PNG to JPG fills the transparent areas with a background colour you choose, and you are warned.' },
  { id: 'compress', title: 'Compress an image', to: '/compress', steps: ['Add your images.', 'Choose Lossless, Lossy, Smart or Custom.', 'For a limit such as 200 KB, choose Custom and turn on Target file size.', 'Press Compress and check the before and after sizes.'], tip: 'A target size is a goal, not a promise. If it cannot be met, ImageKitly says so, and you can let it also reduce the dimensions.' },
  { id: 'resize', title: 'Resize an image', to: '/resize', steps: ['Add your images.', 'Enter a width or height, a percentage, or choose a preset.', 'Keep the aspect ratio locked to avoid stretching, or use Fill to crop to the exact frame.', 'Press Resize and download.'], tip: 'Making an image larger does not add real detail. Start from the biggest original you have.' },
  { id: 'editor', title: 'Edit an image', to: '/editor', steps: ['Load one image.', 'Crop with the handles or exact numbers, rotate or flip.', 'Adjust brightness, contrast, saturation, blur or sharpness. Use undo and redo freely.', 'Choose a format and export at full resolution.'], tip: 'Your original file is never changed. The edited copy is a new download.' },
  { id: 'bulk', title: 'Process many images', to: '/bulk', steps: ['Add many images at once.', 'Choose the settings that apply to all of them.', 'Open any single image to override its settings if needed.', 'Run the batch, retry any failures and download the ZIP.'], tip: 'Very large batches use a lot of memory. Cancelling stops the work and frees it.' },
];

export const TIPS: string[] = [
  'Use JPG for photos, PNG for logos and screenshots, WebP for the best size on websites, and AVIF when you want the smallest photos.',
  'Keep your original files. Lossy compression cannot be undone.',
  'Remove metadata before sharing photos publicly: converting to another format removes EXIF data including GPS location.',
  'For websites, resize to the size it is displayed at before compressing. That often saves more than changing quality.',
  'iPhone photos are HEIC. Convert them to JPG when you need to share them with apps that do not read HEIC.',
];

export const SAFETY_POINTS: string[] = [
  'Your images are decoded, processed and encoded in your browser. They are not uploaded to ImageKitly.',
  'You can verify this: open your browser developer tools, go to the Network tab and watch while you convert.',
  'Files are identified by their real contents, so a renamed or disguised file is not trusted. Unsupported files are rejected with a clear reason.',
  'SVG files are cleaned before use: scripts and external links are removed.',
  'The site sends strict security headers and does not load third-party scripts, fonts or trackers.',
  'The help assistant answers on your device. Please do not type passwords, card numbers or personal data into it; messages that look sensitive are discarded.',
];

export const TROUBLESHOOTING: { q: string; a: string }[] = [
  { q: 'My file was rejected', a: 'Check the message under the file. Common causes: the file is not a supported image, it is camera RAW, it is larger than the limit, or it is corrupted.' },
  { q: 'AVIF or large images are slow', a: 'AVIF encoding is demanding and runs on your device. Try a smaller size, a different format, or fewer files at once.' },
  { q: 'The result is bigger than the original', a: 'This can happen, for example when converting a photo to PNG, or recompressing an already well-compressed file. Choose JPG, WebP or AVIF, or keep the original.' },
  { q: 'The browser says it is out of memory', a: 'Reduce the number of images, resize them first, or use a computer instead of a phone. Phones have lower limits.' },
  { q: 'I closed the tab and lost my results', a: 'Nothing is stored by design. Download your results before closing the tab.' },
];

export const GUIDE_FAQ: { q: string; a: string }[] = [
  { q: 'What is ImageKitly?', a: 'ImageKitly is a free online image toolkit that converts, compresses, resizes and edits images privately in your browser, without uploading them and without an account.' },
  { q: 'How do I convert an image online?', a: 'Open the Convert tool, add your image, choose the output format, press Convert and download the result. It runs in your browser, so the image is not uploaded.' },
  { q: 'How do I compress an image to a specific size?', a: 'Open Compress, choose Custom, turn on Target file size, enter a value in KB or MB and press Compress. ImageKitly tries several qualities and tells you honestly whether the target was reached.' },
  { q: 'Is it safe to use for private photos?', a: 'Yes. Processing happens on your device and the image data is not sent to ImageKitly. You can confirm this in your browser Network tab.' },
  ...TROUBLESHOOTING,
];
