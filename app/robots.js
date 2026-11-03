import { SITE_URL } from '../lib/seo';

// Images in the sitemap are delivered through public /api/media/ routes.
// Keep private APIs and admin blocked. Customer-facing login/account/cart pages
// are accessible to crawlers ONLY so they can read noindex and disappear
// from old Google listings; they contain no public indexable content.
const publicPaths = ['/', '/api/media/'];
const privatePaths = ['/admin', '/api/'];
const aiCrawlers = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended'];

export default function robots() {
  return {
    rules: [
      { userAgent: '*', allow: publicPaths, disallow: privatePaths },
      ...aiCrawlers.map(userAgent => ({ userAgent, allow: publicPaths, disallow: privatePaths }))
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL
  };
}
