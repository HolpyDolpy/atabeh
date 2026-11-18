'use client';

import dynamic from 'next/dynamic';
import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Icon } from './Icons';
import { parseCarpetSizeMeters } from '../lib/pricing';
import { getRoomPreviewImage } from '../lib/roomPreviewShared';

const RoomPreview3D = dynamic(() => import('./RoomPreview3D'), {
  ssr: false,
  loading: () => <div className="room-studio-3d-loading">جاري تحميل المشهد ثلاثي الأبعاد…</div>
});

const ROOMS = [
  { id: 'living', label: 'غرفة المعيشة', image: '/images/room-living.webp' },
  { id: 'majlis', label: 'المجلس العربي', image: '/images/room-majlis.webp' },
  { id: 'bedroom', label: 'غرفة النوم', image: '/images/room-bedroom.webp' }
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
  const [closing, setClosing] = useState(false);
  const [room, setRoom] = useState(ROOMS[0]);
  const [customImage, setCustomImage] = useState('');
  const [threeFailed, setThreeFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const modalRef = useRef(null);
  const modalRootRef = useRef(null);
  const room3dRef = useRef(null);
  const previousBodyStateRef = useRef(null);
  const focusedBeforeOpenRef = useRef(null);
  const closeTimerRef = useRef(null);
  const openRef = useRef(false);
  const closingRef = useRef(false);

  const roomImage = customImage || room.image;
  const rugImage = getRoomPreviewImage({ roomPreviewImage, productImage, variantImage });
  const previewSizes = useMemo(() => {
    const available = sizes.filter(Boolean);
    return available.length ? available : [DEFAULT_SIZE, '160×230', '240×330', '280×380'];
  }, [sizes]);
  const selectedSize = activeSize || previewSizes[0];
  const rugDimensions = parsePreviewSize(selectedSize);
  const roomDimensions = DEFAULT_ROOM_SIZE;

  const restorePage = useCallback(() => {
    const previous = previousBodyStateRef.current;
    if (previous) {
      document.documentElement.style.overflow = previous.htmlOverflow;
      document.documentElement.style.scrollbarGutter = previous.htmlGutter;
      document.body.style.overflow = previous.bodyOverflow;
      document.body.style.paddingInlineEnd = previous.bodyPadding;
      previous.hiddenElements.forEach(({ element, inert, ariaHidden }) => {
        if (inert) element.inert = true;
        else element.removeAttribute('inert');
        if (ariaHidden == null) element.removeAttribute('aria-hidden');
        else element.setAttribute('aria-hidden', ariaHidden);
      });
      previousBodyStateRef.current = null;
    }
    if (focusedBeforeOpenRef.current && document.contains(focusedBeforeOpenRef.current)) focusedBeforeOpenRef.current.focus();
  }, []);

  const closeStudio = useCallback(() => {
    if (!openRef.current || closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      openRef.current = false;
      closingRef.current = false;
      setOpen(false);
      setClosing(false);
    }, 150);
  }, []);

  useEffect(() => () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    if (customImage) URL.revokeObjectURL(customImage);
  }, [customImage]);

  useEffect(() => {
    openRef.current = open;
    closingRef.current = closing;
  }, [closing, open]);

  useEffect(() => {
    if (!open) return undefined;
    const modalRoot = modalRootRef.current;
    const hiddenElements = [...document.body.children]
      .filter((element) => element !== modalRoot)
      .map((element) => ({ element, inert: element.hasAttribute('inert'), ariaHidden: element.getAttribute('aria-hidden') }));
    previousBodyStateRef.current = {
      htmlOverflow: document.documentElement.style.overflow,
      htmlGutter: document.documentElement.style.scrollbarGutter,
      bodyOverflow: document.body.style.overflow,
      bodyPadding: document.body.style.paddingInlineEnd,
      hiddenElements
    };
    const scrollbarWidth = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    document.documentElement.style.overflow = 'hidden';
    document.documentElement.style.scrollbarGutter = 'stable';
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth) document.body.style.paddingInlineEnd = `${scrollbarWidth}px`;
    hiddenElements.forEach(({ element }) => {
      element.inert = true;
      element.setAttribute('aria-hidden', 'true');
    });
    const focusTimer = window.setTimeout(() => modalRef.current?.focus(), 0);
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeStudio();
        return;
      }
      if (event.key !== 'Tab' || !modalRef.current) return;
      const focusable = [...modalRef.current.querySelectorAll('button,a,input,summary,[tabindex]:not([tabindex="-1"])')]
        .filter((element) => !element.disabled && element.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      restorePage();
    };
  }, [closeStudio, open, restorePage]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;
    let cancelled = false;
    QRCode.toDataURL(window.location.href, { width: 144, margin: 1, color: { dark: '#171717', light: '#ffffff' } })
      .then((url) => !cancelled && setQrCode(url))
      .catch(() => setQrCode(''));
    return () => { cancelled = true; };
  }, [open]);

  const on3dUnavailable = useCallback(() => {
    setThreeFailed(true);
    setNotice('تعذر تشغيل WebGL؛ عُرضت المعاينة المسطحة بدلاً منها.');
  }, []);

  function openStudio() {
    focusedBeforeOpenRef.current = document.activeElement;
    openRef.current = true;
    closingRef.current = false;
    setClosing(false);
    setThreeFailed(false);
    setNotice('');
    setResetOpen(false);
    setOpen(true);
  }

  function chooseRoom(nextRoom) {
    setRoom(nextRoom);
    if (customImage) setCustomImage('');
    setThreeFailed(false);
    setNotice('');
    setResetOpen(false);
  }

  function chooseFile(event) {
    const file = event.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    setCustomImage(URL.createObjectURL(file));
    setRoom({ id: 'custom', label: 'صورتك الخاصة', image: '' });
    setThreeFailed(false);
    setNotice('تم تحميل صورة الغرفة');
    setResetOpen(false);
  }

  function resetPreview() {
    room3dRef.current?.reset?.();
    setNotice('تمت إعادة ضبط المعاينة');
  }

  async function saveImage() {
    const dataUrl = room3dRef.current?.toDataURL?.();
    if (!dataUrl) {
      setNotice('الحفظ متاح بعد تجهيز المشهد ثلاثي الأبعاد.');
      return;
    }
    const link = document.createElement('a');
    link.download = `${product?.name || 'atabeh-room-preview'}.png`;
    link.href = dataUrl;
    link.click();
    setNotice('تم حفظ صورة السجادة');
  }

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: `${product?.name || 'السجادة'} في غرفتك`, text: 'شاهد شكل السجادة في الغرفة', url: window.location.href });
      else {
        await navigator.clipboard.writeText(window.location.href);
        setNotice('تم نسخ رابط المعاينة');
      }
    } catch {}
  }

  if (!rugImage) return null;

  const modal = <div ref={modalRootRef} className={`room-studio-modal-root ${closing ? 'is-closing' : ''}`}>
    <div className="room-studio-backdrop" onPointerDown={(event) => event.target === event.currentTarget && closeStudio()}>
      <section ref={modalRef} className="room-studio-shell" role="dialog" aria-modal="true" aria-labelledby="room-studio-title" tabIndex={-1} onPointerDown={(event) => event.stopPropagation()}>
        <header className="room-studio-header">
          <button type="button" className="room-studio-close" onClick={closeStudio} aria-label="إغلاق المعاينة">×</button>
          <h2 id="room-studio-title">جرّب {product?.name || 'السجادة'} في غرفتك</h2>
          <details className="room-studio-reset-menu" open={resetOpen} onToggle={(event) => setResetOpen(event.currentTarget.open)}>
            <summary aria-label="تغيير الغرفة وإعادة الضبط">إعادة الضبط <Icon name="chevron" size={14}/></summary>
            <div className="room-studio-reset-popover">
              <strong>اختر الخلفية</strong>
              <div className="room-studio-room-grid">{ROOMS.map((item) => <button type="button" key={item.id} className={room.id === item.id ? 'selected' : ''} onClick={() => chooseRoom(item)}><img src={item.image} alt="" loading="lazy"/><span>{item.label}</span></button>)}</div>
              <label className="room-studio-upload-link"><input type="file" accept="image/*" onChange={chooseFile}/><span>رفع صورة غرفتك</span></label>
              <div className="room-studio-reset-actions">
                <button type="button" onClick={resetPreview}>إعادة وضع السجادة</button>
                <button type="button" onClick={saveImage}>حفظ الصورة</button>
                <button type="button" onClick={share}>مشاركة</button>
              </div>
              {qrCode && <div className="room-studio-qr"><img src={qrCode} alt="رمز فتح المعاينة على الهاتف"/><span>امسح لفتحها على هاتفك</span></div>}
            </div>
          </details>
        </header>
        <div className="room-studio-canvas-wrap">
          <div className="room-studio-canvas" style={{ backgroundImage: `url("${roomImage}")` }} aria-label={`معاينة ${product?.name || 'السجادة'} في ${room.label}`}>
            {!threeFailed ? <RoomPreview3D ref={room3dRef} roomImage={roomImage} rugImage={rugImage} rugDimensions={rugDimensions} roomDimensions={roomDimensions} pileProfile={product?.category?.name || product?.name} onUnavailable={on3dUnavailable}/> : <div className="room-studio-flat-fallback" style={{ backgroundImage: `url("${rugImage}")` }} aria-label="معاينة مسطحة للسجادة"/>}
            <div className="room-studio-size-readout" aria-live="polite">{formatMeasurement(rugDimensions.width)} × {formatMeasurement(rugDimensions.length)} م</div>
          </div>
        </div>
        <div className="room-studio-size-dock">
          <div className="room-studio-size-row" aria-label="اختيار المقاس"><span>المقاس</span>{previewSizes.slice(0, 8).map((size) => <button type="button" key={size} className={selectedSize === size ? 'selected' : ''} onClick={() => onSizeChange?.(size)}>{size}</button>)}</div>
          <button type="button" className="room-studio-order" onClick={onOrder}><Icon name="bag" size={17}/> اطلب الآن</button>
        </div>
        {notice && <p className="room-studio-notice" role="status">{notice}</p>}
      </section>
    </div>
  </div>;

  return <>
    <button id="room-preview" type="button" className="room-studio-trigger" onClick={openStudio} aria-haspopup="dialog">
      <span className="room-studio-trigger-mark" aria-hidden="true"><span className="room-studio-cube"><i/><b/><em/></span></span>
      <span className="room-studio-trigger-copy"><small className="room-studio-trigger-kicker">استوديو الغرفة</small><strong>جرّب في غرفتك 3D</strong><span>شاهد المقاس الحقيقي قبل الشراء</span></span>
      <span className="room-studio-trigger-meta"><span>افتح المعاينة</span><b aria-hidden="true">←</b></span>
    </button>
    {open && typeof document !== 'undefined' ? createPortal(modal, document.body) : null}
  </>;
}
