import { brandedPageMetadata } from '../../lib/seo';
import Link from 'next/link';
import { getSaleSummary, sortByHighestDiscount } from '../../lib/sale';
import ProductCard from '../../components/ProductCard';
import { Icon } from '../../components/Icons';
import { getSaleCatalog } from '../../lib/catalogCache';

export const revalidate=300;
export const metadata = brandedPageMetadata({
  title: "عروض السجاد والموكيت في نابلس",
  description: "اكتشف عروض السجاد والموكيت لدى منار العتبة للسجاد والموكيت في نابلس. اختر لون السجادة ومقاسها وتعرّف على السعر قبل الطلب.",
  path: "/sale"
});

const FILTERS=[
  {id:'all',label:'كل العروض'},
  {id:'to-20',label:'حتى 20%'},
  {id:'20-40',label:'20–40%'},
  {id:'over-40',label:'+40%'}
];

function matchesFilter(percent,filter){
  if(filter==='to-20')return percent<=20;
  if(filter==='20-40')return percent>20&&percent<=40;
  if(filter==='over-40')return percent>40;
  return true;
}

export default async function SalePage({searchParams}) {
  const params=await searchParams;
  const filter=FILTERS.some(item=>item.id===params?.discount)?params.discount:'all';
  const saleEndDate=process.env.SALE_ENDS_AT||process.env.NEXT_PUBLIC_SALE_ENDS_AT||null;
  const candidates=await getSaleCatalog();
  const active=sortByHighestDiscount(candidates,saleEndDate).map(product=>({product,sale:getSaleSummary(product,{endDate:saleEndDate})})).filter(item=>item.sale);
  const products=active.filter(item=>matchesFilter(item.sale.percentValue,filter));
  const countdown=active.map(item=>item.sale).find(sale=>sale.countdown)?.countdown;
  return <main id="main-content">
    <div className="sale-page-hero"><div className="container"><span className="eyebrow"><Icon name="tag" size={17}/> عروض منار العتبة</span><h1>خصومات محسوبة من السعر الحقيقي.</h1><p>مرتبة من أعلى نسبة خصم. اختر المقاس لترى السعر النهائي قبل الطلب.</p>{countdown&&<time>{countdown}</time>}</div></div>
    <section className="section sale-page-results"><div className="container"><div className="section-head"><div><span className="eyebrow">الأعلى خصماً أولاً</span><h2>{products.length} منتج في العروض</h2></div><Link className="text-link" href="/shop">كل السجاد</Link></div>
      {active.length>0&&<nav className="sale-filter-chips" aria-label="تصفية العروض حسب نسبة الخصم">{FILTERS.map(item=><Link key={item.id} className={filter===item.id?'active':''} aria-current={filter===item.id?'page':undefined} href={item.id==='all'?'/sale':`/sale?discount=${item.id}`}>{item.label}</Link>)}</nav>}
      {products.length?<div className="grid products products-v5 sale-products-grid">{products.map(({product},index)=><ProductCard key={product.id} product={product} saleEndDate={saleEndDate} topDeal={index<3}/>)}</div>:<div className="empty-state"><h2>{active.length?'لا توجد عروض بهذه النسبة':'لا توجد عروض الآن'}</h2><p>{active.length?'اختر فئة خصم أخرى لمشاهدة المنتجات المتاحة.':'ستظهر الخصومات هنا فور إضافة سعر سابق أعلى من السعر الحالي.'}</p><Link className="btn btn-primary" href={active.length?'/sale':'/shop'}>{active.length?'عرض كل العروض':'تصفح كل السجاد'}</Link></div>}
    </div></section>
  </main>;
}
