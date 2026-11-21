'use client';

import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { calculateCarpetPrice, parseCarpetSizeMeters } from '../lib/pricing';
import { getRoomPreviewImage } from '../lib/roomPreviewShared';
import {
  ROOM_PREVIEW_ROOMS,
  applyHomography,
  clampRugToFloor,
  cssMatrix3dForQuad,
  homographyFromQuads,
  imagePointToStage,
  projectRugCorners,
  stagePointToImage,
  unprojectFloorPoint
} from '../lib/roomPreviewGeometry';

const DEFAULT_RUG_SIZE = { width: 1.8, length: 2.7 };
const CUSTOM_FLOOR = { width: 7, length: 7 };
const CUSTOM_BOUNDS = { minX: -2.45, maxX: 2.45, minZ: 0.75, maxZ: 6.1 };

function parsePreviewSize(value) {
  return parseCarpetSizeMeters(value) || DEFAULT_RUG_SIZE;
}

function formatMeasurement(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1') : '—';
}

function pointInsidePolygon(point, polygon) {
  if (!polygon?.length) return false;
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
    const currentPoint = polygon[index];
    const previousPoint = polygon[previous];
    const crosses = (currentPoint.y > point.y) !== (previousPoint.y > point.y)
      && point.x < ((previousPoint.x - currentPoint.x) * (point.y - currentPoint.y)) / (previousPoint.y - currentPoint.y) + currentPoint.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

function drawCover(context, image, width, height) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  context.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
}

function affineForTriangle(source, target) {
  const [s0, s1, s2] = source;
  const [d0, d1, d2] = target;
  const denominator = s0.x * (s1.y - s2.y) + s1.x * (s2.y - s0.y) + s2.x * (s0.y - s1.y);
  if (Math.abs(denominator) < 1e-8) return null;
  const solve = (values) => ({
    a: (values[0] * (s1.y - s2.y) + values[1] * (s2.y - s0.y) + values[2] * (s0.y - s1.y)) / denominator,
    b: (values[0] * (s2.x - s1.x) + values[1] * (s0.x - s2.x) + values[2] * (s1.x - s0.x)) / denominator,
    c: (values[0] * (s1.x * s2.y - s2.x * s1.y) + values[1] * (s2.x * s0.y - s0.x * s2.y) + values[2] * (s0.x * s1.y - s1.x * s0.y)) / denominator
  });
  const x = solve([d0.x, d1.x, d2.x]);
  const y = solve([d0.y, d1.y, d2.y]);
  return [x.a, y.a, x.b, y.b, x.c, y.c];
}

function drawImageTriangle(context, image, source, target) {
  const matrix = affineForTriangle(source, target);
  if (!matrix) return;
  context.save();
  context.beginPath();
  context.moveTo(target[0].x, target[0].y);
  context.lineTo(target[1].x, target[1].y);
  context.lineTo(target[2].x, target[2].y);
  context.closePath();
  context.clip();
  context.setTransform(...matrix);
  context.drawImage(image, 0, 0);
  context.restore();
}

function drawWarpedImage(context, image, corners, segments = 10) {
  const matrix = homographyFromQuads(
    [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }],
    corners
  );
  if (!matrix) return;
  const sourceWidth = image.naturalWidth;
  const sourceHeight = image.naturalHeight;
  for (let row = 0; row < segments; row += 1) {
    for (let column = 0; column < segments; column += 1) {
      const u0 = column / segments;
      const u1 = (column + 1) / segments;
      const v0 = row / segments;
      const v1 = (row + 1) / segments;
      const source = [
        { x: u0 * sourceWidth, y: v0 * sourceHeight },
        { x: u1 * sourceWidth, y: v0 * sourceHeight },
        { x: u1 * sourceWidth, y: v1 * sourceHeight },
        { x: u0 * sourceWidth, y: v1 * sourceHeight }
      ];
      const target = [
        applyHomography(matrix, { x: u0, y: v0 }),
        applyHomography(matrix, { x: u1, y: v0 }),
        applyHomography(matrix, { x: u1, y: v1 }),
        applyHomography(matrix, { x: u0, y: v1 })
      ];
      drawImageTriangle(context, image, [source[0], source[1], source[2]], [target[0], target[1], target[2]]);
      drawImageTriangle(context, image, [source[0], source[2], source[3]], [target[0], target[2], target[3]]);
    }
  }
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = source;
  });
}

export default function RoomPreviewStudio({ product, roomPreviewImage = '', productImage = '', variantImage = '', sizes = [], activeSize, onSizeChange, onOrder = () => {} }) {
  const [open, setOpen] = useState(false);
  const [room, setRoom] = useState(ROOM_PREVIEW_ROOMS[0]);
  const [customImage, setCustomImage] = useState('');
  const [customRoom, setCustomRoom] = useState(null);
  const [calibrationPoints, setCalibrationPoints] = useState([]);
  const [showRooms, setShowRooms] = useState(false);
  const [position, setPosition] = useState(ROOM_PREVIEW_ROOMS[0].initial);
  const [rotation, setRotation] = useState(0);
  const [stageSize, setStageSize] = useState({ width: 1, height: 1 });
  const [hintVisible, setHintVisible] = useState(true);
  const [notice, setNotice] = useState('');
  const [roomTone, setRoomTone] = useState('rgba(182,139,94,.08)');
  const [portalNode, setPortalNode] = useState(null);
  const stageRef = useRef(null);
  const closeRef = useRef(null);
  const triggerRef = useRef(null);
  const fileRef = useRef(null);
  const customImageRef = useRef('');
  const pointersRef = useRef(new Map());
  const gestureRef = useRef(null);
  const dragRef = useRef(null);
  const frameRef = useRef(0);
  const lastTapRef = useRef(0);

  const activeRoom = customRoom || room;
  const roomImage = customImage || room.image;
  const rugImage = getRoomPreviewImage({ roomPreviewImage, productImage, variantImage });
  const previewSizes = useMemo(() => {
    const available = sizes.filter(Boolean);
    return available.length ? available : [activeSize].filter(Boolean);
  }, [activeSize, sizes]);
  const selectedSize = activeSize || previewSizes[0];
  const rugDimensions = parsePreviewSize(selectedSize);
  const roomReady = Boolean(activeRoom?.floorCorners?.length === 4);
  const rugPoints = useMemo(
    () => roomReady ? projectRugCorners(activeRoom, stageSize.width, stageSize.height, position, rugDimensions, rotation) : [],
    [activeRoom, position, roomReady, rotation, rugDimensions, stageSize]
  );
  const rugTransform = useMemo(() => cssMatrix3dForQuad(rugPoints), [rugPoints]);
  const maskPath = useMemo(() => {
    if (!roomReady) return 'none';
    const mask = activeRoom.floorMask || activeRoom.floorCorners;
    const points = mask.map((point) => imagePointToStage(point, stageSize.width, stageSize.height, activeRoom.imageAspect));
    return `polygon(${points.map((point) => `${point.x}px ${point.y}px`).join(',')})`;
  }, [activeRoom, roomReady, stageSize]);
  const calibrationStagePoints = useMemo(
    () => calibrationPoints.map((point) => imagePointToStage(point, stageSize.width, stageSize.height, activeRoom.imageAspect)),
    [activeRoom.imageAspect, calibrationPoints, stageSize]
  );
  const sizeDetails = useMemo(() => {
    const variants = Array.isArray(product?.variants) ? product.variants : [];
    return new Map(previewSizes.map((size) => {
      const matching = variants.filter((variant) => variant.size === size && Number(variant.stock) > 0);
      const variant = matching.sort((left, right) => Number(left.price) - Number(right.price))[0];
      const pricing = variant ? calculateCarpetPrice(size, Number(variant.price)) : null;
      return [size, pricing?.total ? `${pricing.total} ₪` : ''];
    }));
  }, [previewSizes, product?.variants]);

  const reset = useCallback(() => {
    const initial = activeRoom.initial || { x: 0, z: 4.1, rotation: 0 };
    setPosition({ x: initial.x, z: initial.z });
    setRotation(initial.rotation || 0);
    setHintVisible(true);
  }, [activeRoom]);

  useEffect(() => {
    const node = document.createElement('div');
    node.dataset.roomPreviewPortal = 'true';
    document.body.appendChild(node);
    setPortalNode(node);
    return () => node.remove();
  }, []);

  useEffect(() => {
    customImageRef.current = customImage;
  }, [customImage]);

  useEffect(() => () => {
    if (customImageRef.current) URL.revokeObjectURL(customImageRef.current);
  }, []);

  useEffect(() => {
    if (!open || !portalNode) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const siblings = [...document.body.children].filter((child) => child !== portalNode);
    const inertState = siblings.map((child) => child.inert);
    siblings.forEach((child) => { child.inert = true; });
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 0);
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = portalNode.querySelectorAll('button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])');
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
      document.body.style.overflow = previousOverflow;
      siblings.forEach((child, index) => { child.inert = inertState[index]; });
      previousFocus?.focus?.();
    };
  }, [open, portalNode]);

  useEffect(() => {
    if (!open || !stageRef.current) return undefined;
    const measure = () => setStageSize({ width: stageRef.current?.clientWidth || 1, height: stageRef.current?.clientHeight || 1 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, [open]);

  useEffect(() => {
    if (!open || !roomImage) return undefined;
    let cancelled = false;
    loadImage(roomImage).then((image) => {
      if (cancelled) return;
      const canvas = document.createElement('canvas');
      canvas.width = 12;
      canvas.height = 4;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, image.naturalHeight * 0.62, image.naturalWidth, image.naturalHeight * 0.38, 0, 0, 12, 4);
      const data = context.getImageData(0, 0, 12, 4).data;
      let red = 0; let green = 0; let blue = 0;
      for (let index = 0; index < data.length; index += 4) {
        red += data[index]; green += data[index + 1]; blue += data[index + 2];
      }
      const pixels = data.length / 4;
      setRoomTone(`rgba(${Math.round(red / pixels)},${Math.round(green / pixels)},${Math.round(blue / pixels)},.11)`);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [open, roomImage]);

  useEffect(() => {
    if (!roomReady) return;
    setPosition((current) => clampRugToFloor(current, rugDimensions, rotation, activeRoom.floorBounds));
  }, [activeRoom, roomReady, rotation, rugDimensions]);

  function openStudio() {
    setRoom(ROOM_PREVIEW_ROOMS[0]);
    setCustomRoom(null);
    setPosition(ROOM_PREVIEW_ROOMS[0].initial);
    setRotation(0);
    setHintVisible(true);
    setShowRooms(false);
    setNotice('');
    setOpen(true);
  }

  function chooseRoom(nextRoom) {
    if (customImage) URL.revokeObjectURL(customImage);
    setCustomImage('');
    setCustomRoom(null);
    setCalibrationPoints([]);
    setRoom(nextRoom);
    setPosition(nextRoom.initial);
    setRotation(nextRoom.initial.rotation || 0);
    setHintVisible(true);
    setShowRooms(false);
  }

  function chooseFile(event) {
    const file = event.target.files?.[0];
    if (!file?.type.startsWith('image/')) return;
    if (customImage) URL.revokeObjectURL(customImage);
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      setCustomRoom({
        id: 'custom', label: 'غرفتك', image: url,
        imageAspect: image.naturalWidth / image.naturalHeight,
        horizonY: 0.55, fov: 52, cameraHeight: 1.55,
        floorSize: CUSTOM_FLOOR, floorBounds: CUSTOM_BOUNDS,
        floorCorners: null, floorMask: null,
        initial: { x: 0, z: 4.1, rotation: 0 }
      });
      setCustomImage(url);
      setCalibrationPoints([]);
      setPosition({ x: 0, z: 4.1 });
      setRotation(0);
      setShowRooms(false);
      setNotice('');
    };
    image.onerror = () => URL.revokeObjectURL(url);
    image.src = url;
    event.target.value = '';
  }

  function pointerInStage(event) {
    const rect = stageRef.current?.getBoundingClientRect();
    return rect ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : null;
  }

  function onPointerDown(event) {
    const point = pointerInStage(event);
    if (!point) return;
    if (!roomReady && customRoom) {
      const imagePoint = stagePointToImage(point, stageSize.width, stageSize.height, activeRoom.imageAspect);
      const next = [...calibrationPoints, imagePoint].slice(0, 4);
      setCalibrationPoints(next);
      if (next.length === 4) {
        setCustomRoom((current) => ({ ...current, floorCorners: next, floorMask: next }));
        setNotice('تم تثبيت مستوى الأرضية');
      }
      return;
    }
    if (!pointInsidePolygon(point, rugPoints)) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const now = Date.now();
    if (event.pointerType === 'touch' && now - lastTapRef.current < 320) {
      reset();
      lastTapRef.current = 0;
      return;
    }
    lastTapRef.current = now;
    pointersRef.current.set(event.pointerId, point);
    const pointers = [...pointersRef.current.values()];
    if (pointers.length === 2) {
      gestureRef.current = { angle: Math.atan2(pointers[1].y - pointers[0].y, pointers[1].x - pointers[0].x), rotation };
      dragRef.current = null;
      return;
    }
    if (event.shiftKey) {
      gestureRef.current = { shiftX: event.clientX, rotation };
      return;
    }
    const floorPoint = unprojectFloorPoint(activeRoom, stageSize.width, stageSize.height, point);
    if (floorPoint) dragRef.current = { offsetX: position.x - floorPoint.x, offsetZ: position.z - floorPoint.z };
  }

  function onPointerMove(event) {
    if (!pointersRef.current.has(event.pointerId)) return;
    const point = pointerInStage(event);
    if (!point) return;
    pointersRef.current.set(event.pointerId, point);
    const pointers = [...pointersRef.current.values()];
    if (pointers.length === 2 && gestureRef.current?.angle !== undefined) {
      const angle = Math.atan2(pointers[1].y - pointers[0].y, pointers[1].x - pointers[0].x);
      setRotation(gestureRef.current.rotation + (angle - gestureRef.current.angle) * (180 / Math.PI));
      setHintVisible(false);
      return;
    }
    if (gestureRef.current?.shiftX !== undefined) {
      setRotation(gestureRef.current.rotation + (event.clientX - gestureRef.current.shiftX) * 0.45);
      setHintVisible(false);
      return;
    }
    if (!dragRef.current) return;
    const floorPoint = unprojectFloorPoint(activeRoom, stageSize.width, stageSize.height, point);
    if (!floorPoint) return;
    const next = clampRugToFloor({ x: floorPoint.x + dragRef.current.offsetX, z: floorPoint.z + dragRef.current.offsetZ }, rugDimensions, rotation, activeRoom.floorBounds);
    window.cancelAnimationFrame(frameRef.current);
    frameRef.current = window.requestAnimationFrame(() => setPosition(next));
    setHintVisible(false);
  }

  function onPointerUp(event) {
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) gestureRef.current = null;
    if (pointersRef.current.size === 0) dragRef.current = null;
  }

  async function saveImage() {
    try {
      const [background, rug] = await Promise.all([loadImage(roomImage), loadImage(rugImage)]);
      const width = 1400;
      const height = Math.round(width * (stageSize.height / stageSize.width));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      drawCover(context, background, width, height);
      const corners = projectRugCorners(activeRoom, width, height, position, rugDimensions, rotation);
      context.save();
      context.beginPath();
      context.moveTo(corners[0].x, corners[0].y);
      corners.slice(1).forEach((point) => context.lineTo(point.x, point.y));
      context.closePath();
      context.shadowColor = 'rgba(24,18,12,.22)';
      context.shadowBlur = 18;
      context.shadowOffsetY = 8;
      context.fillStyle = 'rgba(35,25,18,.12)';
      context.fill();
      context.restore();
      context.globalAlpha = 0.96;
      drawWarpedImage(context, rug, corners);
      const link = document.createElement('a');
      link.download = `${product?.name || 'atabeh-room-preview'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      setNotice('تم حفظ صورة المعاينة');
    } catch {
      setNotice('تعذر حفظ الصورة، حاول مرة أخرى');
    }
  }

  if (!rugImage) return null;

  const viewer = open && portalNode ? createPortal(
    <div className="floor-preview-backdrop" onPointerDown={(event) => event.target === event.currentTarget && setOpen(false)}>
      <section className="floor-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="floor-preview-title">
        <div
          ref={stageRef}
          className="floor-preview-stage"
          style={{ backgroundImage: `url(${roomImage})`, '--room-tone': roomTone }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          aria-label={`معاينة ${product?.name || 'السجادة'} على أرضية ${activeRoom.label}`}
        >
          <header className="floor-preview-toolbar" onPointerDown={(event) => event.stopPropagation()}>
            <div>
              <button ref={closeRef} type="button" onClick={() => setOpen(false)} aria-label="إغلاق المعاينة">×</button>
              <button type="button" onClick={() => setShowRooms((value) => !value)} aria-expanded={showRooms} aria-label="تغيير الغرفة">▧</button>
              <button type="button" onClick={reset} aria-label="إعادة ضبط السجادة">↶</button>
              <button type="button" onClick={saveImage} aria-label="حفظ صورة المعاينة">↓</button>
            </div>
          </header>

          {showRooms && <aside className="floor-preview-room-tray" aria-label="اختيار الغرفة" onPointerDown={(event) => event.stopPropagation()}>
            {ROOM_PREVIEW_ROOMS.map((item) => <button type="button" key={item.id} className={room.id === item.id && !customRoom ? 'selected' : ''} onClick={() => chooseRoom(item)}>
              <img src={item.image} alt="" /><span>{item.label}</span>
            </button>)}
            <button type="button" className={customRoom ? 'selected' : ''} onClick={() => fileRef.current?.click()}><span className="floor-preview-upload-icon">＋</span><span>ارفع صورة غرفتك</span></button>
            <input ref={fileRef} type="file" accept="image/*" onChange={chooseFile} hidden />
          </aside>}

          {!roomReady && customRoom && <div className="floor-preview-calibration" onPointerDown={(event) => event.stopPropagation()}>
            <strong>اضغط على 4 زوايا الأرض</strong>
            <span>{['الخلف يسار', 'الخلف يمين', 'الأمام يمين', 'الأمام يسار'][calibrationPoints.length] || 'تم'}</span>
            <small>{calibrationPoints.length}/4</small>
          </div>}
          {calibrationStagePoints.map((point, index) => <i key={`${point.x}-${point.y}`} className="floor-preview-calibration-point" style={{ left: point.x, top: point.y }}>{index + 1}</i>)}

          {roomReady && <div className="floor-preview-floor-mask" style={{ clipPath: maskPath }}>
            <div className="floor-preview-rug-shadow" style={{ transform: rugTransform }} />
            <div className="floor-preview-rug" style={{ transform: rugTransform, '--rug-tone': roomTone }}>
              <img src={rugImage} alt={`${product?.name || 'السجادة'} على أرضية الغرفة`} draggable="false" />
              <span aria-hidden="true" />
            </div>
          </div>}

          {roomReady && <p className={`floor-preview-hint ${hintVisible ? '' : 'hidden'}`}>اسحب السجادة على الأرض · استخدم إصبعين للتدوير</p>}

          <footer className="floor-preview-bottom" onPointerDown={(event) => event.stopPropagation()}>
            <div className="floor-preview-product">
              <img src={rugImage} alt="" />
              <div><strong id="floor-preview-title">{product?.name || 'سجادة منار العتبة'}</strong><span>{formatMeasurement(rugDimensions.width)} × {formatMeasurement(rugDimensions.length)} م</span></div>
            </div>
            <div className="floor-preview-sizes" aria-label="اختر المقاس">
              {previewSizes.map((size) => <button type="button" key={size} className={selectedSize === size ? 'selected' : ''} onClick={() => onSizeChange?.(size)}>
                <b>{size}</b>{sizeDetails.get(size) && <small>{sizeDetails.get(size)}</small>}
              </button>)}
            </div>
            <button type="button" className="floor-preview-order" onClick={onOrder}>اطلب الآن</button>
          </footer>
          {notice && <p className="floor-preview-notice" role="status">{notice}</p>}
        </div>
      </section>
      <style jsx global>{`
        .floor-preview-trigger{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:64px;margin-top:16px;padding:10px 14px;border:1px solid #d8b86e;border-radius:16px;background:#28211d;color:#fff;text-align:right;cursor:pointer;box-shadow:0 10px 24px rgba(42,31,24,.16);transition:transform .2s ease,box-shadow .2s ease}.floor-preview-trigger:hover{transform:translateY(-2px);box-shadow:0 16px 32px rgba(42,31,24,.22)}.floor-preview-trigger>span:first-child{display:grid;place-items:center;width:42px;height:42px;border-radius:12px;background:rgba(216,184,110,.16);color:#f0ce7d;font-size:24px}.floor-preview-trigger div{display:grid;gap:2px;flex:1}.floor-preview-trigger strong{font-size:15px}.floor-preview-trigger small{color:#d8cbbc;font-size:11px}.floor-preview-trigger>span:last-child{color:#f0ce7d;font-size:22px}
        .floor-preview-backdrop{position:fixed;inset:0;z-index:1200;background:rgba(9,7,6,.82)}.floor-preview-dialog,.floor-preview-stage{position:absolute;inset:0}.floor-preview-dialog{overflow:hidden;background:#18130f;direction:rtl}.floor-preview-stage{overflow:hidden;background-position:center;background-size:cover;touch-action:none;user-select:none}.floor-preview-stage::after{position:absolute;inset:0;z-index:1;pointer-events:none;content:"";background:linear-gradient(180deg,rgba(0,0,0,.38),transparent 22%,transparent 65%,rgba(0,0,0,.5))}
        .floor-preview-toolbar{position:absolute;z-index:8;top:max(12px,env(safe-area-inset-top));right:12px;left:12px;display:flex;justify-content:flex-start;pointer-events:none}.floor-preview-toolbar>div{display:flex;overflow:hidden;border:1px solid rgba(255,255,255,.2);border-radius:14px;background:rgba(24,20,17,.48);backdrop-filter:blur(12px);pointer-events:auto}.floor-preview-toolbar button{display:grid;place-items:center;width:46px;height:46px;border:0;border-inline-end:1px solid rgba(255,255,255,.12);background:transparent;color:#fff;font-size:20px;cursor:pointer}.floor-preview-toolbar button:hover,.floor-preview-toolbar button:focus-visible{background:rgba(255,255,255,.14);outline:0}.floor-preview-toolbar button:first-child{font-size:27px}
        .floor-preview-room-tray{position:absolute;z-index:9;top:72px;right:12px;display:flex;gap:8px;max-width:calc(100% - 24px);overflow:auto;padding:8px;border:1px solid rgba(255,255,255,.16);border-radius:16px;background:rgba(22,18,15,.58);backdrop-filter:blur(14px);scrollbar-width:none}.floor-preview-room-tray button{flex:0 0 108px;overflow:hidden;padding:0 0 8px;border:1px solid transparent;border-radius:11px;background:rgba(255,255,255,.08);color:#fff;cursor:pointer}.floor-preview-room-tray button.selected{border-color:#e2c06e}.floor-preview-room-tray img{display:block;width:100%;height:58px;object-fit:cover}.floor-preview-room-tray span{display:block;padding-top:6px;font-size:10px}.floor-preview-room-tray .floor-preview-upload-icon{display:grid;height:58px;place-items:center;padding:0;background:rgba(255,255,255,.08);font-size:24px}
        .floor-preview-floor-mask{position:absolute;inset:0;z-index:2;pointer-events:none}.floor-preview-rug,.floor-preview-rug-shadow{position:absolute;top:0;left:0;width:1000px;height:1000px;transform-origin:0 0;will-change:transform;pointer-events:none}.floor-preview-rug-shadow{background:rgba(28,19,13,.2);filter:blur(14px);opacity:.75}.floor-preview-rug{filter:brightness(1.02) saturate(.92);isolation:isolate}.floor-preview-rug img{display:block;width:100%;height:100%;object-fit:fill;mix-blend-mode:multiply;pointer-events:none}.floor-preview-rug span{position:absolute;inset:0;background:linear-gradient(145deg,rgba(255,255,255,.12),transparent 42%,var(--rug-tone));mix-blend-mode:soft-light;box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);pointer-events:none}
        .floor-preview-hint{position:absolute;z-index:7;bottom:104px;left:50%;margin:0;padding:9px 14px;border:1px solid rgba(255,255,255,.18);border-radius:999px;background:rgba(22,18,15,.56);backdrop-filter:blur(10px);color:#fff;font-size:12px;transform:translateX(-50%);transition:opacity .45s ease;white-space:nowrap}.floor-preview-hint.hidden{opacity:0;pointer-events:none}
        .floor-preview-bottom{position:absolute;z-index:8;right:12px;bottom:max(12px,env(safe-area-inset-bottom));left:12px;display:grid;grid-template-columns:minmax(170px,auto) 1fr auto;align-items:center;gap:14px;padding:10px;border:1px solid rgba(255,255,255,.18);border-radius:18px;background:rgba(24,20,17,.62);backdrop-filter:blur(16px);color:#fff}.floor-preview-product{display:flex;align-items:center;gap:10px}.floor-preview-product>img{width:54px;height:44px;border-radius:8px;object-fit:cover}.floor-preview-product strong,.floor-preview-product span{display:block}.floor-preview-product strong{font-size:13px}.floor-preview-product span{margin-top:2px;color:#d9cfc5;font-size:10px}.floor-preview-sizes{display:flex;gap:7px;overflow:auto;scrollbar-width:none}.floor-preview-sizes button{flex:0 0 auto;min-height:48px;padding:6px 12px;border:1px solid rgba(255,255,255,.14);border-radius:11px;background:rgba(255,255,255,.08);color:#fff;cursor:pointer}.floor-preview-sizes button.selected{border-color:#e3c06b;background:#e3c06b;color:#241d18}.floor-preview-sizes b,.floor-preview-sizes small{display:block}.floor-preview-sizes b{font-size:11px}.floor-preview-sizes small{margin-top:2px;font-size:9px;opacity:.78}.floor-preview-order{min-height:48px;padding:0 20px;border:0;border-radius:12px;background:#e3c06b;color:#241d18;font-weight:900;cursor:pointer;white-space:nowrap}
        .floor-preview-calibration{position:absolute;z-index:7;top:50%;left:50%;display:grid;gap:4px;min-width:230px;padding:16px;border:1px solid rgba(255,255,255,.22);border-radius:16px;background:rgba(22,18,15,.62);backdrop-filter:blur(14px);color:#fff;text-align:center;transform:translate(-50%,-50%)}.floor-preview-calibration strong{font-size:15px}.floor-preview-calibration span{color:#e3c06b;font-size:12px}.floor-preview-calibration small{font-size:10px}.floor-preview-calibration-point{position:absolute;z-index:7;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#e3c06b;color:#241d18;font:800 12px sans-serif;transform:translate(-50%,-50%);pointer-events:none}.floor-preview-notice{position:absolute;z-index:10;top:76px;left:50%;margin:0;padding:9px 14px;border-radius:999px;background:rgba(22,18,15,.72);color:#fff;font-size:11px;transform:translateX(-50%)}
        @media(max-width:720px){.floor-preview-toolbar{top:max(8px,env(safe-area-inset-top));right:8px;left:8px}.floor-preview-toolbar button{width:44px;height:44px}.floor-preview-room-tray{top:62px;right:8px;max-width:calc(100% - 16px)}.floor-preview-bottom{right:8px;bottom:max(8px,env(safe-area-inset-bottom));left:8px;grid-template-columns:1fr auto;gap:8px;padding:8px;border-radius:14px}.floor-preview-product{grid-column:1/-1}.floor-preview-product>img{width:44px;height:36px}.floor-preview-sizes{min-width:0}.floor-preview-sizes button{min-height:46px;padding:5px 10px}.floor-preview-order{min-height:46px;padding:0 14px}.floor-preview-hint{bottom:136px;max-width:calc(100% - 24px);font-size:10px;text-align:center;white-space:normal}.floor-preview-stage::after{background:linear-gradient(180deg,rgba(0,0,0,.38),transparent 20%,transparent 58%,rgba(0,0,0,.58))}}
        @media(prefers-reduced-motion:reduce){.floor-preview-trigger,.floor-preview-hint{transition:none}.floor-preview-trigger:hover{transform:none}}
      `}</style>
    </div>,
    portalNode
  ) : null;

  return <>
    <button ref={triggerRef} type="button" className="floor-preview-trigger" onClick={openStudio} aria-haspopup="dialog">
      <span aria-hidden="true">▱</span>
      <div><strong>جرّب السجادة في غرفتك</strong><small>مقاس حقيقي ومنظور مطابق للأرضية</small></div>
      <span aria-hidden="true">←</span>
    </button>
    {viewer}
  </>;
}
