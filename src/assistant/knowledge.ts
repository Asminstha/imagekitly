import { FORMATS, INPUT_FORMATS, OUTPUT_FORMATS } from '../engine/formats';
import { DEFAULT_LIMITS } from '../engine/validate';
import { PLANS } from '../config/entitlements';

export interface KbLink { to: string; label: string }
export interface KbEntry {
  id: string;
  /** Phrases/words that signal this topic. A phrase (contains a space) is worth more than a single word. */
  keys: string[];
  /** Example question, also used for the suggestion chips. */
  q: string;
  a: string;
  links?: KbLink[];
}

const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');
const IN = list(INPUT_FORMATS.map((f) => f.label));
const OUT = list(OUTPUT_FORMATS.map((f) => f.label));
const MB = Math.round(DEFAULT_LIMITS.maxFileBytes / 1024 / 1024);
const MP = Math.round(DEFAULT_LIMITS.maxPixels / 1e6);
const BATCH = PLANS.free.limits.maxFilesPerBatch;

export const KB: KbEntry[] = [
  { id: 'what', q: 'What is ImageKitly?', keys: ['what is imagekitly', 'about imagekitly', 'what does imagekitly do', 'what is this', 'what can i do', 'features', 'imagekitly'],
    a: 'ImageKitly is a free online image toolkit. You can convert, compress, resize, crop, rotate and edit images, and process many at once. Everything runs inside your browser on your own device.',
    links: [{ to: '/guide', label: 'Read the guide' }, { to: '/tools', label: 'See all tools' }] },
  { id: 'start', q: 'How do I get started?', keys: ['how to use', 'how do i use', 'get started', 'getting started', 'tutorial', 'instructions', 'guide', 'help', 'steps', 'begin'],
    a: 'Pick a tool (Convert, Compress, Resize or Edit), drag your images onto the drop area or choose files, adjust the settings if you want, press the action button, then download each result or everything as one ZIP. The Guide page explains every step.',
    links: [{ to: '/guide', label: 'Open the guide' }, { to: '/convert', label: 'Start converting' }] },
  { id: 'privacy', q: 'Are my images uploaded?', keys: ['upload', 'uploaded', 'privacy', 'private', 'safe', 'secure', 'security', 'server', 'store', 'stored', 'stores', 'saved', 'sent', 'share', 'shared', 'delete', 'data', 'confidential', 'sensitive', 'trust', 'leave my device', 'leave my computer'],
    a: 'No. Your images are processed in your browser with Web Workers and WebAssembly, so the image data is not sent to ImageKitly or anyone else, and nothing is kept after you close the tab. You can check this yourself: open your browser developer tools, go to the Network tab and watch while converting.',
    links: [{ to: '/privacy', label: 'Privacy policy' }] },
  { id: 'free', q: 'Is it free?', keys: ['free', 'cost', 'price', 'pricing', 'pay', 'paid', 'premium', 'subscription', 'plan', 'watermark', 'limit per day'],
    a: `Yes. The tools are free with no account and no watermark. A batch can hold up to ${BATCH} files. A Premium plan is planned but is not available yet, and there is nothing to buy today.`,
    links: [{ to: '/pricing', label: 'Pricing' }] },
  { id: 'account', q: 'Do I need an account?', keys: ['account', 'sign up', 'signup', 'sign in', 'login', 'log in', 'register', 'registration', 'password reset'],
    a: 'No. There are no accounts or logins. Open a tool and use it.' },
  { id: 'formats', q: 'Which formats are supported?', keys: ['formats', 'format', 'supported', 'support', 'which files', 'file types', 'file type', 'can you open', 'can it open', 'accept'],
    a: `You can open: ${IN}. You can save as: ${OUT}. GIF, TIFF, SVG, HEIC, JPEG XL and TGA are input-only, and animated files use only their first frame. Camera RAW files are not supported.`,
    links: [{ to: '/about#formats', label: 'Full format table' }] },
  { id: 'convert', q: 'How do I convert an image?', keys: ['convert', 'conversion', 'change format', 'change the format', 'turn into', 'save as', 'converter'],
    a: 'Open Convert, add your images, choose the output format, press Convert, then download the files or a ZIP. For one specific conversion you can also use a dedicated page such as JPG to PNG.',
    links: [{ to: '/convert', label: 'Image converter' }, { to: '/tools', label: 'All tools' }] },
  { id: 'compress', q: 'How do I make an image smaller?', keys: ['compress', 'compression', 'smaller', 'reduce size', 'reduce the size', 'shrink', 'file size', 'too big', 'too large', 'optimize', 'optimise', 'lighter', 'kb', 'megabyte'],
    a: 'Open Compress. Choose a mode: Lossless keeps every pixel, Lossy trades a little quality for much smaller files, Smart picks settings for you, and Custom lets you set the quality or a target size. The result card shows the real before and after sizes.',
    links: [{ to: '/compress', label: 'Image compressor' }] },
  { id: 'target', q: 'Can I compress to an exact file size?', keys: ['exact file size', 'compress to', 'exact', 'target size', 'under 100kb', 'under 200kb', 'under 1mb', 'exact size', 'specific size', 'max size', 'less than', 'below kb', 'reach size'],
    a: 'In Compress, choose Custom, turn on Target file size and enter KB or MB. ImageKitly tries several qualities and keeps the best one that fits. It is not guaranteed: if the target cannot be met you are told, and you can allow it to also shrink the dimensions. This works for JPG, WebP and AVIF output.',
    links: [{ to: '/compress', label: 'Compress with a target' }] },
  { id: 'resize', q: 'How do I resize an image?', keys: ['resize', 'resizing', 'dimensions', 'pixels', 'width', 'height', 'scale', 'bigger', 'enlarge', 'aspect ratio', 'preset', 'instagram', 'facebook', 'youtube', 'linkedin', 'thumbnail', 'social media'],
    a: 'Open Resize, then enter a width or height in pixels (the aspect ratio can stay locked), use a percentage, or choose a preset such as Instagram, YouTube thumbnail, product photo or website hero. Enlarging does not add real detail.',
    links: [{ to: '/resize', label: 'Image resizer' }] },
  { id: 'edit', q: 'How do I crop or rotate?', keys: ['crop', 'cropping', 'rotate', 'rotation', 'flip', 'mirror', 'edit', 'editor', 'brightness', 'contrast', 'saturation', 'blur', 'sharpen', 'grayscale', 'black and white', 'undo', 'redo'],
    a: 'Open Edit, load one image, then crop with the on-image handles or exact numbers, rotate or flip, adjust brightness, contrast, saturation, blur or sharpness, and use undo or redo. Export saves the result at full resolution.',
    links: [{ to: '/editor', label: 'Image editor' }, { to: '/tools/crop-image', label: 'Crop tool' }, { to: '/tools/rotate-image', label: 'Rotate tool' }] },
  { id: 'bulk', q: 'Can I process many images at once?', keys: ['bulk', 'batch', 'many images', 'multiple', 'several', 'lots of', 'zip', 'folder', 'all at once', 'download all'],
    a: `Yes. Add many files at once (up to ${BATCH} per batch), apply one set of settings, and download everything as a ZIP. You can override the settings for a single image, retry failures and cancel at any time.`,
    links: [{ to: '/bulk', label: 'Bulk tools' }] },
  { id: 'heic', q: 'Can I convert iPhone HEIC photos?', keys: ['heic', 'heif', 'iphone', 'apple photo', 'apple photos', 'ios photo'],
    a: 'Yes. HEIC/HEIF photos can be opened and saved as JPG, PNG or WebP. This is done in your browser, so the photo does not leave your device.',
    links: [{ to: '/tools/heic-to-jpg', label: 'HEIC to JPG' }] },
  { id: 'compare', q: 'JPG, PNG, WebP or AVIF: which should I use?', keys: ['jpg vs png', 'png vs jpg', 'which format', 'best format', 'difference between', 'jpeg or png', 'webp vs', 'avif vs', 'should i use'],
    a: 'JPG suits photos and works everywhere. PNG is lossless and keeps transparency, best for logos, screenshots and graphics. WebP is usually smaller than both and supports transparency. AVIF is often the smallest for photos but is slower to create and not read by every older app.' },
  { id: 'lossy', q: 'What is lossless versus lossy?', keys: ['lossless', 'lossy', 'quality loss', 'lose quality', 'losing quality', 'quality', 'degrade', 'artifacts'],
    a: 'Lossless compression keeps every pixel exactly, so files shrink less. Lossy compression discards detail the eye is least likely to notice for much smaller files, and repeated lossy saves add up, so keep your original. PNG is always lossless.',
    links: [{ to: '/compress', label: 'Try compression' }] },
  { id: 'transparency', q: 'What happens to transparency?', keys: ['transparent', 'transparency', 'alpha', 'background', 'white background', 'black background', 'png to jpg'],
    a: 'JPG and BMP cannot store transparency. When you convert a transparent image to one of them, the transparent areas are flattened onto a background colour you choose (white by default), and you get a warning. PNG, WebP, AVIF and ICO keep transparency.' },
  { id: 'metadata', q: 'Is photo metadata (EXIF, GPS) removed?', keys: ['metadata', 'exif', 'gps', 'location', 'geotag', 'camera info', 'icc', 'color profile', 'strip'],
    a: 'You choose in the settings. Converting to another format removes EXIF metadata, including GPS location. Only JPG to JPG can keep it. Removing metadata before sharing photos online is a good privacy habit.' },
  { id: 'animated', q: 'What happens to animated GIFs?', keys: ['gif', 'animated', 'animation', 'apng', 'video'],
    a: 'Animated files are detected, and only the first frame is processed, so the output is a still image. You are warned when this happens. Animated output is not supported yet.' },
  { id: 'raw', q: 'Can I open camera RAW files?', keys: ['raw', 'cr2', 'nef', 'arw', 'dng', 'orf', 'rw2', 'camera raw'],
    a: 'Not yet. Camera RAW files (CR2, NEF, ARW, DNG and similar) are recognised and rejected with a clear message. Export them as JPG or TIFF from your camera software first.' },
  { id: 'svg', q: 'Is SVG conversion safe?', keys: ['svg conversion', 'svg', 'vector', 'logo', 'script in svg', 'svg safe'],
    a: 'SVG files are cleaned before use: scripts, event handlers and external links are removed, and you are told what was removed. The result is drawn to a normal image, so SVG to PNG is safe to do in your browser.',
    links: [{ to: '/tools/svg-to-png', label: 'SVG to PNG' }] },
  { id: 'ico', q: 'How do I make a favicon or ICO?', keys: ['ico', 'favicon', 'icon', 'app icon', 'website icon'],
    a: 'Use the PNG to ICO tool, ideally starting from a square image of at least 256 px.',
    links: [{ to: '/tools/png-to-ico', label: 'PNG to ICO' }] },
  { id: 'limits', q: 'Is there a file size limit?', keys: ['file size limit', 'size limit', 'limit', 'maximum', 'max file', 'too large', 'memory', 'out of memory', 'huge', 'megapixel', 'large file', 'big file', 'rejected'],
    a: `Up to ${MB} MB and ${MP} megapixels per image on a typical computer. Phones and low-memory devices get lower limits because browsers restrict memory. Files over the limit are rejected with a clear message instead of freezing your browser.` },
  { id: 'errors', q: 'Something failed. What should I do?', keys: ['error', 'failed', 'fails', 'not working', "doesn't work", 'doesnt work', 'broken', 'bug', 'problem', 'stuck', 'freeze', 'frozen', 'crash', 'slow', 'cannot', "can't"],
    a: 'Try this: reload the page, add the file again, and try a smaller image or a different output format. Very large images and AVIF output can be slow. Make sure your browser is up to date. If it still fails, tell us the browser, the file type and the message shown, without attaching private images.',
    links: [{ to: '/contact', label: 'Report a problem' }] },
  { id: 'download', q: 'How do I download my files?', keys: ['download', 'save file', 'where is my file', 'where are my files', 'downloads folder', 'save button'],
    a: 'When a result is ready it shows a Download button. With several files use Download all (ZIP). Files go to your browser downloads folder. Nothing is kept by ImageKitly, so download before you close the tab.' },
  { id: 'mobile', q: 'Does it work on my phone?', keys: ['phone', 'mobile', 'android', 'ipad', 'tablet', 'safari', 'chrome', 'firefox', 'edge', 'browser'],
    a: 'Yes, the layout is responsive and works in current versions of Chrome, Edge, Firefox and Safari. Phones have lower image limits because of browser memory restrictions.' },
  { id: 'offline', q: 'Does it work offline?', keys: ['offline', 'no internet', 'without internet', 'install', 'app', 'desktop app'],
    a: 'Offline use is not an official feature yet. The page and the codecs it needs load when you open it. After that the processing itself happens on your device.' },
  { id: 'ads', q: 'Are there ads or trackers?', keys: ['ads', 'advert', 'advertising', 'tracker', 'tracking', 'analytics', 'cookies', 'cookie', 'tracked'],
    a: 'There are no ads right now and no advertising or tracking cookies. The site only keeps small settings on your device, such as your theme choice. See the Cookie policy for details.',
    links: [{ to: '/cookies', label: 'Cookie policy' }] },
  { id: 'commercial', q: 'Can I use it for work or commercial images?', keys: ['commercial', 'business use', 'licence', 'license', 'copyright', 'terms'],
    a: 'The tool is free to use and adds no watermark. You remain responsible for having the right to use and edit your images. Please read the Terms for the full conditions.',
    links: [{ to: '/terms', label: 'Terms of use' }] },
  { id: 'contact', q: 'How do I contact support?', keys: ['contact', 'support', 'email', 'report', 'feedback', 'suggest', 'feature request', 'speak to', 'human', 'person'],
    a: 'Use the Contact page. Please do not send private images or personal data.',
    links: [{ to: '/contact', label: 'Contact' }] },
  { id: 'a11y', q: 'Is it accessible?', keys: ['accessibility', 'accessible', 'screen reader', 'keyboard', 'dark mode', 'dark theme', 'theme', 'reduced motion'],
    a: 'The site works with a keyboard and screen readers, offers light and dark themes (use the sun/moon button in the header) and respects the reduced-motion setting.' },
  { id: 'bot', q: 'Are you an AI?', keys: ['ai', 'bot', 'are you ai', 'are you a bot', 'are you human', 'are you real', 'chatgpt', 'who are you', 'what are you', 'language model'],
    a: 'I am a simple help assistant, not a large AI model. I answer from the guide built into this site, on your device, so nothing you type is sent anywhere. I can only help with ImageKitly and general questions about image formats and sizes.' },
];

export const SUGGESTIONS = ['What is ImageKitly?', 'Are my images uploaded?', 'How do I make an image smaller?', 'Can I convert iPhone HEIC photos?', 'Which format should I use?'];
export { FORMATS };
