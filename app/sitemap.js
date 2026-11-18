import { prisma } from '../lib/db';
import { absoluteUrl } from '../lib/seo';
import { publicMediaUrl } from '../lib/publicMedia';
import { guides } from '../lib/carpetGuides';
import { STORE_BRANCHES } from '../lib/businessIdentity';

export const dynamic = 'force-dynamic';

// Only pages actually refreshed for the November 2026 Manar rebrand get a new lastmod.
// Do not fabricate a changing timestamp on every sitemap request.
const rebrandedPaths = new Set(['/', '/about', '/returns', '/sale', '/shop', '/contact', '/shipping', '/privacy']);
const rebrandLastModified = new Date('2026-11-03T06:00:00.000Z');
// Update lastmod only for pages whose local-search copy changed on November 4.
const localSearchUpdatedAt = new Date('2026-11-04T10:00:00.000Z');
const localSearchPaths = new Set(['/', '/shop', '/carpets-nablus', ...STORE_BRANCHES.map(branch => branch.pagePath)]);

const staticPages = [
  { path: '/', priority: 1, changeFrequency: 'daily' },
  { path: '/en', priority: 0.8, changeFrequency: 'daily' },
  { path: '/en/shop', priority: 0.75, changeFrequency: 'daily' },
  { path: '/shop', priority: 0.9, changeFrequency: 'daily' },
  { path: '/sale', priority: 0.8, changeFrequency: 'daily' },
  { path: '/about', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/contact', priority: 0.6, changeFrequency: 'monthly' },
  ...STORE_BRANCHES.map(branch => ({ path: branch.pagePath, priority: 0.7, changeFrequency: 'monthly' })), 
  { path: '/guides', priority: 0.7, changeFrequency: 'monthly' },
  ...guides.map(guide => ({ path: `/guides/${guide.slug}`, priority: 0.65, changeFrequency: 'monthly' })),
  { path: '/business-info', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/carpets-nablus', priority: 0.85, changeFrequency: 'monthly' },
  { path: '/site-map', priority: 0.4, changeFrequency: 'monthly' },
  { path: '/shipping', priority: 0.4, changeFrequency: 'monthly' },
  { path: '/returns', priority: 0.4, changeFrequency: 'monthly' },
  { path: '/privacy', priority: 0.3, changeFrequency: 'yearly' }
];

export default async function sitemap() {
  const base = staticPages.map(({path,...page}) => ({ url: absoluteUrl(path), ...page, ...(localSearchPaths.has(path) ? { lastModified: localSearchUpdatedAt } : rebrandedPaths.has(path) ? { lastModified: rebrandLastModified } : {}) }));
  try {
    const products = await prisma.product.findMany({
      where: { active: true },
      select: { id: true, slug: true, image: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' }
    });
    return [
      ...base,
      ...products.map(product => ({
        url: absoluteUrl(`/product/${product.slug}`),
        lastModified: product.updatedAt,
        changeFrequency: 'weekly',
        priority: 0.8,
        images: product.image ? [absoluteUrl(publicMediaUrl(product.image,'product',product.id))] : undefined
      }))
    ];
  } catch {
    return base;
  }
}
