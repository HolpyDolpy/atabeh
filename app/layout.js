import './globals.css';
import './redesign.css';
import './v24.css';
import './v25.css';
import './v26.css';
import './v28.css';
import './v30.css';
import './v31.css';
import './v32.css';
import './v33.css';
import './v34.css';
import './v35.css';
import './atabeh-brand.css';
import Header from '../components/Header';
import WhatsAppOrderButton from '../components/WhatsAppOrderButton';
import Footer from '../components/Footer';
import GlobalUX from '../components/GlobalUX';
import { Suspense } from 'react';
import { BUSINESS_NAME, SITE_ALTERNATE_NAMES, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL, absoluteUrl, jsonLd } from '../lib/seo';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [BUSINESS_NAME, 'منار عتبة للسجاد والموكيت', 'سجاد', 'سجاد فلسطين', 'موكيت', 'سجاد حسب الطلب', 'سجاد مقاسات خاصة'],
  authors: [{ name: BUSINESS_NAME, url: SITE_URL }],
  creator: BUSINESS_NAME,
  publisher: BUSINESS_NAME,
  icons: {
    icon: [{ url: '/favicon.png?v=2', type: 'image/png', sizes: '64x64' }, { url: '/icon-192.png?v=2', type: 'image/png', sizes: '192x192' }],
    shortcut: '/favicon.png?v=2',
    apple: '/apple-touch-icon.png'
  },
  openGraph: {
    type: 'website',
    locale: 'ar_PS',
    url: '/',
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: '/images/hero.webp', width: 1200, height: 1200, alt: SITE_NAME }]
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ['/images/hero.webp']
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 }
  }
};

export default function RootLayout({ children }) {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Store',
        '@id': `${SITE_URL}/#organization`,
        name: BUSINESS_NAME,
        alternateName: SITE_ALTERNATE_NAMES,
        description: SITE_DESCRIPTION,
        url: SITE_URL,
        logo: { '@type': 'ImageObject', url: absoluteUrl('/icon-512.png'), width: 512, height: 512 },
        address: { '@type': 'PostalAddress', streetAddress: 'شارع يافا', addressLocality: 'نابلس', addressCountry: 'PS' },
        sameAs: ['https://www.instagram.com/manar_atabeh_company/', 'https://www.facebook.com/manaralatabeh/']
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        alternateName: SITE_ALTERNATE_NAMES,
        inLanguage: 'ar',
        publisher: { '@id': `${SITE_URL}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${absoluteUrl('/shop')}?q={search_term_string}`,
          'query-input': 'required name=search_term_string'
        }
      }
    ]
  };
  return (
    <html lang="ar" dir="rtl">
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }} />
        <Suspense fallback={null}><GlobalUX /></Suspense>
        <Header />
        {children}
        <Footer />
        <WhatsAppOrderButton />
      </body>
    </html>
  );
}
