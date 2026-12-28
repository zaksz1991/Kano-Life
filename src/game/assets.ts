import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export interface AssetSpec {
  url: string;
  targetHeight?: number;
  targetLength?: number;
  alignLongestToZ?: boolean;
  yawOffset?: number;
  isCharacter?: boolean;
}

export interface LoadedAsset {
  template: THREE.Group;
  animations: THREE.AnimationClip[];
  size: THREE.Vector3;
}

export const KANO_ASSET_SPECS: Record<string, AssetSpec> = {
  // Kekes (Player fleet + traffic)
  'keke-4': { url: '/assets/models/keke/keke-4.glb', targetLength: 2.9, alignLongestToZ: true, yawOffset: 0 },
  'keke-5': { url: '/assets/models/keke/keke-5.glb', targetLength: 2.95, alignLongestToZ: true, yawOffset: 0 },
  'keke-3': { url: '/assets/models/keke/keke-3.glb', targetLength: 3.05, alignLongestToZ: true, yawOffset: 0 },

  // Traffic vehicles
  'car-1190': { url: '/assets/models/vehicles/car-1190.glb', targetLength: 4.3, alignLongestToZ: true },
  'suv-1402': { url: '/assets/models/vehicles/suv-1402.glb', targetLength: 4.5, alignLongestToZ: true },
  'bmw': { url: '/assets/models/vehicles/bmw.glb', targetLength: 4.4, alignLongestToZ: true },
  'kia': { url: '/assets/models/vehicles/kia.glb', targetLength: 4.2, alignLongestToZ: true },
  'city_bus': { url: '/assets/models/vehicles/city_bus.glb', targetLength: 8.6, alignLongestToZ: true },
  'karota': { url: '/assets/models/vehicles/karota.glb', targetLength: 4.4, alignLongestToZ: true, yawOffset: Math.PI },
  'okada': { url: '/assets/models/vehicles/okada.glb', targetLength: 2.15, alignLongestToZ: true },
  'truck-box': { url: '/assets/models/vehicles/truck-box.glb', targetLength: 6.2, alignLongestToZ: true, yawOffset: Math.PI },
  'ambulance': { url: '/assets/models/vehicles/ambulance.glb', targetLength: 5.2, alignLongestToZ: true },

  // Characters & Officers
  'hausa-flagging': { url: '/assets/models/chars/hausa-man-flagging.glb', targetHeight: 1.76, isCharacter: true },
  'hijab-woman': { url: '/assets/models/chars/hijab-woman.glb', targetHeight: 1.66, isCharacter: true },
  'hijab-woman-2': { url: '/assets/models/chars/hijab-woman-2.glb', targetHeight: 1.66, isCharacter: true },
  'man-suit': { url: '/assets/models/chars/man-in-suit.glb', targetHeight: 1.78, isCharacter: true },
  'muslim-girl': { url: '/assets/models/chars/muslim-girl-lite.glb', targetHeight: 1.64, isCharacter: true },
  'keke-female': { url: '/assets/models/chars/keke-female.glb', targetHeight: 1.68, isCharacter: true },
  'karota-officer': { url: '/assets/models/chars/karota-officer.glb', targetHeight: 1.8, isCharacter: true },

  // Landmarks
  'mosque': { url: '/assets/models/world/mosque-stylized.glb', targetHeight: 24 },
  'mall': { url: '/assets/models/world/shopping-mall.glb', targetLength: 36 },
  'kirana': { url: '/assets/models/world/shopfront-kirana.glb', targetLength: 13 },
  'fuel-station': { url: '/assets/models/world/fuel-station-shell.glb', targetLength: 18 },
  'keke-station': { url: '/assets/models/world/keke_station.glb', targetLength: 16 },
  'flyover': { url: '/assets/models/world/kano_urban_flyover.glb', targetLength: 92 },
  'roadside-bldg': { url: '/assets/models/world/roadside_building.glb', targetHeight: 15 },

  // Market Stalls
  'stall-veg': { url: '/assets/models/market/stall-veg.glb', targetLength: 4.8 },
  'stall-pots': { url: '/assets/models/market/stall-pots.glb', targetLength: 4.6 },
  'stall-fish': { url: '/assets/models/market/stall-fish.glb', targetLength: 4.8 },
  'stall-meat': { url: '/assets/models/market/stall-meat.glb', targetLength: 4.8 },

  // Props & Animals
  'tree': { url: '/assets/models/props/tree.glb', targetHeight: 9.2 },
  'pole': { url: '/assets/models/props/electric-pole.glb', targetHeight: 8.4 },
  'traffic-light': { url: '/assets/models/props/traffic-light.glb', targetHeight: 5.4 },
  'stop-sign': { url: '/assets/models/props/stop-sign.glb', targetHeight: 2.6 },
  'cone': { url: '/assets/models/props/cone.glb', targetHeight: 0.72 },
  'goat': { url: '/assets/models/props/goat.glb', targetHeight: 0.78 },
  'cow': { url: '/assets/models/props/cow.glb', targetHeight: 1.48 },

  // Buildings
  'ind-a': { url: '/assets/models/buildings/ind/ind-a.glb', targetHeight: 11.5 },
  'ind-b': { url: '/assets/models/buildings/ind/ind-b.glb', targetHeight: 13.5 },
  'ind-c': { url: '/assets/models/buildings/ind/ind-c.glb', targetHeight: 10.5 },
  'ind-d': { url: '/assets/models/buildings/ind/ind-d.glb', targetHeight: 9.5 },
  'ind-e': { url: '/assets/models/buildings/ind/ind-e.glb', targetHeight: 12.2 },
  'sub-d': { url: '/assets/models/buildings/sub/sub-d.glb', targetHeight: 8.5 },
  'sub-e': { url: '/assets/models/buildings/sub/sub-e.glb', targetHeight: 9.2 },
  'sub-f': { url: '/assets/models/buildings/sub/sub-f.glb', targetHeight: 8.8 },
  'sub-g': { url: '/assets/models/buildings/sub/sub-g.glb', targetHeight: 7.8 },
  'sub-h': { url: '/assets/models/buildings/sub/sub-h.glb', targetHeight: 9.6 },
};

const NON_BODY_NAME =
  /glass|window|windshield|screen|tire|tyre|wheel|rubber|chrome|metal|light|lamp|headlight|tail|seat|interior|dashboard|handle|mirror|driver|rider|skin|shirt|trouser|cap|helmet|hand|arm|leg|torso|head|shoe|grip|brake/i;

export const CORE_ASSET_KEYS = [
  'keke-4',
  'okada',
  'car-1190',
  'hausa-flagging',
  'hijab-woman',
  'muslim-girl',
  'goat',
  'karota-officer',
];

export class KanoAssetLibrary {
  private cache = new Map<string, LoadedAsset>();
  private loading = new Set<string>();

  private async loadOne(key: string, spec: AssetSpec): Promise<void> {
    if (this.cache.has(key) || this.loading.has(key)) return;
    this.loading.add(key);
    try {
      const loader = new GLTFLoader();
      const baseDir = spec.url.slice(0, spec.url.lastIndexOf('/') + 1);
      if (baseDir) loader.setResourcePath(baseDir);
      const gltf = await loader.loadAsync(spec.url);
      const normalized = this.normalizeModel(gltf.scene, spec);
      this.cache.set(key, {
        template: normalized.root,
        animations: gltf.animations || [],
        size: normalized.size,
      });
    } catch (err) {
      console.warn(`[KanoAssets] Failed to load ${key} (${spec.url}):`, err);
    } finally {
      this.loading.delete(key);
    }
  }

  /**
   * Stage 1: Load only core hero/vehicle/character GLBs in parallel so the live 3D city
   * renders and Start Driving unlocks rapidly on mobile connections.
   */
  public async preloadCore(onProgress?: (pct: number, label: string) => void): Promise<void> {
    const coreEntries = CORE_ASSET_KEYS
      .filter((k) => Boolean(KANO_ASSET_SPECS[k]))
      .map((k) => [k, KANO_ASSET_SPECS[k]] as const);
    let done = 0;
    await Promise.all(
      coreEntries.map(async ([key, spec]) => {
        await this.loadOne(key, spec);
        done++;
        onProgress?.(Math.round((done / coreEntries.length) * 100), key);
      }),
    );
  }

  /**
   * Stage 2: Stream secondary buildings, landmarks, market stalls, props, and extra vehicles in background.
   */
  public async preloadRemaining(
    onProgress?: (pct: number, label: string) => void,
    onBatch?: () => void,
  ): Promise<void> {
    const priorityOrder = [
      'keke-5', 'keke-3', 'man-suit', 'keke-female', 'hijab-woman-2',
      'city_bus', 'truck-box', 'ambulance', 'karota', 'suv-1402', 'bmw', 'kia',
      'stall-veg', 'stall-meat', 'stall-pots', 'stall-fish',
      'flyover', 'roadside-bldg', 'kirana', 'mosque', 'mall', 'keke-station', 'fuel-station',
      'ind-a', 'ind-b', 'ind-c', 'ind-d', 'ind-e',
      'sub-d', 'sub-e', 'sub-f', 'sub-g', 'sub-h',
      'tree', 'cow', 'traffic-light', 'pole', 'stop-sign', 'cone',
    ];
    const rank = (k: string) => {
      const i = priorityOrder.indexOf(k);
      return i === -1 ? 999 : i;
    };
    const allEntries = Object.entries(KANO_ASSET_SPECS);
    const remaining = allEntries
      .filter(([k]) => !this.cache.has(k) && !this.loading.has(k))
      .sort(([a], [b]) => rank(a) - rank(b));
    const total = allEntries.length;
    let done = this.cache.size;

    const batchSize = 10;
    for (let i = 0; i < remaining.length; i += batchSize) {
      const slice = remaining.slice(i, i + batchSize);
      await Promise.all(
        slice.map(async ([key, spec]) => {
          await this.loadOne(key, spec);
          done++;
          onProgress?.(Math.min(100, Math.round((done / total) * 100)), key);
        }),
      );
      onBatch?.();
      // Brief yield so rendering stays responsive while all user GLBs mount fast
      await new Promise((r) => setTimeout(r, 12));
    }
  }

  public async preloadAll(onProgress?: (pct: number, label: string) => void): Promise<void> {
    await this.preloadCore(onProgress);
    await this.preloadRemaining(onProgress);
  }

  private normalizeModel(scene: THREE.Group, spec: AssetSpec): { root: THREE.Group; size: THREE.Vector3 } {
    const wrapper = new THREE.Group();
    const inner = scene;

    // Improve material PBR sheen; skip blanket castShadow across hundreds of GLB sub-meshes for mobile FPS
    inner.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = false;
        mesh.receiveShadow = !spec.isCharacter;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            const std = m as THREE.MeshStandardMaterial;
            std.envMapIntensity = 0.85;
            if (std.map) {
              std.map.colorSpace = THREE.SRGBColorSpace;
            }
          }
        });
      }
    });

    wrapper.add(inner);
    wrapper.updateMatrixWorld(true);

    // First compute raw bounds
    const box = new THREE.Box3().setFromObject(inner);
    const rawSize = box.getSize(new THREE.Vector3());

    // Optionally align longest horizontal axis to +Z so vehicles drive forward
    if (spec.alignLongestToZ && rawSize.x > rawSize.z * 1.15) {
      inner.rotation.y += Math.PI / 2;
    }
    if (spec.yawOffset) {
      inner.rotation.y += spec.yawOffset;
    }

    wrapper.updateMatrixWorld(true);
    box.setFromObject(inner);
    const rotSize = box.getSize(new THREE.Vector3());
    const maxHoriz = Math.max(rotSize.x, rotSize.z, 0.001);
    const height = Math.max(rotSize.y, 0.001);

    // Scale to target physical meters
    let scale = 1;
    if (spec.targetHeight) {
      scale = spec.targetHeight / height;
    } else if (spec.targetLength) {
      scale = spec.targetLength / maxHoriz;
    }
    inner.scale.multiplyScalar(scale);

    wrapper.updateMatrixWorld(true);
    box.setFromObject(inner);
    const center = box.getCenter(new THREE.Vector3());

    // Center X/Z and place bottom flush at y = 0
    inner.position.x -= center.x;
    inner.position.z -= center.z;
    inner.position.y -= box.min.y;

    wrapper.updateMatrixWorld(true);
    const finalSize = new THREE.Box3().setFromObject(wrapper).getSize(new THREE.Vector3());
    return { root: wrapper, size: finalSize };
  }

  public has(key: string): boolean {
    return this.cache.has(key);
  }

  public getStats(): { loaded: number; total: number } {
    return {
      loaded: this.cache.size,
      total: Object.keys(KANO_ASSET_SPECS).length,
    };
  }

  public clone(key: string): { group: THREE.Group; animations: THREE.AnimationClip[]; size: THREE.Vector3 } | null {
    const asset = this.cache.get(key);
    if (!asset) return null;
    let hasSkinned = asset.animations.length > 0;
    if (!hasSkinned) {
      asset.template.traverse((obj) => {
        if ((obj as THREE.SkinnedMesh).isSkinnedMesh) hasSkinned = true;
      });
    }
    const cloned = (hasSkinned ? SkeletonUtils.clone(asset.template) : asset.template.clone(true)) as THREE.Group;
    return {
      group: cloned,
      animations: asset.animations,
      size: asset.size.clone(),
    };
  }
}

/**
 * Applies cosmetic paint tint to body panels of a real Keke GLB without touching
 * tires, glass, lights, chrome, or interior seats.
 */
export function applyKekePaintToGlb(
  root: THREE.Object3D,
  bodyHex: string,
  canopyHex: string,
): void {
  const bodyCol = new THREE.Color(bodyHex);
  const canopyCol = new THREE.Color(canopyHex);

  let meshCount = 0;
  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    meshCount++;
    const mesh = obj as THREE.Mesh;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const clonedMats = mats.map((m) => {
      if (!m || !(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) return m;
      const mat = (m as THREE.MeshStandardMaterial).clone();
      const label = `${mesh.name} ${mat.name}`;
      if (NON_BODY_NAME.test(label)) {
        return mat;
      }
      if (/roof|canopy|top|tarp|hood/i.test(label)) {
        if (!mat.map) mat.color.copy(canopyCol);
        mat.roughness = 0.72;
        return mat;
      }
      // Preserve authentic baked 3D GLB texture colors on the default Kano Classic Yellow finish;
      // only tint textured panels when the player chooses an alternate custom paint finish.
      const isDefaultYellow = bodyHex.toLowerCase() === '#eab308';
      const isYellowish = mat.color.r > 0.55 && mat.color.g > 0.38 && mat.color.b < 0.35;
      if (/body|panel|shell|cabin|fairing|paint|outer|fender/i.test(label) || isYellowish) {
        if (mat.map && isDefaultYellow) {
          mat.color.setHex(0xffffff);
        } else {
          mat.color.copy(bodyCol);
        }
        mat.roughness = 0.36;
        mat.metalness = 0.24;
      }
      return mat;
    });
    mesh.material = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
  });

  // Fallback for single-mesh kekes so user always sees paint feedback
  if (meshCount === 1) {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const m = mesh.material as THREE.MeshStandardMaterial;
        if (m && m.isMeshStandardMaterial && !m.map) {
          m.color.copy(bodyCol);
        }
      }
    });
  }
}
