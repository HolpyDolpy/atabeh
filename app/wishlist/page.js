import WishlistPage from '../../components/WishlistPage';

export const metadata={title:'المفضلة'};

export default function Wishlist(){
  return <main id="main-content"><section className="page-title wishlist-title"><div className="container"><span className="eyebrow">احتفظ باختياراتك</span><h1>المفضلة</h1><p>قطعك المحفوظة في مكان واحد، بدون إنشاء حساب.</p></div></section><section className="section"><div className="container"><WishlistPage/></div></section></main>;
}
