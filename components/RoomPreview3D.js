'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { clampFloorPosition } from '../lib/roomPreviewGeometry';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function createShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(128, 128, 8, 128, 128, 120);
  gradient.addColorStop(0, 'rgba(32, 20, 12, .38)');
  gradient.addColorStop(.6, 'rgba(32, 20, 12, .15)');
  gradient.addColorStop(1, 'rgba(32, 20, 12, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

function setTextureQuality(texture) {
  if (!texture) return;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
}

function safeImage(textureLoader, source, onLoad, onError) {
  if (!source) return undefined;
  return textureLoader.load(source, (texture) => {
    setTextureQuality(texture);
    onLoad(texture);
  }, undefined, onError);
}

function loadImage(source) {
  return new Promise((resolve) => {
    if (!source) return resolve(null);
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = source;
  });
}

function drawCover(context, image, width, height) {
  const sourceRatio = image.width / image.height;
  const targetRatio = width / height;
  if (sourceRatio > targetRatio) {
    const sourceWidth = image.height * targetRatio;
    context.drawImage(image, (image.width - sourceWidth) / 2, 0, sourceWidth, image.height, 0, 0, width, height);
  } else {
    const sourceHeight = image.width / targetRatio;
    context.drawImage(image, 0, (image.height - sourceHeight) / 2, image.width, sourceHeight, 0, 0, width, height);
  }
}

function createGroundedBox(width, height, depth, bottom = 0) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  geometry.translate(0, bottom + height / 2, 0);
  return geometry;
}

const RoomPreview3D = forwardRef(function RoomPreview3D({
  roomImage,
  rugImage,
  rugDimensions,
  roomDimensions,
  floorTop = 0.62,
  rotation: rotationValue = 0,
  onRotationChange = () => {},
  onUnavailable = () => {}
}, ref) {
  const hostRef = useRef(null);
  const rendererRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rugGroupRef = useRef(null);
  const rugMeshRef = useRef(null);
  const edgeMeshRef = useRef(null);
  const shadowMeshRef = useRef(null);
  const floorMeshRef = useRef(null);
  const animationRef = useRef(0);
  const textureLoaderRef = useRef(null);
  const dragRef = useRef(null);
  const pointersRef = useRef(new Map());
  const [zoom, setZoom] = useState(1);
  const [tilt, setTilt] = useState(72);
  const [ready, setReady] = useState(false);
  const rotation = Number(rotationValue) || 0;
  const zoomRef = useRef(1);
  const tiltRef = useRef(72);
  zoomRef.current = zoom;
  tiltRef.current = tilt;

  const currentRef = useRef({ roomImage, rugImage, rugDimensions, roomDimensions });
  useEffect(() => {
    currentRef.current = { roomImage, rugImage, rugDimensions, roomDimensions };
  }, [roomImage, rugImage, rugDimensions, roomDimensions]);

  const applyCamera = useCallback(() => {
    const camera = cameraRef.current;
    const { roomDimensions: dimensions } = currentRef.current;
    if (!camera || !dimensions) return;
    const roomDepth = Math.max(3, Number(dimensions.length) || 3);
    const distance = Math.max(4.6, roomDepth * 1.62) / zoomRef.current;
    const radians = (tiltRef.current * Math.PI) / 180;
    camera.position.set(0, Math.sin(radians) * distance, Math.cos(radians) * distance);
    // Shift the floor's visual center down into the photographed floor, below the furniture line.
    camera.lookAt(0, 0, -roomDepth * .22);
    camera.updateProjectionMatrix();
  }, []);

  const updateRugGeometry = useCallback(() => {
    const dimensions = currentRef.current.rugDimensions || { width: 2, length: 2.9 };
    const width = Math.max(.35, Number(dimensions.width) || 2);
    const length = Math.max(.35, Number(dimensions.length) || 2.9);
    const rug = rugMeshRef.current;
    const edge = edgeMeshRef.current;
    const shadow = shadowMeshRef.current;
    if (rug) {
      rug.geometry.dispose();
      rug.geometry = createGroundedBox(width, .028, length, .006);
    }
    if (edge) {
      edge.geometry.dispose();
      edge.geometry = createGroundedBox(width + .014, .006, length + .014);
    }
    if (shadow) {
      shadow.geometry.dispose();
      shadow.geometry = new THREE.PlaneGeometry(width * 1.12, length * 1.12);
    }
  }, []);

  const updateFloor = useCallback(() => {
    const dimensions = currentRef.current.roomDimensions || { width: 4, length: 3 };
    const width = Math.max(2, Number(dimensions.width) || 4);
    const length = Math.max(2, Number(dimensions.length) || 3);
    const floor = floorMeshRef.current;
    if (floor) {
      floor.geometry.dispose();
      floor.geometry = new THREE.PlaneGeometry(width * 1.08, length * 1.08);
    }
    applyCamera();
  }, [applyCamera]);

  const clampRugToFloor = useCallback(() => {
    const group = rugGroupRef.current;
    const dimensions = currentRef.current.rugDimensions || { width: 2, length: 2.9 };
    const room = currentRef.current.roomDimensions || { width: 4, length: 3 };
    if (!group) return;
    const next = clampFloorPosition({
      x: group.position.x,
      z: group.position.z,
      roomWidth: room.width,
      roomLength: room.length,
      rugWidth: dimensions.width,
      rugLength: dimensions.length,
      rotation,
      inset: 0.03
    });
    group.position.set(next.x, 0, next.z);
    group.rotation.set(0, (rotation * Math.PI) / 180, 0);
    if (shadowMeshRef.current) {
      shadowMeshRef.current.position.set(next.x, .002, next.z);
      shadowMeshRef.current.rotation.y = (rotation * Math.PI) / 180;
    }
  }, [rotation]);

  useImperativeHandle(ref, () => ({
    async toDataURL() {
      const renderer = rendererRef.current;
      if (!renderer) return '';
      renderer.render(sceneRef.current, cameraRef.current);
      const output = document.createElement('canvas');
      output.width = renderer.domElement.width;
      output.height = renderer.domElement.height;
      const context = output.getContext('2d');
      const room = await loadImage(currentRef.current.roomImage);
      if (room) drawCover(context, room, output.width, output.height);
      context.drawImage(renderer.domElement, 0, 0);
      return output.toDataURL('image/png');
    },
    reset() {
      onRotationChange(0);
      setZoom(1);
      setTilt(72);
      if (rugGroupRef.current) rugGroupRef.current.position.set(0, 0, .36);
      if (shadowMeshRef.current) shadowMeshRef.current.position.set(0, .002, .36);
    }
  }), [onRotationChange]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch {
      onUnavailable();
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.className = 'room-studio-webgl-canvas';
    renderer.domElement.setAttribute('aria-label', 'المعاينة ثلاثية الأبعاد للسجادة');
    host.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(42, host.clientWidth / Math.max(host.clientHeight, 1), .1, 100);
    cameraRef.current = camera;
    textureLoaderRef.current = new THREE.TextureLoader();
    scene.add(new THREE.HemisphereLight(0xffead0, 0x33251e, 1.6));
    const keyLight = new THREE.DirectionalLight(0xffd5a4, 2.4);
    keyLight.position.set(-3, 6, 4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x9cb5d8, .5);
    fillLight.position.set(4, 3, -4);
    scene.add(fillLight);

    const floorMaterial = new THREE.MeshStandardMaterial({ color: 0xd5c2ab, roughness: .96, transparent: true, opacity: .24 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floorMeshRef.current = floor;
    scene.add(floor);

    const group = new THREE.Group();
    group.position.set(0, 0, .36);
    group.castShadow = true;
    rugGroupRef.current = group;
    scene.add(group);

    const sideMaterial = new THREE.MeshStandardMaterial({ color: 0x967657, roughness: .9 });
    const topMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .88, metalness: 0, bumpScale: .028 });
    const rug = new THREE.Mesh(createGroundedBox(2, .028, 2.9, .006), [sideMaterial, sideMaterial, topMaterial, sideMaterial, sideMaterial, sideMaterial]);
    rug.castShadow = true;
    rug.receiveShadow = true;
    rugMeshRef.current = rug;
    group.add(rug);

    const edge = new THREE.Mesh(createGroundedBox(2.014, .006, 2.914), new THREE.MeshStandardMaterial({ color: 0x76583f, roughness: .95 }));
    edge.position.y = -.006;
    edge.castShadow = true;
    edgeMeshRef.current = edge;
    group.add(edge);

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 3.25), new THREE.MeshBasicMaterial({ map: createShadowTexture(), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = .002;
    shadowMeshRef.current = shadow;
    scene.add(shadow);

    const resize = () => {
      if (!rendererRef.current || !hostRef.current || !cameraRef.current) return;
      const width = hostRef.current.clientWidth;
      const height = hostRef.current.clientHeight;
      rendererRef.current.setSize(width, height, false);
      cameraRef.current.aspect = width / Math.max(height, 1);
      applyCamera();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    updateRugGeometry();
    updateFloor();

    const render = () => {
      animationRef.current = window.requestAnimationFrame(render);
      renderer.render(scene, camera);
    };
    render();
    setReady(true);

    return () => {
      window.cancelAnimationFrame(animationRef.current);
      observer.disconnect();
      renderer.dispose();
      renderer.domElement.remove();
      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => { material.map?.dispose(); material.dispose(); });
        }
      });
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      rugGroupRef.current = null;
      rugMeshRef.current = null;
      edgeMeshRef.current = null;
      shadowMeshRef.current = null;
      floorMeshRef.current = null;
    };
  }, [applyCamera, onUnavailable, updateFloor, updateRugGeometry]);

  useEffect(() => {
    updateRugGeometry();
    updateFloor();
    clampRugToFloor();
  }, [clampRugToFloor, roomDimensions, rugDimensions, updateFloor, updateRugGeometry]);

  useEffect(() => {
    clampRugToFloor();
  }, [clampRugToFloor]);

  useEffect(() => {
    applyCamera();
  }, [applyCamera, tilt, zoom]);

  useEffect(() => {
    const loader = textureLoaderRef.current;
    if (!loader || !sceneRef.current) return undefined;
    let active = true;
    const { rugImage: nextRug } = currentRef.current;
    safeImage(loader, nextRug, (texture) => {
      if (!active) return texture.dispose();
      const materials = rugMeshRef.current?.material;
      if (!Array.isArray(materials) || !materials[2]) return texture.dispose();
      materials[2].map?.dispose();
      materials[2].bumpMap?.dispose();
      materials[2].map = texture;
      materials[2].bumpMap = texture;
      materials[2].needsUpdate = true;
    }, () => {});
    return () => { active = false; };
  }, [roomImage, rugImage, ready]);

  function intersectFloor(event) {
    const renderer = rendererRef.current;
    const camera = cameraRef.current;
    if (!renderer || !camera) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const target = new THREE.Vector3();
    return raycaster.ray.intersectPlane(plane, target);
  }

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return undefined;
    const canvas = renderer.domElement;
    const pointers = pointersRef.current;
    const onDown = (event) => {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      canvas.setPointerCapture?.(event.pointerId);
      if (pointers.size === 1) {
        const point = intersectFloor(event);
        const group = rugGroupRef.current;
        if (point && group) dragRef.current = { x: group.position.x, z: group.position.z, point };
      }
    };
    const onMove = (event) => {
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size >= 2) {
        const values = [...pointers.values()];
        const distance = Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y);
        const oldDistance = Math.hypot(previous.x - values[1].x, previous.y - values[1].y);
        setZoom((value) => clamp(Number((value * (distance / Math.max(oldDistance, 1))).toFixed(2)), .72, 1.45));
        const currentAngle = Math.atan2(values[1].y - values[0].y, values[1].x - values[0].x);
        const previousAngle = Math.atan2(previous.y - values[1].y, previous.x - values[1].x);
        onRotationChange(Math.round(rotation + (currentAngle - previousAngle) * 180 / Math.PI));
        return;
      }
      if (!dragRef.current) return;
      const point = intersectFloor(event);
      const group = rugGroupRef.current;
      if (!point || !group) return;
      const dimensions = currentRef.current.rugDimensions || { width: 2, length: 2.9 };
      const room = currentRef.current.roomDimensions || { width: 4, length: 3 };
      const next = clampFloorPosition({
        x: dragRef.current.x + point.x - dragRef.current.point.x,
        z: dragRef.current.z + point.z - dragRef.current.point.z,
        roomWidth: room.width,
        roomLength: room.length,
        rugWidth: dimensions.width,
        rugLength: dimensions.length,
        rotation,
        inset: 0.03
      });
      group.position.set(next.x, 0, next.z);
      if (shadowMeshRef.current) {
        shadowMeshRef.current.position.set(next.x, .002, next.z);
      }
    };
    const onUp = (event) => {
      pointers.delete(event.pointerId);
      if (pointers.size === 0) dragRef.current = null;
    };
    const onWheel = (event) => {
      event.preventDefault();
      setZoom((value) => clamp(Number((value + (event.deltaY < 0 ? .05 : -.05)).toFixed(2)), .72, 1.45));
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
  }, [onRotationChange, ready, rotation]);

  function reset() {
    onRotationChange(0);
    setZoom(1);
    setTilt(72);
    if (rugGroupRef.current) rugGroupRef.current.position.set(0, 0, .36);
    if (shadowMeshRef.current) shadowMeshRef.current.position.set(0, .002, .36);
  }

  return <div className="room-studio-3d-stage" style={{ '--room-floor-top': `${Math.round(Number(floorTop) * 100)}%` }}>
    <div ref={hostRef} className="room-studio-3d-host" aria-busy={!ready}>
      {!ready && <div className="room-studio-3d-loading">جاري تجهيز المشهد ثلاثي الأبعاد…</div>}
    </div>
    <div className="room-studio-3d-controls" aria-label="أدوات المشهد ثلاثي الأبعاد">
      <label><span>الدوران</span><input type="range" min="-180" max="180" value={rotation} onChange={(event) => onRotationChange(Number(event.target.value))} aria-label="دوران السجادة" /></label>
      <label><span>زاوية النظر</span><input type="range" min="38" max="78" value={tilt} onChange={(event) => setTilt(Number(event.target.value))} aria-label="زاوية نظر الكاميرا" /></label>
      <div className="room-studio-3d-rotate-buttons" aria-label="تدوير السجادة">
        <button type="button" onClick={() => onRotationChange(rotation - 15)} aria-label="تدوير السجادة عكس عقارب الساعة">↺</button>
        <button type="button" onClick={() => onRotationChange(rotation + 15)} aria-label="تدوير السجادة مع عقارب الساعة">↻</button>
      </div>
      <button type="button" onClick={reset}>إعادة الضبط</button>
      <span className="room-studio-3d-hint">اسحب السجادة · قرّب بإصبعين أو عجلة الفأرة</span>
    </div>
  </div>;
});

export default RoomPreview3D;
