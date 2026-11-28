'use client';

import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Icon } from './Icons';
import RoomPreviewErrorBoundary from './RoomPreviewErrorBoundary';
import { calculateCarpetPrice, parseCarpetSizeMeters } from '../lib/pricing';
import { getRoomPreviewImage } from '../lib/roomPreviewShared';
import { downscaleRoomPhoto, isSupportedRoomPhoto } from '../lib/roomPhoto';
import { alphaMaskToDataUrl, analyzeRoomPhoto } from '../lib/roomAnalysis';
import {
  ROOM_PREVIEW_ROOMS,
  applyHomography,
  clampRugToVisibleFloor,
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
const MIN_RUG_METERS = 0.5;
const MAX_RUG_METERS = 6;
const HANDLE_IDLE_MS = 2500;
const MIN_SCENE_SCALE = 1;
const MAX_SCENE_SCALE = 1.35;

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

function pointNearPolygon(point, polygon, padding = 22) {
  if (pointInsidePolygon(point, polygon)) return true;
  if (!polygon?.length) return false;
  const bounds = polygon.reduce((result, current) => ({
    minX: Math.min(result.minX, current.x),
    minY: Math.min(result.minY, current.y),
    maxX: Math.max(result.maxX, current.x),
    maxY: Math.max(result.maxY, current.y)
  }), { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });
  return point.x >= bounds.minX - padding && point.x <= bounds.maxX + padding
    && point.y >= bounds.minY - padding && point.y <= bounds.maxY + padding;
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

function reportPreviewClientError(code) {
  if (typeof window === 'undefined') return;
  try {
    fetch('/api/client-error', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code }),
      keepalive: true
    }).catch(() => {});
  } catch { /* reporting must never affect the preview */ }
}

function normalizeRugImage(source) {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      try {
        const scale = Math.min(1, 768 / image.naturalWidth, 768 / image.naturalHeight);
        const width = Math.max(1, Math.round(image.naturalWidth * scale));
        const height = Math.max(1, Math.round(image.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0, width, height);
        const pixels = context.getImageData(0, 0, width, height).data;
        let minX = width; let minY = height; let maxX = -1; let maxY = -1;
        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            const index = (y * width + x) * 4;
            const alpha = pixels[index + 3];
            const darkest = Math.min(pixels[index], pixels[index + 1], pixels[index + 2]);
            const contrast = Math.max(pixels[index], pixels[index + 1], pixels[index + 2]) - darkest;
            if (alpha > 20 && (darkest < 242 || contrast > 16)) {
              minX = Math.min(minX, x); minY = Math.min(minY, y);
              maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
            }
          }
        }
        if (maxX < 0 || maxX - minX < width * 0.2 || maxY - minY < height * 0.2) {
          resolve(source);
          return;
        }
        const padding = Math.max(4, Math.round(Math.min(width, height) * 0.02));
        minX = Math.max(0, minX - padding); minY = Math.max(0, minY - padding);
        maxX = Math.min(width - 1, maxX + padding); maxY = Math.min(height - 1, maxY + padding);
        if (minX === 0 && minY === 0 && maxX === width - 1 && maxY === height - 1) {
          resolve(source);
          return;
        }
        const cropped = document.createElement('canvas');
        cropped.width = maxX - minX + 1;
        cropped.height = maxY - minY + 1;
        cropped.getContext('2d').drawImage(image, minX / scale, minY / scale, cropped.width / scale, cropped.height / scale, 0, 0, cropped.width, cropped.height);
        resolve(cropped.toDataURL('image/png'));
      } catch {
        resolve(source);
      }
    };
    image.onerror = () => resolve(source);
    image.src = source;
  });
}

function capturePointer(target, pointerId) {
  try { target?.setPointerCapture?.(pointerId); } catch { /* synthetic test pointers may not be capturable */ }
}

function releasePointer(target, pointerId) {
  try { target?.releasePointerCapture?.(pointerId); } catch { /* pointer may already be released */ }
}

export default function RoomPreviewStudio({ product, roomPreviewImage = '', productImage = '', variantImage = '', sizes = [], activeSize, onSizeChange, onOrder = () => {} }) {
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [normalizedRugImage, setNormalizedRugImage] = useState('');
  const [room, setRoom] = useState(ROOM_PREVIEW_ROOMS[0]);
  const [customImage, setCustomImage] = useState('');
  const [customRoom, setCustomRoom] = useState(null);
  const [calibrationPoints, setCalibrationPoints] = useState([]);
  const [screen, setScreen] = useState('choose');
  const [position, setPosition] = useState(ROOM_PREVIEW_ROOMS[0].initial);
  const [rotation, setRotation] = useState(0);
  const [sceneScale, setSceneScale] = useState(MIN_SCENE_SCALE);
  const [sceneOffset, setSceneOffset] = useState({ x: 0, y: 0 });
  const [customDimensions, setCustomDimensions] = useState(null);
  const [selected, setSelected] = useState(true);
  const [handlesVisible, setHandlesVisible] = useState(true);
  const [dimensionPopoverOpen, setDimensionPopoverOpen] = useState(false);
  const [dimensionDraft, setDimensionDraft] = useState({ width: '', length: '' });
  const [lockDimensions, setLockDimensions] = useState(true);
  const [gestureMode, setGestureMode] = useState('idle');
  const [ghostVisible, setGhostVisible] = useState(false);
  const [customMaskDataUrl, setCustomMaskDataUrl] = useState('');
  const [customMaskToolsOpen, setCustomMaskToolsOpen] = useState(false);
  const [customMaskMode, setCustomMaskMode] = useState('paint');
  const [customMaskSize, setCustomMaskSize] = useState(64);
  const [stageSize, setStageSize] = useState({ width: 1, height: 1 });
  const [hintVisible, setHintVisible] = useState(true);
  const [notice, setNotice] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [analysisState, setAnalysisState] = useState(null);
  const [automaticAnalysis, setAutomaticAnalysis] = useState(null);
  const [automaticForegroundMask, setAutomaticForegroundMask] = useState('');
  const [occlusionImageReady, setOcclusionImageReady] = useState(0);
  const [analysisProfile, setAnalysisProfile] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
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
  const rotationDragRef = useRef(null);
  const resizeDragRef = useRef(null);
  const scenePanRef = useRef(null);
  const customMaskCanvasRef = useRef(null);
  const customOcclusionCanvasRef = useRef(null);
  const customOcclusionImageRef = useRef({ source: '', image: null });
  const customMaskStrokeRef = useRef(null);
  const ghostTimerRef = useRef(null);
  const portalNodeRef = useRef(null);
  const idleTimerRef = useRef(null);
  const dimensionAnimationRef = useRef(null);
  const frameRef = useRef(0);
  const positionRef = useRef(ROOM_PREVIEW_ROOMS[0].initial);
  const lastTapRef = useRef(0);
  const gestureModeRef = useRef('idle');
  const debugGestureRef = useRef(false);

  function changeGestureMode(next, event, extra = {}) {
    gestureModeRef.current = next;
    setGestureMode(next);
    logPointerState(event, 'mode', { mode: next, ...extra });
  }

  function logPointerState(event, phase, extra = {}) {
    if (!debugGestureRef.current || typeof window === 'undefined' || !event) return;
    const stagePoint = pointerInStage(event);
    const scenePoint = scenePointFromStage(stagePoint);
    const floorPoint = scenePoint ? unprojectFloorPoint(activeRoom, stageSize.width, stageSize.height, scenePoint, imageFit) : null;
    const entry = {
      phase,
      mode: gestureModeRef.current,
      pointerId: event.pointerId ?? null,
      pointerType: event.pointerType || null,
      target: String(event.target?.className || event.target?.tagName || ''),
      clientX: Number.isFinite(event.clientX) ? Math.round(event.clientX * 10) / 10 : null,
      clientY: Number.isFinite(event.clientY) ? Math.round(event.clientY * 10) / 10 : null,
      scenePoint,
      floorPoint,
      ...extra
    };
    window.__atabehRoomPreviewDebug = [...(window.__atabehRoomPreviewDebug || []).slice(-199), entry];
    console.info('[room-preview-debug]', JSON.stringify(entry));
  }

  const activeRoom = customRoom || room;
  const roomImage = customImage || room.image;
  const imageFit = stageSize.width < stageSize.height && stageSize.width <= 720 ? 'contain' : 'cover';
  const foregroundImage = customRoom ? '' : activeRoom.foregroundImage;
  const customForegroundMask = customMaskDataUrl || automaticForegroundMask;
  const rugImage = getRoomPreviewImage({ roomPreviewImage, productImage, variantImage });
  const renderRugImage = normalizedRugImage || rugImage;
  const previewSizes = useMemo(() => {
    const available = sizes.filter(Boolean);
    return available.length ? available : [activeSize].filter(Boolean);
  }, [activeSize, sizes]);
  const selectedSize = activeSize || previewSizes[0];
  const selectedDimensions = useMemo(() => parsePreviewSize(selectedSize), [selectedSize]);
  const rugDimensions = useMemo(() => customDimensions || selectedDimensions, [customDimensions, selectedDimensions]);
  const matchingSize = previewSizes.find((size) => {
    const dimensions = parsePreviewSize(size);
    return Math.abs(dimensions.width - rugDimensions.width) < 0.01 && Math.abs(dimensions.length - rugDimensions.length) < 0.01;
  });
  const isCustomSize = Boolean(customDimensions && !matchingSize);
  const roomReady = Boolean(activeRoom?.floorCorners?.length === 4);
  const rugPoints = useMemo(
    () => roomReady ? projectRugCorners(activeRoom, stageSize.width, stageSize.height, position, rugDimensions, rotation, imageFit) : [],
    [activeRoom, imageFit, position, roomReady, rotation, rugDimensions, stageSize]
  );
  const rugHitPoints = useMemo(() => {
    if (!rugPoints.length) return [];
    const centerX = stageSize.width / 2;
    const centerY = stageSize.height / 2;
    return rugPoints.map((point) => ({
      x: centerX + (point.x - centerX - sceneOffset.x) / Math.max(0.01, sceneScale),
      y: centerY + (point.y - centerY - sceneOffset.y) / Math.max(0.01, sceneScale)
    }));
  }, [rugPoints, sceneOffset, sceneScale, stageSize]);
  const rugTransform = useMemo(() => cssMatrix3dForQuad(rugPoints), [rugPoints]);
  const handlePoints = useMemo(() => {
    if (rugPoints.length !== 4) return null;
    const center = rugPoints.reduce((result, point) => ({ x: result.x + point.x / 4, y: result.y + point.y / 4 }), { x: 0, y: 0 });
    const nearEdge = { x: (rugPoints[2].x + rugPoints[3].x) / 2, y: (rugPoints[2].y + rugPoints[3].y) / 2 };
    const nearVector = { x: nearEdge.x - center.x, y: nearEdge.y - center.y };
    const nearLength = Math.hypot(nearVector.x, nearVector.y) || 1;
    return {
      center,
      rotate: { x: nearEdge.x + (nearVector.x / nearLength) * 18, y: nearEdge.y + (nearVector.y / nearLength) * 18 },
      resize: { x: rugPoints[2].x + ((rugPoints[2].x - center.x) / Math.max(1, Math.hypot(rugPoints[2].x - center.x, rugPoints[2].y - center.y))) * 18, y: rugPoints[2].y + ((rugPoints[2].y - center.y) / Math.max(1, Math.hypot(rugPoints[2].x - center.x, rugPoints[2].y - center.y))) * 18 },
      dimension: { x: nearEdge.x, y: nearEdge.y + 54 }
    };
  }, [rugPoints]);
  const screenHandlePoints = useMemo(() => {
    if (!handlePoints) return null;
    const centerX = stageSize.width / 2;
    const centerY = stageSize.height / 2;
    const toScreen = (point) => ({
      x: centerX + (point.x - centerX) * sceneScale + sceneOffset.x,
      y: centerY + (point.y - centerY) * sceneScale + sceneOffset.y
    });
    return { rotate: toScreen(handlePoints.rotate) };
  }, [handlePoints, sceneOffset, sceneScale, stageSize]);
  const maskPath = useMemo(() => {
    if (!roomReady) return 'none';
    const mask = activeRoom.floorMask || activeRoom.floorCorners;
    const points = mask.map((point) => imagePointToStage(point, stageSize.width, stageSize.height, activeRoom.imageAspect, imageFit));
    return `polygon(${points.map((point) => `${point.x}px ${point.y}px`).join(',')})`;
  }, [activeRoom, imageFit, roomReady, stageSize]);
  const calibrationStagePoints = useMemo(
    () => calibrationPoints.map((point) => imagePointToStage(point, stageSize.width, stageSize.height, activeRoom.imageAspect, imageFit)),
    [activeRoom.imageAspect, calibrationPoints, imageFit, stageSize]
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
    setSceneScale(MIN_SCENE_SCALE);
    setSceneOffset({ x: 0, y: 0 });
    setCustomDimensions(null);
    setSelected(true);
    setDimensionPopoverOpen(false);
    setHintVisible(true);
    setHandlesVisible(true);
  }, [activeRoom]);

  useEffect(() => {
    if (portalNodeRef.current) {
      setPortalNode(portalNodeRef.current);
      return undefined;
    }
    const node = document.createElement('div');
    node.dataset.roomPreviewPortal = 'true';
    document.body.appendChild(node);
    portalNodeRef.current = node;
    setPortalNode(node);
    return () => {
      portalNodeRef.current = null;
      node.remove();
    };
  }, []);

  useEffect(() => {
    const openFromHash = () => {
      if (window.location.hash !== '#room-preview' || open) return;
      openStudio();
    };
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    return () => window.removeEventListener('hashchange', openFromHash);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onPopState = (event) => {
      const nextScreen = event.state?.atabehRoomPreview ? event.state.roomPreviewScreen : null;
      if (nextScreen) {
        resetGesture();
        setScreen(nextScreen);
        return;
      }
      closeStudio({ fromPopState: true });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
    // closeStudio/resetGesture intentionally read current refs and are not dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, screen]);

  useEffect(() => {
    customImageRef.current = customImage;
  }, [customImage]);

  useEffect(() => {
    positionRef.current = position;
  }, [position]);

  useEffect(() => {
    debugGestureRef.current = new URLSearchParams(window.location.search).get('debug') === 'room';
  }, []);

  useEffect(() => () => {
    if (customImageRef.current) URL.revokeObjectURL(customImageRef.current);
  }, []);

  useEffect(() => {
    if (!open || !portalNode) return undefined;
    const previousFocus = document.activeElement;
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    const siblings = [...document.body.children].filter((child) => child !== portalNode);
    const inertState = siblings.map((child) => child.inert);
    siblings.forEach((child) => { child.inert = true; });
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 0);
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        closeStudio();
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
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      siblings.forEach((child, index) => { child.inert = inertState[index]; });
      previousFocus?.focus?.();
    };
    // resetGesture is ref-based and intentionally omitted so focus trapping does not recreate on pointer moves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, portalNode]);

  useEffect(() => {
    if (!open) return undefined;
    const previousHandler = window.onunhandledrejection;
    window.onunhandledrejection = (event) => {
      console.warn('[room-preview] unhandled rejection');
      reportPreviewClientError('unhandled_rejection');
      event.preventDefault?.();
      previousHandler?.call(window, event);
    };
    return () => { window.onunhandledrejection = previousHandler; };
  }, [open]);

  // The gesture reset intentionally reads the latest refs without restarting the window listener on every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return undefined;
    const onWindowBlur = () => resetGesture();
    window.addEventListener('blur', onWindowBlur);
    return () => window.removeEventListener('blur', onWindowBlur);
    // resetGesture is ref-based and intentionally omitted so the window listener does not recreate on pointer moves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || screen !== 'choose') return undefined;
    let cancelled = false;
    setQrDataUrl('');
    import('qrcode').then((module) => {
      const toDataURL = module.toDataURL || module.default?.toDataURL;
      return toDataURL?.(window.location.href, { width: 220, margin: 1, color: { dark: '#28231f', light: '#ffffff' } });
    }).then((value) => {
      if (!cancelled && value) setQrDataUrl(value);
    }).catch(() => {
      if (!cancelled) setNotice('تعذّر إنشاء رمز الهاتف');
    });
    return () => { cancelled = true; };
  }, [open, screen]);

  useEffect(() => {
    if (!open || !stageRef.current) return undefined;
    const measure = () => setStageSize({ width: stageRef.current?.clientWidth || 1, height: stageRef.current?.clientHeight || 1 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, [open, screen]);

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
    if (!open || screen !== 'scene' || !rugImage) {
      setNormalizedRugImage('');
      return undefined;
    }
    let cancelled = false;
    normalizeRugImage(rugImage).then((value) => {
      if (!cancelled) setNormalizedRugImage(value);
    });
    return () => { cancelled = true; };
  }, [open, rugImage, screen]);

  useEffect(() => {
    if (!roomReady) return;
    setPosition((current) => clampRugToVisibleFloor(activeRoom, stageSize.width, stageSize.height, current, rugDimensions, rotation, 0.15, imageFit));
  }, [activeRoom, imageFit, roomReady, rotation, rugDimensions, stageSize.height, stageSize.width]);

  useEffect(() => {
    if (!open || screen !== 'scene' || !foregroundImage) return undefined;
    const image = new Image();
    image.decoding = 'async';
    image.src = foregroundImage;
    return () => { image.src = ''; };
  }, [foregroundImage, open, screen]);

  useEffect(() => {
    if (!customRoom || !roomImage) {
      customOcclusionImageRef.current = { source: '', image: null };
      return undefined;
    }
    let cancelled = false;
    loadImage(roomImage).then((image) => {
      if (cancelled) return;
      customOcclusionImageRef.current = { source: roomImage, image };
      setOcclusionImageReady((value) => value + 1);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [customRoom, roomImage]);

  useEffect(() => {
    const canvas = customOcclusionCanvasRef.current;
    const analysis = automaticAnalysis;
    if (!canvas || !customRoom || !roomReady || !analysis?.foregroundAlpha?.length || customMaskDataUrl || !stageSize.width || !stageSize.height) {
      if (canvas) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
      return undefined;
    }
    const background = customOcclusionImageRef.current.source === roomImage ? customOcclusionImageRef.current.image : null;
    if (!background) return undefined;
    let frame = 0;
    const render = () => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(stageSize.width * ratio);
      canvas.height = Math.round(stageSize.height * ratio);
      canvas.style.width = `${stageSize.width}px`;
      canvas.style.height = `${stageSize.height}px`;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) return;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, stageSize.width, stageSize.height);

      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = analysis.width;
      maskCanvas.height = analysis.height;
      const maskContext = maskCanvas.getContext('2d');
      if (!maskContext) return;
      const maskImage = maskContext.createImageData(analysis.width, analysis.height);
      for (let index = 0; index < analysis.foregroundAlpha.length; index += 1) {
        const target = index * 4;
        maskImage.data[target] = 255;
        maskImage.data[target + 1] = 255;
        maskImage.data[target + 2] = 255;
        maskImage.data[target + 3] = analysis.foregroundAlpha[index];
      }
      maskContext.putImageData(maskImage, 0, 0);
      const topLeft = imagePointToStage({ x: 0, y: 0 }, stageSize.width, stageSize.height, activeRoom.imageAspect, imageFit);
      const bottomRight = imagePointToStage({ x: 1, y: 1 }, stageSize.width, stageSize.height, activeRoom.imageAspect, imageFit);
      const imageWidth = bottomRight.x - topLeft.x;
      const imageHeight = bottomRight.y - topLeft.y;
      const points = projectRugCorners(activeRoom, stageSize.width, stageSize.height, position, rugDimensions, rotation, imageFit);
      if (points.length !== 4) return;
      context.save();
      context.beginPath();
      context.moveTo(points[0].x, points[0].y);
      points.slice(1).forEach((point) => context.lineTo(point.x, point.y));
      context.closePath();
      context.clip();
      context.drawImage(background, topLeft.x, topLeft.y, imageWidth, imageHeight);
      context.globalCompositeOperation = 'destination-in';
      context.drawImage(maskCanvas, topLeft.x, topLeft.y, imageWidth, imageHeight);
      context.restore();
    };
    frame = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(frame);
  }, [activeRoom, automaticAnalysis, customMaskDataUrl, customRoom, imageFit, occlusionImageReady, position, roomImage, roomReady, rotation, rugDimensions, stageSize]);

  useEffect(() => {
    if (!customRoom || !roomReady || !stageSize.width || !stageSize.height) return undefined;
    const canvas = customMaskCanvasRef.current;
    if (!canvas) return undefined;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(stageSize.width * ratio);
    canvas.height = Math.round(stageSize.height * ratio);
    canvas.style.width = `${stageSize.width}px`;
    canvas.style.height = `${stageSize.height}px`;
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setCustomMaskDataUrl('');
    return undefined;
  }, [customRoom, roomReady, stageSize.height, stageSize.width]);

  useEffect(() => () => {
    window.clearTimeout(idleTimerRef.current);
    window.clearTimeout(ghostTimerRef.current);
    window.cancelAnimationFrame(dimensionAnimationRef.current);
  }, []);

  function showHandles() {
    setSelected(true);
    setHandlesVisible(true);
    window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => setHandlesVisible(false), HANDLE_IDLE_MS);
  }

  function showGhost() {
    setGhostVisible(true);
    window.clearTimeout(ghostTimerRef.current);
  }

  function hideGhostSoon() {
    window.clearTimeout(ghostTimerRef.current);
    ghostTimerRef.current = window.setTimeout(() => setGhostVisible(false), 300);
  }

  function clampDimensions(next) {
    return {
      width: Math.min(MAX_RUG_METERS, Math.max(MIN_RUG_METERS, Number(next.width) || MIN_RUG_METERS)),
      length: Math.min(MAX_RUG_METERS, Math.max(MIN_RUG_METERS, Number(next.length) || MIN_RUG_METERS))
    };
  }

  function matchingVariantSize(next) {
    return previewSizes.find((size) => {
      const dimensions = parsePreviewSize(size);
      return Math.abs(dimensions.width - next.width) < 0.01 && Math.abs(dimensions.length - next.length) < 0.01;
    });
  }

  function applyDimensions(next, { custom = true, size = null } = {}) {
    const dimensions = clampDimensions(next);
    const matched = size || matchingVariantSize(dimensions);
    setPosition((current) => clampRugToVisibleFloor(activeRoom, stageSize.width, stageSize.height, current, dimensions, rotation, 0.15, imageFit));
    if (matched && !custom) {
      setCustomDimensions(null);
      onSizeChange?.(matched);
    } else if (matched && custom) {
      setCustomDimensions(null);
      onSizeChange?.(matched);
    } else {
      setCustomDimensions(dimensions);
    }
    showHandles();
  }

  function animateDimensions(next, options = {}) {
    const target = clampDimensions(next);
    const start = { ...rugDimensions };
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.cancelAnimationFrame(dimensionAnimationRef.current);
    if (reduced) {
      applyDimensions(target, options);
      return;
    }
    const started = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - started) / 250);
      const eased = 1 - ((1 - progress) ** 3);
      const current = {
        width: start.width + (target.width - start.width) * eased,
        length: start.length + (target.length - start.length) * eased
      };
      setCustomDimensions(current);
      setPosition((value) => clampRugToVisibleFloor(activeRoom, stageSize.width, stageSize.height, value, current, rotation, 0.15, imageFit));
      if (progress < 1) {
        dimensionAnimationRef.current = window.requestAnimationFrame(step);
      } else {
        applyDimensions(target, options);
      }
    };
    dimensionAnimationRef.current = window.requestAnimationFrame(step);
  }

  function openStudio() {
    if (!portalNodeRef.current) {
      const node = document.createElement('div');
      node.dataset.roomPreviewPortal = 'true';
      document.body.appendChild(node);
      portalNodeRef.current = node;
      setPortalNode(node);
    }
    setRoom(ROOM_PREVIEW_ROOMS[0]);
    setCustomRoom(null);
    setPosition(ROOM_PREVIEW_ROOMS[0].initial);
    setRotation(0);
    setSceneScale(MIN_SCENE_SCALE);
    setSceneOffset({ x: 0, y: 0 });
    setCustomDimensions(null);
    setSelected(true);
    setHandlesVisible(true);
    setHintVisible(true);
    setScreen('choose');
    setNotice('');
    setPhotoError('');
    setAnalysisState(null);
    setAutomaticAnalysis(null);
    setAutomaticForegroundMask('');
    setAnalysisProfile(null);
    if (typeof window !== 'undefined') {
      const url = `${window.location.pathname}${window.location.search}#room-preview`;
      const state = { ...(window.history.state || {}), atabehRoomPreview: true, roomPreviewScreen: 'choose' };
      if (window.location.hash === '#room-preview') window.history.replaceState(state, '', url);
      else window.history.pushState(state, '', url);
    }
    setOpen(true);
  }

  function pushPreviewState(nextScreen) {
    if (typeof window !== 'undefined') {
      const url = `${window.location.pathname}${window.location.search}#room-preview`;
      window.history.pushState({ ...(window.history.state || {}), atabehRoomPreview: true, roomPreviewScreen: nextScreen }, '', url);
    }
    setScreen(nextScreen);
  }

  function closeStudio({ fromPopState = false } = {}) {
    resetGesture();
    setOpen(false);
    setScreen('choose');
    if (!fromPopState && typeof window !== 'undefined' && window.location.hash === '#room-preview') {
      const state = { ...(window.history.state || {}) };
      delete state.atabehRoomPreview;
      delete state.roomPreviewScreen;
      window.history.replaceState(state, '', `${window.location.pathname}${window.location.search}`);
    }
  }

  function chooseRoom(nextRoom) {
    if (customImageRef.current) URL.revokeObjectURL(customImageRef.current);
    customImageRef.current = '';
    setCustomImage('');
    setCustomRoom(null);
    setCalibrationPoints([]);
    setCustomMaskDataUrl('');
    setCustomMaskToolsOpen(false);
    setAutomaticAnalysis(null);
    setAutomaticForegroundMask('');
    setAnalysisProfile(null);
    setAnalysisState(null);
    setPhotoError('');
    setRoom(nextRoom);
    setPosition(nextRoom.initial);
    setRotation(nextRoom.initial.rotation || 0);
    setSceneScale(MIN_SCENE_SCALE);
    setSceneOffset({ x: 0, y: 0 });
    setCustomDimensions(null);
    setSelected(true);
    setHandlesVisible(true);
    setHintVisible(true);
    pushPreviewState('scene');
  }

  async function chooseFileObject(file) {
    setPhotoError('');
    if (!isSupportedRoomPhoto(file)) {
      setPhotoError('تعذّر فتح هذه الصورة، جرّب صورة أخرى');
      return;
    }
    try {
      const result = await downscaleRoomPhoto(file);
      const previousImage = customImageRef.current;
      if (previousImage) URL.revokeObjectURL(previousImage);
      customImageRef.current = result.url;
      const baseRoom = {
        id: 'custom', label: 'غرفتك', image: result.url,
        imageAspect: result.width / result.height,
        horizonY: 0.55, fov: 52, cameraHeight: 1.55,
        floorSize: CUSTOM_FLOOR, floorBounds: CUSTOM_BOUNDS,
        floorCorners: null, floorMask: null,
        initial: { x: 0, z: 4.1, rotation: 0 }
      };
      setCustomRoom(baseRoom);
      setCustomImage(result.url);
      setCalibrationPoints([]);
      setCustomMaskDataUrl('');
      setCustomMaskToolsOpen(false);
      setAutomaticAnalysis(null);
      setAutomaticForegroundMask('');
      setAnalysisProfile(null);
      setPosition({ x: 0, z: 4.1 });
      setRotation(0);
      setSceneScale(MIN_SCENE_SCALE);
      setSceneOffset({ x: 0, y: 0 });
      setCustomDimensions(null);
      setSelected(true);
      setHandlesVisible(true);
      pushPreviewState('scene');
      setNotice('');

      setAnalysisState({ step: 1, total: 3, label: 'نحلل غرفتك…' });
      const analysis = await analyzeRoomPhoto(result.url, result.width, result.height, setAnalysisState);
      const automaticMask = alphaMaskToDataUrl(analysis.foregroundAlpha, analysis.width, analysis.height);
      setAutomaticAnalysis(analysis);
      if (analysis.confidence >= 0.5 && analysis.floorCorners?.length === 4) {
        setCustomRoom((current) => current ? {
          ...current,
          horizonY: analysis.floorCorners[0].y,
          floorSize: analysis.floorSize || current.floorSize,
          floorCorners: analysis.floorCorners,
          floorMask: analysis.floorMask,
          initial: analysis.initial || current.initial,
          lighting: analysis.lighting,
          analysisConfidence: analysis.confidence,
          analysisStats: analysis.stats
        } : current);
        setPosition(analysis.initial || { x: 0, z: 3.55 });
        setAutomaticForegroundMask(automaticMask);
        setAnalysisProfile(analysis.lighting || null);
        setNotice('تم تحليل الأرضية والأثاث تلقائياً');
      } else {
        setNotice('الصورة غير واضحة بما يكفي؛ حدّد زوايا الأرضية يدوياً');
      }
      setAnalysisState(null);
    } catch (error) {
      setAnalysisState(null);
      console.warn('[room-preview] room photo failed', error?.message || error);
      reportPreviewClientError(error?.message === 'ROOM_IMAGE_ENCODE' ? 'photo_encode_failed' : 'photo_decode_failed');
      setPhotoError('تعذّر فتح هذه الصورة، جرّب صورة أخرى');
    }
  }

  function chooseFile(event) {
    chooseFileObject(event.target.files?.[0]);
    event.target.value = '';
  }

  function dropRoomPhoto(event) {
    event.preventDefault();
    chooseFileObject(event.dataTransfer.files?.[0]);
  }

  function customMaskPoint(event) {
    return scenePointFromStage(pointerInStage(event));
  }

  function paintCustomMask(point) {
    const canvas = customMaskCanvasRef.current;
    if (!canvas || !point) return;
    const context = canvas.getContext('2d');
    const ratio = canvas.width / Math.max(1, stageSize.width);
    const previous = customMaskStrokeRef.current || point;
    context.save();
    context.globalCompositeOperation = customMaskMode === 'erase' ? 'destination-out' : 'source-over';
    context.strokeStyle = 'rgba(255,255,255,1)';
    context.lineWidth = Math.max(12, Number(customMaskSize) || 64) * ratio;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(previous.x * ratio, previous.y * ratio);
    context.lineTo(point.x * ratio, point.y * ratio);
    context.stroke();
    context.restore();
    customMaskStrokeRef.current = point;
  }

  function onCustomMaskPointerDown(event) {
    event.preventDefault();
    event.stopPropagation();
    customMaskStrokeRef.current = customMaskPoint(event);
    paintCustomMask(customMaskStrokeRef.current);
    capturePointer(event.currentTarget, event.pointerId);
  }

  function onCustomMaskPointerMove(event) {
    if (!customMaskStrokeRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    paintCustomMask(customMaskPoint(event));
  }

  function onCustomMaskPointerUp(event) {
    if (!customMaskStrokeRef.current) return;
    customMaskStrokeRef.current = null;
    setCustomMaskDataUrl(customMaskCanvasRef.current?.toDataURL('image/png') || '');
    releasePointer(event.currentTarget, event.pointerId);
  }

  function pointerInStage(event) {
    const rect = stageRef.current?.getBoundingClientRect();
    return rect ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : null;
  }

  function scenePointFromStage(point) {
    if (!point) return null;
    const centerX = stageSize.width / 2;
    const centerY = stageSize.height / 2;
    return {
      x: centerX + (point.x - centerX - sceneOffset.x) / sceneScale,
      y: centerY + (point.y - centerY - sceneOffset.y) / sceneScale
    };
  }

  function rotationCenter() {
    return (handlePoints?.center && scenePointFromStage(handlePoints.center)) || { x: stageSize.width / 2, y: stageSize.height / 2 };
  }

  function normalizedRotation(value) {
    return ((value % 360) + 360) % 360;
  }

  function snapRotation(value) {
    const normalized = normalizedRotation(value);
    const snapped = Math.round(normalized / 90) * 90;
    return Math.abs(snapped - normalized) <= 8 ? normalizedRotation(snapped) : normalized;
  }

  function rotationDeltaDegrees(currentAngle, startAngle) {
    let delta = (currentAngle - startAngle) * (180 / Math.PI);
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    return delta;
  }

  function onRotateHandleDown(event) {
    event.preventDefault();
    event.stopPropagation();
    const point = scenePointFromStage(pointerInStage(event));
    const center = rotationCenter();
    if (!point) return;
    rotationDragRef.current = { center, startAngle: Math.atan2(point.y - center.y, point.x - center.x), startRotation: rotation };
    changeGestureMode('rotate', event);
    capturePointer(event.currentTarget, event.pointerId);
    showGhost();
    showHandles();
    setHintVisible(false);
  }

  function onRotateHandleMove(event) {
    if (!rotationDragRef.current) return;
    const point = scenePointFromStage(pointerInStage(event));
    if (!point) return;
    const { center, startAngle, startRotation } = rotationDragRef.current;
    const angle = Math.atan2(point.y - center.y, point.x - center.x);
    setRotation(normalizedRotation(startRotation + rotationDeltaDegrees(angle, startAngle) * 0.82));
  }

  function onRotateHandleUp(event) {
    setRotation((current) => snapRotation(current));
    resetGesture(event);
  }

  function nudgeRotation(delta) {
    setRotation((current) => snapRotation(current + delta));
    setHintVisible(false);
  }

  function zoomScene(delta) {
    setSceneScale((current) => Math.min(MAX_SCENE_SCALE, Math.max(MIN_SCENE_SCALE, Number((current + delta).toFixed(2)))));
  }

  function fitScene() {
    setSceneScale(MIN_SCENE_SCALE);
    setSceneOffset({ x: 0, y: 0 });
  }

  function onResizeHandleDown(event) {
    event.preventDefault();
    event.stopPropagation();
    const point = scenePointFromStage(pointerInStage(event));
    const center = handlePoints?.center && scenePointFromStage(handlePoints.center);
    if (!point || !center) return;
    resizeDragRef.current = {
      center,
      startPoint: point,
      startDistance: Math.max(1, Math.hypot(point.x - center.x, point.y - center.y)),
      startDimensions: { ...rugDimensions },
      free: event.shiftKey || !lockDimensions
    };
    changeGestureMode('resize', event);
    capturePointer(event.currentTarget, event.pointerId);
    showGhost();
    showHandles();
    setHintVisible(false);
  }

  function onResizeHandleMove(event) {
    if (!resizeDragRef.current) return;
    const point = scenePointFromStage(pointerInStage(event));
    if (!point) return;
    const resize = resizeDragRef.current;
    const distance = Math.max(1, Math.hypot(point.x - resize.center.x, point.y - resize.center.y));
    if (resize.free || event.shiftKey) {
      const widthFactor = Math.max(0.2, 1 + (point.x - resize.startPoint.x) / Math.max(80, resize.startDistance));
      const lengthFactor = Math.max(0.2, 1 + (point.y - resize.startPoint.y) / Math.max(80, resize.startDistance));
      applyDimensions({ width: resize.startDimensions.width * widthFactor, length: resize.startDimensions.length * lengthFactor });
    } else {
      applyDimensions({ width: resize.startDimensions.width * (distance / resize.startDistance), length: resize.startDimensions.length * (distance / resize.startDistance) });
    }
  }

  function onResizeHandleUp(event) {
    resetGesture(event);
  }

  function resetGesture(event) {
    if (dragRef.current?.target) {
      positionRef.current = dragRef.current.target;
      setPosition(dragRef.current.target);
    }
    dragRef.current = null;
    rotationDragRef.current = null;
    resizeDragRef.current = null;
    scenePanRef.current = null;
    gestureRef.current = null;
    pointersRef.current.clear();
    window.cancelAnimationFrame(frameRef.current);
    frameRef.current = 0;
    changeGestureMode('idle', event);
    hideGhostSoon();
    showHandles();
    releasePointer(event?.currentTarget || stageRef.current, event?.pointerId);
  }

  function onWheel(event) {
    if (!roomReady) return;
    event.preventDefault();
    zoomScene(event.deltaY < 0 ? 0.08 : -0.08);
  }

  function onPointerDown(event) {
    logPointerState(event, 'pointerdown');
    if (event.button === 2) {
      event.preventDefault();
      scenePanRef.current = { x: event.clientX, y: event.clientY, offset: sceneOffset };
      changeGestureMode('pan', event);
      capturePointer(event.currentTarget, event.pointerId);
      return;
    }
    const point = scenePointFromStage(pointerInStage(event));
    if (!point) return;
    if (!roomReady && customRoom) {
      const imagePoint = stagePointToImage(point, stageSize.width, stageSize.height, activeRoom.imageAspect, imageFit);
      const next = [...calibrationPoints, imagePoint].slice(0, 4);
      setCalibrationPoints(next);
      if (next.length === 4) {
        setCustomRoom((current) => ({ ...current, floorCorners: next, floorMask: next }));
        setCustomMaskToolsOpen(true);
        setNotice('تم تثبيت مستوى الأرضية');
      }
      return;
    }
    if (!pointNearPolygon(point, rugHitPoints, 30)) {
      setSelected(false);
      setHandlesVisible(false);
      setDimensionPopoverOpen(false);
      changeGestureMode('idle', event);
      return;
    }
    event.preventDefault();
    showHandles();
    capturePointer(event.currentTarget, event.pointerId);
    const now = Date.now();
    const isSecondTouch = pointersRef.current.size > 0;
    if (event.pointerType === 'touch' && !isSecondTouch && now - lastTapRef.current < 320) {
      reset();
      lastTapRef.current = 0;
      return;
    }
    lastTapRef.current = now;
    pointersRef.current.set(event.pointerId, point);
    const pointers = [...pointersRef.current.values()];
    if (pointers.length === 2) {
      gestureRef.current = {
        kind: 'pinch',
        distance: Math.max(1, Math.hypot(pointers[1].x - pointers[0].x, pointers[1].y - pointers[0].y)),
        angle: Math.atan2(pointers[1].y - pointers[0].y, pointers[1].x - pointers[0].x),
        dimensions: { ...rugDimensions },
        rotation
      };
      dragRef.current = null;
      changeGestureMode('pinch', event);
      showGhost();
      return;
    }
    const floorPoint = unprojectFloorPoint(activeRoom, stageSize.width, stageSize.height, point, imageFit);
    if (!floorPoint || !Number.isFinite(floorPoint.x) || !Number.isFinite(floorPoint.z)) {
      resetGesture(event);
      return;
    }
    dragRef.current = { offsetX: position.x - floorPoint.x, offsetZ: position.z - floorPoint.z, target: position };
    changeGestureMode('move', event, { floorPoint });
    showGhost();
  }

  function onPointerMove(event) {
    logPointerState(event, 'pointermove');
    if (scenePanRef.current) {
      const nextX = scenePanRef.current.offset.x + event.clientX - scenePanRef.current.x;
      const nextY = scenePanRef.current.offset.y + event.clientY - scenePanRef.current.y;
      setSceneOffset({
        x: Math.max(-stageSize.width * 0.18, Math.min(stageSize.width * 0.18, nextX)),
        y: Math.max(-stageSize.height * 0.18, Math.min(stageSize.height * 0.18, nextY))
      });
      return;
    }
    if (rotationDragRef.current) {
      onRotateHandleMove(event);
      return;
    }
    if (resizeDragRef.current) {
      onResizeHandleMove(event);
      return;
    }
    const point = scenePointFromStage(pointerInStage(event));
    if (!point) return;
    if (!handlesVisible && pointNearPolygon(point, rugHitPoints, 30)) showHandles();
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, point);
    const pointers = [...pointersRef.current.values()];
    if (pointers.length === 2 && gestureRef.current?.kind === 'pinch') {
      const distance = Math.max(1, Math.hypot(pointers[1].x - pointers[0].x, pointers[1].y - pointers[0].y));
      const factor = distance / gestureRef.current.distance;
      applyDimensions({ width: gestureRef.current.dimensions.width * factor, length: gestureRef.current.dimensions.length * factor });
      const angle = Math.atan2(pointers[1].y - pointers[0].y, pointers[1].x - pointers[0].x);
      setRotation(gestureRef.current.rotation + (angle - gestureRef.current.angle) * (180 / Math.PI));
      showGhost();
      setHintVisible(false);
      return;
    }
    if (!dragRef.current) return;
    const floorPoint = unprojectFloorPoint(activeRoom, stageSize.width, stageSize.height, point, imageFit);
    if (!floorPoint) return;
    const next = clampRugToVisibleFloor(activeRoom, stageSize.width, stageSize.height, { x: floorPoint.x + dragRef.current.offsetX, z: floorPoint.z + dragRef.current.offsetZ }, rugDimensions, rotation, 0.15, imageFit);
    logPointerState(event, 'pointermove-floor', { floorPoint, next });
    dragRef.current.target = next;
    if (!frameRef.current) {
      const followTarget = () => {
        const target = dragRef.current?.target;
        if (!target) {
          frameRef.current = 0;
          return;
        }
        const current = positionRef.current;
        const nextPosition = {
          x: current.x + (target.x - current.x) * 0.34,
          z: current.z + (target.z - current.z) * 0.34
        };
        positionRef.current = nextPosition;
        setPosition(nextPosition);
        frameRef.current = window.requestAnimationFrame(followTarget);
      };
      frameRef.current = window.requestAnimationFrame(followTarget);
    }
    setHintVisible(false);
  }

  function onPointerUp(event) {
    logPointerState(event, 'pointerup');
    if (scenePanRef.current) {
      scenePanRef.current = null;
      releasePointer(event.currentTarget, event.pointerId);
    }
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) gestureRef.current = null;
    if (pointersRef.current.size === 0) {
      if (dragRef.current?.target) {
        positionRef.current = dragRef.current.target;
        setPosition(dragRef.current.target);
      }
      dragRef.current = null;
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      changeGestureMode('idle', event);
    }
    if (pointersRef.current.size === 0 && !rotationDragRef.current && !resizeDragRef.current) hideGhostSoon();
  }

  function openDimensionPopover() {
    setDimensionDraft({ width: String(formatMeasurement(rugDimensions.width)), length: String(formatMeasurement(rugDimensions.length)) });
    setDimensionPopoverOpen((value) => !value);
    showHandles();
  }

  function applyDimensionDraft() {
    const next = clampDimensions({ width: dimensionDraft.width, length: dimensionDraft.length });
    animateDimensions(next, { custom: true });
    setDimensionPopoverOpen(false);
  }

  function chooseSize(size) {
    const next = parsePreviewSize(size);
    animateDimensions(next, { custom: false, size });
    setDimensionPopoverOpen(false);
  }

  function resetCustomSize() {
    chooseSize(selectedSize);
  }

  async function saveImage() {
    let canvas = null;
    let blobUrl = '';
    try {
      const [background, rug] = await Promise.all([loadImage(roomImage), loadImage(renderRugImage)]);
      const scale = Math.min(1, 2048 / Math.max(background.naturalWidth, background.naturalHeight));
      const width = Math.max(1, Math.round(background.naturalWidth * scale));
      const height = Math.max(1, Math.round(background.naturalHeight * scale));
      canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('ROOM_SAVE_CANVAS');
      context.drawImage(background, 0, 0, width, height);
      const corners = projectRugCorners(activeRoom, width, height, position, rugDimensions, rotation, 'contain');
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
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
      if (!blob) throw new Error('ROOM_SAVE_ENCODE');
      const filename = `${product?.name || 'atabeh-room-preview'}.jpg`;
      const file = typeof File === 'function' ? new File([blob], filename, { type: 'image/jpeg' }) : null;
      if (file && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({ files: [file], title: product?.name || 'معاينة السجادة' });
      } else {
        blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = filename;
        link.href = blobUrl;
        link.click();
        window.setTimeout(() => window.open(blobUrl, '_blank', 'noopener,noreferrer'), 100);
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      }
      setNotice('تم حفظ صورة المعاينة');
    } catch (error) {
      if (error?.name !== 'AbortError') reportPreviewClientError('save_image_failed');
      setNotice('تعذر حفظ الصورة، حاول مرة أخرى');
    } finally {
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    }
  }

  async function sharePreview() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: product?.name || 'معاينة السجادة', text: 'شاهد هذه السجادة في غرفتك', url });
      } else {
        await navigator.clipboard.writeText(url);
        setNotice('تم نسخ رابط المعاينة');
      }
    } catch {
      setNotice('يمكنك مشاركة الرابط من جهازك');
    }
  }

  if (!rugImage) return null;

  const customWhatsAppHref = `https://wa.me/972599085646?text=${encodeURIComponent(`مرحباً، أريد ${product?.name || 'السجادة'} بمقاس ${formatMeasurement(rugDimensions.width)} × ${formatMeasurement(rugDimensions.length)} م. ${typeof window === 'undefined' ? '' : window.location.href}`)}`;

  const viewer = open && portalNode ? createPortal(
    <div className="floor-preview-backdrop" onPointerDown={(event) => event.target === event.currentTarget && closeStudio()}>
      <RoomPreviewErrorBoundary onError={() => reportPreviewClientError('preview_render_failed')} onRetry={() => setNotice('')}>
      <section className={`floor-preview-dialog floor-preview-${screen}`} role="dialog" aria-modal="true" aria-labelledby="floor-preview-title">
        <header className="floor-preview-toolbar">
          <div className="floor-preview-toolbar-actions">
            <button ref={closeRef} type="button" onClick={() => closeStudio()} aria-label="إغلاق المعاينة"><Icon name="close" size={18} /><span className="floor-preview-label">إغلاق</span></button>
            {screen === 'guide' && <button type="button" onClick={() => pushPreviewState('choose')} aria-label="العودة لاختيار الغرفة"><Icon name="chevron" size={18} /><span className="floor-preview-label">عودة</span></button>}
            {screen === 'scene' && <>
              <button type="button" onClick={() => pushPreviewState('choose')} aria-label="تغيير الغرفة"><Icon name="home" size={18} /><span className="floor-preview-label">تغيير الغرفة</span></button>
              <button type="button" onClick={() => nudgeRotation(15)} aria-label="تدوير السجادة"><Icon name="rotate" size={18} /><span className="floor-preview-label">تدوير</span></button>
              <button type="button" onClick={reset} aria-label="إعادة ضبط السجادة"><Icon name="reset" size={18} /><span className="floor-preview-label">إعادة ضبط</span></button>
              <button type="button" onClick={saveImage} aria-label="حفظ صورة المعاينة"><Icon name="download" size={18} /><span className="floor-preview-label">حفظ الصورة</span></button>
              <button type="button" onClick={sharePreview} aria-label="مشاركة المعاينة"><Icon name="share" size={18} /><span className="floor-preview-label">مشاركة</span></button>
            </>}
            <span className="floor-preview-toolbar-spacer" aria-hidden="true" />
            {screen !== 'guide' && <button type="button" className="floor-preview-toolbar-order" onClick={onOrder}><Icon name="cart" size={18} /><span>اطلب الآن</span></button>}
          </div>
        </header>

        {screen === 'choose' && <main className="floor-preview-chooser">
          <section className="floor-preview-upload-panel">
            <h2 id="floor-preview-title">شاهد هذه السجادة في غرفتك</h2>
            <button type="button" className="floor-preview-upload-drop" onClick={() => fileRef.current?.click()} onDrop={dropRoomPhoto} onDragOver={(event) => event.preventDefault()}>
              <Icon name="image" size={42} />
              <strong>اسحب صورة غرفتك إلى هنا</strong>
              <span>أو اختر صورة من جهازك</span>
            </button>
            <small className="floor-preview-privacy-note">تُحلل الصورة على جهازك ولا تُرسل إلى خادم.</small>
            {photoError && <p className="floor-preview-photo-error" role="alert">{photoError}</p>}
            <button type="button" className="floor-preview-photo-guide-link" onClick={() => pushPreviewState('guide')}>كيف تلتقط الصورة المناسبة؟</button>
            <div className="floor-preview-qr-card">
              {qrDataUrl ? <img src={qrDataUrl} alt="رمز QR لفتح المعاينة على الهاتف" /> : <span className="floor-preview-qr-loading" aria-label="جاري إنشاء رمز الهاتف" />}
              <strong>تابع على هاتفك</strong>
              <span>امسح الرمز بكاميرا الهاتف</span>
            </div>
          </section>
          <section className="floor-preview-presets" aria-label="غرف جاهزة">
            <h3>أو جرّب إحدى غرفنا</h3>
            <div>{ROOM_PREVIEW_ROOMS.map((item) => <button type="button" key={item.id} onClick={() => chooseRoom(item)}>
              <img src={item.image} alt={item.label} /><span>{item.label}</span>
            </button>)}</div>
          </section>
        </main>}

        {screen === 'guide' && <main className="floor-preview-guide">
          <h2 id="floor-preview-title">كيف تصوّر غرفتك؟</h2>
          <ul>
            <li>قف في زاوية الغرفة أو عند الباب.</li>
            <li>أمسك الهاتف بارتفاع الصدر مع ميل خفيف للأسفل.</li>
            <li>اجعل النصف السفلي من الصورة أرضية مفتوحة.</li>
            <li>استخدم إضاءة جيدة وثبّت يدك.</li>
          </ul>
          <div className="floor-preview-guide-grid">
            <figure className="is-good"><img src="/images/room-living.webp" alt="صورة مناسبة من زاوية الغرفة" /><figcaption><b>مناسب</b><span>من الزاوية والأرضية واضحة</span></figcaption></figure>
            <figure className="is-good"><img src="/images/room-bedroom.webp" alt="صورة مناسبة بأرضية مفتوحة" /><figcaption><b>مناسب</b><span>مساحة مفتوحة أمام الكاميرا</span></figcaption></figure>
            <figure className="is-bad crop-high"><img src="/images/room-living.webp" alt="صورة غير مناسبة موجهة للجدار" /><figcaption><b>غير مناسب</b><span>الجدار ظاهر ولا توجد أرضية كافية</span></figcaption></figure>
            <figure className="is-bad crop-low"><img src="/images/room-majlis.webp" alt="صورة غير مناسبة قريبة من الأرض" /><figcaption><b>غير مناسب</b><span>قريبة جداً أو موجهة للأرض</span></figcaption></figure>
            <figure className="is-bad is-dark"><img src="/images/room-bedroom.webp" alt="صورة مظلمة غير مناسبة" /><figcaption><b>غير مناسب</b><span>مظلمة أو شديدة السطوع</span></figcaption></figure>
            <figure className="is-bad is-blur"><img src="/images/room-living.webp" alt="صورة ضبابية غير مناسبة" /><figcaption><b>غير مناسب</b><span>ضبابية أو منخفضة الدقة</span></figcaption></figure>
          </div>
          <button type="button" className="floor-preview-guide-upload" onClick={() => fileRef.current?.click()}><Icon name="image" size={19} /> اختر صورة</button>
        </main>}

        {screen === 'scene' && <>
          <div ref={stageRef} className="floor-preview-stage" data-gesture-mode={gestureMode} data-rug-rotation={rotation} data-analysis-confidence={activeRoom.analysisConfidence || ''} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={resetGesture} onLostPointerCapture={resetGesture} onBlur={resetGesture} onWheel={onWheel} onContextMenu={(event) => event.preventDefault()} aria-label={`معاينة ${product?.name || 'السجادة'} على أرضية ${activeRoom.label}`}>
            <div className="floor-preview-scene" data-room-fit={imageFit} style={{ '--room-fit': imageFit, '--room-tone': roomTone, '--room-light-angle': `${analysisProfile?.direction || 135}deg`, '--room-exposure': analysisProfile?.exposure || 0.7, '--scene-scale': sceneScale, '--scene-x': `${sceneOffset.x}px`, '--scene-y': `${sceneOffset.y}px` }}>
              <img className="floor-preview-room-photo" src={roomImage} alt="" aria-hidden="true" decoding="async" />
              {analysisState && <div className="floor-preview-analysis" data-analysis-step={analysisState.step} role="status" aria-live="polite"><strong>نحلل غرفتك…</strong><span>{analysisState.label}</span><div><i style={{ width: `${(analysisState.step / analysisState.total) * 100}%` }} /></div></div>}
              {!roomReady && customRoom && !analysisState && <div className="floor-preview-calibration" onPointerDown={(event) => event.stopPropagation()}>
                <strong>ثبّت مستوى الأرضية</strong>
                <span>اضغط على الزوايا: {['الخلف يسار', 'الخلف يمين', 'الأمام يمين', 'الأمام يسار'][calibrationPoints.length] || 'تم'}</span>
                <small>{calibrationPoints.length}/4</small>
              </div>}
              {calibrationStagePoints.map((point, index) => <i key={`${point.x}-${point.y}`} className="floor-preview-calibration-point" style={{ left: point.x, top: point.y }}>{index + 1}</i>)}
              {roomReady && <div className="floor-preview-floor-mask" style={{ clipPath: maskPath }}>
                <div className="floor-preview-floor-shade" aria-hidden="true" />
                <div className="floor-preview-floor-light" aria-hidden="true" />
                <div className="floor-preview-rug-shadow" style={{ transform: rugTransform }} aria-hidden="true"><img src={renderRugImage} alt="" draggable="false" /></div>
                <div className="floor-preview-rug" style={{ transform: rugTransform }}><img src={renderRugImage} alt={`${product?.name || 'السجادة'} على أرضية الغرفة`} draggable="false" /></div>
                {foregroundImage && <img className="floor-preview-foreground" src={foregroundImage} alt="" aria-hidden="true" loading="lazy" decoding="async" />}
                {customRoom && automaticAnalysis && !customMaskDataUrl && <canvas ref={customOcclusionCanvasRef} className="floor-preview-automatic-occlusion" aria-hidden="true" />}
                {customRoom && customMaskDataUrl && <img className="floor-preview-custom-foreground" src={roomImage} alt="" aria-hidden="true" style={{ maskImage: `url(${customForegroundMask})`, WebkitMaskImage: `url(${customForegroundMask})` }} />}
                {ghostVisible && <div className="floor-preview-rug floor-preview-rug-ghost" style={{ transform: rugTransform }} aria-hidden="true"><img src={renderRugImage} alt="" draggable="false" /></div>}
              </div>}
              {customRoom && roomReady && <>
                {((Number(activeRoom.analysisConfidence) || 0) < 0.8 || ghostVisible) && <button type="button" className="floor-preview-occlusion-edit" onClick={() => setCustomMaskToolsOpen((value) => !value)}>تعديل</button>}
                <canvas ref={customMaskCanvasRef} className={`floor-preview-mask-canvas ${customMaskToolsOpen ? 'active' : ''}`} onPointerDown={onCustomMaskPointerDown} onPointerMove={onCustomMaskPointerMove} onPointerUp={onCustomMaskPointerUp} onPointerCancel={onCustomMaskPointerUp} aria-label="ارسم مناطق الأثاث لإخفاء السجادة" />
                {customMaskToolsOpen && <div className="floor-preview-mask-tools" onPointerDown={(event) => event.stopPropagation()}>
                  <strong>أخفِ السجادة خلف الأثاث</strong>
                  <span>حدّد ما يجب أن يبقى أمام السجادة، أو صحّح الأرضية.</span>
                  <div><button type="button" className={customMaskMode === 'paint' ? 'selected' : ''} onClick={() => setCustomMaskMode('paint')}>هذا أمام السجادة</button><button type="button" className={customMaskMode === 'erase' ? 'selected' : ''} onClick={() => setCustomMaskMode('erase')}>هذه أرضية</button><button type="button" onClick={() => setCustomMaskToolsOpen(false)}>تم</button></div>
                  <label>حجم الفرشاة <input type="range" min="24" max="180" value={customMaskSize} onChange={(event) => setCustomMaskSize(event.target.value)} /></label>
                </div>}
              </>}
              {roomReady && <div className="floor-preview-zoom-controls" onPointerDown={(event) => event.stopPropagation()}>
                <button type="button" onClick={() => zoomScene(0.1)} aria-label="تكبير"><Icon name="plus" size={19} /></button>
                <button type="button" onClick={() => zoomScene(-0.1)} aria-label="تصغير"><Icon name="minus" size={19} /></button>
                <button type="button" onClick={fitScene} aria-label="ملاءمة"><Icon name="fit" size={18} /></button>
              </div>}
              {roomReady && <p className={`floor-preview-hint ${hintVisible ? '' : 'hidden'}`}>اسحب السجادة لتحريكها · استخدم شريط الأدوات للدوران والعجلة للتكبير</p>}
            </div>
            {roomReady && selected && handlesVisible && screenHandlePoints?.rotate && <button
              type="button"
              className="floor-preview-rotate-handle"
              style={{ left: screenHandlePoints.rotate.x, top: screenHandlePoints.rotate.y }}
              onPointerDown={onRotateHandleDown}
              onPointerMove={(event) => { event.stopPropagation(); onRotateHandleMove(event); }}
              onPointerUp={(event) => { event.stopPropagation(); onRotateHandleUp(event); }}
              onPointerCancel={(event) => { event.stopPropagation(); resetGesture(event); }}
              aria-label="تدوير السجادة"
            ><Icon name="rotate" size={18} /></button>}
            {notice && <p className="floor-preview-notice" role="status">{notice}</p>}
          </div>
          <footer className="floor-preview-bottom">
            <div className="floor-preview-product"><img src={renderRugImage} alt="" /><div><strong id="floor-preview-title">{product?.name || 'سجادة منار العتبة'}</strong><span>{isCustomSize ? 'السعر حسب المقاس' : `${formatMeasurement(rugDimensions.width)} × ${formatMeasurement(rugDimensions.length)} م`}</span></div></div>
            <div className="floor-preview-sizes" aria-label="اختر المقاس"><span className="floor-preview-size-label">المقاس:</span>{previewSizes.map((size) => <button type="button" key={size} className={matchingSize === size ? 'selected' : ''} onClick={() => chooseSize(size)}><b>{size}</b>{sizeDetails.get(size) && <small>{sizeDetails.get(size)}</small>}</button>)}<button type="button" className={isCustomSize ? 'floor-preview-custom-size selected' : 'floor-preview-custom-size'} onClick={openDimensionPopover}><b>مقاس خاص</b><small>أدخل القياس</small></button>{isCustomSize && <button type="button" className="floor-preview-reset-size" onClick={resetCustomSize}>العودة للمقاس الأصلي</button>}</div>
            {isCustomSize && <div className="floor-preview-bottom-action"><span className="floor-preview-price">السعر حسب المقاس</span><a className="floor-preview-order" href={customWhatsAppHref} target="_blank" rel="noreferrer">اطلب عبر واتساب</a></div>}
            {dimensionPopoverOpen && <div className="floor-preview-dimension-popover" onPointerDown={(event) => event.stopPropagation()}><strong>أدخل المقاس بالمتر</strong><div><label>العرض<input inputMode="decimal" type="number" min={MIN_RUG_METERS} max={MAX_RUG_METERS} step="0.1" value={dimensionDraft.width} onChange={(event) => setDimensionDraft((value) => ({ ...value, width: event.target.value }))} /></label><b>×</b><label>الطول<input inputMode="decimal" type="number" min={MIN_RUG_METERS} max={MAX_RUG_METERS} step="0.1" value={dimensionDraft.length} onChange={(event) => setDimensionDraft((value) => ({ ...value, length: event.target.value }))} /></label></div><button type="button" className="floor-preview-lock" onClick={() => setLockDimensions((value) => !value)}>{lockDimensions ? 'مقفل' : 'حر'}</button><button type="button" className="floor-preview-apply" onClick={applyDimensionDraft}>تطبيق</button></div>}
          </footer>
        </>}
        <input ref={fileRef} type="file" accept="image/*,.heic,.heif" onChange={chooseFile} hidden />
      </section>
      </RoomPreviewErrorBoundary>
      <style jsx global>{`
        .floor-preview-trigger{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:64px;margin-top:16px;padding:10px 14px;border:1px solid #d8b86e;border-radius:16px;background:#28211d;color:#fff;text-align:right;cursor:pointer;box-shadow:0 10px 24px rgba(42,31,24,.16);transition:transform .2s ease,box-shadow .2s ease}.floor-preview-trigger:hover{transform:translateY(-2px);box-shadow:0 16px 32px rgba(42,31,24,.22)}.floor-preview-trigger>span{display:grid;place-items:center;width:42px;height:42px;border-radius:12px;background:rgba(216,184,110,.16);color:#f0ce7d}.floor-preview-trigger div{display:grid;gap:2px;flex:1}.floor-preview-trigger strong{font-size:15px}.floor-preview-trigger small{color:#d8cbbc;font-size:11px}
        .floor-preview-backdrop{position:fixed;inset:0;z-index:1200;display:grid;place-items:center;background:rgba(18,16,14,.78);direction:rtl}
        .floor-preview-dialog{display:grid;grid-template-rows:auto minmax(0,1fr) auto;width:min(768px,calc(100vw - 32px));height:min(860px,calc(100svh - 32px));overflow:hidden;border:1px solid rgba(255,255,255,.68);border-radius:22px;background:#f7f5f1;box-shadow:0 28px 80px rgba(0,0,0,.34);color:#28231f}
        .floor-preview-toolbar{z-index:12;display:flex;align-items:center;min-height:68px;padding:8px 12px;background:#fff;color:#25211e}.floor-preview-toolbar-actions{display:flex;align-items:center;width:100%;gap:0;direction:ltr;overflow:auto;scrollbar-width:none}.floor-preview-toolbar-spacer{flex:1}.floor-preview-toolbar button{display:flex;align-items:center;justify-content:center;gap:7px;min-height:46px;padding:0 13px;border:0;border-inline-end:1px solid #e8e5e0;background:transparent;color:#25211e;font:inherit;font-size:12px;white-space:nowrap;cursor:pointer}.floor-preview-toolbar button:hover,.floor-preview-toolbar button:focus-visible{background:#f4f1ec;outline:0}.floor-preview-toolbar-order{border:0!important;border-radius:11px;background:#24211f!important;color:#fff!important;font-weight:800}.floor-preview-toolbar-order:hover,.floor-preview-toolbar-order:focus-visible{background:#3a332f!important}
        .floor-preview-chooser{min-height:0;overflow:auto;display:grid;grid-template-columns:minmax(250px,.9fr) minmax(0,1.1fr);gap:28px;padding:28px 30px;background:#fbfaf8}.floor-preview-upload-panel{display:grid;align-content:start;gap:16px}.floor-preview-upload-panel h2,.floor-preview-presets h3,.floor-preview-guide h2{margin:0;font-size:20px}.floor-preview-upload-drop{display:grid;justify-items:center;gap:8px;min-height:218px;padding:22px;border:1px dashed #bbb4aa;border-radius:18px;background:#f0ede8;color:#37312c;font:inherit;cursor:pointer}.floor-preview-upload-drop span,.floor-preview-qr-card span{color:#7b7168;font-size:12px}.floor-preview-privacy-note{color:#6f665d;font-size:11px;line-height:1.6;text-align:center}.floor-preview-photo-guide-link{justify-self:center;min-height:44px;border:0;background:transparent;color:#8a6320;font:inherit;text-decoration:underline;cursor:pointer}.floor-preview-qr-card{display:grid;justify-items:center;gap:7px;padding:20px;border-radius:17px;background:#fff;text-align:center}.floor-preview-qr-card img{width:150px;height:150px}.floor-preview-qr-loading{display:block;width:150px;height:150px;border-radius:8px;background:linear-gradient(90deg,#f0ede8 25%,#faf9f7 50%,#f0ede8 75%);background-size:200% 100%;animation:floor-preview-qr-shimmer 1.1s linear infinite}@keyframes floor-preview-qr-shimmer{to{background-position:-200% 0}}.floor-preview-presets{display:grid;align-content:start;gap:14px}.floor-preview-presets>div{display:grid;gap:14px}.floor-preview-presets button{overflow:hidden;padding:0;border:1px solid #e2ddd6;border-radius:14px;background:#fff;color:#514940;text-align:right;font:inherit;cursor:pointer}.floor-preview-presets button:hover,.floor-preview-presets button:focus-visible{border-color:#b88936;outline:0}.floor-preview-presets img{display:block;width:100%;height:174px;object-fit:cover}.floor-preview-presets span{display:block;padding:10px 12px}
        .floor-preview-guide{min-height:0;overflow:auto;padding:28px 30px;background:#fbfaf8}.floor-preview-guide ul{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:18px 0 22px;padding:0;list-style:none}.floor-preview-guide li{padding:12px 14px;border-radius:12px;background:#fff}.floor-preview-guide li::before{content:'✓';margin-inline-end:8px;color:#2b9b66;font-weight:900}.floor-preview-guide-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.floor-preview-guide figure{overflow:hidden;margin:0;border-radius:14px;background:#fff}.floor-preview-guide figure img{display:block;width:100%;height:145px;object-fit:cover}.floor-preview-guide .crop-high img{object-position:center 18%}.floor-preview-guide .crop-low img{object-position:center 85%}.floor-preview-guide .is-dark img{filter:brightness(.35)}.floor-preview-guide .is-blur img{filter:blur(5px)}.floor-preview-guide figcaption{display:grid;gap:2px;padding:10px 12px}.floor-preview-guide figcaption b{color:#2b9b66;font-size:12px}.floor-preview-guide .is-bad figcaption b{color:#b43b35}.floor-preview-guide figcaption span{color:#786e65;font-size:11px}.floor-preview-guide-upload{display:flex;align-items:center;justify-content:center;gap:8px;min-height:46px;margin:20px auto 0;padding:0 20px;border:0;border-radius:12px;background:#28231f;color:#fff;font:inherit;font-weight:800;cursor:pointer}
        .floor-preview-stage{position:relative;min-height:0;overflow:hidden;background:#171311;touch-action:none;user-select:none}.floor-preview-scene{position:absolute;inset:0;transform:translate(var(--scene-x),var(--scene-y)) scale(var(--scene-scale));transform-origin:center;will-change:transform}.floor-preview-room-photo{position:absolute;inset:0;width:100%;height:100%;object-fit:var(--room-fit);object-position:center;pointer-events:none}.floor-preview-floor-mask{position:absolute;inset:0;z-index:2;pointer-events:none}.floor-preview-floor-shade,.floor-preview-floor-light{position:absolute;inset:0;pointer-events:none}.floor-preview-floor-shade{background:linear-gradient(var(--room-light-angle,150deg),rgba(70,42,24,.16),transparent 38%,rgba(32,20,13,.26));mix-blend-mode:multiply;opacity:var(--room-exposure,.7)}.floor-preview-floor-light{background:radial-gradient(ellipse at 65% 28%,rgba(255,241,205,.24),transparent 52%);mix-blend-mode:screen;opacity:calc(var(--room-exposure,.7) * .72)}.floor-preview-rotate-handle{position:absolute;z-index:13;display:grid;place-items:center;width:44px;height:44px;padding:0;border:1px solid rgba(255,255,255,.24);border-radius:50%;background:rgba(33,25,21,.72);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:#f3d58a;box-shadow:0 5px 14px rgba(24,18,12,.2);transform:translate(-50%,-50%);touch-action:none;cursor:grab}.floor-preview-rotate-handle:active{cursor:grabbing}.floor-preview-rotate-handle:hover,.floor-preview-rotate-handle:focus-visible{background:rgba(43,31,24,.9);color:#fff;outline:3px solid rgba(240,206,125,.7);outline-offset:2px}
        .floor-preview-rug,.floor-preview-rug-shadow{position:absolute;top:0;left:0;width:1000px;height:1000px;transform-origin:0 0;will-change:transform;pointer-events:none}.floor-preview-rug-shadow{z-index:2;background:transparent;filter:blur(11px);opacity:.3}.floor-preview-rug-shadow img{display:block;width:100%;height:100%;object-fit:fill;filter:brightness(.55) saturate(.75);mix-blend-mode:multiply;pointer-events:none}.floor-preview-rug{z-index:3;filter:brightness(1.02) saturate(.92);isolation:isolate}.floor-preview-rug img{display:block;width:100%;height:100%;object-fit:fill;mix-blend-mode:multiply;pointer-events:none}.floor-preview-foreground,.floor-preview-custom-foreground,.floor-preview-automatic-occlusion{position:absolute;z-index:4;inset:0;width:100%;height:100%;object-fit:var(--room-fit);object-position:center;pointer-events:none}.floor-preview-custom-foreground{mask-size:100% 100%;-webkit-mask-size:100% 100%;mask-repeat:no-repeat;-webkit-mask-repeat:no-repeat}.floor-preview-automatic-occlusion{display:block}.floor-preview-rug-ghost{z-index:5;opacity:.3;filter:brightness(1.06) saturate(.86);transition:opacity .3s ease}.floor-preview-mask-canvas{position:absolute;z-index:10;inset:0;width:100%;height:100%;pointer-events:none}.floor-preview-mask-canvas.active{pointer-events:auto;cursor:crosshair}.floor-preview-occlusion-edit{position:absolute;z-index:12;left:14px;top:14px;min-height:38px;padding:0 13px;border:1px solid rgba(255,255,255,.35);border-radius:999px;background:rgba(31,25,21,.78);backdrop-filter:blur(10px);color:#fff;font:inherit;font-size:12px;cursor:pointer}.floor-preview-mask-tools{position:absolute;z-index:11;right:14px;top:14px;display:grid;gap:6px;max-width:230px;padding:10px 12px;border:1px solid rgba(255,255,255,.45);border-radius:14px;background:rgba(31,25,21,.86);backdrop-filter:blur(10px);color:#fff;font-size:11px}.floor-preview-mask-tools strong{font-size:12px}.floor-preview-mask-tools span{color:#ddd2c6;line-height:1.5}.floor-preview-mask-tools>div{display:flex;gap:5px}.floor-preview-mask-tools button{min-height:36px;padding:0 10px;border:1px solid rgba(255,255,255,.24);border-radius:8px;background:transparent;color:#fff;font:inherit;cursor:pointer}.floor-preview-mask-tools button.selected,.floor-preview-mask-tools button:last-child{background:#e4bf67;color:#2a211b}.floor-preview-mask-tools label{display:grid;gap:3px;color:#e8ded3}.floor-preview-mask-tools input{width:100%}
        .floor-preview-zoom-controls{position:absolute;z-index:8;top:18px;right:16px;display:grid;overflow:hidden;border-radius:12px;background:#fff;box-shadow:0 5px 18px rgba(32,24,18,.16)}.floor-preview-zoom-controls button{display:grid;place-items:center;width:42px;height:42px;padding:0;border:0;border-bottom:1px solid #ece9e4;background:#fff;color:#2b2622;cursor:pointer}.floor-preview-zoom-controls button:last-child{border-bottom:0}.floor-preview-zoom-controls button:hover,.floor-preview-zoom-controls button:focus-visible{background:#f2efe9;outline:0}
        .floor-preview-hint{position:absolute;z-index:8;bottom:18px;left:50%;margin:0;padding:9px 14px;border-radius:999px;background:rgba(32,25,20,.76);color:#fff;font-size:12px;text-align:center;transform:translateX(-50%);transition:opacity .45s ease;white-space:nowrap}.floor-preview-hint.hidden{opacity:0;pointer-events:none}.floor-preview-notice{position:absolute;z-index:11;top:16px;left:50%;margin:0;padding:9px 14px;border-radius:999px;background:rgba(31,24,20,.86);color:#fff;font-size:11px;transform:translateX(-50%)}
        .floor-preview-bottom{position:relative;display:grid;grid-template-columns:minmax(145px,auto) minmax(0,1fr) auto;align-items:center;gap:12px;padding:10px 12px;background:#fff;color:#28231f}.floor-preview-product{display:flex;align-items:center;gap:9px;min-width:0}.floor-preview-product>img{width:46px;height:46px;border-radius:8px;object-fit:cover}.floor-preview-product strong,.floor-preview-product span{display:block}.floor-preview-product strong{font-size:13px}.floor-preview-product span{margin-top:2px;color:#776d63;font-size:10px}.floor-preview-sizes{display:flex;align-items:center;gap:7px;min-width:0;overflow:auto;scrollbar-width:none}.floor-preview-size-label{flex:0 0 auto;color:#736a62;font-size:12px}.floor-preview-sizes button{flex:0 0 auto;min-height:44px;padding:6px 12px;border:0;border-radius:11px;background:#f1efec;color:#332d28;cursor:pointer}.floor-preview-sizes button.selected{background:#28231f;color:#fff}.floor-preview-sizes b,.floor-preview-sizes small{display:block}.floor-preview-sizes b{font-size:11px}.floor-preview-sizes small{margin-top:2px;font-size:9px;opacity:.78}.floor-preview-reset-size{color:#8a6320!important;background:transparent!important}.floor-preview-bottom-action{display:grid;justify-items:end;gap:4px;min-width:116px}.floor-preview-price{color:#776d63;font-size:10px}.floor-preview-order{display:inline-grid;place-items:center;min-height:44px;padding:0 15px;border:0;border-radius:11px;background:#28231f;color:#fff;font:inherit;font-size:12px;font-weight:800;text-decoration:none;white-space:nowrap;cursor:pointer}
        .floor-preview-dimension-popover{position:absolute;z-index:15;right:12px;bottom:calc(100% + 8px);display:grid;gap:8px;min-width:230px;padding:12px;border:1px solid #ddd6cc;border-radius:14px;background:#fff;color:#28231f;box-shadow:0 12px 32px rgba(39,29,22,.18)}.floor-preview-dimension-popover strong{font-size:12px}.floor-preview-dimension-popover>div{display:flex;align-items:end;gap:6px}.floor-preview-dimension-popover label{display:grid;gap:4px;color:#6f655d;font-size:10px}.floor-preview-dimension-popover input{width:78px;min-height:36px;padding:4px 7px;border:1px solid #d8d1c8;border-radius:8px;background:#faf9f7;color:#28231f;font:inherit}.floor-preview-dimension-popover b{padding-bottom:8px}.floor-preview-lock,.floor-preview-apply{min-height:36px;border-radius:8px;font:inherit;cursor:pointer}.floor-preview-lock{border:1px solid #d8d1c8;background:#fff;color:#28231f}.floor-preview-apply{border:0;background:#e4bf67;color:#2a211b;font-weight:800}
        .floor-preview-calibration{position:absolute;z-index:9;top:50%;left:50%;display:grid;gap:5px;min-width:240px;padding:18px;border:1px solid #e5e0d8;border-radius:16px;background:rgba(255,255,255,.95);box-shadow:0 12px 28px rgba(39,29,22,.16);color:#332b25;text-align:center;transform:translate(-50%,-50%)}.floor-preview-calibration span{color:#9a741f;font-size:12px}.floor-preview-calibration small{font-size:10px}.floor-preview-analysis{position:absolute;z-index:10;top:50%;left:50%;display:grid;gap:9px;width:min(290px,calc(100% - 32px));padding:18px;border:1px solid rgba(255,255,255,.25);border-radius:16px;background:rgba(30,23,19,.84);backdrop-filter:blur(12px);color:#fff;text-align:center;transform:translate(-50%,-50%)}.floor-preview-analysis strong{font-size:16px}.floor-preview-analysis span{color:#e4d8c9;font-size:12px}.floor-preview-analysis>div{height:4px;overflow:hidden;border-radius:99px;background:rgba(255,255,255,.18)}.floor-preview-analysis i{display:block;height:100%;border-radius:inherit;background:#e7c46e;transition:width .2s ease}.floor-preview-calibration-point{position:absolute;z-index:9;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#e3c06b;color:#241d18;font:800 12px sans-serif;transform:translate(-50%,-50%);pointer-events:none}
        @media(max-width:720px){.floor-preview-backdrop{place-items:stretch}.floor-preview-dialog{width:100%;height:100svh;border:0;border-radius:0}.floor-preview-toolbar{min-height:58px;padding:6px 4px}.floor-preview-toolbar button{min-width:44px;width:44px;height:44px;padding:0}.floor-preview-toolbar .floor-preview-label{display:none}.floor-preview-toolbar-order{width:auto!important;min-width:92px!important;padding:0 10px!important}.floor-preview-toolbar-order span{display:inline!important}.floor-preview-chooser{grid-template-columns:1fr;gap:22px;padding:20px 16px}.floor-preview-upload-drop{min-height:168px}.floor-preview-qr-card img,.floor-preview-qr-loading{width:132px;height:132px}.floor-preview-presets img{height:150px}.floor-preview-guide{padding:20px 14px}.floor-preview-guide ul{grid-template-columns:1fr}.floor-preview-guide-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.floor-preview-guide figure img{height:118px}.floor-preview-zoom-controls{top:12px;right:12px}.floor-preview-bottom{grid-template-columns:1fr;gap:7px;padding:9px 10px max(9px,env(safe-area-inset-bottom))}.floor-preview-product>img{width:42px;height:38px}.floor-preview-sizes{gap:6px}.floor-preview-sizes button{min-height:44px;padding:5px 10px}.floor-preview-bottom-action{grid-template-columns:1fr auto;align-items:center;justify-items:stretch;min-width:0}.floor-preview-price{text-align:right}.floor-preview-hint{bottom:14px;max-width:calc(100% - 24px);font-size:10px;white-space:normal}.floor-preview-dimension-popover{right:10px;left:10px;min-width:0}}
        @media(prefers-reduced-motion:reduce){.floor-preview-trigger,.floor-preview-hint{transition:none}.floor-preview-trigger:hover{transform:none}.floor-preview-qr-loading{animation:none}}
      `}</style>
      <style jsx global>{`
        .floor-preview-rug{isolation:auto;background:transparent}
        .floor-preview-trigger{position:relative;isolation:isolate;min-height:68px;padding:10px 14px;border:1px solid rgba(240,206,125,.72);border-radius:17px;background:linear-gradient(135deg,rgba(38,29,24,.98),rgba(76,45,29,.96));box-shadow:0 12px 28px rgba(42,31,24,.2),inset 0 1px 0 rgba(255,255,255,.14);overflow:hidden;transition:box-shadow .2s ease,border-color .2s ease,background .2s ease}
        .floor-preview-trigger::before{position:absolute;inset:0;z-index:-1;background:linear-gradient(105deg,transparent 22%,rgba(255,255,255,.1) 48%,transparent 72%);content:'';opacity:0;transform:translateX(24%);transition:opacity .2s ease,transform .45s ease}
        .floor-preview-trigger:hover,.floor-preview-trigger:focus-visible{border-color:#f5da94;box-shadow:0 18px 34px rgba(42,31,24,.26),0 0 22px rgba(211,165,74,.16),inset 0 1px 0 rgba(255,255,255,.18);outline:0}
        .floor-preview-trigger:hover::before,.floor-preview-trigger:focus-visible::before{opacity:1;transform:translateX(-24%)}
        .floor-preview-trigger:focus-visible{outline:3px solid rgba(240,206,125,.75);outline-offset:3px}
        .floor-preview-trigger-mark{display:grid!important;place-items:center;width:46px!important;height:46px!important;flex:0 0 46px;border:1px solid rgba(255,255,255,.18);border-radius:14px!important;background:rgba(255,255,255,.1)!important;color:#f3d58a;box-shadow:inset 0 1px 0 rgba(255,255,255,.2);animation:floor-preview-trigger-cube 4s ease-in-out infinite}
        .floor-preview-trigger-mark svg{width:25px;height:25px;fill:none;stroke:currentColor;stroke-width:1.45;stroke-linecap:round;stroke-linejoin:round}
        .floor-preview-trigger>.floor-preview-trigger-copy{display:grid!important;width:auto!important;height:auto!important;flex:1;gap:3px;border-radius:0!important;background:transparent!important;color:inherit}.floor-preview-trigger-copy strong{font-size:16px;letter-spacing:.01em}.floor-preview-trigger-copy strong bdi{color:#f3d58a;font-weight:900}.floor-preview-trigger-copy small{color:#d8cbbc;font-size:11px}
        .floor-preview-trigger-arrow{display:grid!important;place-items:center;width:40px!important;height:40px!important;border-radius:50%!important;background:rgba(255,255,255,.08)!important;color:#fff}.floor-preview-trigger-arrow svg{transition:transform .2s ease}.floor-preview-trigger:hover .floor-preview-trigger-arrow svg,.floor-preview-trigger:focus-visible .floor-preview-trigger-arrow svg{transform:translateX(-3px)}
        @media(max-width:420px){.floor-preview-trigger{min-height:64px;padding:9px 10px;gap:8px}.floor-preview-trigger-mark{width:42px!important;height:42px!important;flex-basis:42px}.floor-preview-trigger-copy strong{font-size:14px}.floor-preview-trigger-copy small{font-size:10px}.floor-preview-trigger-arrow{width:36px!important;height:36px!important}}
        @media(prefers-reduced-motion:reduce){.floor-preview-trigger,.floor-preview-trigger-mark,.floor-preview-trigger::before{transition:none;animation:none}.floor-preview-trigger:hover::before,.floor-preview-trigger:focus-visible::before{transform:none}.floor-preview-trigger-arrow svg{transition:none}}
        .floor-preview-photo-error{margin:0;padding:10px 12px;border-radius:10px;background:#fff0ed;color:#9d2d23;font-size:12px;text-align:center}
        .room-preview-error{display:grid;align-content:center;justify-items:center;gap:12px;width:min(420px,calc(100vw - 32px));min-height:230px;padding:28px;border-radius:20px;background:#f7f5f1;color:#28231f;text-align:center;direction:rtl}.room-preview-error strong{font-size:18px}.room-preview-error span{color:#6e645b;font-size:13px;line-height:1.7}.room-preview-error div{display:flex;gap:8px}.room-preview-error button,.room-preview-error a{display:inline-grid;place-items:center;min-height:44px;padding:0 16px;border-radius:10px;font:inherit;font-size:12px;text-decoration:none;cursor:pointer}.room-preview-error button{border:0;background:#28231f;color:#fff}.room-preview-error a{border:1px solid #d8c59b;color:#72531f;background:#fff}
      `}</style>
    </div>,
    portalNode
  ) : null;

  return <>
    <motion.button ref={triggerRef} type="button" className="floor-preview-trigger" onClick={openStudio} aria-haspopup="dialog" aria-label="جرّب في غرفتك 3D" whileHover={prefersReducedMotion ? undefined : { y: -3, scale: 1.012 }} whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }} transition={{ type: 'spring', stiffness: 420, damping: 28 }}>
      <span className="floor-preview-trigger-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m12 2 8 4.6v10.8L12 22l-8-4.6V6.6L12 2Z" /><path d="m4.2 6.7 7.8 4.6 7.8-4.6M12 11.3V22" /></svg></span>
      <span className="floor-preview-trigger-copy"><strong>جرّب في غرفتك <bdi dir="ltr">3D</bdi></strong><small>ضعها على الأرض قبل الشراء</small></span>
      <span className="floor-preview-trigger-arrow" aria-hidden="true"><Icon name="arrow" size={20} /></span>
    </motion.button>
    <style jsx global>{`
      .floor-preview-trigger{position:relative;isolation:isolate;display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:68px;margin-top:16px;padding:10px 14px;border:1px solid rgba(240,206,125,.72);border-radius:17px;background:linear-gradient(135deg,rgba(38,29,24,.98),rgba(76,45,29,.96));color:#fff;text-align:right;cursor:pointer;box-shadow:0 12px 28px rgba(42,31,24,.2),inset 0 1px 0 rgba(255,255,255,.14);overflow:hidden;transition:box-shadow .2s ease,border-color .2s ease,background .2s ease}
      .floor-preview-trigger::before{position:absolute;inset:0;z-index:-1;background:linear-gradient(105deg,transparent 22%,rgba(255,255,255,.1) 48%,transparent 72%);content:'';opacity:0;transform:translateX(24%);transition:opacity .2s ease,transform .45s ease}
      .floor-preview-trigger:hover,.floor-preview-trigger:focus-visible{border-color:#f5da94;box-shadow:0 18px 34px rgba(42,31,24,.26),0 0 22px rgba(211,165,74,.16),inset 0 1px 0 rgba(255,255,255,.18);outline:0}
      .floor-preview-trigger:hover::before,.floor-preview-trigger:focus-visible::before{opacity:1;transform:translateX(-24%)}
      .floor-preview-trigger:focus-visible{outline:3px solid rgba(240,206,125,.75);outline-offset:3px}
      .floor-preview-trigger-mark{display:grid!important;place-items:center;width:46px!important;height:46px!important;flex:0 0 46px;border:1px solid rgba(255,255,255,.18);border-radius:14px!important;background:rgba(255,255,255,.1)!important;color:#f3d58a;box-shadow:inset 0 1px 0 rgba(255,255,255,.2);animation:floor-preview-trigger-cube 4s ease-in-out infinite}
      .floor-preview-trigger-mark svg{width:25px;height:25px;fill:none;stroke:currentColor;stroke-width:1.45;stroke-linecap:round;stroke-linejoin:round}
      .floor-preview-trigger>.floor-preview-trigger-copy{display:grid!important;width:auto!important;height:auto!important;flex:1;gap:3px;border-radius:0!important;background:transparent!important;color:inherit}.floor-preview-trigger-copy strong{font-size:16px;letter-spacing:.01em}.floor-preview-trigger-copy strong bdi{color:#f3d58a;font-weight:900}.floor-preview-trigger-copy small{color:#d8cbbc;font-size:11px}
      .floor-preview-trigger-arrow{display:grid!important;place-items:center;width:40px!important;height:40px!important;border-radius:50%!important;background:rgba(255,255,255,.08)!important;color:#fff}.floor-preview-trigger-arrow svg{transition:transform .2s ease}.floor-preview-trigger:hover .floor-preview-trigger-arrow svg,.floor-preview-trigger:focus-visible .floor-preview-trigger-arrow svg{transform:translateX(-3px)}
      @keyframes floor-preview-trigger-cube{0%,100%{transform:rotateY(0deg)}50%{transform:rotateY(180deg)}}
      @media(max-width:420px){.floor-preview-trigger{min-height:64px;padding:9px 10px;gap:8px}.floor-preview-trigger-mark{width:42px!important;height:42px!important;flex-basis:42px}.floor-preview-trigger-copy strong{font-size:14px}.floor-preview-trigger-copy small{font-size:10px}.floor-preview-trigger-arrow{width:36px!important;height:36px!important}}
      @media(prefers-reduced-motion:reduce){.floor-preview-trigger,.floor-preview-trigger-mark,.floor-preview-trigger::before{transition:none;animation:none}.floor-preview-trigger:hover::before,.floor-preview-trigger:focus-visible::before{transform:none}.floor-preview-trigger-arrow svg{transition:none}}
    `}</style>
    {viewer}
  </>;
}
