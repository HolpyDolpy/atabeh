'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { parseCarpetSizeMeters } from '../lib/pricing';
import { getRoomPreviewImage } from '../lib/roomPreviewShared';

const RoomPreview3D = dynamic(() => import('./RoomPreview3D'), {
  ssr: false,
  loading: () => <div className="room-studio-3d-loading">جاري تحميل المشهد ثلاثي الأبعاد…</div>
});

const ROOMS = [
  { id: 'living', label: 'غرفة المعيشة', english: 'Living room', image: '/images/room-living.webp' },
  { id: 'majlis', label: 'المجلس العربي', english: 'Arabic majlis', image: '/images/room-majlis.webp' },
  { id: 'bedroom', label: 'غرفة النوم', english: 'Bedroom', image: '/images/room-bedroom.webp' },
  { id: 'guest', label: 'الصالة الهادئة', english: 'Guest lounge', image: '/images/room-living.webp', position: 'center 58%' },
  { id: 'hall', label: 'مدخل البيت', english: 'Hallway / entrance', image: '/images/room-majlis.webp', position: 'center 62%' },
  { id: 'office', label: 'المكتب المنزلي', english: 'Home office', image: '/images/room-bedroom.webp', position: 'center 60%' }
];

const DEFAULT_SIZE = '2×2.90';
const DEFAULT_ROOM_SIZE = { width: 4, length: 3 };
const DEFAULT_RUG_SIZE = { width: 2, length: 2.9 };

function parsePreviewSize(value) {
  const parsed = parseCarpetSizeMeters(value);
  if (parsed) return parsed;
  const match = String(value || '').trim().replace(/,/g, '.').match(/^(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)$/i);
  if (match && Number(match[1]) > 20) return parseCarpetSizeMeters(`${Number(match[1]) / 100}x${Number(match[2]) / 100}`) || DEFAULT_RUG_SIZE;
  return DEFAULT_RUG_SIZE;
}

function formatMeasurement(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1') : '—';
}

export default function RoomPreviewStudio({ product, roomPreviewImage = '', productImage = '', variantImage = '', sizes = [], activeSize, onSizeChange, onOrder = () => {} }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('choose');
  const [room, setRoom] = useState(ROOMS[0]);
  const [customImage, setCustomImage] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [notice, setNotice] = useState('');
  const [threeFailed, setThreeFailed] = useState(false);
  const room3dRef = useRef(null);

  const roomImage = customImage || room.image;
  const rugImage = getRoomPreviewImage({ roomPreviewImage, productImage, variantImage });
  const previewSizes = useMemo(() => {
    const available = sizes.filter(Boolean);
    return available.length ? available : [DEFAULT_SIZE, '160×230', '240×330', '280×380'];
  }, [sizes]);
  const selectedSize = activeSize || previewSizes[0];
  const rugDimensions = parsePreviewSize(selectedSize);
  const roomDimensions = DEFAULT_ROOM_SIZE;
  const on3dUnavailable = useCallback(() => {
    setThreeFailed(true);
    setNotice('تعذر تشغيل WebGL؛ المعاينة ثلاثية الأبعاد غير متاحة على هذا الجهاز.');
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnEscape = (event) => event.key === 'Escape' && setOpen(false);
    const scrollY = window.scrollY;
    const bodyStyle = document.body.style;
    const documentStyle = document.documentElement.style;
    const previousBodyStyle = { position: bodyStyle.position, top: bodyStyle.top, width: bodyStyle.width, overflow: bodyStyle.overflow };
    const previousDocumentOverflow = documentStyle.overflow;
    document.body.classList.add('room-studio-open');
    bodyStyle.position = 'fixed';
    bodyStyle.top = `-${scrollY}px`;
    bodyStyle.width = '100%';
    bodyStyle.overflow = 'hidden';
    documentStyle.overflow = 'hidden';
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.classList.remove('room-studio-open');
      bodyStyle.position = previousBodyStyle.position;
      bodyStyle.top = previousBodyStyle.top;
      bodyStyle.width = previousBodyStyle.width;
      bodyStyle.overflow = previousBodyStyle.overflow;
      documentStyle.overflow = previousDocumentOverflow;
      window.scrollTo(0, scrollY);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;
    let cancelled = false;
    QRCode.toDataURL(window.location.href, { width: 168, margin: 1, color: { dark: '#171717', light: '#ffffff' } })
      .then((url) => !cancelled && setQrCode(url))
      .catch(() => setQrCode(''));
    return () => { cancelled = true; };
  }, [open]);

  useEffect(() => () => {
    if (customImage) URL.revokeObjectURL(customImage);
  }, [customImage]);

  function openStudio() {
    setMode('choose');
    setThreeFailed(false);
    setNotice('');
    setOpen(true);
  }

  function chooseRoom(nextRoom) {
    setRoom(nextRoom);
    setCustomImage('');
    setNotice('');
    setMode('studio');
  }

  function chooseFile(event) {
    const file = event.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    if (customImage) URL.revokeObjectURL(customImage);
    setCustomImage(URL.createObjectURL(file));
    setRoom({ id: 'custom', label: 'صورتك الخاصة', english: 'Your room', image: '' });
    setNotice('تم تحميل صورة الغرفة');
    setMode('studio');
  }

  function reset() {
    room3dRef.current?.reset?.();
    setNotice('');
  }

  async function saveImage() {
    if (threeFailed) return;
    const dataUrl = room3dRef.current?.toDataURL?.();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.download = `${product?.name || 'atabeh-room-preview'}.png`;
    link.href = dataUrl;
    link.click();
    setNotice('تم حفظ صورة المعاينة ثلاثية الأبعاد');
  }

  async function share() {
    const shareData = { title: `${product?.name || 'سجاد Atabeh'} في غرفتك`, text: 'شاهد شكل السجادة في الغرفة', url: window.location.href };
    try {
      if (navigator.share) await navigator.share(shareData);
      else {
        await navigator.clipboard.writeText(window.location.href);
        setNotice('تم نسخ رابط المعاينة');
      }
    } catch {}
  }

  if (!rugImage) return null;

  return <>
    <button type="button" className="room-studio-trigger" onClick={openStudio} aria-haspopup="dialog">
      <span className="room-studio-trigger-mark" aria-hidden="true"><span className="room-studio-cube"><i /><b /><em /></span></span>
      <span className="room-studio-trigger-copy"><small className="room-studio-trigger-kicker">استوديو الغرفة</small><strong>جرّب في غرفتك 3D</strong><span>شاهد المقاس الحقيقي قبل الشراء</span></span>
      <span className="room-studio-trigger-meta"><span>افتح المعاينة</span><b aria-hidden="true">←</b></span>
    </button>

    {open && <div className="room-studio-backdrop" role="presentation">
      <section className={`room-studio-shell ${mode === 'studio' ? 'is-studio' : 'is-picker'}`} role="dialog" aria-modal="true" aria-labelledby="room-studio-title">
        <header className="room-studio-header">
          <div className="room-studio-actions-left">
              <button type="button" className="room-studio-quiet" onClick={() => setOpen(false)}>× <span>إغلاق</span></button>
            {mode === 'studio' && <>
              <button type="button" className="room-studio-quiet" onClick={() => setMode('choose')}>⌂ <span>تغيير الغرفة</span></button>
              <button type="button" className="room-studio-quiet" onClick={() => room3dRef.current?.rotateBy?.(15)}>↻ <span>تدوير</span></button>
              <button type="button" className="room-studio-quiet" onClick={reset}>↶ <span>إعادة الضبط</span></button>
              <button type="button" className="room-studio-quiet" onClick={saveImage}>↓ <span>حفظ الصورة</span></button>
              <button type="button" className="room-studio-quiet" onClick={share}>⌯ <span>مشاركة</span></button>
            </>}
          </div>
          <button type="button" className="room-studio-order" onClick={onOrder}>🛒 اطلب الآن</button>
        </header>

        {mode === 'choose' ? <div className="room-studio-picker">
          <div className="room-studio-upload-column">
            <h2 id="room-studio-title">شاهد هذه السجادة <em>في غرفتك</em></h2>
            <label className="room-studio-upload">
              <input type="file" accept="image/*" onChange={chooseFile} />
              <span className="room-studio-upload-icon">▧</span>
              <strong>اسحب صورة غرفتك هنا</strong>
              <span>أو اختر صورة من جهازك</span>
            </label>
            <button type="button" className="room-studio-photo-help" onClick={() => setNotice('صوّر الغرفة من الأمام، واترك مساحة واضحة للأرضية حتى تظهر السجادة بشكل طبيعي.')}>كيف تلتقط الصورة المناسبة؟</button>
            <div className="room-studio-phone-card">
              {qrCode ? <img src={qrCode} alt="رمز فتح المعاينة على الهاتف" /> : <div className="room-studio-qr-fallback" aria-hidden="true">▦</div>}
              <div><strong>تابع على هاتفك</strong><span>امسح الرمز بكاميرا هاتفك</span><button type="button" onClick={share}>نسخ رابط المعاينة</button></div>
            </div>
          </div>
          <div className="room-studio-room-column">
            <p>أو جرّب إحدى غرفنا</p>
            <div className="room-studio-room-grid">{ROOMS.map((item) => <button type="button" key={item.id} className="room-studio-room-card" onClick={() => chooseRoom(item)}>
              <img src={item.image} alt="" loading="lazy" style={item.position ? { objectPosition: item.position } : undefined} />
              <span>{item.label}<small>{item.english}</small></span>
            </button>)}</div>
          </div>
        </div> : <div className="room-studio-canvas-wrap">
          <div className={`room-studio-canvas ${threeFailed ? 'is-unavailable' : 'is-webgl'}`} aria-label={`معاينة ثلاثية الأبعاد ${product?.name || 'السجادة'} في ${room.label}`}>
            {threeFailed ? <div className="room-studio-3d-unavailable" role="status">المعاينة ثلاثية الأبعاد غير متاحة على هذا الجهاز.</div> : <RoomPreview3D ref={room3dRef} roomImage={roomImage} rugImage={rugImage} rugDimensions={rugDimensions} roomDimensions={roomDimensions} onUnavailable={on3dUnavailable} />}
          </div>
          <footer className="room-studio-product-bar">
            <div className="room-studio-product-summary"><img src={rugImage} alt="" /><div><strong>{product?.name || 'سجادة Atabeh'}</strong><span>{formatMeasurement(rugDimensions.width)} × {formatMeasurement(rugDimensions.length)} م</span></div></div>
            <div className="room-studio-size-row"><span>المقاس:</span>{previewSizes.slice(0, 8).map((size) => <button type="button" key={size} className={selectedSize === size ? 'selected' : ''} onClick={() => onSizeChange?.(size)}>{size}</button>)}</div>
          </footer>
        </div>}
        {notice && <p className="room-studio-notice" role="status">{notice}</p>}
      </section>
    </div>}
  </>;
}
