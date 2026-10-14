import './globals.css';
import './redesign.css';
import './v24.css';
import './v25.css';
import './v26.css';
import './home-showcase.css';
import Header from '../components/Header';
import WhatsAppOrderButton from '../components/WhatsAppOrderButton';
import Footer from '../components/Footer';
import GlobalUX from '../components/GlobalUX';

export const metadata = {
  title: 'Atabeh Royal Carpet',
  description: 'عتبة للسجاد — اختر اللون والنقشة والمقاس المناسب لبيتك، وشاهد السعر قبل الطلب.'
};

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <body>
        <GlobalUX />
        <Header />
        {children}
        <Footer />
        <WhatsAppOrderButton />
      </body>
    </html>
  );
}
