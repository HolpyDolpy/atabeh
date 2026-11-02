import { prisma } from '../lib/db';
import { absoluteUrl } from '../lib/seo';
import { publicMediaUrl } from '../lib/publicMedia';
import { guides } from '../lib/carpetGuides';
import { STORE_BRANCHES } from '../lib/businessIdentity';

export const dynamic = 'force-dynamic';

const staticPages = [
  { path: '/', priority: 1, changeFrequency: 'daily' },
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
  const base = staticPages.map(({path,...page}) => ({ url: absoluteUrl(path), ...page }));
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
