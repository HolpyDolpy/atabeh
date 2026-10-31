import { SITE_URL } from '../lib/seo';

// Images in the sitemap are delivered through public /api/media/ routes.
// Keep everything else under /api/ blocked from crawling.
const publicPaths = ['/', '/api/media/'];
const privatePaths = ['/admin/', '/account/', '/api/', '/cart/', '/checkout/', '/login/', '/logout/', '/register/'];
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
