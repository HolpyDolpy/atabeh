import './storefront.css';
import { IBM_Plex_Sans_Arabic, Noto_Kufi_Arabic } from 'next/font/google';
import Header from '../components/Header';
import WhatsAppOrderButton from '../components/WhatsAppOrderButton';
import Footer from '../components/Footer';
import GlobalUX from '../components/GlobalUX';
import LocaleDocument from '../components/LocaleDocument';
import { Suspense } from 'react';
import { BUSINESS_NAME, SITE_ALTERNATE_NAMES, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL, absoluteUrl, jsonLd } from '../lib/seo';
import { BRAND_AR, FACEBOOK_URL, INSTAGRAM_URL, STORE_BRANCHES } from '../lib/businessIdentity';
import CartDrawer from '../components/CartDrawer';

const bodyFont = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '600'],
  display: 'swap',
  variable: '--font-body'
});

const headingFont = Noto_Kufi_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['500', '700'],
  display: 'swap',
  variable: '--font-heading'
});

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [BUSINESS_NAME, 'منار العتبة للسجاد والموكيت', 'سجاد نابلس', 'محل سجاد نابلس', 'محلات سجاد في نابلس', 'معارض سجاد نابلس', 'موكيت نابلس', 'carpets Nablus', 'carpet store Nablus', 'rug shop Nablus', 'سجاد', 'سجاد فلسطين', 'موكيت', 'سجاد حسب الطلب', 'سجاد مقاسات خاصة'],
  authors: [{ name: BUSINESS_NAME, url: SITE_URL }],
  creator: BUSINESS_NAME,
  publisher: BUSINESS_NAME,
  icons: {
    icon: [{ url: '/manar-favicon.png', type: 'image/png', sizes: '64x64' }, { url: '/icon-192.png?v=3', type: 'image/png', sizes: '192x192' }],
    shortcut: '/manar-favicon.png',
    apple: '/icon-192.png?v=3'
  },
  openGraph: {
    type: 'website',
    locale: 'ar_PS',
    url: '/',
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: '/images/room-living.webp', width: 1200, height: 800, alt: SITE_NAME }]
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ['/images/room-living.webp']
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 }
  },
  alternates: { canonical: '/', languages: { ar: '/', en: '/en' } }
};

export default function RootLayout({ children }) {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: BUSINESS_NAME,
        alternateName: SITE_ALTERNATE_NAMES,
        description: SITE_DESCRIPTION,
        url: `${SITE_URL}/`,
        sameAs: [FACEBOOK_URL, INSTAGRAM_URL],
        subOrganization: STORE_BRANCHES.map(branch => ({ '@id': `${SITE_URL}/#store-${branch.id}` })),
        contactPoint: STORE_BRANCHES.map(branch => ({ '@type': 'ContactPoint', contactType: 'customer service', areaServed: 'PS', telephone: branch.telephone, availableLanguage: ['ar'] })),
        logo: { '@type': 'ImageObject', url: absoluteUrl('/icon-512.png?v=3'), width: 512, height: 512 },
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
      },
      ...STORE_BRANCHES.map(branch => ({
        '@type': 'Store',
        '@id': `${SITE_URL}/#store-${branch.id}`,
        name: BUSINESS_NAME,
        description: `${BRAND_AR} — ${branch.name} في نابلس`,
        url: `${SITE_URL}${branch.pagePath}`,
        ...(branch.mapsUrl ? { hasMap: branch.mapsUrl } : {}),
        telephone: branch.telephone,
        parentOrganization: { '@id': `${SITE_URL}/#organization` },
        address: {
          '@type': 'PostalAddress',
          streetAddress: branch.streetAddress,
          addressLocality: 'نابلس',
          addressRegion: 'محافظة نابلس',
          addressCountry: 'PS'
        },
        mainEntityOfPage: `${SITE_URL}/contact`
      }))
    ]
  };
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body className={`${bodyFont.variable} ${headingFont.variable}`}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }} />
        <div id="site-shell">
          <LocaleDocument />
          <Suspense fallback={null}><GlobalUX /></Suspense>
          <Header />
          {children}
          <Footer />
          <WhatsAppOrderButton />
        </div>
        <CartDrawer />
      </body>
    </html>
  );
}
