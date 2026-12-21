export const SITE = {
  name: 'ImageKitly',
  tagline: 'Your Complete Online Image Toolkit',
  headline: 'Convert. Compress. Optimize. All Your Images, One Powerful Tool.',
  description:
    'Transform your images into the perfect format and size. Enjoy powerful image conversion, intelligent compression, and professional optimization with complete control and privacy.',
  contactEmail: 'imagekitly@gmail.com',
} as const;

export interface NavItem { label: string; to: string }

export const NAV: NavItem[] = [
  { label: 'Home', to: '/' },
  { label: 'Convert', to: '/convert' },
  { label: 'Compress', to: '/compress' },
  { label: 'Resize', to: '/resize' },
  { label: 'Edit', to: '/editor' },
  { label: 'Bulk Tools', to: '/bulk' },
  { label: 'All Tools', to: '/tools' },
  { label: 'Guide', to: '/guide' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'About', to: '/about' },
];

export const FOOTER_LINKS: { title: string; links: NavItem[] }[] = [
  { title: 'Tools', links: [
    { label: 'Image converter', to: '/convert' }, { label: 'Image compressor', to: '/compress' },
    { label: 'Image resizer', to: '/resize' }, { label: 'Image editor', to: '/editor' }, { label: 'Bulk processing', to: '/bulk' },
  ] },
  { title: 'Popular', links: [
    { label: 'JPG to PNG', to: '/tools/jpg-to-png' }, { label: 'PNG to WebP', to: '/tools/png-to-webp' },
    { label: 'HEIC to JPG', to: '/tools/heic-to-jpg' }, { label: 'SVG to PNG', to: '/tools/svg-to-png' }, { label: 'All tools', to: '/tools' },
  ] },
  { title: 'Company', links: [
    { label: 'How to use', to: '/guide' }, { label: 'About', to: '/about' }, { label: 'Pricing', to: '/pricing' }, { label: 'Contact', to: '/contact' },
  ] },
  { title: 'Legal', links: [
    { label: 'Privacy', to: '/privacy' }, { label: 'Terms', to: '/terms' }, { label: 'Cookies', to: '/cookies' },
  ] },
];
