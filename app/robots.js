import { SITE_URL } from '../lib/seo';

// Public R2 media is served before Next.js by the Worker fast path. Keep
// private APIs, customer flows and common scanner paths out of crawl queues.
const publicPaths = ['/', '/api/media/'];
const privatePaths = ['/admin', '/admin-access', '/api/', '/account', '/cart', '/checkout', '/login', '/logout', '/register', '/forgot-password', '/reset-password', '/verify-email', '/wp-admin', '/wp-login.php', '/xmlrpc.php', '/.env', '/.git/'];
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
