import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface ShirtPlacementSpec {
  side: 'front' | 'back' | 'left' | 'right';
  position: 'chest' | 'large' | 'sleeve';
  artworkUrl?: string;
}

interface ThreeShirtViewerProps {
  artworkUrl?: string;
  colour: string;
  angle: number;
  placements: ShirtPlacementSpec[];
  onReadyChange?: (ready: boolean) => void;
  onArtError?: (hasError: boolean) => void;
  onFallback?: () => void;
}

const SHIRT_MODEL_URL = '/models/tshirt.glb';

export function ThreeShirtViewer({
  artworkUrl,
  colour,
  angle,
  placements,
  onReadyChange,
  onArtError,
  onFallback,
}: ThreeShirtViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rotationRef = useRef(angle);
  const garmentGroupRef = useRef<THREE.Group | null>(null);
  const renderSceneRef = useRef<() => void>(() => {});
  const shirtMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const shirtMeshRef = useRef<THREE.Mesh | null>(null);
  const decalMeshesRef = useRef<THREE.Mesh[]>([]);
  const loadedTexturesRef = useRef<THREE.Texture[]>([]);
  const [viewerReady, setViewerReady] = useState(false);

  const placementKey = placements
    .map((p) => `${p.side}:${p.position}:${p.artworkUrl ?? ''}`)
    .join('|');

  useEffect(() => {
    rotationRef.current = angle;
    if (garmentGroupRef.current) {
      garmentGroupRef.current.rotation.y = (angle * Math.PI) / 180;
    }
    renderSceneRef.current();
  }, [angle]);

  useEffect(() => {
    if (shirtMaterialRef.current) {
      shirtMaterialRef.current.color.set(colour);
      renderSceneRef.current();
    }
  }, [colour]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    setViewerReady(false);
    onReadyChange?.(false);
    onArtError?.(false);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      });
    } catch {
      onFallback?.();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 20);
    camera.position.set(0, 0.06, 1.24);
    camera.lookAt(0, -0.01, 0);

    // Balanced 3-point studio lighting so dark & light cotton fabrics read clearly at every 360° angle
    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    scene.add(new THREE.HemisphereLight(0xfffdf8, 0xd8d2c7, 0.85));

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.55);
    keyLight.position.set(1.4, 2.1, 2.6);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xf3f5f8, 0.9);
    fillLight.position.set(-2.1, 0.9, 1.4);
    scene.add(fillLight);

    const backLight = new THREE.DirectionalLight(0xffffff, 1.05);
    backLight.position.set(-0.4, 1.5, -2.5);
    scene.add(backLight);

    const garmentGroup = new THREE.Group();
    garmentGroup.rotation.y = (rotationRef.current * Math.PI) / 180;
    garmentGroupRef.current = garmentGroup;
    scene.add(garmentGroup);

    const renderFrame = () => {
      if (disposed) return;
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(width * ratio);
      const targetH = Math.round(height * ratio);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        renderer.setSize(width, height, false);
        renderer.setPixelRatio(ratio);
      }
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    renderSceneRef.current = renderFrame;

    const resizeObserver = new ResizeObserver(() => renderFrame());
    resizeObserver.observe(canvas);

    const loader = new GLTFLoader();
    loader.load(
      SHIRT_MODEL_URL,
      (gltf) => {
        if (disposed) return;
        let targetMesh: THREE.Mesh | null = null;
        gltf.scene.traverse((obj) => {
          if (!targetMesh && (obj as THREE.Mesh).isMesh) {
            targetMesh = obj as THREE.Mesh;
          }
        });

        if (!targetMesh) {
          onFallback?.();
          return;
        }

        const mesh = targetMesh as THREE.Mesh;
        if (!mesh.geometry.attributes.uv1 && mesh.geometry.attributes.uv) {
          mesh.geometry.setAttribute('uv1', mesh.geometry.attributes.uv);
        }

        const box = new THREE.Box3().setFromObject(mesh);
        const center = new THREE.Vector3();
        box.getCenter(center);
        mesh.position.set(-center.x, -center.y, -center.z);

        const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const stdOrig = origMat as THREE.MeshStandardMaterial | undefined;
        const shirtMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(colour),
          roughness: 0.88,
          metalness: 0,
          side: THREE.DoubleSide,
          normalMap: stdOrig?.normalMap ?? null,
          normalScale: stdOrig?.normalScale?.clone() ?? new THREE.Vector2(1, 1),
          aoMap: stdOrig?.aoMap ?? null,
          aoMapIntensity: 0.85,
        });
        mesh.material = shirtMat;

        shirtMaterialRef.current = shirtMat;
        shirtMeshRef.current = mesh;
        garmentGroup.add(mesh);
        mesh.updateMatrixWorld(true);

        renderFrame();
        setViewerReady(true);
        onReadyChange?.(true);
      },
      undefined,
      () => {
        if (!disposed) {
          onFallback?.();
        }
      },
    );

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      renderSceneRef.current = () => {};
      decalMeshesRef.current.forEach((d) => {
        d.geometry.dispose();
        (d.material as THREE.Material).dispose();
      });
      decalMeshesRef.current = [];
      loadedTexturesRef.current.forEach((t) => t.dispose());
      loadedTexturesRef.current = [];
      shirtMaterialRef.current?.dispose();
      shirtMaterialRef.current = null;
      shirtMeshRef.current = null;
      garmentGroupRef.current = null;
      renderer.dispose();
    };
  }, []);

  // Apply or refresh artwork decals onto the loaded shirt mesh whenever artwork or print zone changes
  useEffect(() => {
    const clearDecals = () => {
      decalMeshesRef.current.forEach((d) => {
        garmentGroupRef.current?.remove(d);
        d.geometry.dispose();
        (d.material as THREE.Material).dispose();
      });
      decalMeshesRef.current = [];
      loadedTexturesRef.current.forEach((t) => t.dispose());
      loadedTexturesRef.current = [];
    };

    if (!viewerReady || !shirtMeshRef.current || !garmentGroupRef.current) {
      return;
    }

    clearDecals();

    const activeSpecs = placements
      .map((p) => ({ ...p, resolvedUrl: (p.artworkUrl ?? artworkUrl ?? '').trim() }))
      .filter((p) => Boolean(p.resolvedUrl));

    if (!activeSpecs.length) {
      onArtError?.(false);
      renderSceneRef.current();
      return;
    }

    let cancelled = false;
    const uniqueUrls = Array.from(new Set(activeSpecs.map((p) => p.resolvedUrl)));

    const loadImage = (url: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Failed to load artwork'));
        img.src = url;
      });

    Promise.all(uniqueUrls.map(async (url) => [url, await loadImage(url)] as const))
      .then((entries) => {
        if (cancelled || !shirtMeshRef.current || !garmentGroupRef.current) return;

        const mesh = shirtMeshRef.current;
        const group = garmentGroupRef.current;
        const prevRotY = group.rotation.y;
        group.rotation.y = 0;
        group.updateMatrixWorld(true);

        const texByUrl = new Map<string, { texture: THREE.Texture; aspect: number }>();
        for (const [url, img] of entries) {
          const texture = new THREE.Texture(img);
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = 4;
          texture.needsUpdate = true;
          loadedTexturesRef.current.push(texture);
          texByUrl.set(url, {
            texture,
            aspect: (img.naturalWidth || 1) / (img.naturalHeight || 1),
          });
        }

        const raycaster = new THREE.Raycaster();
        const box = new THREE.Box3().setFromObject(mesh);
        const size = new THREE.Vector3();
        box.getSize(size);

        for (const placement of activeSpecs) {
          const asset = texByUrl.get(placement.resolvedUrl);
          if (!asset) continue;

          const isBack = placement.side === 'back';
          const isSleeve = placement.position === 'sleeve' || placement.side === 'left' || placement.side === 'right';
          const isChest = !isBack && !isSleeve && placement.position === 'chest';

          let origin: THREE.Vector3;
          let dir: THREE.Vector3;
          let orientation: THREE.Euler;
          let maxW: number;
          let maxH: number;

          if (isSleeve) {
            const onLeft = placement.side !== 'right';
            origin = new THREE.Vector3(onLeft ? 1.5 : -1.5, size.y * 0.14, 0);
            dir = new THREE.Vector3(onLeft ? -1 : 1, -0.35, 0).normalize();
            orientation = new THREE.Euler(0, onLeft ? Math.PI / 2 : -Math.PI / 2, onLeft ? -0.35 : 0.35);
            maxW = size.z * 0.24;
            maxH = size.y * 0.11;
          } else {
            const rayX = isChest ? size.x * 0.145 : 0;
            const rayY = isChest ? size.y * 0.165 : isBack ? size.y * 0.08 : size.y * 0.06;
            origin = new THREE.Vector3(rayX, rayY, isBack ? -1.5 : 1.5);
            dir = new THREE.Vector3(0, 0, isBack ? 1 : -1);
            orientation = new THREE.Euler(0, isBack ? Math.PI : isChest ? 0.16 : 0, 0);
            maxW = isChest ? size.x * 0.14 : size.x * 0.36;
            maxH = isChest ? size.y * 0.14 : size.y * 0.42;
          }

          raycaster.set(origin, dir);
          const hits = raycaster.intersectObject(mesh, false);
          const hitPos = hits[0]?.point
            ? hits[0].point.clone()
            : new THREE.Vector3(0, size.y * 0.06, isBack ? box.min.z : box.max.z);

          const decalW = asset.aspect >= maxW / maxH ? maxW : maxH * asset.aspect;
          const decalH = asset.aspect >= maxW / maxH ? maxW / asset.aspect : maxH;
          const decalSize = new THREE.Vector3(decalW, decalH, 0.12);

          const decalGeo = new DecalGeometry(mesh, hitPos, orientation, decalSize);
          const decalMat = new THREE.MeshStandardMaterial({
            map: asset.texture,
            transparent: true,
            roughness: 0.85,
            metalness: 0,
            depthTest: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -4,
            polygonOffsetUnits: -4,
          });
          const decalMesh = new THREE.Mesh(decalGeo, decalMat);
          group.add(decalMesh);
          decalMeshesRef.current.push(decalMesh);
        }

        group.rotation.y = prevRotY;
        group.updateMatrixWorld(true);
        onArtError?.(false);
        renderSceneRef.current();
      })
      .catch(() => {
        if (!cancelled) {
          onArtError?.(true);
          renderSceneRef.current();
        }
      });

    return () => {
      cancelled = true;
      clearDecals();
    };
  }, [viewerReady, artworkUrl, placementKey]);

  return (
    <canvas
      ref={canvasRef}
      data-manoc-design
      data-viewer-ready={viewerReady ? 'true' : 'false'}
      aria-hidden="true"
      className="h-full w-full"
    />
  );
}
