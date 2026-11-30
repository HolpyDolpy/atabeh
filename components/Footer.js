import Link from 'next/link';
import { Icon } from './Icons';
import StoreImage from './StoreImage';
import { FACEBOOK_URL, INSTAGRAM_URL } from '../lib/businessIdentity';

export default function Footer(){
  return <footer className="footer clean-footer"><div className="container clean-footer-grid">
    <div className="footer-brand"><StoreImage src="/images/logo.webp" alt="منار العتبة للسجاد والموكيت" width={132} height={72} sizes="132px" quality={75}/><p>سجاد وموكيت مختار بعناية، بمقاسات وأسعار واضحة قبل زيارة المعرض.</p><div className="footer-socials"><a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Instagram"><Icon name="instagram" size={20}/></a><a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Icon name="facebook" size={20}/></a></div></div>
    <div><h3>تصفّح</h3><p><Link prefetch={false} href="/shop">كل السجاد</Link></p><p><Link prefetch={false} href="/shop?filter=new">وصل حديثاً</Link></p><p><Link prefetch={false} href="/sale">العروض</Link></p><p><Link prefetch={false} href="/about">من نحن</Link></p><p><Link prefetch={false} className="footer-admin-link" href="/admin-access"><Icon name="lock" size={14}/> دخول الإدارة</Link></p></div>
    <div><h3>مساعدة</h3><p><Link prefetch={false} href="/guides">أدلة اختيار السجاد</Link></p><p><Link prefetch={false} href="/shipping">الشحن والتوصيل</Link></p><p><Link prefetch={false} href="/returns">التبديل والإرجاع</Link></p><p><Link prefetch={false} href="/privacy">الخصوصية</Link></p></div>
  </div><div className="container footer-bottom"><span>© 2026 Manar Al Atabeh Carpets</span><span>جميع الحقوق محفوظة</span></div></footer>;
}
