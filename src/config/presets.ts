export interface SizePreset { id: string; label: string; width: number; height: number; group: 'Social' | 'Ecommerce' | 'Website' | 'Thumbnail' }

export const SIZE_PRESETS: SizePreset[] = [
  { id: 'ig-square', label: 'Instagram post (1:1)', width: 1080, height: 1080, group: 'Social' },
  { id: 'ig-portrait', label: 'Instagram portrait (4:5)', width: 1080, height: 1350, group: 'Social' },
  { id: 'story', label: 'Story / Reel (9:16)', width: 1080, height: 1920, group: 'Social' },
  { id: 'fb-post', label: 'Facebook post', width: 1200, height: 630, group: 'Social' },
  { id: 'x-post', label: 'X / Twitter post (16:9)', width: 1600, height: 900, group: 'Social' },
  { id: 'linkedin', label: 'LinkedIn post', width: 1200, height: 627, group: 'Social' },
  { id: 'yt-thumb', label: 'YouTube thumbnail', width: 1280, height: 720, group: 'Social' },
  { id: 'product-sq', label: 'Product photo (square)', width: 2000, height: 2000, group: 'Ecommerce' },
  { id: 'product-zoom', label: 'Product zoom (1600)', width: 1600, height: 1600, group: 'Ecommerce' },
  { id: 'product-card', label: 'Product card', width: 800, height: 800, group: 'Ecommerce' },
  { id: 'hero', label: 'Website hero (1920×1080)', width: 1920, height: 1080, group: 'Website' },
  { id: 'og', label: 'Open Graph / link preview', width: 1200, height: 630, group: 'Website' },
  { id: 'blog', label: 'Blog image (1200 wide)', width: 1200, height: 800, group: 'Website' },
  { id: 'favicon', label: 'Favicon source (512)', width: 512, height: 512, group: 'Website' },
  { id: 'thumb-150', label: 'Thumbnail 150', width: 150, height: 150, group: 'Thumbnail' },
  { id: 'thumb-300', label: 'Thumbnail 300', width: 300, height: 300, group: 'Thumbnail' },
  { id: 'thumb-600', label: 'Thumbnail 600', width: 600, height: 600, group: 'Thumbnail' },
];

export interface QualityPreset { id: 'max' | 'high' | 'balanced' | 'small' | 'custom'; label: string; quality: number; hint: string }

export const QUALITY_PRESETS: QualityPreset[] = [
  { id: 'max', label: 'Maximum quality', quality: 95, hint: 'Nearly indistinguishable from the original. Smallest saving.' },
  { id: 'high', label: 'High quality', quality: 85, hint: 'Great for photos you care about.' },
  { id: 'balanced', label: 'Balanced', quality: 75, hint: 'Good balance for web use.' },
  { id: 'small', label: 'Small file', quality: 55, hint: 'Smallest files. Detail loss may be visible.' },
  { id: 'custom', label: 'Custom', quality: 80, hint: 'Choose your own quality.' },
];

export const CROP_RATIOS: { label: string; value: number | null }[] = [
  { label: 'Free', value: null }, { label: '1:1', value: 1 }, { label: '4:3', value: 4 / 3 },
  { label: '3:2', value: 3 / 2 }, { label: '16:9', value: 16 / 9 }, { label: '9:16', value: 9 / 16 }, { label: '4:5', value: 4 / 5 },
];
