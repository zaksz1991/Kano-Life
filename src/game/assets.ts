import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { loadAllCustomModelRecords, SLOT_TO_ASSET_SPEC } from './customModelStore';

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

  // LifeStyle Kano Models (optimized for mobile FPS — Stage 2 streamed)
  'atm': { url: '/assets/models/lifestyle/atm.glb', targetHeight: 2.15 },
  'city-police-station': { url: '/assets/models/lifestyle/city_police_station.glb', targetLength: 18 },
  'roadside-food-stall': { url: '/assets/models/lifestyle/roadside_food_stall.glb', targetLength: 4.8 },
  'fast-food-poster': { url: '/assets/models/lifestyle/fast_food_poster.glb', targetHeight: 3.2 },
  'keke-stop': { url: '/assets/models/lifestyle/keke_stop.glb', targetLength: 6.4 },
  'motel': { url: '/assets/models/lifestyle/motel.glb', targetLength: 17 },
  'fuel-pump': { url: '/assets/models/lifestyle/fuel_pump.glb', targetHeight: 2.3 },
  'repair-kits': { url: '/assets/models/lifestyle/repair_kits.glb', targetLength: 1.85 },
  'police-man': { url: '/assets/models/lifestyle/police_man.glb', targetHeight: 1.8, isCharacter: true },
  'motorcycle-low-poly': { url: '/assets/models/lifestyle/motorcycle_low_poly.glb', targetLength: 2.2, alignLongestToZ: true },
  'vespa-rider': { url: '/assets/models/lifestyle/vespa_rider.glb', targetLength: 2.2, alignLongestToZ: true },
  'cell-phone': { url: '/assets/models/lifestyle/cell_phone.glb', targetHeight: 0.9 },
  // Previously heavy models — now aggressively simplified & meshopt+WebP compressed for phone FPS
  'police-truck': { url: '/assets/models/lifestyle/police_truck.glb', targetLength: 5.4, alignLongestToZ: true },
  'classic-motorcycle': { url: '/assets/models/lifestyle/classic_motorcycle.glb', targetLength: 2.25, alignLongestToZ: true },
  'honda-motorcycle': { url: '/assets/models/lifestyle/honda_motorcycle.glb', targetLength: 2.25, alignLongestToZ: true },
  'workers': { url: '/assets/models/lifestyle/workers.glb', targetHeight: 1.78, isCharacter: true },
  'riding-motorcycle': { url: '/assets/models/lifestyle/riding_motorcycle.glb', targetLength: 2.3, alignLongestToZ: true },
  'karota-lifestyle': { url: '/assets/models/lifestyle/karota_lifestyle.glb', targetHeight: 1.8, isCharacter: true },
  'vespa-riders': { url: '/assets/models/lifestyle/vespa_riders.glb', targetLength: 2.3, alignLongestToZ: true },
  'child-seller': { url: '/assets/models/lifestyle/child_seller.glb', targetHeight: 1.55, isCharacter: true },

  // Extra Pedestrians & Passengers from GitHub characters/ (all compressed to 45–165 KB!)
  'hausa-man': { url: '/assets/models/chars/extra/hausa-man.glb', targetHeight: 1.76, isCharacter: true },
  'bald-man': { url: '/assets/models/chars/extra/bald-man.glb', targetHeight: 1.75, isCharacter: true },
  'man-long-sleeves': { url: '/assets/models/chars/extra/man-long-sleeves.glb', targetHeight: 1.77, isCharacter: true },
  'man-casual': { url: '/assets/models/chars/extra/man-casual.glb', targetHeight: 1.76, isCharacter: true },
  'female': { url: '/assets/models/chars/extra/female.glb', targetHeight: 1.66, isCharacter: true },
  'lady-hijab': { url: '/assets/models/chars/extra/lady-hijab.glb', targetHeight: 1.66, isCharacter: true },
  'full-hijab': { url: '/assets/models/chars/extra/full-hijab.glb', targetHeight: 1.66, isCharacter: true },
  'hijab-a': { url: '/assets/models/chars/extra/hijab-a.glb', targetHeight: 1.65, isCharacter: true },
  'hijab-b': { url: '/assets/models/chars/extra/hijab-b.glb', targetHeight: 1.66, isCharacter: true },
  'hijab-c': { url: '/assets/models/chars/extra/hijab-c.glb', targetHeight: 1.65, isCharacter: true },
  'dancing-man': { url: '/assets/models/chars/extra/dancing-man.glb', targetHeight: 1.75, isCharacter: true },
  'mama-trader': { url: '/assets/models/chars/extra/mama-trader.glb', targetHeight: 1.68, isCharacter: true },
  'woman-crossed': { url: '/assets/models/chars/extra/woman-crossed.glb', targetHeight: 1.65, isCharacter: true },
  'pedestrian': { url: '/assets/models/chars/extra/pedestrian.glb', targetHeight: 1.74, isCharacter: true },
  // Extra GitHub Kano life assets (chicken, wheelbarrow-lite, khaki KAROTA officer)
  'chicken': { url: '/assets/models/props/chicken.glb', targetHeight: 0.46 },
  'wheelbarrow-lite': { url: '/assets/models/lifestyle/wheelbarrow_lite.glb', targetLength: 1.7, alignLongestToZ: true },
  'karota-officer-khaki': { url: '/assets/models/chars/karota-officer-khaki.glb', targetHeight: 1.8, isCharacter: true },
};

const NON_BODY_NAME =
  /glass|window|windshield|screen|tire|tyre|wheel|rubber|chrome|metal|light|lamp|headlight|tail|seat|interior|dashboard|handle|mirror|driver|rider|skin|shirt|trouser|cap|helmet|hand|arm|leg|torso|head|shoe|grip|brake/i;

export const CORE_ASSET_KEYS = [
  'keke-4',
  'car-1190',
  'flyover',
  'traffic-light',
  'tree',
];

export class KanoAssetLibrary {
  private cache = new Map<string, LoadedAsset>();
  private loading = new Set<string>();

  private async loadOne(key: string, spec: AssetSpec): Promise<void> {
    if (this.cache.has(key) || this.loading.has(key)) return;
    // Runtime format guard: standard Three.js GLTFLoader only supports .glb/.gltf (blocks .usdz, etc.)
    if (!/\.(glb|gltf)(\?|$)/i.test(spec.url)) {
      console.warn(`[KanoAssets] Skipped unsupported format for ${key}: ${spec.url}`);
      return;
    }
    this.loading.add(key);
    try {
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const baseDir = spec.url.slice(0, spec.url.lastIndexOf('/') + 1);
      if (baseDir) loader.setResourcePath(baseDir);

      let lastErr: unknown;
      let gltf: Awaited<ReturnType<GLTFLoader['parseAsync']>> | null = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await fetch(spec.url, {
            cache: attempt > 0 ? 'no-store' : 'default',
          });
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const buffer = await res.arrayBuffer();
          gltf = await loader.parseAsync(buffer, baseDir);
          break;
        } catch (err) {
          lastErr = err;
          if (attempt < 2) {
            await new Promise((r) => setTimeout(r, 220 * (attempt + 1)));
          }
        }
      }
      if (!gltf) throw lastErr ?? new Error('Unknown GLB fetch failure');
      const hasAnimations = (gltf.animations?.length ?? 0) > 0;
      const normalized = this.normalizeModel(gltf.scene, spec, key, hasAnimations);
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
   * Loads user-installed GLB/GLTF model overrides saved from Google Drive or local disk (IndexedDB)
   * so custom Kano Run LifeStyle models automatically replace/extend bundled world assets on every load.
   */
  public async loadCustomOverrides(): Promise<number> {
    let applied = 0;
    try {
      const records = await loadAllCustomModelRecords();
      await Promise.all(
        records.map(async (rec) => {
          const cfg = SLOT_TO_ASSET_SPEC[rec.slotId];
          if (!cfg || !rec.blob) return;
          const ok = await this.registerCustomBlob(rec.slotId, rec.blob);
          if (ok) applied += 1;
        }),
      );
    } catch (err) {
      console.warn('[KanoAssets] Custom override load skipped:', err);
    }
    return applied;
  }

  public async registerCustomBlob(slotId: string, blob: Blob): Promise<boolean> {
    const cfg = SLOT_TO_ASSET_SPEC[slotId];
    if (!cfg) return false;
    const url = URL.createObjectURL(blob);
    try {
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(url);
      for (const key of cfg.assetKeys) {
        const spec: AssetSpec = {
          url,
          targetHeight: cfg.targetHeight,
          targetLength: cfg.targetLength,
          alignLongestToZ: cfg.alignLongestToZ,
          yawOffset: cfg.yawOffset,
          isCharacter: cfg.isCharacter,
        };
        const normalized = this.normalizeModel(
          gltf.scene.clone(true),
          spec,
          key,
          (gltf.animations?.length ?? 0) > 0,
        );
        this.cache.set(key, {
          template: normalized.root,
          animations: gltf.animations || [],
          size: normalized.size,
        });
      }
      return true;
    } catch (err) {
      console.warn(`[KanoAssets] Failed to mount custom model for slot ${slotId}:`, err);
      return false;
    } finally {
      URL.revokeObjectURL(url);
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
      'man-suit', 'okada', 'hijab-woman', 'muslim-girl', 'hausa-flagging', 'karota-officer', 'goat',
      'keke-5', 'keke-3', 'keke-female', 'hijab-woman-2',
      'city_bus', 'truck-box', 'ambulance', 'karota', 'suv-1402', 'bmw', 'kia',
      'stall-veg', 'stall-meat', 'stall-pots', 'stall-fish',
      'roadside-bldg', 'kirana', 'mosque', 'mall', 'keke-station', 'fuel-station',
      'atm', 'roadside-food-stall', 'fast-food-poster', 'keke-stop', 'fuel-pump', 'repair-kits',
      'city-police-station', 'motel',
      'police-man', 'motorcycle-low-poly', 'vespa-rider',
      'hausa-man', 'bald-man', 'man-long-sleeves', 'man-casual', 'female', 'lady-hijab',
      'full-hijab', 'hijab-a', 'hijab-b', 'hijab-c', 'dancing-man', 'mama-trader', 'woman-crossed', 'pedestrian',
      'police-truck', 'classic-motorcycle', 'honda-motorcycle', 'riding-motorcycle', 'vespa-riders',
      'workers', 'karota-lifestyle', 'karota-officer-khaki', 'child-seller', 'wheelbarrow-lite',
      'ind-a', 'ind-b', 'ind-c', 'ind-d', 'ind-e',
      'sub-d', 'sub-e', 'sub-f', 'sub-g', 'sub-h',
      'cow', 'chicken', 'pole', 'stop-sign', 'cone',
      'cell-phone',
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

    const batchSize = 4;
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
      // Yield gently between small batches so dev proxy & mobile sockets never drop GLB fetches
      await new Promise((r) => setTimeout(r, 35));
    }
  }

  public async preloadAll(onProgress?: (pct: number, label: string) => void): Promise<void> {
    await this.preloadCore(onProgress);
    await this.preloadRemaining(onProgress);
  }

  private static readonly STATIC_ARM_DROP_PROFILES: Record<
    string,
    { xStart: number; xFull: number; pivotX: number; pivotY: number; yMin: number; yMax: number; angleRad: number }
  > = {
    'hijab-woman': { xStart: 0.085, xFull: 0.145, pivotX: 0.105, pivotY: 0.80, yMin: 0.70, yMax: 0.90, angleRad: 1.40 },
    'hijab-woman-2': { xStart: 0.085, xFull: 0.145, pivotX: 0.105, pivotY: 0.80, yMin: 0.70, yMax: 0.90, angleRad: 1.40 },
    'muslim-girl': { xStart: 0.085, xFull: 0.145, pivotX: 0.105, pivotY: 0.76, yMin: 0.67, yMax: 0.85, angleRad: 1.42 },
    'karota-officer': { xStart: 0.105, xFull: 0.165, pivotX: 0.125, pivotY: 0.79, yMin: 0.68, yMax: 0.87, angleRad: 1.40 },
    'police-man': { xStart: 0.105, xFull: 0.165, pivotX: 0.125, pivotY: 0.79, yMin: 0.68, yMax: 0.87, angleRad: 1.40 },
    'child-hawker': { xStart: 0.095, xFull: 0.155, pivotX: 0.115, pivotY: 0.77, yMin: 0.67, yMax: 0.86, angleRad: 1.35 },
    'workers': { xStart: 0.10, xFull: 0.16, pivotX: 0.12, pivotY: 0.79, yMin: 0.68, yMax: 0.87, angleRad: 1.38 },
  };

  /**
   * Relaxes baked T-pose / A-pose static character GLB meshes (no skeleton) by rotating
   * left & right arm vertices smoothly downward around their shoulder pivots in normalized space.
   */
  private relaxStaticCharacterArms(wrapper: THREE.Group, key: string): void {
    const cfg = KanoAssetLibrary.STATIC_ARM_DROP_PROFILES[key];
    if (!cfg) return;

    wrapper.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(wrapper);
    const h = Math.max(0.001, bounds.max.y - bounds.min.y);
    const minY = bounds.min.y;
    const cx = (bounds.min.x + bounds.max.x) * 0.5;
    const cz = (bounds.min.z + bounds.max.z) * 0.5;

    const invWrapper = wrapper.matrixWorld.clone().invert();
    const toWrapper = new THREE.Matrix4();
    const toMesh = new THREE.Matrix4();
    const v = new THREE.Vector3();

    const smoothstep = (e0: number, e1: number, x: number): number => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };

    const touched = new Set<THREE.BufferGeometry>();
    wrapper.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh) return;
      const srcGeo = mesh.geometry as THREE.BufferGeometry | undefined;
      if (!srcGeo) return;
      const posAttr = srcGeo.getAttribute('position');
      if (!posAttr) return;

      // Avoid double-deforming if multiple meshes share a geometry buffer
      const geo = touched.has(srcGeo) ? srcGeo.clone() : srcGeo;
      mesh.geometry = geo;
      touched.add(geo);
      const pos = geo.getAttribute('position');

      toWrapper.multiplyMatrices(invWrapper, mesh.matrixWorld);
      toMesh.copy(toWrapper).invert();

      let changed = false;
      for (let i = 0; i < pos.count; i++) {
        v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(toWrapper);
        let nx = (v.x - cx) / h;
        let ny = (v.y - minY) / h;
        let nz = (v.z - cz) / h;
        const ax = Math.abs(nx);
        if (ax > cfg.xStart && ny >= cfg.yMin && ny <= cfg.yMax) {
          const side = nx >= 0 ? 1 : -1;
          const w = smoothstep(cfg.xStart, cfg.xFull, ax);
          const rot = -side * cfg.angleRad * w;
          const ca = Math.cos(rot);
          const sa = Math.sin(rot);
          const dx = nx - side * cfg.pivotX;
          const dy = ny - cfg.pivotY;
          nx = side * cfg.pivotX + dx * ca - dy * sa;
          ny = cfg.pivotY + dx * sa + dy * ca;
          nz *= 1 - 0.1 * w;
          v.set(cx + nx * h, minY + ny * h, cz + nz * h).applyMatrix4(toMesh);
          pos.setXYZ(i, v.x, v.y, v.z);
          changed = true;
        }
      }
      if (changed) {
        pos.needsUpdate = true;
        geo.computeVertexNormals();
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
      }
    });
  }

  /**
   * Relaxes skinned character bind/T-pose rigs that ship with 0 animation clips
   * (such as ValveBiped workers.glb and bip01 mama-trader.glb) by rotating each
   * horizontal UpperArm bone downward toward gravity using its actual world vector.
   */
  private relaxSkinnedCharacterArms(wrapper: THREE.Group): void {
    wrapper.updateMatrixWorld(true);
    const downWorld = new THREE.Vector3(0, -1, 0);
    const bonePos = new THREE.Vector3();
    const childPos = new THREE.Vector3();
    const armDir = new THREE.Vector3();
    const rotAxisWorld = new THREE.Vector3();
    const parentWorldQuat = new THREE.Quaternion();
    const deltaWorldQuat = new THREE.Quaternion();
    const newWorldQuat = new THREE.Quaternion();

    wrapper.traverse((obj) => {
      const bone = obj as THREE.Bone;
      if (!bone.isBone) return;
      const isUpperArm = /upperarm/i.test(bone.name);
      if (!isUpperArm) return;
      const armChild = bone.children.find((c) => /forearm|lowerarm|elbow/i.test(c.name)) || bone.children[0];
      if (!armChild) return;

      bone.getWorldPosition(bonePos);
      armChild.getWorldPosition(childPos);
      armDir.subVectors(childPos, bonePos);
      if (armDir.lengthSq() < 1e-6) return;
      armDir.normalize();

      // Only drop arms that are raised out toward horizontal T-pose/A-pose
      const dotDown = armDir.dot(downWorld);
      if (dotDown > 0.72) return;

      const angleToDown = Math.acos(THREE.MathUtils.clamp(dotDown, -1, 1));
      const dropRad = Math.min(1.18, angleToDown * 0.78);
      if (dropRad < 0.08) return;

      rotAxisWorld.crossVectors(armDir, downWorld);
      if (rotAxisWorld.lengthSq() < 1e-6) return;
      rotAxisWorld.normalize();

      deltaWorldQuat.setFromAxisAngle(rotAxisWorld, dropRad);
      bone.getWorldQuaternion(newWorldQuat);
      newWorldQuat.premultiply(deltaWorldQuat);

      if (bone.parent) {
        bone.parent.getWorldQuaternion(parentWorldQuat);
        bone.quaternion.copy(parentWorldQuat.invert().multiply(newWorldQuat));
      } else {
        bone.quaternion.copy(newWorldQuat);
      }
      bone.updateMatrixWorld(true);
    });
  }

  private normalizeModel(
    scene: THREE.Group,
    spec: AssetSpec,
    key: string,
    hasAnimations = false,
  ): { root: THREE.Group; size: THREE.Vector3 } {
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

    // Relax T-pose / A-pose character GLBs so arms hang naturally at their sides
    if (spec.isCharacter) {
      this.relaxStaticCharacterArms(wrapper, key);
      if (!hasAnimations) {
        this.relaxSkinnedCharacterArms(wrapper);
      }
    }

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
