import Link from 'next/link';
import { Icon } from './Icons';
import StoreImage from './StoreImage';
import { FACEBOOK_URL, INSTAGRAM_URL, STORE_BRANCHES } from '../lib/businessIdentity';

export default function Footer(){
  const socials=[
    {url: INSTAGRAM_URL,label:'Instagram',icon:'instagram'},
    {url: FACEBOOK_URL,label:'Facebook',icon:'facebook'}
  ];

  return <>
    <footer className="footer"><div className="container footer-grid">
      <div className="footer-brand"><StoreImage src="/images/logo.webp" alt="Manar Al Atabeh Carpets" width={140} height={76} sizes="140px" quality={75} style={{width:140,height:76,objectFit:"contain"}}/><p><strong>Manar Al Atabeh Carpets</strong> — منار العتبة للسجاد والموكيت في نابلس. سجاد وموكيت ومقاسات مختلفة.</p><p><Link href={STORE_BRANCHES[0].pagePath}>فرع شارع يافا</Link>: <a href={`tel:${STORE_BRANCHES[0].telephone}`} dir="ltr">{STORE_BRANCHES[0].phoneDisplay}</a></p><p><Link href={STORE_BRANCHES[1].pagePath}>فرع شارع غرناطة</Link>: <a href={`tel:${STORE_BRANCHES[1].telephone}`} dir="ltr">{STORE_BRANCHES[1].phoneDisplay}</a></p>
        {socials.length?<div className="footer-socials" aria-label="تابعنا على مواقع التواصل">{socials.map(s=><a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={s.label} title={s.label}><Icon name={s.icon} size={20}/></a>)}</div>:null}
      </div>
      <div><h3>التسوق</h3><p><Link href="/shop">كل المنتجات</Link></p><p><Link href="/shop?filter=new">وصل حديثاً</Link></p><p><Link href="/shop?filter=best">الأكثر مبيعاً</Link></p><p><Link href="/sale">العروض</Link></p></div>
      <div><h3>الأقسام</h3><p><Link href="/shop">كل الأنواع</Link></p><p><Link href="/shop?filter=best">الأكثر طلباً</Link></p><p><Link href="/shop?filter=new">جديد المتجر</Link></p><p><Link href="/contact">اطلب مساعدة</Link></p></div>
      <div><h3>خدمة العملاء</h3><p><Link href="/about">من نحن</Link></p><p><Link href="/contact">تواصل معنا — الفرعان</Link></p><p><Link href="/carpets-nablus">سجاد وموكيت نابلس</Link></p><p><Link href="/guides">أدلة اختيار السجاد</Link></p><p><Link href="/business-info">معلومات Manar Al Atabeh Carpets</Link></p><p><Link href="/site-map">خريطة الموقع</Link></p><p><Link href="/account">طلباتي</Link></p><p><Link href="/returns">التبديل والإرجاع</Link></p><p><Link href="/shipping">الشحن والتوصيل</Link></p><p><Link href="/privacy">سياسة الخصوصية</Link></p></div>
    </div><div className="container footer-bottom"><span>© 2026 Manar Al Atabeh Carpets</span><span>جميع الحقوق محفوظة</span></div><div className="container footer-credit">Everest Solutions</div></footer>
  </>;
}
