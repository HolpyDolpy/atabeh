import { SITE_URL } from '../lib/seo';

// Public image assets are served via API routes and must be crawlable.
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
