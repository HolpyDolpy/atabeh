'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { parseCarpetSizeMeters } from '../lib/pricing';
import { getRoomPreviewImage } from '../lib/roomPreviewShared';
import { clampFlatPosition, getFlatPositionBounds } from '../lib/roomPreviewGeometry';

const RoomPreview3D = dynamic(() => import('./RoomPreview3D'), {
  ssr: false,
  loading: () => <div className="room-studio-3d-loading">جاري تحميل المشهد ثلاثي الأبعاد…</div>
});

const ROOMS = [
  { id: 'living', label: 'غرفة المعيشة', english: 'Living room', image: '/images/room-living.webp', floorAnchor: 72, floorTop: 0.61 },
  { id: 'majlis', label: 'المجلس العربي', english: 'Arabic majlis', image: '/images/room-majlis.webp', floorAnchor: 70, floorTop: 0.61 },
  { id: 'bedroom', label: 'غرفة النوم', english: 'Bedroom', image: '/images/room-bedroom.webp', floorAnchor: 73, floorTop: 0.66 },
  { id: 'guest', label: 'الصالة الهادئة', english: 'Guest lounge', image: '/images/room-living.webp', position: 'center 58%', floorAnchor: 70, floorTop: 0.61 },
  { id: 'hall', label: 'مدخل البيت', english: 'Hallway / entrance', image: '/images/room-majlis.webp', position: 'center 62%', floorAnchor: 68, floorTop: 0.61 },
  { id: 'office', label: 'المكتب المنزلي', english: 'Home office', image: '/images/room-bedroom.webp', position: 'center 60%', floorAnchor: 71, floorTop: 0.66 }
];

const DEFAULT_SIZE = '2×2.90';
const DEFAULT_ROOM_SIZE = { width: 4, length: 3 };
const DEFAULT_RUG_SIZE = { width: 2, length: 2.9 };
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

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
  const [drag, setDrag] = useState(null);
  const [rotateDrag, setRotateDrag] = useState(null);
  const [position, setPosition] = useState({ x: 0, y: 70 });
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [qrCode, setQrCode] = useState('');
  const [notice, setNotice] = useState('');
  const [threeMode, setThreeMode] = useState(true);
  const [threeFailed, setThreeFailed] = useState(false);
  const [roomWidth, setRoomWidth] = useState(String(DEFAULT_ROOM_SIZE.width));
  const [roomLength, setRoomLength] = useState(String(DEFAULT_ROOM_SIZE.length));
  const stageRef = useRef(null);
  const room3dRef = useRef(null);
  const rugRef = useRef(null);

  const roomImage = customImage || room.image;
  const rugImage = getRoomPreviewImage({ roomPreviewImage, productImage, variantImage });
  const previewSizes = useMemo(() => {
    const available = sizes.filter(Boolean);
    return available.length ? available : [DEFAULT_SIZE, '160×230', '240×330', '280×380'];
  }, [sizes]);
  const selectedSize = activeSize || previewSizes[0];
  const rugDimensions = parsePreviewSize(selectedSize);
  const calibratedRoomWidth = Number(roomWidth) > 0 ? Number(roomWidth) : DEFAULT_ROOM_SIZE.width;
  const calibratedRoomLength = Number(roomLength) > 0 ? Number(roomLength) : DEFAULT_ROOM_SIZE.length;
  const widthScale = (rugDimensions.width / calibratedRoomWidth) / (DEFAULT_RUG_SIZE.width / DEFAULT_ROOM_SIZE.width);
  const lengthScale = (rugDimensions.length / calibratedRoomLength) / (DEFAULT_RUG_SIZE.length / DEFAULT_ROOM_SIZE.length);
  const measurementScale = clamp(Math.min(widthScale, lengthScale), 0.35, 2.2);
  const visualScale = Number((scale * measurementScale).toFixed(3));
  const roomDimensions = { width: calibratedRoomWidth, length: calibratedRoomLength };
  const getFloorPosition = useCallback((nextRoom = room) => ({ x: 0, y: nextRoom.floorAnchor ?? 70 }), [room]);
  const getFlatBounds = useCallback(() => {
    const stage = stageRef.current;
    const rug = rugRef.current;
    const floorY = getFloorPosition().y;
    if (!stage || !rug) return { minX: -34, maxX: 34, minY: floorY, maxY: floorY };
    const bounds = getFlatPositionBounds({
      stageWidth: stage.clientWidth,
      stageHeight: stage.clientHeight,
      rugWidth: rug.offsetWidth,
      rugHeight: rug.offsetHeight,
      scale: visualScale,
      rotation
    });
    return { ...bounds, minY: floorY, maxY: floorY };
  }, [getFloorPosition, rotation, visualScale]);
  const on3dUnavailable = useCallback(() => {
    setThreeFailed(true);
    setThreeMode(false);
    setNotice('تعذر تشغيل WebGL؛ تم فتح المعاينة ثنائية الأبعاد بدلاً منها.');
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnEscape = (event) => event.key === 'Escape' && setOpen(false);
    document.body.classList.add('room-studio-open');
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.classList.remove('room-studio-open');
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

  useEffect(() => {
    if (!drag) return undefined;
    const move = (event) => {
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      const bounds = getFlatBounds();
      const floorY = getFloorPosition().y;
      setPosition(clampFlatPosition({
        x: drag.x + (dx / rect.width) * 100,
        y: floorY
      }, bounds));
    };
    const stop = () => setDrag(null);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
  }, [drag, getFlatBounds, getFloorPosition]);

  useEffect(() => {
    if (!open || (threeMode && !threeFailed)) return;
    const bounds = getFlatBounds();
    setPosition((current) => clampFlatPosition(current, bounds));
  }, [getFlatBounds, open, threeFailed, threeMode]);

  useEffect(() => {
    if (!rotateDrag) return undefined;
    const move = (event) => {
      const angle = Math.atan2(event.clientY - rotateDrag.centerY, event.clientX - rotateDrag.centerX) * (180 / Math.PI);
      setRotation(Math.round(rotateDrag.rotation + angle - rotateDrag.startAngle));
    };
    const stop = () => setRotateDrag(null);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
  }, [rotateDrag]);

  function openStudio() {
    setMode('studio');
    setPosition(getFloorPosition());
    setScale(1);
    setRotation(0);
    setThreeMode(true);
    setThreeFailed(false);
    setNotice('');
    setOpen(true);
  }

  function chooseRoom(nextRoom) {
    setRoom(nextRoom);
    setCustomImage('');
    setPosition(getFloorPosition(nextRoom));
    setScale(1);
    setRotation(0);
    setThreeMode(!threeFailed);
    setNotice('');
    setMode('studio');
  }

  function chooseFile(event) {
    const file = event.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    if (customImage) URL.revokeObjectURL(customImage);
    setCustomImage(URL.createObjectURL(file));
    setRoom({ id: 'custom', label: 'صورتك الخاصة', english: 'Your room', image: '', floorAnchor: 64, floorTop: 0.62 });
    setPosition({ x: 0, y: 64 });
    setScale(1);
    setRotation(0);
    setNotice('تم تحميل صورة الغرفة');
    setMode('studio');
  }

  function reset() {
    if (threeMode && !threeFailed) {
      room3dRef.current?.reset?.();
      setNotice('');
      return;
    }
    setPosition(getFloorPosition());
    setScale(1);
    setRotation(0);
  }

  function beginDrag(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect) return;
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const distance = Math.hypot(event.clientX - centerX, event.clientY - centerY);
    const ringRadius = Math.min(rect.width, rect.height) * 0.6;
    if (distance < ringRadius - 30) {
      event.currentTarget.setPointerCapture?.(event.pointerId);
      setDrag({ startX: event.clientX, startY: event.clientY, x: position.x, y: position.y });
      return;
    }
    setRotateDrag({
      centerX,
      centerY,
      startAngle: Math.atan2(event.clientY - centerY, event.clientX - centerX) * (180 / Math.PI),
      rotation
    });
  }

  function zoomWithWheel(event) {
    event.preventDefault();
    setScale((value) => clamp(Number((value + (event.deltaY < 0 ? 0.06 : -0.06)).toFixed(2)), 0.6, 1.6));
  }

  async function saveImage() {
    if (threeMode && !threeFailed) {
      const dataUrl = await room3dRef.current?.toDataURL?.();
      if (dataUrl) {
        const link = document.createElement('a');
        link.download = `${product?.name || 'atabeh-room-preview'}.png`;
        link.href = dataUrl;
        link.click();
        setNotice('تم حفظ صورة المعاينة ثلاثية الأبعاد');
        return;
      }
    }
    const stage = stageRef.current;
    if (!stage) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 675;
    const ctx = canvas.getContext('2d');
    const background = new Image();
    const rug = new Image();
    background.src = roomImage;
    rug.src = rugImage;
    await Promise.all([new Promise((resolve) => { background.onload = resolve; background.onerror = resolve; }), new Promise((resolve) => { rug.onload = resolve; rug.onerror = resolve; })]);
    ctx.drawImage(background, 0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(canvas.width / 2 + (position.x / 100) * canvas.width, (position.y / 100) * canvas.height);
    ctx.rotate((rotation * Math.PI) / 180);
    const width = 520 * visualScale;
    const height = width * (rugDimensions.length / rugDimensions.width);
    ctx.globalAlpha = 0.94;
    ctx.shadowColor = 'rgba(25, 18, 10, 0.34)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 18;
    ctx.drawImage(rug, -width / 2, -height / 2, width, height);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = 'rgba(35, 29, 24, 0.86)';
    ctx.fillRect(28, canvas.height - 84, 390, 52);
    ctx.fillStyle = '#ffffff';
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.font = '700 20px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(`السجادة: ${formatMeasurement(rugDimensions.width)} × ${formatMeasurement(rugDimensions.length)} م`, 395, canvas.height - 52);
    ctx.font = '14px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(`قياس الأرضية: ${formatMeasurement(calibratedRoomWidth)} × ${formatMeasurement(calibratedRoomLength)} م`, 395, canvas.height - 30);
    ctx.restore();
    const link = document.createElement('a');
    link.download = `${product?.name || 'atabeh-room-preview'}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    setNotice('تم حفظ صورة المعاينة');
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
              <button type="button" className="room-studio-quiet" onClick={() => setRotation((value) => value + 15)}>↻ <span>تدوير</span></button>
              <button type="button" className="room-studio-quiet" onClick={() => { setThreeMode((value) => !value); setNotice(''); }}>{threeMode && !threeFailed ? '2D' : '3D'} <span>{threeMode && !threeFailed ? 'الوضع المسطح' : 'الوضع ثلاثي الأبعاد'}</span></button>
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
          <div ref={stageRef} className={`room-studio-canvas ${threeMode && !threeFailed ? 'is-webgl' : 'is-flat'}`} onWheel={threeMode && !threeFailed ? undefined : zoomWithWheel} style={{ backgroundImage: `url(${roomImage})`, backgroundPosition: room.position || 'center', backgroundSize: 'cover' }} aria-label={`معاينة ${threeMode && !threeFailed ? 'ثلاثية الأبعاد' : 'ثنائية الأبعاد'} ${product?.name || 'السجادة'} في ${room.label}`}>
            {threeMode && !threeFailed ? <RoomPreview3D ref={room3dRef} roomImage={roomImage} rugImage={rugImage} rugDimensions={rugDimensions} roomDimensions={roomDimensions} floorTop={room.floorTop} rotation={rotation} onRotationChange={setRotation} onUnavailable={on3dUnavailable} /> : <>
            <div className="room-studio-scale-panel" onPointerDown={(event) => event.stopPropagation()}>
              <div><strong>قياس الصورة</strong><small>أدخل قياس الأرضية الحقيقي ليظهر حجم السجادة بدقة أكبر</small></div>
              <label>العرض<input type="number" inputMode="decimal" min="1" max="30" step="0.1" value={roomWidth} onChange={(event) => setRoomWidth(event.target.value)} aria-label="عرض الأرضية بالمتر" /></label>
              <span>×</span>
              <label>الطول<input type="number" inputMode="decimal" min="1" max="50" step="0.1" value={roomLength} onChange={(event) => setRoomLength(event.target.value)} aria-label="طول الأرضية بالمتر" /></label>
              <span>م</span>
              <small className="room-studio-scale-result">السجادة الآن {formatMeasurement(rugDimensions.width)} × {formatMeasurement(rugDimensions.length)} م</small>
            </div>
            <div className="room-studio-measurement-badge" aria-live="polite"><span>الأرضية {formatMeasurement(calibratedRoomWidth)} × {formatMeasurement(calibratedRoomLength)} م</span><strong>السجادة {formatMeasurement(rugDimensions.width)} × {formatMeasurement(rugDimensions.length)} م</strong></div>
            <div ref={rugRef} className="room-studio-rug room-studio-rug-3d" onPointerDown={beginDrag} style={{ '--room-x': `${position.x}%`, '--room-y': `${position.y}%`, '--room-scale': visualScale, '--room-rotation': `${rotation}deg`, '--room-rug-aspect': `${rugDimensions.width / rugDimensions.length}`, transform: `translate(-50%, -50%) rotateZ(${rotation}deg) scale(${visualScale})`, transformOrigin: 'center center' }}>
              <img src={rugImage} alt={`${product?.name || 'السجادة'} في الغرفة`} draggable="false" />
              <span className="room-studio-rotation-ring" aria-label="أدوات تدوير السجادة"><i /><span className="room-studio-rug-rotate-actions"><button type="button" onPointerDown={(event) => event.stopPropagation()} onClick={() => setRotation((value) => value - 15)} aria-label="تدوير السجادة عكس عقارب الساعة">↺</button><button type="button" onPointerDown={(event) => event.stopPropagation()} onClick={() => setRotation((value) => value + 15)} aria-label="تدوير السجادة مع عقارب الساعة">↻</button></span></span>
            </div>
            <div className="room-studio-instruction">اسحب السجادة لتحريكها · دوّر من الحلقة · استخدم العجلة للتكبير</div>
            <div className="room-studio-zoom-controls" aria-label="أدوات التكبير">
              <button type="button" onClick={() => setScale((value) => clamp(Number((value + 0.1).toFixed(2)), 0.6, 1.6))} aria-label="تكبير">＋</button>
              <button type="button" onClick={() => setScale((value) => clamp(Number((value - 0.1).toFixed(2)), 0.6, 1.6))} aria-label="تصغير">−</button>
              <button type="button" onClick={reset} aria-label="ملاءمة">↗</button>
            </div>
            </>}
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
