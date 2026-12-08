/**
 * webSources.js
 * Real coloring-page websites shown on the "Add Pages" page, and a live
 * search of free coloring pages on Wikimedia Commons (a public API that
 * allows websites to load its images).
 */

export const WEBSITES = [
  {
    id: 'crayola',
    name: 'Crayola',
    domain: 'crayola.com',
    url: 'https://www.crayola.com/free-coloring-pages',
    mark: 'C',
    text: 'Free pages from the famous crayon company.',
  },
  {
    id: 'aqua',
    name: 'Aqua by Adobe',
    domain: 'aqua.adobe.com',
    url: 'https://aqua.adobe.com/highlights',
    mark: 'A',
    text: 'Clean, ad-free printable pages for kids.',
  },
  {
    id: 'easydrawingguides',
    name: 'Easy Drawing Guides',
    domain: 'easydrawingguides.com',
    url: 'https://easydrawingguides.com/coloring-pages',
    mark: 'E',
    text: 'Cute pages with bold, simple lines.',
  },
];

/** Opens the website, or an image search limited to that website when a word was typed. */
export function websiteLink(site, query) {
  const q = query.trim();
  if (!q) return site.url;
  return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`site:${site.domain} ${q} coloring page`)}`;
}

/**
 * Live search on Wikimedia Commons.
 * Returns [{ title, thumb, full, pageUrl }]
 */
export async function searchWikimedia(term, limit = 24) {
  const query = `${term} coloring page`;
  const url = 'https://commons.wikimedia.org/w/api.php?'
    + new URLSearchParams({
      action: 'query',
      format: 'json',
      origin: '*',
      generator: 'search',
      gsrnamespace: '6',
      gsrlimit: String(limit),
      gsrsearch: query,
      prop: 'imageinfo',
      iiprop: 'url|mime',
      iiurlwidth: '700',
    });
  const res = await fetch(url);
  if (!res.ok) throw new Error('The live search is not available right now.');
  const data = await res.json();
  const pages = Object.values(data?.query?.pages || {});
  return pages
    .filter((p) => p.imageinfo?.[0] && /image\/(png|jpeg|gif|webp|svg\+xml)/.test(p.imageinfo[0].mime))
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((p) => ({
      title: p.title.replace(/^File:/, '').replace(/\.[a-z]+$/i, '').replace(/[_-]+/g, ' '),
      thumb: p.imageinfo[0].thumburl || p.imageinfo[0].url,
      full: p.imageinfo[0].thumburl || p.imageinfo[0].url,
      pageUrl: p.imageinfo[0].descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title)}`,
    }));
}
