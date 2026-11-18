import Link from 'next/link';
import { notFound } from 'next/navigation';
import HeroMedia from '../../../components/HeroMedia';
import ProductCard from '../../../components/ProductCard';
import StoreImage from '../../../components/StoreImage';
import { getHomepageCatalog, getShopProducts } from '../../../lib/catalogCache';
import { getPublicHomeSettings } from '../../../lib/siteSettings';
import { getDictionary } from '../../../lib/i18n';
import ProductPage from '../../product/[slug]/page';
import CartPage from '../../cart/page';
import CheckoutPage from '../../checkout/page';
import GuidesPage from '../../guides/page';
import GuidePage from '../../guides/[slug]/page';

export const revalidate = 300;
export const metadata = {
  title: 'Carpets for every room',
  description: 'Shop rugs and carpets from Manar Al Atabeh in Nablus.',
  alternates: { canonical: '/en', languages: { ar: '/', en: '/en' } },
  openGraph: { locale: 'en_US', url: '/en' }
};

async function EnglishHome() {
  const t = getDictionary('en');
  const [home, catalog] = await Promise.all([getPublicHomeSettings(), getHomepageCatalog()]);
  const heroPoster = home.heroPoster || '/images/room-living.webp';
  return <main id="main-content" className="locale-en" dir="ltr">
    <section className="locale-en-hero" style={{ backgroundImage: `url("${heroPoster}")` }}><HeroMedia video={home.heroVideo || '/media/hero-latest.mp4'} poster={heroPoster}/><div className="locale-en-hero-copy"><span>MANAR AL ATABEH · NABLUS</span><h1>{t['english.homeTitle']}</h1><p>{t['english.homeIntro']}</p><Link className="btn btn-primary" href="/en/shop">{t['english.shop']}</Link></div></section>
    {catalog.categories.length > 0 && <section className="locale-en-section"><div className="container"><div className="locale-en-heading"><div><small>{t['english.collections']}</small><h2>Made for the way your home feels.</h2></div><Link href="/en/shop">{t['english.allRugs']} →</Link></div><div className="locale-en-categories">{catalog.categories.slice(0, 6).map(category => <Link href={`/en/shop?category=${encodeURIComponent(category.slug)}`} key={category.id}><StoreImage src={category.image || '/images/room-living.webp'} alt={category.name} fill sizes="(max-width: 680px) 72vw, 20vw"/><span>{category.name}</span></Link>)}</div></div></section>}
    {catalog.featured.length > 0 && <section className="locale-en-section locale-en-products"><div className="container"><div className="locale-en-heading"><div><small>{t['english.collections']}</small><h2>Rugs worth living with.</h2></div><Link href="/en/shop">{t['english.allRugs']} →</Link></div><div className="locale-en-grid">{catalog.featured.map(product => <ProductCard key={product.id} product={product} locale="en"/>)}</div></div></section>}
  </main>;
}

async function EnglishShop({ searchParams }) {
  const t = getDictionary('en');
  const query = await searchParams;
  const q = String(query?.q || '').slice(0, 80).trim();
  const category = String(query?.category || '').slice(0, 80).trim();
  const where = { active: true, ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}), ...(category ? { category: { slug: category } } : {}) };
  const products = await getShopProducts(where, [{ featured: 'desc' }, { bestseller: 'desc' }, { name: 'asc' }], 60, false);
  const filtered = products;
  return <main id="main-content" className="locale-en locale-en-shop" dir="ltr"><section className="locale-en-page-title"><div className="container"><small>MANAR AL ATABEH CARPETS</small><h1>{t['english.shopTitle']}</h1><p>{t['english.shopIntro']}</p></div></section><section className="locale-en-section"><div className="container"><div className="locale-en-heading"><h2>{filtered.length} {t['english.products']}</h2><Link href="/en">← Home</Link></div><div className="locale-en-grid">{filtered.map(product => <ProductCard key={product.id} product={product} locale="en"/>)}</div></div></section></main>;
}

export default async function EnglishEntry({ params, searchParams }) {
  const segments = (await params)?.slug || [];
  if (!segments.length) return <EnglishHome/>;
  if (segments[0] === 'shop') return <EnglishShop searchParams={searchParams}/>;
  if (segments[0] === 'product' && segments[1]) return <div className="locale-en locale-en-product"><ProductPage params={Promise.resolve({ slug: segments[1] })}/></div>;
  if (segments[0] === 'cart') return <div className="locale-en"><CartPage/></div>;
  if (segments[0] === 'checkout') return <div className="locale-en"><CheckoutPage/></div>;
  if (segments[0] === 'guides' && segments[1]) return <div className="locale-en"><GuidePage params={Promise.resolve({ slug: segments[1] })}/></div>;
  if (segments[0] === 'guides') return <div className="locale-en"><GuidesPage/></div>;
  notFound();
}
