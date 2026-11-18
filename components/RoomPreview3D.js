'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function trimTransparentImage(source) {
  if (!source?.width || !source?.height) return null;
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(source, 0, 0);
  let data;
  try { data = context.getImageData(0, 0, canvas.width, canvas.height); } catch { return null; }
  const corners = [0, (canvas.width - 1) * 4, (canvas.height - 1) * canvas.width * 4, data.data.length - 4].map((offset) => [data.data[offset], data.data[offset + 1], data.data[offset + 2]]);
  const paleBackground = corners.every(([r, g, b]) => r > 232 && g > 232 && b > 232);
  let left = canvas.width;
  let top = canvas.height;
  let right = 0;
  let bottom = 0;
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const offset = (y * canvas.width + x) * 4;
      const alpha = data.data[offset + 3];
      const pale = paleBackground && data.data[offset] > 238 && data.data[offset + 1] > 238 && data.data[offset + 2] > 238;
      if (alpha > 18 && !pale) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    }
  }
  if (right <= left || bottom <= top) return null;
  const padding = Math.max(2, Math.round(Math.min(canvas.width, canvas.height) * .012));
  left = Math.max(0, left - padding);
  top = Math.max(0, top - padding);
  right = Math.min(canvas.width - 1, right + padding);
  bottom = Math.min(canvas.height - 1, bottom + padding);
  const cropped = document.createElement('canvas');
  cropped.width = right - left + 1;
  cropped.height = bottom - top + 1;
  const cropContext = cropped.getContext('2d', { willReadFrequently: true });
  if (!cropContext) return null;
  cropContext.drawImage(canvas, left, top, cropped.width, cropped.height, 0, 0, cropped.width, cropped.height);
  try {
    const croppedData = cropContext.getImageData(0, 0, cropped.width, cropped.height);
    const feather = Math.max(2, Math.round(Math.min(cropped.width, cropped.height) * .006));
    for (let y = 0; y < cropped.height; y += 1) {
      for (let x = 0; x < cropped.width; x += 1) {
        const offset = (y * cropped.width + x) * 4;
        if (paleBackground && croppedData.data[offset] > 238 && croppedData.data[offset + 1] > 238 && croppedData.data[offset + 2] > 238) croppedData.data[offset + 3] = 0;
        const distance = Math.min(x, y, cropped.width - x - 1, cropped.height - y - 1);
        if (distance < feather) croppedData.data[offset + 3] = Math.round(croppedData.data[offset + 3] * clamp(distance / feather, 0, 1));
      }
    }
    cropContext.putImageData(croppedData, 0, 0);
  } catch {}
  return cropped;
}

function createBumpCanvas(source) {
  if (!source?.width || !source?.height) return null;
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.filter = 'grayscale(1) contrast(1.35)';
  context.drawImage(source, 0, 0);
  return canvas;
}

function createPileNormalCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const image = context.createImageData(48, 48);
  for (let index = 0; index < image.data.length; index += 4) {
    const value = 126 + Math.round(Math.random() * 12);
    image.data[index] = value;
    image.data[index + 1] = value;
    image.data[index + 2] = 255;
    image.data[index + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

function createShadowCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const gradient = context.createRadialGradient(128, 128, 16, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(24,14,8,.38)');
  gradient.addColorStop(.62, 'rgba(24,14,8,.14)');
  gradient.addColorStop(1, 'rgba(24,14,8,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  return canvas;
}

const RoomPreview3D = forwardRef(function RoomPreview3D({ roomImage = '', rugImage = '', rugDimensions = {}, roomDimensions = {}, onUnavailable = () => {} }, ref) {
  const hostRef = useRef(null);
  const rendererRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rugGroupRef = useRef(null);
  const rugTopRef = useRef(null);
  const rugEdgeRef = useRef(null);
  const shadowRef = useRef(null);
  const topMaterialRef = useRef(null);
  const textureRef = useRef(null);
  const bumpRef = useRef(null);
  const normalRef = useRef(null);
  const currentRef = useRef({ rugImage, rugDimensions, roomDimensions });
  const cameraStateRef = useRef({ zoom: 1, tilt: 58 });
  const rotationRef = useRef(0);
  const pointersRef = useRef(new Map());
  const gestureRef = useRef(null);
  const dragRef = useRef(null);
  const velocityRef = useRef({ x: 0, z: 0 });
  const rafRef = useRef(0);
  const dirtyRef = useRef(true);
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 });
  const readyRef = useRef(false);

  useEffect(() => {
    currentRef.current = { rugImage, rugDimensions, roomDimensions };
    if (rugGroupRef.current) updateRugGeometry();
    if (cameraRef.current) updateCamera();
    requestRender();
  });

  function requestRender() {
    dirtyRef.current = true;
    if (rafRef.current || !rendererRef.current) return;
    const frame = () => {
      rafRef.current = 0;
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera) return;
      const group = rugGroupRef.current;
      const velocity = velocityRef.current;
      if (group && (Math.abs(velocity.x) > .0004 || Math.abs(velocity.z) > .0004)) {
        const dimensions = currentRef.current.roomDimensions || { width: 4, length: 3 };
        const rug = currentRef.current.rugDimensions || { width: 2, length: 2.9 };
        const maxX = Math.max(0, Number(dimensions.width) / 2 - Number(rug.width) * .35);
        const maxZ = Math.max(0, Number(dimensions.length) / 2 - Number(rug.length) * .35);
        group.position.x = clamp(group.position.x + velocity.x, -maxX, maxX);
        group.position.z = clamp(group.position.z + velocity.z, -maxZ, maxZ);
        velocity.x *= .88;
        velocity.z *= .88;
        dirtyRef.current = true;
      }
      if (dirtyRef.current) {
        renderer.render(scene, camera);
        dirtyRef.current = false;
      }
      if (Math.abs(velocity.x) > .0004 || Math.abs(velocity.z) > .0004) rafRef.current = window.requestAnimationFrame(frame);
    };
    rafRef.current = window.requestAnimationFrame(frame);
  }

  function updateCamera() {
    const camera = cameraRef.current;
    if (!camera) return;
    const dimensions = currentRef.current.roomDimensions || { width: 4, length: 3 };
    const roomSpan = Math.max(3, Number(dimensions.width) || 4, Number(dimensions.length) || 3);
    const rug = currentRef.current.rugDimensions || { width: 2, length: 2.9 };
    const rugSpan = Math.max(Number(rug.width) || 2, Number(rug.length) || 2.9);
    const aspect = hostRef.current ? hostRef.current.clientWidth / Math.max(1, hostRef.current.clientHeight) : 1;
    const fitDistance = rugSpan * (aspect < .65 ? 2.85 : 2.1);
    const distance = Math.max(4.8, roomSpan * 1.35, fitDistance) / cameraStateRef.current.zoom;
    const tilt = (cameraStateRef.current.tilt * Math.PI) / 180;
    camera.position.set(0, Math.sin(tilt) * distance, Math.cos(tilt) * distance);
    // Aim beyond the carpet so it sits on the visible floor instead of the sofa.
    camera.lookAt(0, 0, -0.35);
    camera.updateProjectionMatrix();
    requestRender();
  }

  function updateRugGeometry() {
    const group = rugGroupRef.current;
    const dimensions = currentRef.current.rugDimensions || { width: 2, length: 2.9 };
    if (!group) return;
    const width = Math.max(.35, Number(dimensions.width) || 2);
    const length = Math.max(.35, Number(dimensions.length) || 2.9);
    group.scale.set(width, 1, length);
    if (shadowRef.current) shadowRef.current.scale.set(width * 1.14, length * 1.1, 1);
    requestRender();
  }

  function reset() {
    const group = rugGroupRef.current;
    cameraStateRef.current = { zoom: 1, tilt: 58 };
    rotationRef.current = 0;
    velocityRef.current = { x: 0, z: 0 };
    if (group) {
      group.position.set(0, .04, .55);
      group.rotation.y = 0;
    }
    updateCamera();
    requestRender();
  }

  // The imperative API intentionally reads refs so its identity stays stable for the lazy scene.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useImperativeHandle(ref, () => ({
    reset,
    toDataURL() {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera) return '';
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/png');
    }
  // reset is a ref-backed imperative action; keeping this handle stable avoids recreating the lazy scene.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let renderer;
    try {
      if (!window.WebGLRenderingContext) throw new Error('WebGL unavailable');
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
      renderer.getContext();
    } catch {
      onUnavailable();
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.domElement.className = 'room-studio-webgl-canvas';
    renderer.domElement.setAttribute('aria-label', 'المعاينة ثلاثية الأبعاد للسجادة');
    renderer.domElement.style.touchAction = 'none';
    host.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(42, 1, .1, 100);
    cameraRef.current = camera;
    scene.add(new THREE.HemisphereLight(0xffead0, 0x3c281e, 1.8));
    const keyLight = new THREE.DirectionalLight(0xffd7a5, 2.4);
    keyLight.position.set(-3, 6, 4);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xb7c9df, .55);
    fillLight.position.set(4, 3, -4);
    scene.add(fillLight);

    const group = new THREE.Group();
    group.position.set(0, .04, .55);
    rugGroupRef.current = group;
    scene.add(group);
    const normalCanvas = createPileNormalCanvas();
    if (normalCanvas) {
      normalRef.current = new THREE.CanvasTexture(normalCanvas);
      normalRef.current.wrapS = THREE.RepeatWrapping;
      normalRef.current.wrapT = THREE.RepeatWrapping;
      normalRef.current.repeat.set(18, 18);
    }
    const topMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .88, metalness: 0, transparent: true, alphaTest: .035, side: THREE.DoubleSide });
    topMaterial.normalMap = normalRef.current;
    topMaterial.normalScale = new THREE.Vector2(.12, .12);
    topMaterialRef.current = topMaterial;
    const edgeMaterial = new THREE.MeshStandardMaterial({ color: 0x6d4a35, roughness: .96 });
    const edge = new THREE.Mesh(new THREE.BoxGeometry(1, .09, 1), edgeMaterial);
    edge.position.y = 0;
    edge.castShadow = true;
    rugEdgeRef.current = edge;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(.985, .985), topMaterial);
    top.rotation.x = -Math.PI / 2;
    top.position.y = .054;
    top.castShadow = true;
    rugTopRef.current = top;
    group.add(edge, top);
    const shadowCanvas = createShadowCanvas();
    if (shadowCanvas) {
      const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = -.055;
      shadowRef.current = shadow;
      scene.add(shadow);
    }

    const resize = () => {
      if (!rendererRef.current || !cameraRef.current || !hostRef.current) return;
      const width = hostRef.current.clientWidth;
      const height = Math.max(1, hostRef.current.clientHeight);
      rendererRef.current.setSize(width, height, false);
      cameraRef.current.aspect = width / height;
      updateCamera();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    updateRugGeometry();

    const loadTexture = (url) => {
      if (!url || !topMaterialRef.current) return;
      const loader = new THREE.TextureLoader();
      loader.load(url, (texture) => {
        const cropped = trimTransparentImage(texture.image);
        const image = cropped || texture.image;
        const map = cropped ? new THREE.CanvasTexture(cropped) : texture;
        map.colorSpace = THREE.SRGBColorSpace;
        map.wrapS = THREE.ClampToEdgeWrapping;
        map.wrapT = THREE.ClampToEdgeWrapping;
        textureRef.current?.dispose?.();
        textureRef.current = map;
        topMaterialRef.current.map = map;
        topMaterialRef.current.alphaTest = .025;
        topMaterialRef.current.needsUpdate = true;
        const bumpCanvas = createBumpCanvas(image);
        if (bumpCanvas) {
          bumpRef.current?.dispose?.();
          bumpRef.current = new THREE.CanvasTexture(bumpCanvas);
          bumpRef.current.colorSpace = THREE.SRGBColorSpace;
          bumpRef.current.wrapS = THREE.ClampToEdgeWrapping;
          bumpRef.current.wrapT = THREE.ClampToEdgeWrapping;
          topMaterialRef.current.bumpMap = bumpRef.current;
          topMaterialRef.current.bumpScale = .025;
          topMaterialRef.current.needsUpdate = true;
        }
        requestRender();
      }, undefined, onUnavailable);
    };
    loadTexture(currentRef.current.rugImage);
    readyRef.current = true;
    requestRender();

    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      observer.disconnect();
      textureRef.current?.dispose?.();
      bumpRef.current?.dispose?.();
      normalRef.current?.dispose?.();
      shadowRef.current?.material?.map?.dispose?.();
      renderer.dispose();
      renderer.domElement.remove();
      scene.traverse((object) => {
        object.geometry?.dispose?.();
        if (object.material) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose?.());
        }
      });
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      rugGroupRef.current = null;
      rugTopRef.current = null;
      rugEdgeRef.current = null;
      shadowRef.current = null;
      topMaterialRef.current = null;
      readyRef.current = false;
    };
  // The scene lifecycle is intentionally mounted once; camera and geometry helpers only read refs.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onUnavailable]);

  useEffect(() => {
    if (!readyRef.current || !currentRef.current.rugImage || !topMaterialRef.current) return undefined;
    const loader = new THREE.TextureLoader();
    let active = true;
    loader.load(currentRef.current.rugImage, (texture) => {
      if (!active || !topMaterialRef.current) {
        texture.dispose();
        return;
      }
      const cropped = trimTransparentImage(texture.image);
      const map = cropped ? new THREE.CanvasTexture(cropped) : texture;
      map.colorSpace = THREE.SRGBColorSpace;
      textureRef.current?.dispose?.();
      textureRef.current = map;
      topMaterialRef.current.map = map;
      topMaterialRef.current.needsUpdate = true;
      requestRender();
    }, undefined, () => {});
    return () => { active = false; };
  }, [rugImage]);

  useEffect(() => {
    updateRugGeometry();
  // The helper is ref-backed and the dimension primitives are the only rerender triggers needed here.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rugDimensions?.width, rugDimensions?.length, roomDimensions?.width, roomDimensions?.length]);

  useEffect(() => {
    const renderer = rendererRef.current;
    const group = rugGroupRef.current;
    if (!renderer || !group) return undefined;
    const canvas = renderer.domElement;
    const pointers = pointersRef.current;
    const intersectFloor = (event) => {
      const rect = canvas.getBoundingClientRect();
      const pointer = new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(pointer, cameraRef.current);
      const point = new THREE.Vector3();
      return raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), point);
    };
    const clampPosition = () => {
      const room = currentRef.current.roomDimensions || { width: 4, length: 3 };
      const rug = currentRef.current.rugDimensions || { width: 2, length: 2.9 };
      group.position.x = clamp(group.position.x, -Math.max(0, Number(room.width) / 2 - Number(rug.width) * .35), Math.max(0, Number(room.width) / 2 - Number(rug.width) * .35));
      group.position.z = clamp(group.position.z, -Math.max(0, Number(room.length) / 2 - Number(rug.length) * .35), Math.max(0, Number(room.length) / 2 - Number(rug.length) * .35));
    };
    const onDown = (event) => {
      const now = performance.now();
      if (now - lastTapRef.current.time < 280 && Math.hypot(event.clientX - lastTapRef.current.x, event.clientY - lastTapRef.current.y) < 24) reset();
      lastTapRef.current = { time: now, x: event.clientX, y: event.clientY };
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      canvas.setPointerCapture?.(event.pointerId);
      if (pointers.size === 1) {
        if (event.shiftKey) dragRef.current = { mode: 'tilt', startY: event.clientY, startTilt: cameraStateRef.current.tilt };
        else {
          const point = intersectFloor(event);
          if (point) dragRef.current = { mode: 'move', point, x: group.position.x, z: group.position.z };
        }
      } else if (pointers.size === 2) {
        const values = [...pointers.values()];
        gestureRef.current = {
          distance: Math.max(1, Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y)),
          angle: Math.atan2(values[1].y - values[0].y, values[1].x - values[0].x),
          midpointY: (values[0].y + values[1].y) / 2,
          zoom: cameraStateRef.current.zoom,
          tilt: cameraStateRef.current.tilt,
          rotation: rotationRef.current
        };
        dragRef.current = null;
      }
    };
    const onMove = (event) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size >= 2 && gestureRef.current) {
        const values = [...pointers.values()];
        const distance = Math.max(1, Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y));
        const angle = Math.atan2(values[1].y - values[0].y, values[1].x - values[0].x);
        const midpointY = (values[0].y + values[1].y) / 2;
        cameraStateRef.current.zoom = clamp(gestureRef.current.zoom * (distance / gestureRef.current.distance), .72, 1.5);
        cameraStateRef.current.tilt = clamp(gestureRef.current.tilt + (midpointY - gestureRef.current.midpointY) * .12, 35, 78);
        rotationRef.current = gestureRef.current.rotation + ((angle - gestureRef.current.angle) * 180) / Math.PI;
        group.rotation.y = (rotationRef.current * Math.PI) / 180;
        updateCamera();
        return;
      }
      if (!dragRef.current) return;
      if (dragRef.current.mode === 'tilt') {
        cameraStateRef.current.tilt = clamp(dragRef.current.startTilt + (dragRef.current.startY - event.clientY) * .16, 35, 78);
        updateCamera();
        return;
      }
      const point = intersectFloor(event);
      if (!point) return;
      const nextX = dragRef.current.x + point.x - dragRef.current.point.x;
      const nextZ = dragRef.current.z + point.z - dragRef.current.point.z;
      velocityRef.current = { x: nextX - group.position.x, z: nextZ - group.position.z };
      group.position.x = nextX;
      group.position.z = nextZ;
      clampPosition();
      requestRender();
    };
    const onUp = (event) => {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) gestureRef.current = null;
      if (!pointers.size) dragRef.current = null;
    };
    const onWheel = (event) => {
      event.preventDefault();
      cameraStateRef.current.zoom = clamp(cameraStateRef.current.zoom + (event.deltaY < 0 ? .06 : -.06), .72, 1.5);
      if (event.shiftKey) cameraStateRef.current.tilt = clamp(cameraStateRef.current.tilt + (event.deltaY < 0 ? 2 : -2), 35, 78);
      updateCamera();
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel);
    };
  // Gesture handlers intentionally close over the current canvas and ref-backed scene state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rugImage]);

  return <div className="room-studio-3d-stage"><div ref={hostRef} className="room-studio-3d-host" aria-busy={!readyRef.current}/><span className="room-studio-3d-help">اسحب للتحريك · إصبعان للتكبير والدوران · Shift مع السحب لتغيير زاوية النظر</span></div>;
});

export default RoomPreview3D;
