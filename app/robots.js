import { SITE_URL } from '../lib/seo';

const privatePaths = ['/admin/', '/account/', '/api/', '/cart/', '/checkout/', '/login/', '/logout/', '/register/'];
const aiCrawlers = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended'];

export default function robots() {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: privatePaths },
      ...aiCrawlers.map(userAgent => ({ userAgent, allow: '/', disallow: privatePaths }))
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL
  };
}
