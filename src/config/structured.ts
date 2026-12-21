import { SITE } from './site';
import type { RouteMeta } from './routes';

/**
 * JSON-LD for a route. Shared by the client (useSeo) and the build step (scripts/postbuild.ts) so both emit the same data.
 * Only describes things that are true of the site: free, in-browser, no ratings, reviews or fake numbers.
 */
export function buildStructuredData(r: RouteMeta, abs: (path: string) => string): object[] {
  const ctx = 'https://schema.org';
  const url = abs(r.path);
  const out: object[] = [];
  const name = r.title.split(' | ')[0]?.split(' — ')[0] ?? SITE.name;
  const type = r.schema ?? 'WebPage';
  const keywords = r.keywords?.join(', ');
  if (r.path === '/') {
    out.push({ '@context': ctx, '@type': 'Organization', '@id': `${abs('/')}#org`, name: SITE.name, url: abs('/'), logo: abs('/favicon.svg'), description: SITE.description });
    out.push({ '@context': ctx, '@type': 'WebSite', '@id': `${abs('/')}#site`, name: SITE.name, url: abs('/'), description: SITE.description, inLanguage: 'en', publisher: { '@id': `${abs('/')}#org` } });
  }
  if (type === 'WebApplication') {
    out.push({
      '@context': ctx, '@type': 'WebApplication', name, url, description: r.description, applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Any (web browser)', browserRequirements: 'Requires a modern browser with JavaScript and WebAssembly', inLanguage: 'en',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, isAccessibleForFree: true,
      ...(r.features?.length ? { featureList: r.features } : {}), ...(keywords ? { keywords } : {}),
      ...(r.path === '/' ? {} : { isPartOf: { '@id': `${abs('/')}#site` } }),
    });
  } else {
    out.push({
      '@context': ctx, '@type': type, name: r.title, url, description: r.description, inLanguage: 'en', ...(keywords ? { keywords } : {}),
      ...(r.speakable ? { speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '[data-speakable]'] } } : {}),
    });
  }
  if (r.howTo) {
    out.push({
      '@context': ctx, '@type': 'HowTo', name: r.howTo.name, description: r.description, totalTime: 'PT2M',
      tool: [{ '@type': 'HowToTool', name: 'A web browser' }],
      step: r.howTo.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.name, text: s.text, url: `${url}` })),
    });
  }
  if (r.faq?.length) out.push({ '@context': ctx, '@type': 'FAQPage', mainEntity: r.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  if (r.path !== '/') {
    out.push({ '@context': ctx, '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: SITE.name, item: abs('/') }, { '@type': 'ListItem', position: 2, name, item: url }] });
  }
  return out;
}
