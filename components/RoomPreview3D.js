'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const GROUND_Y = .035;
const SHADOW_Y = -.008;

function getFloorBounds(roomDimensions, rugDimensions) {
  const roomWidth = Math.max(2, Number(roomDimensions?.width) || 4) * 1.08;
  const roomLength = Math.max(2, Number(roomDimensions?.length) || 3) * 1.08;
  const rugWidth = Math.max(.35, Number(rugDimensions?.width) || 2) + .08;
  const rugLength = Math.max(.35, Number(rugDimensions?.length) || 2.9) + .08;
  return {
    minX: -Math.max(0, (roomWidth - rugWidth) / 2),
    maxX: Math.max(0, (roomWidth - rugWidth) / 2),
    minZ: -Math.max(0, (roomLength - rugLength) / 2),
    maxZ: Math.max(0, (roomLength - rugLength) / 2)
  };
}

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

const RoomPreview3D = forwardRef(function RoomPreview3D({
  roomImage,
  rugImage,
  rugDimensions,
  roomDimensions,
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
  const backdropRef = useRef(null);
  const animationRef = useRef(0);
  const textureLoaderRef = useRef(null);
  const dragRef = useRef(null);
  const pointersRef = useRef(new Map());
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [tilt, setTilt] = useState(58);
  const [ready, setReady] = useState(false);
  const zoomRef = useRef(1);
  const tiltRef = useRef(58);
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
    const roomDepth = Math.max(3, Number(dimensions.length) || 3, Number(currentRef.current.rugDimensions?.length) || 2.9);
    const distance = Math.max(5.6, roomDepth * 1.9) / zoomRef.current;
    const radians = (tiltRef.current * Math.PI) / 180;
    camera.position.set(0, Math.sin(radians) * distance, Math.cos(radians) * distance);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, []);

  const constrainToFloor = useCallback(() => {
    const group = rugGroupRef.current;
    if (!group) return;
    const bounds = getFloorBounds(currentRef.current.roomDimensions, currentRef.current.rugDimensions);
    group.position.x = clamp(group.position.x, bounds.minX, bounds.maxX);
    group.position.y = GROUND_Y;
    group.position.z = clamp(group.position.z, bounds.minZ, bounds.maxZ);
    if (shadowMeshRef.current) shadowMeshRef.current.position.set(group.position.x, SHADOW_Y, group.position.z);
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
      rug.geometry = new THREE.BoxGeometry(width, .045, length);
    }
    if (edge) {
      edge.geometry.dispose();
      edge.geometry = new THREE.BoxGeometry(width + .035, .026, length + .035);
    }
    if (shadow) {
      shadow.geometry.dispose();
      shadow.geometry = new THREE.PlaneGeometry(width * 1.12, length * 1.12);
    }
    constrainToFloor();
  }, [constrainToFloor]);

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
    constrainToFloor();
  }, [applyCamera, constrainToFloor]);

  const resetScene = useCallback(() => {
    setRotation(0);
    setZoom(1);
    setTilt(58);
    rugGroupRef.current?.position.set(0, GROUND_Y, 0);
    rugGroupRef.current?.rotation.set(0, 0, 0);
    shadowMeshRef.current?.position.set(0, SHADOW_Y, 0);
    constrainToFloor();
  }, [constrainToFloor]);

  const rotateBy = useCallback((degrees = 15) => {
    setRotation((value) => clamp(value + degrees, -180, 180));
  }, []);

  useImperativeHandle(ref, () => ({
    toDataURL() {
      const renderer = rendererRef.current;
      if (!renderer) return '';
      renderer.render(sceneRef.current, cameraRef.current);
      return renderer.domElement.toDataURL('image/png');
    },
    reset: resetScene,
    rotateBy
  }), [resetScene, rotateBy]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
    } catch {
      onUnavailable();
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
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
    keyLight.position.set(-3, 4, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x9cb5d8, .5);
    fillLight.position.set(4, -3, 3);
    scene.add(fillLight);

    const floorMaterial = new THREE.MeshStandardMaterial({ color: 0xd5c2ab, roughness: .96, transparent: true, opacity: .24 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floorMeshRef.current = floor;
    scene.add(floor);

    const group = new THREE.Group();
    group.position.set(0, GROUND_Y, 0);
    group.castShadow = true;
    rugGroupRef.current = group;
    scene.add(group);

    const sideMaterial = new THREE.MeshStandardMaterial({ color: 0x6b4831, roughness: .9 });
    const topMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .88, metalness: 0, bumpScale: .028 });
    const rug = new THREE.Mesh(new THREE.BoxGeometry(2, .045, 2.9), [sideMaterial, sideMaterial, topMaterial, sideMaterial, sideMaterial, sideMaterial]);
    rug.castShadow = true;
    rug.receiveShadow = true;
    rugMeshRef.current = rug;
    group.add(rug);

    const edge = new THREE.Mesh(new THREE.BoxGeometry(2.035, .026, 2.935), new THREE.MeshStandardMaterial({ color: 0x3e271b, roughness: .95 }));
    edge.position.y = -.012;
    edge.castShadow = true;
    edgeMeshRef.current = edge;
    group.add(edge);

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 3.25), new THREE.MeshBasicMaterial({ map: createShadowTexture(), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = SHADOW_Y;
    shadowMeshRef.current = shadow;
    scene.add(shadow);

    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ color: 0x5b4434 }));
    backdrop.position.set(0, 2.2, -4.2);
    backdrop.scale.set(8, 4.5, 1);
    backdropRef.current = backdrop;
    scene.add(backdrop);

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
      backdropRef.current = null;
    };
  }, [applyCamera, onUnavailable, updateFloor, updateRugGeometry]);

  useEffect(() => {
    updateRugGeometry();
    updateFloor();
  }, [roomDimensions, rugDimensions, updateFloor, updateRugGeometry]);

  useEffect(() => {
    applyCamera();
  }, [applyCamera, tilt, zoom]);

  useEffect(() => {
    if (rugGroupRef.current) rugGroupRef.current.rotation.z = (rotation * Math.PI) / 180;
  }, [ready, rotation]);

  useEffect(() => {
    const loader = textureLoaderRef.current;
    if (!loader || !sceneRef.current) return undefined;
    let active = true;
    const { roomImage: nextRoom, rugImage: nextRug } = currentRef.current;
    safeImage(loader, nextRoom, (texture) => {
      if (!active) return texture.dispose();
      sceneRef.current.background = texture;
      const backdropMaterial = backdropRef.current?.material;
      if (backdropMaterial) {
        backdropMaterial.map?.dispose();
        backdropMaterial.map = texture;
        backdropMaterial.color.set(0xffffff);
        backdropMaterial.needsUpdate = true;
      }
    }, () => {});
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
        setRotation((value) => Math.round(value + (currentAngle - Math.atan2(previous.y - values[1].y, previous.x - values[1].x)) * 180 / Math.PI));
        return;
      }
      if (!dragRef.current) return;
      const point = intersectFloor(event);
      const group = rugGroupRef.current;
      if (!point || !group) return;
      group.position.x = dragRef.current.x + point.x - dragRef.current.point.x;
      group.position.z = dragRef.current.z + point.z - dragRef.current.point.z;
      constrainToFloor();
    };
    const onUp = (event) => {
      pointers.delete(event.pointerId);
      if (pointers.size === 0) dragRef.current = null;
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, [constrainToFloor, ready]);

  return <div className="room-studio-3d-stage">
    <div ref={hostRef} className="room-studio-3d-host" aria-busy={!ready}>
      {!ready && <div className="room-studio-3d-loading">جاري تجهيز المشهد ثلاثي الأبعاد…</div>}
    </div>
    {ready && <div className="room-studio-rotation-guide" aria-hidden="true"><span className="room-studio-rotation-arrow room-studio-rotation-arrow--left">↺</span><span className="room-studio-rotation-arrow room-studio-rotation-arrow--right">↻</span></div>}
    <div className="room-studio-3d-controls" aria-label="أدوات المشهد ثلاثي الأبعاد">
      <label><span>الدوران</span><input type="range" min="-180" max="180" value={rotation} onChange={(event) => setRotation(Number(event.target.value))} aria-label="دوران السجادة" /></label>
      <label><span>زاوية النظر</span><input type="range" min="38" max="78" value={tilt} onChange={(event) => setTilt(Number(event.target.value))} aria-label="زاوية نظر الكاميرا" /></label>
      <button type="button" onClick={resetScene}>إعادة الضبط</button>
      <span className="room-studio-3d-hint">اسحب السجادة على الأرضية فقط · قرّب بإصبعين</span>
    </div>
  </div>;
});

export default RoomPreview3D;
