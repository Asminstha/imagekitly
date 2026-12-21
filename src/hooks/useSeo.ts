import { useEffect } from 'react';
import { ROUTES, type RouteMeta } from '../config/routes';
import { SITE } from '../config/site';
import { buildStructuredData } from '../config/structured';

export const SITE_URL: string = ((import.meta.env.VITE_SITE_URL as string | undefined) ?? '').replace(/\/$/, '');

function absolute(path: string): string {
  const base = SITE_URL || window.location.origin;
  return `${base}${path === '/' ? '/' : path}`;
}

function setMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', content);
}

function setLink(rel: string, href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) { el = document.createElement('link'); el.setAttribute('rel', rel); document.head.appendChild(el); }
  el.setAttribute('href', href);
}

export const structuredData = (meta: RouteMeta): object[] => buildStructuredData(meta, absolute);

/** Keep <title>, description, canonical, Open Graph, Twitter and JSON-LD in sync with the current route. */
export function useSeo(meta: RouteMeta | undefined): void {
  useEffect(() => {
    if (!meta) return;
    document.title = meta.title;
    setMeta('name', 'description', meta.description);
    setMeta('name', 'robots', meta.indexable === false ? 'noindex, nofollow' : 'index, follow');
    const url = absolute(meta.path);
    setLink('canonical', url);
    setMeta('property', 'og:title', meta.title);
    setMeta('property', 'og:description', meta.description);
    setMeta('property', 'og:url', url);
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:site_name', SITE.name);
    setMeta('property', 'og:image', absolute('/og-image.png'));
    setMeta('property', 'og:image:alt', `${SITE.name} — ${SITE.tagline}`);
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:image', absolute('/og-image.png'));
    setMeta('name', 'twitter:title', meta.title);
    setMeta('name', 'twitter:description', meta.description);
    document.head.querySelectorAll('script[data-ik-ld]').forEach((n) => n.remove());
    for (const obj of structuredData(meta)) {
      const s = document.createElement('script');
      s.type = 'application/ld+json'; s.setAttribute('data-ik-ld', '1');
      s.textContent = JSON.stringify(obj);
      document.head.appendChild(s);
    }
  }, [meta]);
}

export const metaFor = (path: string): RouteMeta | undefined => ROUTES.find((r) => r.path === path);
