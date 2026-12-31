/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface StoredCustomModelMeta {
  slotId: string;
  fileName: string;
  byteSize: number;
  meshes: number;
  triangles: number;
  dims: string;
  installedAt: string;
  source: 'drive' | 'local';
  driveFileId?: string;
}

export interface StoredCustomModelRecord extends StoredCustomModelMeta {
  blob: Blob;
}

export interface SlotAssetSpecConfig {
  assetKeys: string[];
  targetHeight?: number;
  targetLength?: number;
  alignLongestToZ?: boolean;
  yawOffset?: number;
  isCharacter?: boolean;
}

// Maps all 21 Kano Run (LifeStyle) slots directly to live Three.js engine asset keys & target scale
export const SLOT_TO_ASSET_SPEC: Record<string, SlotAssetSpecConfig> = {
  'atm': { assetKeys: ['atm'], targetHeight: 2.35 },
  'fast-food-poser': { assetKeys: ['fast-food-poser'], targetLength: 7.5 },
  'roadside-food-stall': { assetKeys: ['roadside-food-stall', 'stall-meat'], targetLength: 4.8 },
  'motel-hotel': { assetKeys: ['motel-hotel'], targetHeight: 10.5 },
  'fuel-station': { assetKeys: ['fuel-station'], targetLength: 18 },
  'fuel-pump': { assetKeys: ['fuel-pump'], targetHeight: 2.15 },
  'keke-stop': { assetKeys: ['keke-stop', 'keke-station'], targetLength: 14 },
  'city-police-station': { assetKeys: ['city-police-station'], targetHeight: 11.5 },
  'low-poly-police-station': { assetKeys: ['low-poly-police-station'], targetHeight: 8.5 },
  'classic-motorcycle': { assetKeys: ['classic-motorcycle', 'okada'], targetLength: 2.15, alignLongestToZ: true },
  'honda-motorcycle': { assetKeys: ['honda-motorcycle', 'okada'], targetLength: 2.15, alignLongestToZ: true },
  'riding-motorcycle': { assetKeys: ['riding-motorcycle', 'okada'], targetLength: 2.25, alignLongestToZ: true },
  'vespa-riders': { assetKeys: ['vespa-riders'], targetLength: 1.95, alignLongestToZ: true },
  'police-truck': { assetKeys: ['police-truck', 'karota'], targetLength: 5.2, alignLongestToZ: true },
  'karota-officer': { assetKeys: ['karota-officer'], targetHeight: 1.8, isCharacter: true },
  'police-man': { assetKeys: ['police-man'], targetHeight: 1.8, isCharacter: true },
  'child-hawker': { assetKeys: ['child-hawker'], targetHeight: 1.38, isCharacter: true },
  'workers': { assetKeys: ['workers'], targetHeight: 1.76, isCharacter: true },
  'repair-kits': { assetKeys: ['repair-kits'], targetHeight: 0.72 },
  'muhiyi-contraband': { assetKeys: ['muhiyi-contraband'], targetHeight: 0.45 },
  'cell-phone': { assetKeys: ['cell-phone'], targetHeight: 0.18 },
};

const DB_NAME = 'kano-run-custom-models';
const STORE_NAME = 'models';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'slotId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

export async function saveCustomModel(record: StoredCustomModelRecord): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

export async function listCustomModels(): Promise<StoredCustomModelMeta[]> {
  const db = await openDb();
  if (!db) return [];
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const rows = (req.result || []) as StoredCustomModelRecord[];
      resolve(
        rows.map(({ blob: _blob, ...meta }) => meta),
      );
    };
    req.onerror = () => resolve([]);
  });
}

export async function loadAllCustomModelRecords(): Promise<StoredCustomModelRecord[]> {
  const db = await openDb();
  if (!db) return [];
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result || []) as StoredCustomModelRecord[]);
    req.onerror = () => resolve([]);
  });
}

export async function deleteCustomModel(slotId: string): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(slotId);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

export function getModelOptimizationRating(byteSize: number, triangles: number): {
  status: 'optimal' | 'moderate' | 'heavy';
  label: string;
} {
  const mb = byteSize / (1024 * 1024);
  if (mb > 4 || triangles > 40000) {
    return { status: 'heavy', label: `Compress (${mb.toFixed(1)} MB · ${Math.round(triangles / 1000)}k tris)` };
  }
  if (mb > 2 || triangles > 20000) {
    return { status: 'moderate', label: `Usable (${mb.toFixed(1)} MB · ${Math.round(triangles / 1000)}k tris)` };
  }
  return { status: 'optimal', label: `Optimized (${mb.toFixed(2)} MB · ${triangles.toLocaleString()} tris)` };
}
