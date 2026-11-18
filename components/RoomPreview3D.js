'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { createRugBumpTexture, getPileProfile } from '../lib/rug3d';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const MODEL_URL = '/models/rug-template.glb';

function setTextureQuality(texture) {
  if (!texture) return;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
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

function createPileNormalTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const image = context.createImageData(canvas.width, canvas.height);
  for (let index = 0; index < image.data.length; index += 4) {
    const pixel = index / 4;
    const x = pixel % canvas.width;
    const y = Math.floor(pixel / canvas.width);
    const wave = Math.sin(x * .83 + y * .31) * 7 + Math.cos(y * .57 - x * .22) * 5;
    image.data[index] = 128 + wave;
    image.data[index + 1] = 128 + wave;
    image.data[index + 2] = 255;
    image.data[index + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(14, 18);
  texture.needsUpdate = true;
  return texture;
}

function trimTransparentImage(image) {
  if (!image?.naturalWidth || !image?.naturalHeight) return null;
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0);
  let pixels;
  try {
    pixels = context.getImageData(0, 0, width, height).data;
  } catch {
    return null;
  }
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (pixels[(y * width + x) * 4 + 3] > 10) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    }
  }
  if (right < 0) return null;
  const padding = Math.max(2, Math.round(Math.min(width, height) * .012));
  left = Math.max(0, left - padding);
  top = Math.max(0, top - padding);
  right = Math.min(width - 1, right + padding);
  bottom = Math.min(height - 1, bottom + padding);
  if (left === 0 && top === 0 && right === width - 1 && bottom === height - 1) return null;
  const cropWidth = right - left + 1;
  const cropHeight = bottom - top + 1;
  const cropped = document.createElement('canvas');
  cropped.width = cropWidth;
  cropped.height = cropHeight;
  cropped.getContext('2d').drawImage(canvas, left, top, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
  return cropped;
}

function disposeObject(object) {
  object?.traverse?.((child) => {
    child.geometry?.dispose?.();
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    materials.filter(Boolean).forEach((material) => {
      material.map?.dispose?.();
      material.bumpMap?.dispose?.();
      material.normalMap?.dispose?.();
      material.dispose?.();
    });
  });
}

function configureTopMaterial(material, normalMap, bumpMap, profile) {
  if (!material) return;
  material.transparent = true;
  material.alphaTest = .035;
  material.depthWrite = true;
  material.side = THREE.DoubleSide;
  material.roughness = profile?.roughness || .84;
  material.metalness = 0;
  if (normalMap) {
    material.normalMap = normalMap;
    material.normalScale = new THREE.Vector2(.28, .28);
  }
  if (bumpMap) {
    material.bumpMap = bumpMap;
    material.bumpScale = profile?.bumpScale || .055;
  }
  material.needsUpdate = true;
}

const RoomPreview3D = forwardRef(function RoomPreview3D({
  roomImage,
  rugImage,
  rugDimensions,
  roomDimensions,
  pileProfile = '',
  onUnavailable = () => {}
}, ref) {
  const hostRef = useRef(null);
  const rendererRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rugGroupRef = useRef(null);
  const rugModelRef = useRef(null);
  const fallbackGroupRef = useRef(null);
  const topMaterialRef = useRef(null);
  const shadowMeshRef = useRef(null);
  const floorMeshRef = useRef(null);
  const backdropRef = useRef(null);
  const roomTextureRef = useRef(null);
  const rugTextureRef = useRef(null);
  const pileNormalRef = useRef(null);
  const pileBumpRef = useRef(null);
  const fringeGroupRef = useRef(null);
  const animationRef = useRef(0);
  const textureLoaderRef = useRef(null);
  const dragRef = useRef(null);
  const pointersRef = useRef(new Map());
  const gestureRef = useRef(null);
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [tilt, setTilt] = useState(58);
  const [ready, setReady] = useState(false);
  const zoomRef = useRef(1);
  const tiltRef = useRef(58);
  zoomRef.current = zoom;
  tiltRef.current = tilt;

  const currentRef = useRef({ roomImage, rugImage, rugDimensions, roomDimensions, pileProfile });
  useEffect(() => {
    currentRef.current = { roomImage, rugImage, rugDimensions, roomDimensions, pileProfile };
  }, [roomImage, rugImage, rugDimensions, roomDimensions, pileProfile]);

  const applyCamera = useCallback(() => {
    const camera = cameraRef.current;
    const dimensions = currentRef.current.roomDimensions;
    if (!camera || !dimensions) return;
    const roomSpan = Math.max(3, Number(dimensions.width) || 4, Number(dimensions.length) || 3);
    const distance = Math.max(4.8, roomSpan * 1.35) / zoomRef.current;
    const radians = (tiltRef.current * Math.PI) / 180;
    camera.position.set(0, Math.sin(radians) * distance, Math.cos(radians) * distance);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, []);

  const updateRugGeometry = useCallback(() => {
    const dimensions = currentRef.current.rugDimensions || { width: 2, length: 2.9 };
    const width = Math.max(.35, Number(dimensions.width) || 2);
    const length = Math.max(.35, Number(dimensions.length) || 2.9);
    const profile = getPileProfile(currentRef.current.pileProfile);
    if (rugModelRef.current) rugModelRef.current.scale.set(width, profile.thicknessScale, length);
    if (fallbackGroupRef.current) fallbackGroupRef.current.scale.set(width, profile.thicknessScale, length);
    if (fringeGroupRef.current) fringeGroupRef.current.scale.set(width, profile.thicknessScale, length);
    if (shadowMeshRef.current) {
      shadowMeshRef.current.scale.set(width * 1.12, length * 1.12, 1);
      shadowMeshRef.current.position.y = -.008;
    }
  }, []);

  const updateFloor = useCallback(() => {
    const dimensions = currentRef.current.roomDimensions || { width: 4, length: 3 };
    const width = Math.max(2, Number(dimensions.width) || 4);
    const length = Math.max(2, Number(dimensions.length) || 3);
    if (floorMeshRef.current) {
      floorMeshRef.current.geometry.dispose();
      floorMeshRef.current.geometry = new THREE.PlaneGeometry(width * 1.08, length * 1.08);
    }
    if (backdropRef.current) {
      backdropRef.current.position.z = -Math.max(4.2, length * 1.45);
      backdropRef.current.scale.set(Math.max(8, width * 2.4), Math.max(4.5, length * 1.7), 1);
    }
    applyCamera();
  }, [applyCamera]);

  const applyRugTexture = useCallback((texture) => {
    if (!texture) return;
    rugTextureRef.current?.dispose?.();
    rugTextureRef.current = texture;
    setTextureQuality(texture);
    const topMaterial = topMaterialRef.current;
    if (topMaterial) {
      topMaterial.map?.dispose?.();
      topMaterial.map = texture;
      configureTopMaterial(topMaterial, pileNormalRef.current, pileBumpRef.current, getPileProfile(currentRef.current.pileProfile));
    }
  }, []);

  useImperativeHandle(ref, () => ({
    toDataURL() {
      const renderer = rendererRef.current;
      if (!renderer || !sceneRef.current || !cameraRef.current) return '';
      renderer.render(sceneRef.current, cameraRef.current);
      return renderer.domElement.toDataURL('image/png');
    }
  }), []);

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
    renderer.domElement.style.touchAction = 'none';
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
    group.position.set(0, .045, 0);
    rugGroupRef.current = group;
    scene.add(group);

    pileNormalRef.current = createPileNormalTexture();
    const pileProfile = getPileProfile(currentRef.current.pileProfile);
    const topMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .84, metalness: 0, transparent: true, alphaTest: .035, side: THREE.DoubleSide });
    configureTopMaterial(topMaterial, pileNormalRef.current, pileBumpRef.current, pileProfile);
    topMaterialRef.current = topMaterial;
    const edgeMaterial = new THREE.MeshStandardMaterial({ color: 0x6b4831, roughness: .94 });
    const fallback = new THREE.Group();
    const fallbackTop = new THREE.Mesh(new THREE.BoxGeometry(1, .05, 1), topMaterial);
    fallbackTop.name = 'RugTopFallback';
    fallbackTop.castShadow = true;
    fallbackTop.receiveShadow = true;
    const fallbackEdge = new THREE.Mesh(new THREE.BoxGeometry(1.045, .06, 1.045), edgeMaterial);
    fallbackEdge.name = 'RugEdgeFallback';
    fallbackEdge.position.y = -.012;
    fallbackEdge.castShadow = true;
    fallback.add(fallbackEdge, fallbackTop);
    fallbackGroupRef.current = fallback;
    group.add(fallback);
    const fringe = new THREE.Group();
    if (pileProfile.fringe) {
      for (const edge of [-1, 1]) {
        for (let index = -8; index <= 8; index += 1) {
          const thread = new THREE.Mesh(new THREE.BoxGeometry(.012, .012, .12), new THREE.MeshStandardMaterial({ color: 0xc0a378, roughness: .95 }));
          thread.position.set(index * .055, -.025, edge * .56);
          thread.castShadow = true;
          fringe.add(thread);
        }
      }
    }
    fringeGroupRef.current = fringe;
    group.add(fringe);

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: createShadowTexture(), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -.008;
    shadowMeshRef.current = shadow;
    scene.add(shadow);

    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ color: 0x5b4434 }));
    backdrop.position.set(0, 2.2, -4.2);
    backdrop.scale.set(8, 4.5, 1);
    backdropRef.current = backdrop;
    scene.add(backdrop);

    let active = true;
    import('three/examples/jsm/loaders/GLTFLoader.js').then(({ GLTFLoader }) => {
      if (!active) return;
      const loader = new GLTFLoader();
      loader.load(MODEL_URL, (gltf) => {
        if (!active || !rugGroupRef.current) {
          disposeObject(gltf.scene);
          return;
        }
        const model = gltf.scene;
        let foundTop = false;
        model.traverse((object) => {
          if (!object.isMesh) return;
          object.castShadow = true;
          object.receiveShadow = true;
          const material = Array.isArray(object.material) ? object.material[0] : object.material;
          if (object.name === 'RugTop' || !foundTop) {
            foundTop = true;
            topMaterialRef.current = material?.clone?.() || topMaterialRef.current;
            object.material = topMaterialRef.current;
            configureTopMaterial(topMaterialRef.current, pileNormalRef.current, pileBumpRef.current, getPileProfile(currentRef.current.pileProfile));
            if (rugTextureRef.current) {
              topMaterialRef.current.map = rugTextureRef.current;
              topMaterialRef.current.needsUpdate = true;
            }
          } else if (material?.clone) {
            object.material = material.clone();
          }
        });
        model.name = 'AtabehRugTemplate';
        rugGroupRef.current.add(model);
        rugModelRef.current = model;
        fallback.visible = false;
        updateRugGeometry();
      }, undefined, () => {
        // The procedural mesh stays visible if the static GLB cannot be fetched.
      });
    }).catch(() => {});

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
      active = false;
      window.cancelAnimationFrame(animationRef.current);
      observer.disconnect();
      rugTextureRef.current?.dispose?.();
      pileBumpRef.current?.dispose?.();
      pileNormalRef.current?.dispose?.();
      renderer.dispose();
      renderer.domElement.remove();
      disposeObject(scene);
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      rugGroupRef.current = null;
      rugModelRef.current = null;
      fallbackGroupRef.current = null;
      topMaterialRef.current = null;
      shadowMeshRef.current = null;
      floorMeshRef.current = null;
      backdropRef.current = null;
      fringeGroupRef.current = null;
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
    const group = rugGroupRef.current;
    if (group) group.rotation.y = (rotation * Math.PI) / 180;
  }, [rotation, ready]);

  useEffect(() => {
    const loader = textureLoaderRef.current;
    if (!loader || !sceneRef.current) return undefined;
    let active = true;
    const { roomImage: nextRoom, rugImage: nextRug } = currentRef.current;
    if (nextRoom) {
      loader.load(nextRoom, (texture) => {
        if (!active) return texture.dispose();
        setTextureQuality(texture);
        roomTextureRef.current?.dispose?.();
        roomTextureRef.current = texture;
        sceneRef.current.background = texture;
        const backdropMaterial = backdropRef.current?.material;
        if (backdropMaterial) {
          backdropMaterial.map = texture;
          backdropMaterial.color.set(0xffffff);
          backdropMaterial.needsUpdate = true;
        }
      }, undefined, () => {});
    }
    if (nextRug) {
      loader.load(nextRug, (texture) => {
        if (!active) return texture.dispose();
        const cropped = trimTransparentImage(texture.image);
        texture.dispose();
        const bump = createRugBumpTexture(cropped || texture.image, nextRug);
        if (bump) {
          pileBumpRef.current?.dispose?.();
          pileBumpRef.current = new THREE.CanvasTexture(bump.canvas);
          pileBumpRef.current.wrapS = THREE.ClampToEdgeWrapping;
          pileBumpRef.current.wrapT = THREE.ClampToEdgeWrapping;
          pileBumpRef.current.needsUpdate = true;
        }
        if (cropped) {
          applyRugTexture(new THREE.CanvasTexture(cropped));
        } else {
          loader.load(nextRug, (fallbackTexture) => active && applyRugTexture(fallbackTexture), undefined, () => {});
        }
      }, undefined, () => {});
    }
    return () => { active = false; };
  }, [applyRugTexture, roomImage, rugImage, ready]);

  function intersectFloor(event) {
    const renderer = rendererRef.current;
    const camera = cameraRef.current;
    if (!renderer || !camera) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);
    const target = new THREE.Vector3();
    return raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), target);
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
      } else if (pointers.size === 2) {
        const values = [...pointers.values()];
        gestureRef.current = {
          distance: Math.max(1, Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y)),
          angle: Math.atan2(values[1].y - values[0].y, values[1].x - values[0].x),
          rotation,
          zoom: zoomRef.current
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
        setZoom(clamp(Number((gestureRef.current.zoom * (distance / gestureRef.current.distance)).toFixed(2)), .72, 1.45));
        setRotation(Math.round(gestureRef.current.rotation + ((angle - gestureRef.current.angle) * 180) / Math.PI));
        return;
      }
      if (!dragRef.current) return;
      const point = intersectFloor(event);
      const group = rugGroupRef.current;
      if (!point || !group) return;
      group.position.x = dragRef.current.x + point.x - dragRef.current.point.x;
      group.position.z = dragRef.current.z + point.z - dragRef.current.point.z;
      if (shadowMeshRef.current) {
        shadowMeshRef.current.position.x = group.position.x;
        shadowMeshRef.current.position.z = group.position.z;
      }
    };
    const onUp = (event) => {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) gestureRef.current = null;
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
  }, [ready, rotation]);

  function reset() {
    setRotation(0);
    setZoom(1);
    setTilt(58);
    if (rugGroupRef.current) {
      rugGroupRef.current.position.set(0, .045, 0);
      rugGroupRef.current.rotation.y = 0;
    }
    if (shadowMeshRef.current) shadowMeshRef.current.position.set(0, -.008, 0);
  }

  return <div className="room-studio-3d-stage">
    <div ref={hostRef} className="room-studio-3d-host" aria-busy={!ready}>
      {!ready && <div className="room-studio-3d-loading">جاري تجهيز المشهد ثلاثي الأبعاد…</div>}
    </div>
    <div className="room-studio-3d-controls" aria-label="أدوات المشهد ثلاثي الأبعاد">
      <label><span>الدوران</span><input type="range" min="-180" max="180" value={rotation} onChange={(event) => setRotation(Number(event.target.value))} aria-label="دوران السجادة" /></label>
      <label><span>زاوية النظر</span><input type="range" min="38" max="78" value={tilt} onChange={(event) => setTilt(Number(event.target.value))} aria-label="زاوية نظر الكاميرا" /></label>
      <button type="button" onClick={reset}>إعادة الضبط</button>
      <span className="room-studio-3d-hint">اسحب السجادة · قرّب بإصبعين أو عجلة الفأرة · دوّر من شريط التحكم</span>
    </div>
  </div>;
});

export default RoomPreview3D;
