import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KANO_ASSET_SPECS } from './assets';
import type { DriverAvatarSpec } from './data';

const portraitCache = new Map<string, string>();
let renderQueue: Promise<void> = Promise.resolve();

/**
 * Generates real crisp headshot PNG portraits directly from the actual character .glb models
 * (zero AI-generated faces). Uses a single temporary offscreen WebGLRenderer queued sequentially
 * and disposed after rendering to preserve mobile GPU contexts.
 */
export function renderAvatarPortraits(
  avatars: DriverAvatarSpec[],
  onPortrait: (id: string, dataUrl: string) => void,
): () => void {
  let cancelled = false;

  // Serve cached portraits immediately
  const pending: DriverAvatarSpec[] = [];
  for (const av of avatars) {
    const cached = portraitCache.get(av.id);
    if (cached) {
      onPortrait(av.id, cached);
    } else {
      pending.push(av);
    }
  }
  if (pending.length === 0) return () => { cancelled = true; };

  renderQueue = renderQueue.then(async () => {
    if (cancelled || typeof document === 'undefined') return;
    let renderer: THREE.WebGLRenderer | null = null;
    const loader = new GLTFLoader();
    const gltfCache = new Map<string, THREE.Group>();

    try {
      const size = 160;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(size, size, false);
      renderer.setPixelRatio(1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.25;

      const scene = new THREE.Scene();
      const hemi = new THREE.HemisphereLight(0xfff7ed, 0x334155, 1.35);
      const key = new THREE.DirectionalLight(0xfffbeb, 1.9);
      key.position.set(1.8, 3.2, 2.8);
      const rim = new THREE.DirectionalLight(0xfbbf24, 0.75);
      rim.position.set(-2.0, 1.6, -2.0);
      scene.add(hemi, key, rim);

      const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 30);

      for (const av of pending) {
        if (cancelled) break;
        const spec = KANO_ASSET_SPECS[av.glbKey];
        if (!spec) continue;

        let base = gltfCache.get(av.glbKey);
        if (!base) {
          try {
            const gltf = await loader.loadAsync(spec.url);
            base = gltf.scene;
            gltfCache.set(av.glbKey, base);
          } catch {
            continue;
          }
        }
        if (cancelled) break;

        const clone = base.clone(true);
        if (av.tintHex !== undefined) {
          const tint = new THREE.Color(av.tintHex);
          clone.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (!mesh.isMesh) return;
            const applyTint = (m: THREE.Material) => {
              const std = m.clone() as THREE.MeshStandardMaterial;
              if (std.color) {
                std.color.lerp(tint, 0.42);
              }
              return std;
            };
            mesh.material = Array.isArray(mesh.material)
              ? mesh.material.map(applyTint)
              : applyTint(mesh.material);
          });
        }

        // Normalize height to 1.75m seated at origin
        const rawBox = new THREE.Box3().setFromObject(clone);
        const rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);
        const maxH = Math.max(0.01, rawSize.y);
        const s = 1.75 / maxH;
        clone.scale.setScalar(s);
        const scaledBox = new THREE.Box3().setFromObject(clone);
        const center = new THREE.Vector3();
        scaledBox.getCenter(center);
        clone.position.set(-center.x, -scaledBox.min.y, -center.z);

        // Portrait framing: head + shoulders centered cleanly
        const h = Math.max(0.8, scaledBox.max.y - scaledBox.min.y);
        const focusY = h * 0.72;
        camera.position.set(0.18, focusY + 0.08, 1.38);
        camera.lookAt(0, focusY - 0.02, 0);

        scene.add(clone);
        renderer.setClearColor(0x000000, 0);
        renderer.render(scene, camera);
        scene.remove(clone);

        const dataUrl = canvas.toDataURL('image/png');
        portraitCache.set(av.id, dataUrl);
        if (!cancelled) onPortrait(av.id, dataUrl);
      }
    } catch {
      // Silently keep clean styled portrait placeholder if WebGL is unavailable
    } finally {
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss();
      }
    }
  });

  return () => {
    cancelled = true;
  };
}
