import * as THREE from 'three';
import {
  BLOCK_SIZE,
  FUEL_STATIONS,
  KANO_ROUTES,
  KANO_TOP_MARKETS,
  KEKE_QUEUE_STOPS,
  REPAIR_GARAGES,
  ROAD_CENTERS,
  ROAD_WIDTH,
  STREET_STOPS,
  WORLD_HALF_SIZE,
} from './data';
import { KanoAssetLibrary } from './assets';
import { KANO_LIFE_PLACES } from './lifePlaces';
import { mountKanoBuildingTitles } from './buildingSigns';
import { mountRuffNeckBillboardsAndSigns } from './ruffneckAds';
import { ProceduralTexturePack } from './textures';
import {
  buildAdoBayeroMall,
  buildBadalarKanoWall,
  buildGidanMakamaMuseum,
  buildKakakiMonument,
  buildKanoAirportTerminal,
  buildKanoCityGate,
  buildKanoClockTowerGate,
  buildKanoFootbridge,
  buildKarotaOfficer,
  buildKofarDanAgundiGate,
  buildMarketStall,
  buildRepairWorkshopBay,
  buildSufiMartHypermarket,
} from './models';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Optional vertical ceiling for under-bridge piers so elevated vehicles clear them cleanly. */
  maxY?: number;
}

export interface SpawnPoint {
  x: number;
  z: number;
  label: string;
}

export interface SignalMaterials {
  nsRed: THREE.MeshBasicMaterial;
  nsAmber: THREE.MeshBasicMaterial;
  nsGreen: THREE.MeshBasicMaterial;
  ewRed: THREE.MeshBasicMaterial;
  ewAmber: THREE.MeshBasicMaterial;
  ewGreen: THREE.MeshBasicMaterial;
}

export interface KanoWorld {
  group: THREE.Group;
  colliders: ColliderBox[];
  flyoverObjects: THREE.Object3D[];
  lampBulbMat: THREE.MeshStandardMaterial;
  lampGlowMat: THREE.MeshBasicMaterial;
  roadMat: THREE.MeshStandardMaterial;
  roadMatH: THREE.MeshStandardMaterial;
  padMat: THREE.MeshStandardMaterial;
  pickupPoints: SpawnPoint[];
  signalIntersections: Array<{ x: number; z: number }>;
  signalMats: SignalMaterials;
  hydrateDeferredAssets: (assets: KanoAssetLibrary) => number;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Single source of truth for the extended 200m Zoo Road Flyover & wide flanking service roads.
// Cross-section along X (for Z in [20..220]):
//   West Service Road: [-19.0 .. -6.2]  (12.8m wide, flat ground y=0.02)
//   Solid Wall / Gap:  [-6.2  .. -5.4]  (concrete retaining wall & Jersey parapet)
//   Flyover Deck:      [-5.4  .. +5.4]  (10.8m wide, y=0.02..5.8m, 5.25m clear headroom)
//   Solid Wall / Gap:  [+5.4  .. +6.2]  (concrete retaining wall & Jersey parapet)
//   East Service Road: [+6.2  .. +19.0] (12.8m wide, flat ground y=0.02)
export const FLYOVER_Z_START = 20;
export const FLYOVER_Z_RAMP_SOUTH_END = 54; // 34m smooth south ramp
export const FLYOVER_Z_RAMP_NORTH_START = 186; // 132m flat elevated viaduct over Z=60, 120, 180
export const FLYOVER_Z_END = 220; // 34m smooth north ramp — total length 200m
export const FLYOVER_DECK_HALF_W = 5.4;
export const FLYOVER_WALL_OUTER_X = 5.95;
export const FLYOVER_LANE_CLAMP_X = 4.45;
export const FLYOVER_MAX_Y = 5.8;
export const FLYOVER_SLAB_THICKNESS = 0.55;
export const SERVICE_ROAD_INNER_X = 6.2;
export const SERVICE_ROAD_OUTER_X = 19.0;
export const FLYOVER_CORRIDOR_HALF_W = 19.5;
export const FLYOVER_BOULEVARD_Z_MIN = 12;
export const FLYOVER_BOULEVARD_Z_MAX = 228;

export interface KanoRoundabout {
  id: string;
  name: string;
  x: number;
  z: number;
  islandRadius: number;
  apronRadius: number;
}

/** Three iconic landscaped Kano roundabouts clear of the Zoo Road flyover corridor. */
export const KANO_ROUNDABOUTS: KanoRoundabout[] = [
  { id: 'kofar-nassarawa', name: 'Kofar Nassarawa Roundabout', x: -120, z: 0, islandRadius: 4.1, apronRadius: 13.0 },
  { id: 'hotoro-sabon-gari', name: 'Hotoro / Sabon Gari Roundabout', x: 120, z: 0, islandRadius: 4.1, apronRadius: 13.0 },
  { id: 'dangi-state-road', name: 'Dangi / State Road Roundabout', x: 0, z: -120, islandRadius: 4.1, apronRadius: 13.0 },
];

export function getFlyoverDeckY(z: number): number {
  const base = 0.02;
  if (z <= FLYOVER_Z_START || z >= FLYOVER_Z_END) return base;
  if (z < FLYOVER_Z_RAMP_SOUTH_END) {
    const u = (z - FLYOVER_Z_START) / (FLYOVER_Z_RAMP_SOUTH_END - FLYOVER_Z_START);
    return base + (FLYOVER_MAX_Y - base) * (u * u * (3 - 2 * u));
  }
  if (z <= FLYOVER_Z_RAMP_NORTH_START) {
    return FLYOVER_MAX_Y;
  }
  const u = (FLYOVER_Z_END - z) / (FLYOVER_Z_END - FLYOVER_Z_RAMP_NORTH_START);
  return base + (FLYOVER_MAX_Y - base) * (u * u * (3 - 2 * u));
}

export function getFlyoverSlopeRad(z: number): number {
  const h = 0.5;
  return Math.atan2(getFlyoverDeckY(z + h) - getFlyoverDeckY(z - h), h * 2);
}

/**
 * Strict ramp-mouth entrance gate: players can ONLY enter the flyover at the
 * South (Z≈20 heading North) or North (Z≈220 heading South) mouths — NEVER from the side service roads!
 */
export function isFlyoverRampEntrance(x: number, z: number, heading: number): boolean {
  if (Math.abs(x) > FLYOVER_DECK_HALF_W - 0.55) return false;
  const cosH = Math.cos(heading);
  const atSouth = z >= FLYOVER_Z_START - 2.0 && z <= FLYOVER_Z_START + 6.0 && cosH > 0.4;
  const atNorth = z >= FLYOVER_Z_END - 6.0 && z <= FLYOVER_Z_END + 2.0 && cosH < -0.4;
  return atSouth || atNorth;
}

/**
 * Resolves a circle (vehicle) vs AABB ColliderBox collision without trapping
 * the vehicle inside the box when center penetration produces dist === 0.
 * Returns null when no collision occurs (including elevated vehicles clearing box.maxY).
 */
export function resolveCircleColliderPush(
  px: number,
  pz: number,
  py: number,
  r: number,
  box: ColliderBox,
): { x: number; z: number; nx: number; nz: number } | null {
  if (box.maxY !== undefined && py > box.maxY - 0.1) return null;
  const closestX = Math.max(box.minX, Math.min(px, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(pz, box.maxZ));
  const dx = px - closestX;
  const dz = pz - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= r * r) return null;

  if (distSq < 1e-6) {
    // Center is strictly inside the box — push cleanly out through the nearest face
    const dLeft = px - box.minX;
    const dRight = box.maxX - px;
    const dBack = pz - box.minZ;
    const dFront = box.maxZ - pz;
    const minD = Math.min(dLeft, dRight, dBack, dFront);
    if (minD === dLeft) return { x: box.minX - r, z: pz, nx: -1, nz: 0 };
    if (minD === dRight) return { x: box.maxX + r, z: pz, nx: 1, nz: 0 };
    if (minD === dBack) return { x: px, z: box.minZ - r, nx: 0, nz: -1 };
    return { x: px, z: box.maxZ + r, nx: 0, nz: 1 };
  }

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const nz = dz / dist;
  return {
    x: px + nx * (r - dist),
    z: pz + nz * (r - dist),
    nx,
    nz,
  };
}

export function isInServiceRoad(x: number, z: number): boolean {
  const ax = Math.abs(x);
  return (
    ax >= SERVICE_ROAD_INNER_X - 0.3 &&
    ax <= SERVICE_ROAD_OUTER_X + 0.5 &&
    z >= FLYOVER_BOULEVARD_Z_MIN &&
    z <= FLYOVER_BOULEVARD_Z_MAX
  );
}

export function isFlyoverCorridorBlock(bx: number, bz: number): boolean {
  return Math.abs(bx) === 30 && (bz === 30 || bz === 90 || bz === 150 || bz === 210);
}

export function isPointOnRoad(x: number, z: number): boolean {
  if (Math.abs(x) <= FLYOVER_CORRIDOR_HALF_W && z >= FLYOVER_BOULEVARD_Z_MIN && z <= FLYOVER_BOULEVARD_Z_MAX) {
    return true;
  }
  const half = ROAD_WIDTH * 0.5 + 0.6;
  for (const c of ROAD_CENTERS) {
    if (Math.abs(x - c) <= half || Math.abs(z - c) <= half) return true;
  }
  return false;
}

export function buildKanoWorld(
  textures: ProceduralTexturePack,
  assets: KanoAssetLibrary,
  maxAnisotropy: number,
): KanoWorld {
  const rand = mulberry32(20261224);
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const flyoverObjects: THREE.Object3D[] = [];
  const pickupPoints: SpawnPoint[] = [];

  // Seamless crisp Kano asphalt texture (replaces non-seamless stretched photo)
  const asphaltV = textures.asphaltMap.clone();
  asphaltV.needsUpdate = true;
  asphaltV.wrapS = THREE.RepeatWrapping;
  asphaltV.wrapT = THREE.RepeatWrapping;
  asphaltV.repeat.set(1, 3.6);
  asphaltV.anisotropy = maxAnisotropy;

  const asphaltH = textures.asphaltMap.clone();
  asphaltH.needsUpdate = true;
  asphaltH.wrapS = THREE.RepeatWrapping;
  asphaltH.wrapT = THREE.RepeatWrapping;
  asphaltH.center.set(0.5, 0.5);
  asphaltH.rotation = Math.PI / 2;
  asphaltH.repeat.set(1, 3.6);
  asphaltH.anisotropy = maxAnisotropy;

  const asphaltPad = textures.asphaltMap.clone();
  asphaltPad.needsUpdate = true;
  asphaltPad.wrapS = THREE.RepeatWrapping;
  asphaltPad.wrapT = THREE.RepeatWrapping;
  asphaltPad.repeat.set(1, 1);
  asphaltPad.anisotropy = maxAnisotropy;

  // 1. Vast Sahel ground plane cleanly below road level (zero Z-fighting)
  const groundGeo = new THREE.PlaneGeometry(3600, 3600);
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.lateriteGround,
    roughness: 0.96,
    metalness: 0.0,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.06;
  ground.receiveShadow = true;
  group.add(ground);

  // 2. Distant Dala Hill & Goron Dutse tabletop mesas on the far horizon
  const mesaMat = new THREE.MeshStandardMaterial({ color: 0x996342, roughness: 0.95 });
  [
    { x: -780, z: -720, rTop: 55, rBot: 145, h: 78 },
    { x: -720, z: 760, rTop: 62, rBot: 155, h: 82 },
    { x: 800, z: -690, rTop: 50, rBot: 130, h: 68 },
    { x: 810, z: 720, rTop: 58, rBot: 148, h: 74 },
  ].forEach((m) => {
    const mesa = new THREE.Mesh(new THREE.CylinderGeometry(m.rTop, m.rBot, m.h, 11), mesaMat);
    mesa.position.set(m.x, m.h * 0.5 - 1, m.z);
    mesa.rotation.y = rand() * Math.PI;
    group.add(mesa);
  });

  // 3. NON-OVERLAPPING Instanced Road Grid (exact Y = 0.02, zero intersection Z-fighting!)
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltV,
    roughness: 0.88,
    metalness: 0.04,
  });
  const roadMatH = new THREE.MeshStandardMaterial({
    map: asphaltH,
    roughness: 0.88,
    metalness: 0.04,
  });
  const padMat = new THREE.MeshStandardMaterial({
    map: asphaltPad,
    color: 0xd6d3d1,
    roughness: 0.86,
    metalness: 0.04,
  });

  const segLen = BLOCK_SIZE - ROAD_WIDTH; // 47m exact gap between 13m intersection pads
  const segVGeo = new THREE.PlaneGeometry(ROAD_WIDTH, segLen);
  const segHGeo = new THREE.PlaneGeometry(segLen, ROAD_WIDTH);
  const padGeo = new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH);

  const vMatrices: THREE.Matrix4[] = [];
  const hMatrices: THREE.Matrix4[] = [];
  const padMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  // Inner grid segments (edge-to-edge with pads!)
  for (let i = 0; i < ROAD_CENTERS.length; i++) {
    const rc = ROAD_CENTERS[i];
    for (let j = 0; j < ROAD_CENTERS.length; j++) {
      const c2 = ROAD_CENTERS[j];
      // Intersection pad at (rc, c2)
      dummy.position.set(rc, 0.02, c2);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      padMatrices.push(dummy.matrix.clone());

      // Segment between consecutive centers
      if (j < ROAD_CENTERS.length - 1) {
        const mid = (c2 + ROAD_CENTERS[j + 1]) * 0.5;
        dummy.position.set(rc, 0.02, mid);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        vMatrices.push(dummy.matrix.clone());

        dummy.position.set(mid, 0.02, rc);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        hMatrices.push(dummy.matrix.clone());
      }
    }
  }

  const vInst = new THREE.InstancedMesh(segVGeo, roadMat, vMatrices.length);
  vMatrices.forEach((m, i) => vInst.setMatrixAt(i, m));
  vInst.receiveShadow = true;
  vInst.instanceMatrix.needsUpdate = true;
  vInst.computeBoundingSphere();

  const hInst = new THREE.InstancedMesh(segHGeo, roadMatH, hMatrices.length);
  hMatrices.forEach((m, i) => hInst.setMatrixAt(i, m));
  hInst.receiveShadow = true;
  hInst.instanceMatrix.needsUpdate = true;
  hInst.computeBoundingSphere();

  const pInst = new THREE.InstancedMesh(padGeo, padMat, padMatrices.length);
  padMatrices.forEach((m, i) => pInst.setMatrixAt(i, m));
  pInst.receiveShadow = true;
  pInst.instanceMatrix.needsUpdate = true;
  pInst.computeBoundingSphere();

  group.add(vInst, hInst, pInst);

  // Far horizon road apron extensions beyond ±360 so roads continue seamlessly forever
  const extLen = 840;
  const extVGeo = new THREE.PlaneGeometry(ROAD_WIDTH, extLen);
  const extHGeo = new THREE.PlaneGeometry(extLen, ROAD_WIDTH);
  ROAD_CENTERS.forEach((rc) => {
    const north = new THREE.Mesh(extVGeo, roadMat);
    north.rotation.x = -Math.PI / 2;
    north.position.set(rc, 0.02, 360 + ROAD_WIDTH * 0.5 + extLen * 0.5);
    const south = new THREE.Mesh(extVGeo, roadMat);
    south.rotation.x = -Math.PI / 2;
    south.position.set(rc, 0.02, -(360 + ROAD_WIDTH * 0.5 + extLen * 0.5));
    const east = new THREE.Mesh(extHGeo, roadMatH);
    east.rotation.x = -Math.PI / 2;
    east.position.set(360 + ROAD_WIDTH * 0.5 + extLen * 0.5, 0.02, rc);
    const west = new THREE.Mesh(extHGeo, roadMatH);
    west.rotation.x = -Math.PI / 2;
    west.position.set(-(360 + ROAD_WIDTH * 0.5 + extLen * 0.5), 0.02, rc);
    group.add(north, south, east, west);
  });

  // Perimeter horizon skyline ring (±390..±510) in 1 single InstancedMesh so roads never end in bare desert!
  {
    const horizonGeo = new THREE.BoxGeometry(1, 1, 1);
    const horizonMat = new THREE.MeshStandardMaterial({
      color: 0xb79b7e,
      roughness: 0.92,
      metalness: 0.0,
    });
    const hBlocks: THREE.Matrix4[] = [];
    const hCols: THREE.Color[] = [];
    const palette = [0xc2a889, 0xa8927a, 0xd4be9e, 0x948272, 0xb8a391, 0xc9b498];
    for (let x = -540; x <= 540; x += 60) {
      for (let z = -540; z <= 540; z += 60) {
        if (Math.abs(x) <= 360 && Math.abs(z) <= 360) continue;
        // Keep road corridors clear so roads run visually straight through the skyline
        if (ROAD_CENTERS.some((rc) => Math.abs(x - rc) < 11 || Math.abs(z - rc) < 11)) continue;
        const bw = 20 + rand() * 14;
        const bd = 20 + rand() * 14;
        const bh = 8 + rand() * 20;
        dummy.position.set(x, bh * 0.5 - 0.1, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(bw, bh, bd);
        dummy.updateMatrix();
        hBlocks.push(dummy.matrix.clone());
        hCols.push(new THREE.Color(palette[Math.floor(rand() * palette.length)]));
      }
    }
    if (hBlocks.length > 0) {
      const hInst = new THREE.InstancedMesh(horizonGeo, horizonMat, hBlocks.length);
      hBlocks.forEach((m, i) => {
        hInst.setMatrixAt(i, m);
        hInst.setColorAt(i, hCols[i]);
      });
      hInst.instanceMatrix.needsUpdate = true;
      if (hInst.instanceColor) hInst.instanceColor.needsUpdate = true;
      hInst.computeBoundingSphere();
      group.add(hInst);
    }
  }

  // 4. Crisp Yellow Center Dashed Lane Lines, Solid White Shoulder Lines & Stop Bars / Zebra Crossings
  const dashGeo = new THREE.PlaneGeometry(0.26, 3.6);
  const dashMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const whiteMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const dashMatrices: THREE.Matrix4[] = [];
  const edgeMatrices: THREE.Matrix4[] = [];
  const zebraMatrices: THREE.Matrix4[] = [];

  for (let i = 0; i < ROAD_CENTERS.length; i++) {
    const rc = ROAD_CENTERS[i];
    for (let j = 0; j < ROAD_CENTERS.length - 1; j++) {
      const a = ROAD_CENTERS[j] + ROAD_WIDTH * 0.5 + 3.5;
      const b = ROAD_CENTERS[j + 1] - ROAD_WIDTH * 0.5 - 3.5;
      const mid = (ROAD_CENTERS[j] + ROAD_CENTERS[j + 1]) * 0.5;

      // Center yellow dashes along segment
      for (let pos = a; pos <= b; pos += 7.5) {
        dummy.position.set(rc, 0.036, pos);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        dashMatrices.push(dummy.matrix.clone());

        dummy.position.set(pos, 0.036, rc);
        dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
        dummy.updateMatrix();
        dashMatrices.push(dummy.matrix.clone());
      }

      // Crisp white edge shoulder lines on both sides of segment
      [-ROAD_WIDTH * 0.45, ROAD_WIDTH * 0.45].forEach((off) => {
        dummy.position.set(rc + off, 0.034, mid);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(0.75, (segLen - 1.5) / 3.6, 1);
        dummy.updateMatrix();
        edgeMatrices.push(dummy.matrix.clone());

        dummy.position.set(mid, 0.034, rc + off);
        dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
        dummy.scale.set(0.75, (segLen - 1.5) / 3.6, 1);
        dummy.updateMatrix();
        edgeMatrices.push(dummy.matrix.clone());
      });
    }
  }

  // Zebra stripes + white stop bars at central intersections
  [-120, -60, 0, 60, 120, 180].forEach((ix) => {
    [-120, -60, 0, 60, 120, 180].forEach((iz) => {
      if (Math.abs(ix) > 120 && Math.abs(iz) > 120) return;
      if (KANO_ROUNDABOUTS.some((rb) => rb.x === ix && rb.z === iz)) return;
      for (let s = -4.2; s <= 4.2; s += 1.68) {
        dummy.position.set(ix + s, 0.038, iz + ROAD_WIDTH * 0.5 + 1.4);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(2.3, 0.58, 1);
        dummy.updateMatrix();
        zebraMatrices.push(dummy.matrix.clone());

        dummy.position.set(ix + s, 0.038, iz - ROAD_WIDTH * 0.5 - 1.4);
        dummy.updateMatrix();
        zebraMatrices.push(dummy.matrix.clone());

        dummy.position.set(ix + ROAD_WIDTH * 0.5 + 1.4, 0.038, iz + s);
        dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
        dummy.updateMatrix();
        zebraMatrices.push(dummy.matrix.clone());

        dummy.position.set(ix - ROAD_WIDTH * 0.5 - 1.4, 0.038, iz + s);
        dummy.updateMatrix();
        zebraMatrices.push(dummy.matrix.clone());
      }
      // Thick white stop lines before the zebra stripes
      dummy.position.set(ix, 0.039, iz + ROAD_WIDTH * 0.5 + 3.1);
      dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      dummy.scale.set(1.6, 3.2, 1);
      dummy.updateMatrix();
      zebraMatrices.push(dummy.matrix.clone());

      dummy.position.set(ix, 0.039, iz - ROAD_WIDTH * 0.5 - 3.1);
      dummy.updateMatrix();
      zebraMatrices.push(dummy.matrix.clone());

      dummy.position.set(ix + ROAD_WIDTH * 0.5 + 3.1, 0.039, iz);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1.6, 3.2, 1);
      dummy.updateMatrix();
      zebraMatrices.push(dummy.matrix.clone());

      dummy.position.set(ix - ROAD_WIDTH * 0.5 - 3.1, 0.039, iz);
      dummy.updateMatrix();
      zebraMatrices.push(dummy.matrix.clone());
    });
  });

  const dashMesh = new THREE.InstancedMesh(dashGeo, dashMat, dashMatrices.length);
  dashMatrices.forEach((m, i) => dashMesh.setMatrixAt(i, m));
  dashMesh.instanceMatrix.needsUpdate = true;
  dashMesh.computeBoundingSphere();
  group.add(dashMesh);

  const edgeMesh = new THREE.InstancedMesh(dashGeo, whiteMat, edgeMatrices.length);
  edgeMatrices.forEach((m, i) => edgeMesh.setMatrixAt(i, m));
  edgeMesh.instanceMatrix.needsUpdate = true;
  edgeMesh.computeBoundingSphere();
  group.add(edgeMesh);

  if (zebraMatrices.length > 0) {
    const zebraMesh = new THREE.InstancedMesh(dashGeo, whiteMat, zebraMatrices.length);
    zebraMatrices.forEach((m, i) => zebraMesh.setMatrixAt(i, m));
    zebraMesh.instanceMatrix.needsUpdate = true;
    zebraMesh.computeBoundingSphere();
    group.add(zebraMesh);
  }

  // Track deferred GLB placements so Stage 2 streaming replaces placeholders with real 3D models
  interface DeferredGlbSlot {
    key: string;
    x: number;
    z: number;
    rotY: number;
    yOffset: number;
    scaleMul: number;
    addCollider: boolean;
    hasFallbackCollider?: boolean;
    allowShadow: boolean;
    fallbackObj?: THREE.Object3D;
  }
  const deferredSlots: DeferredGlbSlot[] = [];

  // Helper to safely place a cloned GLB model with optional collider and shadow control
  const mountGlb = (
    lib: KanoAssetLibrary,
    key: string,
    x: number,
    z: number,
    rotY = 0,
    yOffset = 0,
    scaleMul = 1,
    addCollider = false,
    allowShadow = false,
  ): boolean => {
    const cloned = lib.clone(key);
    if (!cloned) return false;
    cloned.group.position.set(x, yOffset, z);
    cloned.group.rotation.y = rotY;
    if (scaleMul !== 1) cloned.group.scale.multiplyScalar(scaleMul);
    if (!allowShadow) {
      cloned.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = false;
        }
      });
    }
    group.add(cloned.group);
    if (addCollider) {
      const halfX = Math.max(
        0.35,
        (Math.abs(Math.cos(rotY)) * cloned.size.x + Math.abs(Math.sin(rotY)) * cloned.size.z) * 0.44 * scaleMul,
      );
      const halfZ = Math.max(
        0.35,
        (Math.abs(Math.sin(rotY)) * cloned.size.x + Math.abs(Math.cos(rotY)) * cloned.size.z) * 0.44 * scaleMul,
      );
      colliders.push({
        minX: x - halfX,
        maxX: x + halfX,
        minZ: z - halfZ,
        maxZ: z + halfZ,
      });
    }
    return true;
  };

  const placeGlb = (
    key: string,
    x: number,
    z: number,
    rotY = 0,
    yOffset = 0,
    scaleMul = 1,
    addCollider = false,
    allowShadow = false,
  ): boolean => {
    const placed = mountGlb(assets, key, x, z, rotY, yOffset, scaleMul, addCollider, allowShadow);
    if (!placed) {
      deferredSlots.push({
        key,
        x,
        z,
        rotY,
        yOffset,
        scaleMul,
        addCollider,
        hasFallbackCollider: false,
        allowShadow,
      });
    }
    return placed;
  };

  const addPoleCollider = (px: number, pz: number, radius = 0.42) => {
    colliders.push({
      minX: px - radius,
      maxX: px + radius,
      minZ: pz - radius,
      maxZ: pz + radius,
    });
  };

  const realCharKeys = [
    'keke-female',
    'hijab-woman',
    'hijab-woman-2',
    'muslim-girl-lite',
    'hausa-man-flagging',
    'man-suit',
    'hausa-man',
    'bald-man',
    'man-long-sleeves',
    'man-casual',
    'female',
    'lady-hijab',
    'full-hijab',
    'hijab-a',
    'hijab-b',
    'hijab-c',
    'dancing-man',
    'mama-trader',
    'woman-crossed',
    'pedestrian',
    'workers',
    'child-seller',
  ];

  // 5. Raised Sidewalk Blocks + Real 3D GLB City Architecture
  const blockSpan = BLOCK_SIZE - ROAD_WIDTH - 0.6;
  const sidewalkGeo = new THREE.BoxGeometry(blockSpan, 0.22, blockSpan);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkMap,
    roughness: 0.9,
    metalness: 0.03,
  });

  const blockCenters = [-330, -270, -210, -150, -90, -30, 30, 90, 150, 210, 270, 330];
  const buildingKeys = ['ind-a', 'ind-b', 'ind-c', 'ind-d', 'ind-e', 'sub-d', 'sub-e', 'sub-f', 'sub-g', 'sub-h'];
  const marketKeys = ['stall-veg', 'stall-pots', 'stall-fish', 'stall-meat'];
  const lampMatrices: THREE.Matrix4[] = [];

  const sidewalkInst = new THREE.InstancedMesh(sidewalkGeo, sidewalkMat, blockCenters.length * blockCenters.length);
  let swIdx = 0;

  // Instanced buildings for outer ring & fallback so 840x840m city runs smoothly on mobile
  const fallbackBoxMatrices: THREE.Matrix4[] = [];

  for (const bx of blockCenters) {
    for (const bz of blockCenters) {
      const corridorAdj = isFlyoverCorridorBlock(bx, bz);
      if (corridorAdj) {
        // Pull sidewalk block back to ±19.5 so BOTH flanking service roads are a wide 12.8m!
        const outerEdge = bx > 0 ? bx + blockSpan * 0.5 : bx - blockSpan * 0.5;
        const innerEdge = bx > 0 ? FLYOVER_CORRIDOR_HALF_W : -FLYOVER_CORRIDOR_HALF_W;
        const narrowW = Math.abs(outerEdge - innerEdge);
        const narrowCx = (outerEdge + innerEdge) * 0.5;
        dummy.position.set(narrowCx, 0.08, bz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(narrowW / blockSpan, 1, 1);
        dummy.updateMatrix();
        sidewalkInst.setMatrixAt(swIdx++, dummy.matrix);

        const curbX = bx > 0 ? FLYOVER_CORRIDOR_HALF_W + 1.15 : -FLYOVER_CORRIDOR_HALF_W - 1.15;
        const nearestLabel = (() => {
          let best = 'Kofar Nassarawa';
          let bestD = Infinity;
          for (const mk of KANO_TOP_MARKETS) {
            const d = Math.hypot(mk.x - curbX, mk.z - bz);
            if (d < bestD) { bestD = d; best = mk.name; }
          }
          for (const rt of KANO_ROUTES) {
            const d = Math.hypot(rt.spawnX - curbX, rt.spawnZ - bz) * 0.96;
            if (d < bestD) { bestD = d; best = rt.name; }
          }
          return best;
        })();
        pickupPoints.push({ x: curbX, z: bz + (rand() - 0.5) * 18, label: nearestLabel });
        pickupPoints.push({ x: narrowCx + (rand() - 0.5) * 8, z: bz + blockSpan * 0.48 + 1.2, label: nearestLabel });

        // Streetlamps along pulled-back outer sidewalk curb (solid collision poles!)
        [bz - blockSpan * 0.4, bz + blockSpan * 0.4].forEach((lz) => {
          const lx = bx > 0 ? FLYOVER_CORRIDOR_HALF_W + 0.9 : -FLYOVER_CORRIDOR_HALF_W - 0.9;
          dummy.position.set(lx, 0.16, lz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          lampMatrices.push(dummy.matrix.clone());
          colliders.push({ minX: lx - 0.34, maxX: lx + 0.34, minZ: lz - 0.34, maxZ: lz + 0.34 });
        });

        // Dedicated Ado Bayero Mall slot on the pulled-back East Zoo Road block (30, 150)
        if (bz === 150 && bx > 0) {
          const mall = buildAdoBayeroMall();
          mall.position.set(44, 0.16, 152);
          mall.rotation.y = -Math.PI / 2;
          group.add(mall);
          colliders.push({ minX: 34.6, maxX: 53.4, minZ: 135, maxZ: 171 });
          continue;
        }

        // Place buildings safely inside the narrower pulled-back block (|x| ∈ [28..45])
        const bldgX = bx > 0 ? 37.5 : -37.5;
        [bz - 10.5, bz + 10.5].forEach((bzz) => {
          const key = buildingKeys[Math.floor(rand() * buildingKeys.length)];
          placeGlb(key, bldgX, bzz, bx > 0 ? Math.PI / 2 : -Math.PI / 2, 0.18, 0.95 + rand() * 0.18, true);
        });
        if (rand() > 0.3) {
          const sx = bx > 0 ? FLYOVER_CORRIDOR_HALF_W + 1.6 : -FLYOVER_CORRIDOR_HALF_W - 1.6;
          const sz = bz + (rand() - 0.5) * 14;
          const rotY = bx > 0 ? -Math.PI / 2 : Math.PI / 2;
          const cKey = realCharKeys[Math.floor(rand() * realCharKeys.length)];
          placeGlb(cKey, sx, sz, rotY, 0.18, 1.0, false);
        }
        continue;
      }

      dummy.position.set(bx, 0.08, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sidewalkInst.setMatrixAt(swIdx++, dummy.matrix);

      // Roadside passenger pickup spots dynamically named across all 60 Kano routes & 10 top markets
      const label = (() => {
        const idxPool = KANO_ROUTES.length;
        // Blend nearest real landmark with route diversity so all 60 route names appear naturally
        let best = KANO_ROUTES[Math.abs(Math.round(bx * 0.13 + bz * 0.29)) % idxPool].name;
        let bestD = Infinity;
        for (const mk of KANO_TOP_MARKETS) {
          const d = Math.hypot(mk.x - bx, mk.z - bz);
          if (d < 95 && d < bestD) { bestD = d; best = mk.name; }
        }
        if (bestD === Infinity) {
          for (const rt of KANO_ROUTES) {
            const d = Math.hypot(rt.spawnX - bx, rt.spawnZ - bz);
            if (d < 90 && d < bestD) { bestD = d; best = rt.name; }
          }
        }
        return best;
      })();
      pickupPoints.push({ x: bx - blockSpan * 0.48 - 1.2, z: bz + (rand() - 0.5) * 14, label });
      pickupPoints.push({ x: bx + (rand() - 0.5) * 14, z: bz + blockSpan * 0.48 + 1.2, label });

      // Streetlamp corners (solid collision poles!)
      const lo = blockSpan * 0.46;
      [
        [bx - lo, bz - lo],
        [bx + lo, bz + lo],
      ].forEach(([lx, lz]) => {
        dummy.position.set(lx, 0.16, lz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampMatrices.push(dummy.matrix.clone());
        colliders.push({ minX: lx - 0.34, maxX: lx + 0.34, minZ: lz - 0.34, maxZ: lz + 0.34 });
      });

      // Block (-90, -90): Emirate Mosque Landmark + glowing emerald prayer entrance pad
      if (bx === -90 && bz === -90) {
        if (!placeGlb('mosque', bx, bz, 0, 0.18, 1.15, true)) {
          colliders.push({ minX: bx - 15, maxX: bx + 15, minZ: bz - 13, maxZ: bz + 13 });
        }
        const prayerRing = new THREE.Mesh(
          new THREE.RingGeometry(2.6, 3.6, 28),
          new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.85, toneMapped: false }),
        );
        prayerRing.rotation.x = -Math.PI / 2;
        prayerRing.position.set(bx, 0.08, bz + 24);
        group.add(prayerRing);
        placeGlb('hausa-man', bx - 5, bz + 18, 0, 0.18, 1.0, false);
        placeGlb('full-hijab', bx + 5, bz + 18, Math.PI, 0.18, 1.0, false);
        placeGlb('tree', bx - 17, bz + 16, rand() * 6, 0.18, 0.95);
        placeGlb('tree', bx + 17, bz + 16, rand() * 6, 0.18, 0.95);
        continue;
      }

      // Block (90, 90): St. George's Kano Church Landmark (Sabon Gari) + prayer entrance pad
      if (bx === 90 && bz === 90) {
        const church = new THREE.Group();
        const wallMat = new THREE.MeshStandardMaterial({ color: 0xf7efe1, roughness: 0.72 });
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 });
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.7, roughness: 0.25, emissive: 0xb45309, emissiveIntensity: 0.45 });
        const glassMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });

        const nave = new THREE.Mesh(new THREE.BoxGeometry(15, 7.8, 22), wallMat);
        nave.position.set(0, 3.9, 1);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(12.8, 4.4, 4), roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.scale.set(0.9, 1, 1.32);
        roof.position.set(0, 9.8, 1);

        const tower = new THREE.Mesh(new THREE.BoxGeometry(5.6, 15.5, 5.6), wallMat);
        tower.position.set(0, 7.75, -10.5);
        const spire = new THREE.Mesh(new THREE.ConeGeometry(3.8, 6.2, 4), roofMat);
        spire.rotation.y = Math.PI / 4;
        spire.position.set(0, 18.6, -10.5);

        const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.1, 0.45), goldMat);
        crossV.position.set(0, 22.8, -10.5);
        const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 0.42), goldMat);
        crossH.position.set(0, 23.3, -10.5);

        const door = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.0, 0.5), new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 }));
        door.position.set(0, 2.0, -13.3);
        const archWin = new THREE.Mesh(new THREE.CircleGeometry(1.45, 16), glassMat);
        archWin.position.set(0, 9.6, -13.35);
        archWin.rotation.y = Math.PI;
        [-7.55, 7.55].forEach((wx) => {
          [-5, 1, 7].forEach((wz) => {
            const win = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.8, 1.4), glassMat);
            win.position.set(wx, 4.2, wz);
            church.add(win);
          });
        });

        church.add(nave, roof, tower, spire, crossV, crossH, door, archWin);
        church.position.set(bx, 0.18, bz);
        group.add(church);
        colliders.push({ minX: bx - 8.5, maxX: bx + 8.5, minZ: bz - 14, maxZ: bz + 12.5 });

        const cRing = new THREE.Mesh(
          new THREE.RingGeometry(2.6, 3.6, 28),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85, toneMapped: false }),
        );
        cRing.rotation.x = -Math.PI / 2;
        cRing.position.set(bx, 0.08, bz - 24);
        group.add(cRing);

        placeGlb('female', bx - 5.5, bz - 16, 0, 0.18, 1.0, false);
        placeGlb('man-casual', bx + 5.5, bz - 16, Math.PI, 0.18, 1.0, false);
        placeGlb('tree', bx - 16, bz + 12, 0.5, 0.18, 0.95);
        placeGlb('tree', bx + 16, bz + 12, 2.1, 0.18, 0.92);
        continue;
      }

      // Block (-90, -150): Gidan Makama Museum (National Monument) facing South toward Mosque
      if (bx === -90 && bz === -150) {
        const museum = buildGidanMakamaMuseum();
        museum.position.set(bx, 0.16, bz);
        group.add(museum);
        colliders.push({ minX: bx - 10.2, maxX: bx + 10.2, minZ: bz - 6.8, maxZ: bz + 7.4 });
        placeGlb('tree', bx - 16, bz + 13, rand() * 6, 0.18, 0.95);
        placeGlb('tree', bx + 16, bz + 13, rand() * 6, 0.18, 0.95);
        continue;
      }

      // Blocks (-30, -150) & (30, -150): Heritage Plaza flanking Kofar Dan Agundi & Badalar Kano Wall
      if ((bx === -30 || bx === 30) && bz === -150) {
        const wall = buildBadalarKanoWall(28);
        wall.position.set(bx < 0 ? -29.5 : 29.5, 0.16, -144);
        group.add(wall);
        const wx = bx < 0 ? -29.5 : 29.5;
        colliders.push({ minX: wx - 14.0, maxX: wx + 14.0, minZ: -146.0, maxZ: -142.0 });
        placeGlb('tree', bx - 12, bz - 12, rand() * 6, 0.18, 0.92);
        placeGlb('tree', bx + 12, bz - 12, rand() * 6, 0.18, 0.92);
        continue;
      }

      // Block (30, -90): Crimson Kakaki Royal Trumpet Monument Plaza
      if (bx === 30 && bz === -90) {
        const monument = buildKakakiMonument();
        monument.position.set(bx, 0.16, bz);
        monument.rotation.y = -0.35;
        group.add(monument);
        colliders.push({ minX: bx - 5.6, maxX: bx + 5.6, minZ: bz - 4.6, maxZ: bz + 4.6 });
        placeGlb('tree', bx - 16, bz - 15, rand() * 6, 0.18, 0.88);
        placeGlb('tree', bx + 16, bz - 15, rand() * 6, 0.18, 0.88);
        placeGlb('tree', bx - 16, bz + 15, rand() * 6, 0.18, 0.88);
        placeGlb('tree', bx + 16, bz + 15, rand() * 6, 0.18, 0.88);
        continue;
      }

      // Block (-30, -90): Tight Kano Old-City Keke Alley Passage (East-West connecting X=-60 to X=0)
      if (bx === -30 && bz === -90) {
        const alleyFloorMat = new THREE.MeshStandardMaterial({ color: 0xb98558, roughness: 0.95 });
        const mudWallMat = new THREE.MeshStandardMaterial({ color: 0x9b6b45, roughness: 0.93 });
        const trimMat = new THREE.MeshStandardMaterial({ color: 0x7a4f30, roughness: 0.9 });
        const awningColors = [0xdc2626, 0x0284c7, 0xd97706, 0x16a34a, 0x9333ea, 0xea580c];

        // Clear sandy driving strip spanning full block X ∈ [-53.5..-6.5], Z ∈ [-93.6..-86.4] (7.2m wide!)
        const strip = new THREE.Mesh(new THREE.BoxGeometry(47.2, 0.06, 7.6), alleyFloorMat);
        strip.position.set(bx, 0.17, bz);
        strip.receiveShadow = true;
        group.add(strip);

        // Low mud shopfront walls flanking North (Z = -95.2) & South (Z = -84.8) leaving center clear
        [-5.2, 5.2].forEach((dz, sideIdx) => {
          const wallZ = bz + dz;
          for (let s = -2; s <= 2; s++) {
            const sx = bx + s * 8.6;
            const sh = 3.6 + ((Math.abs(s + sideIdx) % 3) * 0.55);
            const shop = new THREE.Mesh(new THREE.BoxGeometry(8.2, sh, 3.0), s % 2 === 0 ? mudWallMat : trimMat);
            shop.position.set(sx, 0.16 + sh * 0.5, wallZ);
            group.add(shop);

            // Colorful overhanging Hausa market cloth awning (high enough for Keke clearance!)
            const aMat = new THREE.MeshStandardMaterial({
              color: awningColors[(Math.abs(s * 2 + sideIdx * 3)) % awningColors.length],
              roughness: 0.85,
              side: THREE.DoubleSide,
            });
            const awning = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.1, 1.35), aMat);
            awning.position.set(sx, 3.25, wallZ + (dz < 0 ? 1.85 : -1.85));
            awning.rotation.x = dz < 0 ? 0.22 : -0.22;
            group.add(awning);
          }
          colliders.push({
            minX: bx - 22.8,
            maxX: bx + 22.8,
            minZ: wallZ - 1.6,
            maxZ: wallZ + 1.6,
          });
        });

        // Entry archway signboards on both ends well above Keke roofline (Y = 4.9m)
        const ac = document.createElement('canvas');
        ac.width = 512;
        ac.height = 80;
        const actx = ac.getContext('2d');
        if (actx) {
          actx.fillStyle = '#78350f';
          actx.fillRect(0, 0, 512, 80);
          actx.strokeStyle = '#fbbf24';
          actx.lineWidth = 5;
          actx.strokeRect(3, 3, 506, 74);
          actx.fillStyle = '#fff7ed';
          actx.font = '800 30px system-ui, -apple-system, sans-serif';
          actx.textAlign = 'center';
          actx.textBaseline = 'middle';
          actx.fillText('TIGHT ALLEY · HANYAR KEKE', 256, 42);
        }
        const aTex = new THREE.CanvasTexture(ac);
        aTex.colorSpace = THREE.SRGBColorSpace;
        const aBoardMat = new THREE.MeshBasicMaterial({ map: aTex, side: THREE.DoubleSide });
        [-21.2, 21.2].forEach((ex) => {
          const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.2), aBoardMat);
          sign.position.set(bx + ex, 4.9, bz);
          sign.rotation.y = Math.PI / 2;
          group.add(sign);
        });
        continue;
      }

      // Block (90, -30): Sabon Gari Shopping Mall
      if (bx === 90 && bz === -30) {
        placeGlb('mall', bx, bz, 0, 0.18, 1.0, true);
        placeGlb('tree', bx - 18, bz + 18, 0, 0.18, 0.85);
        continue;
      }

      // Block (-90, 30): Sufi Mart Hypermarket landmark (modeled from uploaded Kano photo)
      if (bx === -90 && bz === 30) {
        const sufi = buildSufiMartHypermarket();
        sufi.position.set(bx, 0.16, bz);
        group.add(sufi);
        colliders.push({ minX: bx - 14.5, maxX: bx + 14.5, minZ: bz - 8.6, maxZ: bz + 8.6 });
        placeGlb('tree', bx - 17, bz + 14, rand() * 6, 0.18, 0.85);
        placeGlb('tree', bx + 17, bz + 14, rand() * 6, 0.18, 0.85);
        continue;
      }

      // Block (150, 150): Mallam Aminu Kano International Airport Terminal
      if (bx === 150 && bz === 150) {
        const airport = buildKanoAirportTerminal();
        airport.position.set(bx, 0.16, bz);
        airport.rotation.y = Math.PI;
        group.add(airport);
        colliders.push({ minX: bx - 17.5, maxX: bx + 17.5, minZ: bz - 10.5, maxZ: bz + 10.5 });
        continue;
      }

      // Block (30, -30): Keke Station Terminal
      if (bx === 30 && bz === -30) {
        placeGlb('keke-station', bx, bz + 6, Math.PI, 0.18, 1.05, true);
        placeGlb('kirana', bx, bz - 12, 0, 0.18, 1.05, true);
        placeGlb('keke-stop', bx - 12, bz + 12, Math.PI / 2, 0.18, 1.0, true);
        placeGlb('vespa-rider', bx + 12, bz + 11, -Math.PI / 3, 0.18, 1.0, true);
        placeGlb('traffic-light', bx - lo + 0.5, bz + lo - 0.5, 0, 0.18, 1.0, true);
        continue;
      }

      // Block (-30, 30): Kano City Police Station HQ (LifeStyle GLB)
      if (bx === -30 && bz === 30) {
        if (!placeGlb('city-police-station', bx, bz - 2, 0, 0.18, 1.15, true)) {
          colliders.push({ minX: bx - 11, maxX: bx + 11, minZ: bz - 9, maxZ: bz + 6 });
        }
        placeGlb('police-man', bx - 5, bz + 8.5, 0.2, 0.18, 1.0, true);
        placeGlb('police-man', bx + 5, bz + 8.5, -0.25, 0.18, 1.0, true);
        placeGlb('karota-lifestyle', bx - 10, bz + 9.2, 0.4, 0.18, 1.0, true);
        placeGlb('police-truck', bx + 11.5, bz + 8.5, Math.PI / 2, 0.18, 1.0, true);
        placeGlb('motorcycle-low-poly', bx - 12.5, bz + 5.5, Math.PI / 2, 0.18, 1.0, true);
        placeGlb('cell-phone', bx - 1.4, bz + 9.2, 0.4, 0.18, 0.9, false);
        placeGlb('weapon-set', bx + 0.8, bz + 9.2, 0, 0.18, 0.85, false);
        placeGlb('cannabis-joints', bx + 2.4, bz + 9.2, 0.6, 0.18, 0.85, false);
        placeGlb('bottle-pills', bx + 3.6, bz + 9.2, 0.1, 0.18, 0.95, false);
        placeGlb('tree', bx - 16, bz + 14, 1.2, 0.18, 0.9, true);
        placeGlb('tree', bx + 16, bz - 14, 2.5, 0.18, 0.92, true);
        continue;
      }

      // Block (90, 30): Nassarawa Motel & Lodge (LifeStyle GLB)
      if (bx === 90 && bz === 30) {
        if (!placeGlb('motel', bx, bz - 2, 0, 0.18, 1.12, true)) {
          colliders.push({ minX: bx - 10, maxX: bx + 10, minZ: bz - 9, maxZ: bz + 5 });
        }
        placeGlb('vespa-rider', bx - 9, bz + 10, Math.PI / 3, 0.18, 1.0, true);
        placeGlb('vespa-riders', bx - 4, bz + 10.5, Math.PI / 6, 0.18, 1.0, true);
        placeGlb('classic-motorcycle', bx + 4.5, bz + 10, -Math.PI / 4, 0.18, 1.0, true);
        placeGlb('honda-motorcycle', bx + 9.5, bz + 10, -Math.PI / 2, 0.18, 1.0, true);
        placeGlb('tree', bx - 16, bz + 14, rand() * 6, 0.18, 0.92, true);
        placeGlb('tree', bx + 16, bz + 14, rand() * 6, 0.18, 0.88, true);
        continue;
      }

      // Block (30, 90): Kofar Nassarawa Police Outpost (LifeStyle GLB)
      if (bx === 30 && bz === 90) {
        if (!placeGlb('low-poly-police-station', bx, bz - 1, Math.PI, 0.18, 1.15, true)) {
          colliders.push({ minX: bx - 9.5, maxX: bx + 9.5, minZ: bz - 8.5, maxZ: bz + 6.5 });
        }
        placeGlb('police-man', bx - 4, bz + 9, 0.1, 0.18, 1.0, true);
        placeGlb('police-truck', bx + 7.5, bz + 9.2, Math.PI / 2, 0.18, 0.95, true);
        placeGlb('riding-motorcycle', bx - 9, bz + 9.5, -Math.PI / 3, 0.18, 1.0, true);
        placeGlb('tree', bx - 15, bz - 13, 0.8, 0.18, 0.9, true);
        continue;
      }

      // Block (-90, 90): Zoo Road LifeStyle Fuel & Service Hub
      if (bx === -90 && bz === 90) {
        if (!placeGlb('lifestyle-fuel-station', bx, bz - 2, 0, 0.18, 1.1, true)) {
          colliders.push({ minX: bx - 10, maxX: bx + 10, minZ: bz - 9, maxZ: bz + 5 });
        }
        placeGlb('fuel-pump', bx - 5, bz + 5.5, 0, 0.18, 1.0, true);
        placeGlb('fuel-pump', bx + 5, bz + 5.5, 0, 0.18, 1.0, true);
        placeGlb('repair-kits', bx + 11, bz + 4, Math.PI / 4, 0.18, 1.0, true);
        placeGlb('workers', bx - 9.5, bz + 4.5, 0.5, 0.18, 1.0, true);
        placeGlb('honda-motorcycle', bx + 11, bz + 9.2, -Math.PI / 2, 0.18, 1.0, true);
        placeGlb('vespa-rider', bx - 11, bz + 9, -Math.PI / 4, 0.18, 1.0, true);
        continue;
      }

      // Block (-90, -30): Bustling Kurmi Market with REAL market stall GLBs!
      if (bx === -90 && bz === -30) {
        let idx = 0;
        for (let row = -1; row <= 1; row++) {
          for (let col = -1; col <= 1; col++) {
            const key = marketKeys[idx % marketKeys.length];
            idx++;
            const sx = bx + col * 10.5;
            const sz = bz + row * 9.5;
            if (!placeGlb(key, sx, sz, col % 2 === 0 ? 0 : Math.PI, 0.18, 1.0, true)) {
              const stall = buildMarketStall(textures);
              stall.position.set(sx, 0.18, sz);
              group.add(stall);
              const slot = deferredSlots[deferredSlots.length - 1];
              if (slot && slot.key === key) slot.fallbackObj = stall;
            }
          }
        }
        placeGlb('goat', bx - 16, bz + 15, rand() * 6, 0.18, 1.0);
        placeGlb('chicken', bx - 12.5, bz + 15.8, rand() * 6, 0.18, 1.0);
        placeGlb('chicken', bx - 11.4, bz + 16.4, rand() * 6, 0.18, 0.92);
        placeGlb('wheelbarrow-lite', bx + 13.5, bz + 13.2, -0.6, 0.18, 1.0);
        placeGlb('child-seller', bx + 11.2, bz + 14.8, 0.4, 0.18, 1.0, true);
        continue;
      }

      // Block (30, 30): Nassarawa Park with natural GLB trees & livestock
      if (bx === 30 && bz === 30) {
        for (let t = 0; t < 10; t++) {
          const tx = bx + (rand() - 0.5) * (blockSpan - 12);
          const tz = bz + (rand() - 0.5) * (blockSpan - 12);
          placeGlb('tree', tx, tz, rand() * Math.PI * 2, 0.18, 0.8 + rand() * 0.45);
        }
        placeGlb('cow', bx - 5, bz + 4, 0.8, 0.18, 1.05);
        placeGlb('cow', bx - 2, bz + 7, 2.2, 0.18, 0.95);
        placeGlb('goat', bx + 8, bz - 4, 1.3, 0.18, 1.0);
        placeGlb('chicken', bx + 6, bz + 5, 0.5, 0.18, 1.0);
        placeGlb('chicken', bx + 7.2, bz + 6.1, 2.4, 0.18, 0.9);
        placeGlb('child-seller', bx - 9, bz + 11, 0.2, 0.18, 1.0, true);
        continue;
      }

      // Outer ring blocks (|bx| > 150 or |bz| > 150): use ONLY real GLB buildings from user assets
      if (Math.abs(bx) > 150 || Math.abs(bz) > 150) {
        const outerSlots = [
          { ox: -10.5, oz: -10.5, rot: 0 },
          { ox: 10.5, oz: 10.5, rot: Math.PI },
        ];
        outerSlots.forEach((slot) => {
          const key = buildingKeys[Math.floor(rand() * buildingKeys.length)];
          placeGlb(
            key,
            bx + slot.ox,
            bz + slot.oz,
            slot.rot,
            0.18,
            key.startsWith('sub-') ? 1.12 + rand() * 0.16 : 1.0 + rand() * 0.22,
            true,
          );
        });
        if (rand() > 0.35) {
          placeGlb('tree', bx - 10, bz + 11, rand() * Math.PI * 2, 0.18, 0.95);
        }
        continue;
      }

      // Standard Inner City Block: Real GLB buildings + trees + stationary shoppers/traders
      const subLayout = [
        { ox: -10.2, oz: -10.2, rot: 0 },
        { ox: 10.2, oz: -10.2, rot: Math.PI / 2 },
        { ox: -10.2, oz: 10.2, rot: -Math.PI / 2 },
        { ox: 10.2, oz: 10.2, rot: Math.PI },
      ];

      subLayout.forEach((slot, sIdx) => {
        if (rand() < 0.16 && sIdx === 3) {
          placeGlb('tree', bx + slot.ox, bz + slot.oz, rand() * Math.PI * 2, 0.18, 0.9 + rand() * 0.25);
          if (rand() > 0.55) {
            placeGlb('goat', bx + slot.ox + 3, bz + slot.oz + 2, rand() * 6, 0.18, 1.0);
          }
          return;
        }
        const key =
          sIdx === 0 && Math.abs(bx) === 30 && rand() > 0.4
            ? 'roadside-bldg'
            : buildingKeys[Math.floor(rand() * buildingKeys.length)];
        const placed = placeGlb(
          key,
          bx + slot.ox,
          bz + slot.oz,
          slot.rot,
          0.18,
          key.startsWith('sub-') ? 1.08 + rand() * 0.18 : 0.95 + rand() * 0.25,
          true,
        );
        if (!placed) {
          const h = 8 + rand() * 10;
          dummy.position.set(bx + slot.ox, 0.18 + h * 0.5, bz + slot.oz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(13, h, 13);
          dummy.updateMatrix();
          fallbackBoxMatrices.push(dummy.matrix.clone());
          colliders.push({
            minX: bx + slot.ox - 6.8,
            maxX: bx + slot.ox + 6.8,
            minZ: bz + slot.oz - 6.8,
            maxZ: bz + slot.oz + 6.8,
          });
          const lastSlot = deferredSlots[deferredSlots.length - 1];
          if (lastSlot && lastSlot.key === key) {
            lastSlot.hasFallbackCollider = true;
          }
        }
      });

      // Stationary traders/shoppers along inner sidewalks using real GLB characters
      if (Math.abs(bx) <= 120 && Math.abs(bz) <= 120 && rand() > 0.25) {
        const sx = bx - lo + 1.5;
        const sz = bz + (rand() - 0.5) * 14;
        const cKey = realCharKeys[Math.floor(rand() * realCharKeys.length)];
        placeGlb(cKey, sx, sz, -Math.PI / 2, 0.18, 1.0, false);
      }

      if (rand() > 0.35) {
        const px = bx + lo - 0.8;
        const pz = bz - lo + 0.8;
        placeGlb('pole', px, pz, rand() > 0.5 ? 0 : Math.PI / 2, 0.18, 1.0);
        addPoleCollider(px, pz, 0.42);
      }
      if (Math.abs(bx) <= 90 && Math.abs(bz) <= 90 && rand() > 0.65) {
        const stx = bx - lo + 0.6;
        const stz = bz + lo - 0.6;
        placeGlb('stop-sign', stx, stz, Math.PI, 0.18, 1.0);
        addPoleCollider(stx, stz, 0.36);
      }
      if (Math.abs(bx) === 30 && Math.abs(bz) === 30) {
        const ox = bx - lo + 1.2;
        const oz = bz - lo + 1.2;
        if (!placeGlb('karota-officer', ox, oz, Math.PI / 4, 0.18, 1.0, false)) {
          const officer = buildKarotaOfficer();
          officer.group.position.set(ox, 0.18, oz);
          officer.group.rotation.y = Math.PI / 4;
          group.add(officer.group);
          const slot = deferredSlots[deferredSlots.length - 1];
          if (slot && slot.key === 'karota-officer') slot.fallbackObj = officer.group;
        }
      }
    }
  }
  sidewalkInst.receiveShadow = true;
  sidewalkInst.instanceMatrix.needsUpdate = true;
  sidewalkInst.computeBoundingSphere();
  group.add(sidewalkInst);

  let fbInst: THREE.InstancedMesh | null = null;
  if (fallbackBoxMatrices.length > 0) {
    fbInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ map: textures.buildingMaps[0], roughness: 0.86 }),
      fallbackBoxMatrices.length,
    );
    fallbackBoxMatrices.forEach((m, i) => fbInst!.setMatrixAt(i, m));
    fbInst.castShadow = false;
    fbInst.receiveShadow = true;
    fbInst.instanceMatrix.needsUpdate = true;
    fbInst.computeBoundingSphere();
    group.add(fbInst);
  }

  // 6. Instanced Streetlamps (emissive warm glow pools at night)
  const lampPoleGeo = new THREE.CylinderGeometry(0.08, 0.12, 6.2, 6);
  lampPoleGeo.translate(0, 3.1, 0);
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });
  const lampPoles = new THREE.InstancedMesh(lampPoleGeo, lampPoleMat, lampMatrices.length);

  const lampBulbGeo = new THREE.BoxGeometry(1.15, 0.22, 0.52);
  lampBulbGeo.translate(0, 6.28, 0);
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff7dc,
    emissive: 0xffc966,
    emissiveIntensity: 0.22,
    roughness: 0.14,
  });
  const lampBulbs = new THREE.InstancedMesh(lampBulbGeo, lampBulbMat, lampMatrices.length);

  // Soft golden additive lamp halo pools on the asphalt (zero dynamic PointLights for smooth Android FPS!)
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 64;
  haloCanvas.height = 64;
  const hctx = haloCanvas.getContext('2d');
  if (hctx) {
    const grad = hctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 205, 110, 0.92)');
    grad.addColorStop(0.45, 'rgba(245, 158, 11, 0.34)');
    grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    hctx.fillStyle = grad;
    hctx.fillRect(0, 0, 64, 64);
  }
  const lampGlowTex = new THREE.CanvasTexture(haloCanvas);
  const lampGlowGeo = new THREE.PlaneGeometry(7.2, 7.2);
  lampGlowGeo.rotateX(-Math.PI / 2);
  lampGlowGeo.translate(0, 0.09, 0);
  const lampGlowMat = new THREE.MeshBasicMaterial({
    map: lampGlowTex,
    transparent: true,
    opacity: 0.06,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lampGlows = new THREE.InstancedMesh(lampGlowGeo, lampGlowMat, lampMatrices.length);

  lampMatrices.forEach((m, i) => {
    lampPoles.setMatrixAt(i, m);
    lampBulbs.setMatrixAt(i, m);
    lampGlows.setMatrixAt(i, m);
  });
  lampPoles.instanceMatrix.needsUpdate = true;
  lampBulbs.instanceMatrix.needsUpdate = true;
  lampGlows.instanceMatrix.needsUpdate = true;
  lampPoles.computeBoundingSphere();
  lampBulbs.computeBoundingSphere();
  lampGlows.computeBoundingSphere();
  group.add(lampPoles, lampBulbs, lampGlows);

  // 7. Iconic Kofar Nassarawa City Gate spanning the main boulevard
  const gate = buildKanoCityGate(textures);
  gate.position.set(0, 0, -24);
  group.add(gate);
  colliders.push({ minX: -12.6, maxX: -7.0, minZ: -27.2, maxZ: -20.8 });
  colliders.push({ minX: 7.0, maxX: 12.6, minZ: -27.2, maxZ: -20.8 });

  // 7b. Iconic Gidan Rumfa (Emir's Palace) Royal Mud-Brick Gateway & Zanko Pinnacles
  {
    const palace = new THREE.Group();
    const plasterMat = new THREE.MeshStandardMaterial({ color: 0xe7d3b7, roughness: 0.88 });
    const ochreMat = new THREE.MeshStandardMaterial({ color: 0xc27b48, roughness: 0.9 });
    const royalGreenMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.7 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4, metalness: 0.5 });

    // Main fortified palace facade block
    const wall = new THREE.Mesh(new THREE.BoxGeometry(22, 7.6, 5.2), plasterMat);
    wall.position.set(0, 3.8, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;
    palace.add(wall);

    // Ornate royal green gateway arch trim
    const portalFrame = new THREE.Mesh(new THREE.BoxGeometry(6.8, 5.4, 5.6), royalGreenMat);
    portalFrame.position.set(0, 2.7, 0);
    const innerArch = new THREE.Mesh(
      new THREE.BoxGeometry(4.0, 4.1, 5.8),
      new THREE.MeshStandardMaterial({ color: 0x1e140d, roughness: 0.95 }),
    );
    innerArch.position.set(0, 2.05, 0);
    palace.add(portalFrame, innerArch);

    // Traditional Hausa Zanko roof pinnacles
    const pinnacleGeo = new THREE.ConeGeometry(0.65, 2.6, 4);
    [-9.8, -5.8, -2.8, 0, 2.8, 5.8, 9.8].forEach((px, idx) => {
      const p = new THREE.Mesh(pinnacleGeo, idx % 2 === 0 ? ochreMat : plasterMat);
      p.position.set(px, 8.8 + (idx === 3 ? 0.9 : 0), 0);
      p.rotation.y = Math.PI / 4;
      palace.add(p);
    });

    // Gold crescent finial above royal gate
    const finial = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.14, 8, 18, Math.PI * 1.45), goldMat);
    finial.position.set(0, 11.4, 0);
    finial.rotation.z = -Math.PI * 0.25;
    palace.add(finial);

    // Flanking royal courtyard lanterns (glow via lampBulbMat — zero extra dynamic lights!)
    [-4.6, 4.6].forEach((lx) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 3.6, 6), ochreMat);
      post.position.set(lx, 1.8, 3.4);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), lampBulbMat);
      orb.position.set(lx, 3.75, 3.4);
      palace.add(post, orb);
    });

    palace.position.set(-60, 0.16, -138);
    group.add(palace);
    colliders.push({ minX: -71.5, maxX: -48.5, minZ: -141.0, maxZ: -135.0 });
  }

  // 7c. Iconic Dutsen Dala (Dala Hill) Stepped Laterite Rock Landmark + Crest Beacon
  {
    const dala = new THREE.Group();
    const rockDark = new THREE.MeshStandardMaterial({ color: 0x7c4427, roughness: 0.96 });
    const rockMid = new THREE.MeshStandardMaterial({ color: 0x9b5a34, roughness: 0.94 });
    const rockTop = new THREE.MeshStandardMaterial({ color: 0xb67042, roughness: 0.92 });

    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(24, 34, 14, 10), rockDark);
    tier1.position.y = 7;
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(16, 23, 13, 9), rockMid);
    tier2.position.set(2, 19.5, -1);
    const tier3 = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 15, 9, 8), rockTop);
    tier3.position.set(-1.5, 29, 0.5);
    dala.add(tier1, tier2, tier3);

    // Summit heritage beacon mast & glowing marker
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.28, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.6 }),
    );
    mast.position.set(-1.5, 37.5, 0.5);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 10), lampBulbMat);
    beacon.position.set(-1.5, 41.7, 0.5);
    dala.add(mast, beacon);

    // Classic Kano green/white heritage pennant at summit
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.8, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.7 }),
    );
    flag.position.set(0.3, 40.3, 0.5);
    dala.add(flag);

    dala.position.set(-282, -0.5, 120);
    group.add(dala);
  }

  // 8. EXTENDED 200m Kano Urban Flyover (Z ∈ [20..220]) + WIDE 12.8m Flanking Service Roads!
  // Built directly from getFlyoverDeckY(z) so 3D geometry & driving physics match to the millimeter.
  {
    const flyGroup = new THREE.Group();
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0xcbc4b8,
      roughness: 0.86,
      metalness: 0.04,
    });
    const concreteDarkMat = new THREE.MeshStandardMaterial({
      color: 0x9c9487,
      roughness: 0.9,
      metalness: 0.04,
    });
    const hazardMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.65,
      metalness: 0.08,
    });
    const parapetMat = new THREE.MeshStandardMaterial({
      color: 0xdad3c7,
      roughness: 0.78,
      metalness: 0.05,
    });
    const railMetalMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.42,
      metalness: 0.65,
    });

    // 8a. WIDE 12.8m East & West Flanking Service Roads (Z ∈ [12..228], flat at Y = 0.028)
    const serviceW = SERVICE_ROAD_OUTER_X - SERVICE_ROAD_INNER_X; // 12.8m each side!
    const serviceLen = FLYOVER_BOULEVARD_Z_MAX - FLYOVER_BOULEVARD_Z_MIN;
    const serviceMidZ = (FLYOVER_BOULEVARD_Z_MIN + FLYOVER_BOULEVARD_Z_MAX) * 0.5;
    const serviceAsphalt = textures.asphaltMap.clone();
    serviceAsphalt.needsUpdate = true;
    serviceAsphalt.wrapS = THREE.RepeatWrapping;
    serviceAsphalt.wrapT = THREE.RepeatWrapping;
    serviceAsphalt.repeat.set(1, 14);
    serviceAsphalt.anisotropy = maxAnisotropy;
    const serviceMat = new THREE.MeshStandardMaterial({
      map: serviceAsphalt,
      roughness: 0.86,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    [-1, 1].forEach((side) => {
      const cx = side * ((SERVICE_ROAD_INNER_X + SERVICE_ROAD_OUTER_X) * 0.5);
      const sRoad = new THREE.Mesh(new THREE.PlaneGeometry(serviceW, serviceLen), serviceMat);
      sRoad.rotation.x = -Math.PI / 2;
      sRoad.position.set(cx, 0.026, serviceMidZ);
      sRoad.receiveShadow = true;
      flyGroup.add(sRoad);

      // Raised light-concrete outer curb along ±19.25 separating road from sidewalk
      const outerCurb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, serviceLen), parapetMat);
      outerCurb.position.set(side * (SERVICE_ROAD_OUTER_X + 0.25), 0.11, serviceMidZ);
      outerCurb.receiveShadow = true;
      flyGroup.add(outerCurb);

      // Inner curb / hazard divider strip beside flyover wall (skip cross-road openings at Z=60, 120, 180)
      [
        [FLYOVER_Z_START, FLYOVER_Z_RAMP_SOUTH_END],
        [FLYOVER_Z_RAMP_NORTH_START, FLYOVER_Z_END],
      ].forEach(([z0, z1]) => {
        const segL = z1 - z0;
        const innerCurb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, segL), hazardMat);
        innerCurb.position.set(side * (SERVICE_ROAD_INNER_X - 0.15), 0.14, (z0 + z1) * 0.5);
        flyGroup.add(innerCurb);
      });

      // Crisp yellow dashed lane divider down the center of EACH wide 12.8m service road
      const sDashGeo = new THREE.PlaneGeometry(0.24, 3.6);
      const sDashMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const sEdgeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
      for (let z = FLYOVER_BOULEVARD_Z_MIN + 4; z <= FLYOVER_BOULEVARD_Z_MAX - 4; z += 8) {
        if (Math.abs(z - 60) < 8 || Math.abs(z - 120) < 8 || Math.abs(z - 180) < 8) continue;
        const dLine = new THREE.Mesh(sDashGeo, sDashMat);
        dLine.rotation.x = -Math.PI / 2;
        dLine.position.set(cx, 0.04, z);
        flyGroup.add(dLine);
      }
      // Solid white outer & inner shoulder lines on service road
      [side * (SERVICE_ROAD_INNER_X + 0.55), side * (SERVICE_ROAD_OUTER_X - 0.55)].forEach((lx) => {
        const eLine = new THREE.Mesh(new THREE.PlaneGeometry(0.18, serviceLen - 4), sEdgeMat);
        eLine.rotation.x = -Math.PI / 2;
        eLine.position.set(lx, 0.039, serviceMidZ);
        flyGroup.add(eLine);
      });
    });

    // 8b. Exact 200m Elevated Bridge Deck Ribbon (Z ∈ [20..220], 100 smooth segments)
    const segCount = 100;
    const totalLen = FLYOVER_Z_END - FLYOVER_Z_START;
    const dz = totalLen / segCount;
    const hw = FLYOVER_DECK_HALF_W;

    const deckPositions: number[] = [];
    const deckUvs: number[] = [];
    const deckIndices: number[] = [];
    const soffitPositions: number[] = [];
    const soffitIndices: number[] = [];

    for (let i = 0; i <= segCount; i++) {
      const z = FLYOVER_Z_START + i * dz;
      const yTop = getFlyoverDeckY(z);
      const yBot = Math.max(0.0, yTop - FLYOVER_SLAB_THICKNESS);
      const v = (i / segCount) * 14;
      deckPositions.push(-hw, yTop, z, hw, yTop, z);
      deckUvs.push(0, v, 1, v);

      soffitPositions.push(-hw - 0.25, yBot, z, hw + 0.25, yBot, z);
      if (i < segCount) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        // Top faces (+Y normal)
        deckIndices.push(a, c, b, b, c, d);
        // Bottom soffit faces (-Y normal)
        soffitIndices.push(a, b, c, b, d, c);
      }
    }

    const deckGeo = new THREE.BufferGeometry();
    deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPositions, 3));
    deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(deckUvs, 2));
    deckGeo.setIndex(deckIndices);
    deckGeo.computeVertexNormals();

    const deckAsphalt = textures.asphaltMap.clone();
    deckAsphalt.needsUpdate = true;
    deckAsphalt.wrapS = THREE.RepeatWrapping;
    deckAsphalt.wrapT = THREE.RepeatWrapping;
    deckAsphalt.anisotropy = maxAnisotropy;
    const deckMat = new THREE.MeshStandardMaterial({
      map: deckAsphalt,
      roughness: 0.85,
      metalness: 0.04,
    });
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.receiveShadow = true;
    deckMesh.castShadow = false;
    flyGroup.add(deckMesh);
    flyoverObjects.push(deckMesh);

    const soffitGeo = new THREE.BufferGeometry();
    soffitGeo.setAttribute('position', new THREE.Float32BufferAttribute(soffitPositions, 3));
    soffitGeo.setIndex(soffitIndices);
    soffitGeo.computeVertexNormals();
    const soffitMesh = new THREE.Mesh(soffitGeo, concreteDarkMat);
    flyGroup.add(soffitMesh);

    // 8c. Side Fascia Beams, Solid Ramp Retaining Walls & Concrete Jersey Parapets
    const makeWallStrip = (
      side: -1 | 1,
      zStart: number,
      zEnd: number,
      steps: number,
      yBottomFn: (z: number) => number,
      yTopFn: (z: number) => number,
      xOffset: number,
      thickness: number,
      mat: THREE.Material,
    ) => {
      const pos: number[] = [];
      const idx: number[] = [];
      const xIn = side * (xOffset - thickness * 0.5);
      const xOut = side * (xOffset + thickness * 0.5);
      for (let i = 0; i <= steps; i++) {
        const z = zStart + ((zEnd - zStart) * i) / steps;
        const yb = yBottomFn(z);
        const yt = yTopFn(z);
        pos.push(
          xOut, yb, z, xOut, yt, z, // outer face
          xIn, yb, z, xIn, yt, z,   // inner face
        );
        if (i < steps) {
          const k = i * 4;
          const kn = k + 4;
          if (side === 1) {
            idx.push(k, k + 1, kn, kn, k + 1, kn + 1); // outer (+X)
            idx.push(k + 2, kn + 2, k + 3, kn + 2, kn + 3, k + 3); // inner (-X)
            idx.push(k + 1, k + 3, kn + 1, kn + 1, k + 3, kn + 3); // top (+Y)
          } else {
            idx.push(k, kn, k + 1, kn, kn + 1, k + 1); // outer (-X)
            idx.push(k + 2, k + 3, kn + 2, kn + 2, k + 3, kn + 3); // inner (+X)
            idx.push(k + 1, kn + 1, k + 3, kn + 1, kn + 3, kn + 3); // top (+Y)
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, mat);
      mesh.receiveShadow = true;
      flyGroup.add(mesh);
    };

    ([-1, 1] as const).forEach((side) => {
      // Concrete deck fascia girder running entire 200m
      makeWallStrip(
        side,
        FLYOVER_Z_START,
        FLYOVER_Z_END,
        segCount,
        (z) => Math.max(0, getFlyoverDeckY(z) - FLYOVER_SLAB_THICKNESS),
        (z) => getFlyoverDeckY(z) + 0.08,
        hw + 0.25,
        0.52,
        concreteMat,
      );
      // Continuous 1.05m Concrete Jersey Parapet Guardrail along ENTIRE 200m flyover!
      makeWallStrip(
        side,
        FLYOVER_Z_START,
        FLYOVER_Z_END,
        segCount,
        (z) => getFlyoverDeckY(z) + 0.04,
        (z) => getFlyoverDeckY(z) + 1.08,
        hw + 0.16,
        0.48,
        parapetMat,
      );
      // Top steel handrail pipe running along parapet
      makeWallStrip(
        side,
        FLYOVER_Z_START,
        FLYOVER_Z_END,
        50,
        (z) => getFlyoverDeckY(z) + 1.24,
        (z) => getFlyoverDeckY(z) + 1.36,
        hw + 0.16,
        0.14,
        railMetalMat,
      );
      // Solid Concrete Embankment Retaining Walls on South & North Ramps (y=0 up to deck!)
      makeWallStrip(
        side,
        FLYOVER_Z_START,
        FLYOVER_Z_RAMP_SOUTH_END,
        24,
        () => 0,
        (z) => getFlyoverDeckY(z),
        hw + 0.26,
        0.54,
        concreteMat,
      );
      makeWallStrip(
        side,
        FLYOVER_Z_RAMP_NORTH_START,
        FLYOVER_Z_END,
        24,
        () => 0,
        (z) => getFlyoverDeckY(z),
        hw + 0.26,
        0.54,
        concreteMat,
      );
    });

    // End abutment walls sealing the ramp embankments at Z=54 and Z=186 cleanly above ground
    [FLYOVER_Z_RAMP_SOUTH_END, FLYOVER_Z_RAMP_NORTH_START].forEach((az) => {
      const ab = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 1.0, FLYOVER_MAX_Y - 0.5, 0.9), concreteDarkMat);
      ab.position.set(0, (FLYOVER_MAX_Y - 0.5) * 0.5, az);
      flyGroup.add(ab);
    });

    // Amber hazard reflector beacons + raised bridge streetlamps along parapet every 12m
    const refGeo = new THREE.BoxGeometry(0.18, 0.18, 0.45);
    const refMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const bridgeLampPoleGeo = new THREE.CylinderGeometry(0.06, 0.08, 3.6, 6);
    for (let z = FLYOVER_Z_START + 4; z <= FLYOVER_Z_END - 4; z += 12) {
      const dy = getFlyoverDeckY(z);
      [-1, 1].forEach((side) => {
        const ref = new THREE.Mesh(refGeo, refMat);
        ref.position.set(side * (hw + 0.45), dy + 0.85, z);
        flyGroup.add(ref);
      });
      if ((z - FLYOVER_Z_START) % 24 === 4) {
        [-1, 1].forEach((side) => {
          const pole = new THREE.Mesh(bridgeLampPoleGeo, railMetalMat);
          pole.position.set(side * (hw + 0.2), dy + 2.8, z);
          const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 0.28), lampBulbMat);
          bulb.position.set(side * (hw - 0.3), dy + 4.6, z);
          flyGroup.add(pole, bulb);
        });
      }
    }

    // Crisp yellow center dashes & white edge lines hugging the exact 200m deck elevation
    const deckDashGeo = new THREE.PlaneGeometry(0.24, 3.2);
    const deckDashMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const deckEdgeMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    for (let z = FLYOVER_Z_START + 2.5; z <= FLYOVER_Z_END - 2.5; z += 6.8) {
      const slope = getFlyoverSlopeRad(z);
      const y = getFlyoverDeckY(z) + 0.05;
      const d = new THREE.Mesh(deckDashGeo, deckDashMat);
      d.position.set(0, y, z);
      d.rotation.x = -Math.PI / 2 - slope;
      flyGroup.add(d);

      [-hw + 0.6, hw - 0.6].forEach((ex) => {
        const e = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 6.4), deckEdgeMat);
        e.position.set(ex, y, z);
        e.rotation.x = -Math.PI / 2 - slope;
        flyGroup.add(e);
      });
    }

    // Flared Twin Concrete Viaduct Piers (skip Z=60, 120, 180 so ALL cross roads stay 100% open!)
    const pierZList = [76, 102, 138, 164];
    const pierShaftGeo = new THREE.CylinderGeometry(0.68, 0.78, FLYOVER_MAX_Y - FLYOVER_SLAB_THICKNESS, 10);
    const pierCapGeo = new THREE.BoxGeometry(hw * 2 + 1.1, 0.65, 1.5);
    pierZList.forEach((pz) => {
      const cap = new THREE.Mesh(pierCapGeo, concreteDarkMat);
      cap.position.set(0, FLYOVER_MAX_Y - FLYOVER_SLAB_THICKNESS - 0.32, pz);
      flyGroup.add(cap);
      [-3.8, 3.8].forEach((px) => {
        const shaft = new THREE.Mesh(pierShaftGeo, concreteMat);
        shaft.position.set(px, (FLYOVER_MAX_Y - FLYOVER_SLAB_THICKNESS) * 0.5, pz);
        shaft.receiveShadow = true;
        flyGroup.add(shaft);
        colliders.push({
          minX: px - 0.9,
          maxX: px + 0.9,
          minZ: pz - 0.9,
          maxZ: pz + 0.9,
          maxY: FLYOVER_MAX_Y - FLYOVER_SLAB_THICKNESS,
        });
      });
    });

    // Note: Solid retaining-wall colliders for South & North ramp embankments!
    // Ground-level drivers on the flanking service roads CANNOT drive into or climb the ramps!
    // (When player is ON the flyover, engine.ts uses deck guardrail bounds instead.)
    // Concrete abutment boxes are handled separately inside engine.ts via wall constants
    // so they block ground vehicles at X=±5.95 without blocking vehicles climbing ON the deck!

    // High-visibility ramp-mouth yellow chevron curbs marking exact entry to the flyover
    [FLYOVER_Z_START, FLYOVER_Z_END].forEach((mz) => {
      [-hw - 0.15, hw + 0.15].forEach((bx) => {
        const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.35, 1.1), hazardMat);
        bollard.position.set(bx, 0.68, mz);
        flyGroup.add(bollard);
      });
    });

    // Black-and-white striped median curbs matching Kofar Nassarawa / Kofar Ruwa / Airport photos
    const bwBlack = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.86 });
    const bwWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78 });
    const bwGeo = new THREE.BoxGeometry(0.42, 0.26, 1.8);
    [-1, 1].forEach((side) => {
      for (let cz = -38; cz <= 14; cz += 2.0) {
        if (Math.abs(cz + 24) < 3.6) continue;
        const stripe = new THREE.Mesh(bwGeo, Math.round(cz / 2) % 2 === 0 ? bwBlack : bwWhite);
        stripe.position.set(side * 7.55, 0.13, cz);
        flyGroup.add(stripe);
      }
    });

    // Iconic Hotoro / NNPC "I ❤ KANO" Brick-Clad Clock Tower Gate placed cleanly NORTH of the flyover exit (Z=252)
    // so its blue truss & brick towers never slice behind the Kofar Nassarawa red portal arch pillars!
    const clockGate = buildKanoClockTowerGate();
    clockGate.position.set(0, 0, 252);
    flyGroup.add(clockGate);

    // Kofar Nassarawa Iconic Red-and-White Overhead Portal Arch (matching uploaded Kano flyover photo!)
    const portalMatWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
    const portalMatRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.62 });
    const makeKanoPortalArch = (az: number) => {
      const pg = new THREE.Group();
      const dy = getFlyoverDeckY(az);
      // Flanking red pillars seated cleanly on parapets
      [-hw - 0.18, hw + 0.18].forEach((px) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.2, 1.6), portalMatRed);
        pillar.position.set(px, dy + 3.1, az);
        pg.add(pillar);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.5, 1.9), portalMatWhite);
        cap.position.set(px, dy + 6.45, az);
        pg.add(cap);
      });
      // Elevated white cross-beam clearly above buses/tankers (6.1m deck clearance!)
      const beam = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 2.2, 1.45, 1.25), portalMatWhite);
      beam.position.set(0, dy + 6.25, az);
      pg.add(beam);
      const redTrim = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 2.3, 0.28, 1.32), portalMatRed);
      redTrim.position.set(0, dy + 7.02, az);
      pg.add(redTrim);
      // Crisp high-res POT arch label canvas with trilinear mipmaps + anisotropy
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 256;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, 1024, 256);
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(0, 0, 1024, 26);
        ctx.fillRect(0, 230, 1024, 26);
        ctx.font = '900 66px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('KOFAR NASSARAWA FLYOVER', 512, 128, 960);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = Math.min(16, Math.max(1, maxAnisotropy));
      tex.needsUpdate = true;
      const signMat = new THREE.MeshBasicMaterial({
        map: tex,
        side: THREE.FrontSide,
        toneMapped: false,
        fog: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const front = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 1.32), signMat);
      front.position.set(0, dy + 6.25, az - 0.68);
      front.rotation.y = Math.PI;
      const back = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 1.32), signMat);
      back.position.set(0, dy + 6.25, az + 0.68);
      pg.add(front, back);
      flyGroup.add(pg);
    };
    makeKanoPortalArch(58);
    makeKanoPortalArch(182);

    // Warm sodium underpass light strips underneath Zoo Road viaduct (matching uploaded night flyover photos!)
    const sodiumMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    [82, 110, 146, 174].forEach((sz) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.14, 0.65), sodiumMat);
      strip.position.set(0, FLYOVER_MAX_Y - FLYOVER_SLAB_THICKNESS - 0.08, sz);
      flyGroup.add(strip);
    });

    // Iconic Red-and-White Hausa knot-patterned Kano Pedestrian Footbridge (full 6.9m headroom!)
    const footbridge = buildKanoFootbridge();
    footbridge.position.set(0, 0, -86);
    flyGroup.add(footbridge);

    // FLYOVER #2 (EAST — Sabon Gari / Bompai Urban Overpass): User's real `kano_urban_flyover.glb` spanning East-West!
    const eastOverpassZ = 90;
    const eastOverpassX = 120;
    placeGlb('flyover', eastOverpassX, eastOverpassZ, Math.PI / 2, 5.4, 0.56, false, false);
    // Ground-clearance flanking concrete piers for East Overpass (off the active asphalt lane!)
    [-8.8, 8.8].forEach((px) => {
      [-34, 0, 34].forEach((dz) => {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 5.6, 8), concreteMat);
        pier.position.set(eastOverpassX + px, 2.8, eastOverpassZ + dz);
        flyGroup.add(pier);
        colliders.push({
          minX: eastOverpassX + px - 0.85,
          maxX: eastOverpassX + px + 0.85,
          minZ: eastOverpassZ + dz - 0.85,
          maxZ: eastOverpassZ + dz + 0.85,
          maxY: 5.5,
        });
      });
    });

    // FLYOVER #3 (WEST — Dala / Kofar Ruwa Night-Lit Twin-Arch Underpass Overpass)
    const westX = -120;
    const westMidZ = 30;
    const westLen = 116;
    const westDeckY = 6.2;
    const westDeckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78, metalness: 0.25 });
    const westSteelMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.42, metalness: 0.65 });
    const westAmberMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

    // Overhead bridge box deck spanning East-West over West Avenue (clear 5.7m headroom!)
    const westDeck = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.85, westLen), westDeckMat);
    westDeck.position.set(westX, westDeckY, westMidZ);
    flyGroup.add(westDeck);

    // Side emerald steel parapets + continuous warm sodium night lighting ribbons
    [-5.15, 5.15].forEach((ox) => {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, westLen), westSteelMat);
      parapet.position.set(westX + ox, westDeckY + 0.9, westMidZ);
      flyGroup.add(parapet);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, westLen - 6), westAmberMat);
      glow.position.set(westX + ox, westDeckY - 0.35, westMidZ);
      flyGroup.add(glow);
    });

    // Twin overhead steel arches + cross-ties giving West Flyover a completely distinct silhouette!
    [-16, 76].forEach((az) => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.36, 8, 24, Math.PI), westSteelMat);
      arch.position.set(westX, westDeckY + 0.4, az);
      flyGroup.add(arch);
    });

    // Warm sodium underpass ceiling lights + angled concrete piers off the road edges
    for (let lz = -16; lz <= 76; lz += 18) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 0.55), sodiumMat);
      lamp.position.set(westX, westDeckY - 0.46, lz);
      flyGroup.add(lamp);
      if (Math.abs(lz - 0) > 10 && Math.abs(lz - 60) > 10) {
        [-8.4, 8.4].forEach((px) => {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(1.15, westDeckY - 0.4, 1.25), concreteDarkMat);
          pier.position.set(westX + px, (westDeckY - 0.4) * 0.5, lz);
          flyGroup.add(pier);
          colliders.push({
            minX: westX + px - 0.72,
            maxX: westX + px + 0.72,
            minZ: lz - 0.78,
            maxZ: lz + 0.78,
            maxY: westDeckY - 0.4,
          });
        });
      }
    }

    // Elevated overhead crossing bridge banner naming the Kofar Ruwa Night Underpass
    const wc = document.createElement('canvas');
    wc.width = 512;
    wc.height = 80;
    const wctx = wc.getContext('2d');
    if (wctx) {
      wctx.fillStyle = '#064e3b';
      wctx.fillRect(0, 0, 512, 80);
      wctx.strokeStyle = '#fde047';
      wctx.lineWidth = 5;
      wctx.strokeRect(3, 3, 506, 74);
      wctx.fillStyle = '#fef08a';
      wctx.font = '800 30px system-ui, -apple-system, sans-serif';
      wctx.textAlign = 'center';
      wctx.textBaseline = 'middle';
      wctx.fillText('KOFAR RUWA NIGHT UNDERPASS', 256, 42);
    }
    const wTex = new THREE.CanvasTexture(wc);
    wTex.colorSpace = THREE.SRGBColorSpace;
    const wSignMat = new THREE.MeshBasicMaterial({ map: wTex, side: THREE.DoubleSide });
    [-26, 86].forEach((sz) => {
      const ws = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 1.3), wSignMat);
      ws.position.set(westX, westDeckY + 1.0, sz);
      flyGroup.add(ws);
    });

    group.add(flyGroup);
  }

  // 8b. Vibrant Nigerian Overhead Market & Cultural Banners across key avenues
  const makeOverheadBanner = (text: string, sub: string, bgHex: string, accentHex: string, x: number, z: number, rotY: number) => {
    const bGroup = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.5, metalness: 0.7 });
    const pGeo = new THREE.CylinderGeometry(0.14, 0.18, 6.8, 6);
    const leftP = new THREE.Mesh(pGeo, poleMat);
    leftP.position.set(-7.6, 3.4, 0);
    const rightP = new THREE.Mesh(pGeo, poleMat);
    rightP.position.set(7.6, 3.4, 0);
    bGroup.add(leftP, rightP);

    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, 1024, 256);
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, 0, 1024, 24);
      ctx.fillRect(0, 232, 1024, 24);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 78px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 512, 104, 960);
      ctx.fillStyle = accentHex;
      ctx.font = '800 46px system-ui, -apple-system, sans-serif';
      ctx.fillText(sub, 512, 184, 960);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.min(16, Math.max(1, maxAnisotropy));
    tex.needsUpdate = true;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(15.6, 2.5, 0.25),
      new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false }),
    );
    board.position.set(0, 6.45, 0);
    bGroup.add(board);
    bGroup.position.set(x, 0, z);
    bGroup.rotation.y = rotY;
    group.add(bGroup);
  };
  makeOverheadBanner('KANO RUN · BARKA DA ZUWA', 'BY HASSAN ZAKARIYA · RUFFNECK ENTERTAINMENT', '#064e3b', '#facc15', 0, -2, 0);
  // Flyover approaches are marked cleanly by the red-and-white KOFAR NASSARAWA FLYOVER portal arches (Z=58, Z=182)
  // without low brown banners blocking the ramp or title-screen sky!
  makeOverheadBanner('SABON GARI · NNỌỌ', 'RUFFNECK-ENTERTAINMENT.VERCEL.APP', '#0c4a6e', '#38bdf8', 120, -24, 0);
  makeOverheadBanner('KURMI MARKET · KASUWA', 'SLOW DOWN · PICK UP PASSENGERS', '#78350f', '#f59e0b', -120, -24, 0);
  makeOverheadBanner('KANO · ANCIENT CITY', 'MODERN VISION · CENTER OF COMMERCE', '#14532d', '#facc15', 0, -180, 0);

  // 8c. Remodeled Kofar Dan Agundi Gate (Est. 1499 · Rebuilt 2026) spanning main boulevard at Z = -144
  const danAgundiGate = buildKofarDanAgundiGate();
  danAgundiGate.position.set(0, 0, -144);
  group.add(danAgundiGate);
  colliders.push({ minX: -15.5, maxX: -7.1, minZ: -146.2, maxZ: -141.8 });
  colliders.push({ minX: 7.1, maxX: 15.5, minZ: -146.2, maxZ: -141.8 });

  // 8d. GPU-Instanced Market Crowds, Colorful Umbrellas & Grain Sacks across ALL Top 10 Kano Markets
  // Ultra-lightweight: only 5 GPU draw calls total for ~560 bustling market details!
  {
    const shopperBodyGeo = new THREE.CylinderGeometry(0.19, 0.25, 1.18, 6);
    const shopperHeadGeo = new THREE.SphereGeometry(0.18, 6, 5);
    const umbCanopyGeo = new THREE.ConeGeometry(1.55, 0.55, 7);
    const umbPoleGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.35, 5);
    const sackGeo = new THREE.BoxGeometry(0.86, 0.62, 0.64);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68, side: THREE.DoubleSide });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 });
    const sackMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94 });

    const outfitPalette = [0xe11d48, 0x0284c7, 0xf59e0b, 0x16a34a, 0x7c3aed, 0xf8fafc, 0x0f766e, 0xea580c, 0xec4899, 0x1d4ed8];
    const headPalette = [0x4a2f1d, 0xf8fafc, 0x0f172a, 0xb91c1c, 0x0284c7, 0xfacc15, 0x15803d, 0x7c2d12];
    const umbrellaPalette = [0xdc2626, 0xfacc15, 0x0284c7, 0x16a34a, 0xf97316, 0xdb2777, 0x7c3aed];
    const sackPalette = [0xd6b888, 0xf1f5f9, 0xb91c1c, 0xeab308, 0xc29b61, 0xd4d4d8];

    const shopperTransforms: Array<{ x: number; z: number; rotY: number; scaleY: number; bodyCol: number; headCol: number }> = [];
    const umbTransforms: Array<{ x: number; z: number; col: number }> = [];
    const sackTransforms: Array<{ x: number; z: number; y: number; rotY: number; col: number }> = [];

    const isSafeSidewalk = (px: number, pz: number): boolean => {
      if (Math.abs(px) < 21 && pz > 10 && pz < 230) return false;
      if (px > -54 && px < -6 && pz > -96 && pz < -84) return false;
      return !ROAD_CENTERS.some((rc) => Math.abs(px - rc) < 7.8 || Math.abs(pz - rc) < 7.8);
    };

    const corners = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];

    KANO_TOP_MARKETS.forEach((m) => {
      corners.forEach(([sx, sz]) => {
        // Place colorful umbrellas neatly near each market corner curb
        const ux = m.x + sx * (8.6 + rand() * 1.4);
        const uz = m.z + sz * (8.6 + rand() * 1.4);
        if (isSafeSidewalk(ux, uz)) {
          umbTransforms.push({ x: ux, z: uz, col: umbrellaPalette[Math.floor(rand() * umbrellaPalette.length)] });
        }
        // Extra umbrellas along the main market edge for dense street life
        const ux2 = m.x + sx * (13.0 + rand() * 2.2);
        const uz2 = m.z + sz * (8.4 + rand() * 1.0);
        if (isSafeSidewalk(ux2, uz2) && umbTransforms.length < 70) {
          umbTransforms.push({ x: ux2, z: uz2, col: umbrellaPalette[Math.floor(rand() * umbrellaPalette.length)] });
        }

        // Crowded market shoppers along sidewalks
        const count = m.id === 'dawanau' || m.id === 'kurmi' || m.id === 'sabon-gari' || m.id === 'kantin-kwari' ? 5 : 4;
        for (let i = 0; i < count; i++) {
          const px = m.x + sx * (8.0 + rand() * 6.5);
          const pz = m.z + sz * (8.0 + rand() * 6.5);
          if (!isSafeSidewalk(px, pz)) continue;
          shopperTransforms.push({
            x: px,
            z: pz,
            rotY: rand() * Math.PI * 2,
            scaleY: 0.92 + rand() * 0.16,
            bodyCol: outfitPalette[Math.floor(rand() * outfitPalette.length)],
            headCol: headPalette[Math.floor(rand() * headPalette.length)],
          });
        }

        // Stacked grain & produce sacks (heavier stacks at Dawanau & Yankaba!)
        const sackStacks = m.id === 'dawanau' || m.id === 'yankaba' ? 3 : 1;
        for (let s = 0; s < sackStacks; s++) {
          const kx = m.x + sx * (9.2 + rand() * 4.2);
          const kz = m.z + sz * (9.2 + rand() * 4.2);
          if (!isSafeSidewalk(kx, kz)) continue;
          sackTransforms.push({
            x: kx,
            z: kz,
            y: 0.47,
            rotY: rand() * Math.PI,
            col: sackPalette[Math.floor(rand() * sackPalette.length)],
          });
          if (m.id === 'dawanau' || m.id === 'yankaba') {
            sackTransforms.push({
              x: kx + (rand() - 0.5) * 0.25,
              z: kz + (rand() - 0.5) * 0.25,
              y: 1.07,
              rotY: rand() * Math.PI,
              col: sackPalette[Math.floor(rand() * sackPalette.length)],
            });
          }
        }
      });
    });

    const tmpMat = new THREE.Matrix4();
    const tmpQuat = new THREE.Quaternion();
    const tmpPos = new THREE.Vector3();
    const tmpScale = new THREE.Vector3();
    const tmpCol = new THREE.Color();
    const upAxis = new THREE.Vector3(0, 1, 0);

    // Real GLB market stall & character clusters around ALL Top 10 Kano Markets!
    KANO_TOP_MARKETS.forEach((m, mi) => {
      const stallSlots = [
        [m.x - 10.5, m.z - 10.2, 0],
        [m.x + 10.5, m.z - 10.2, Math.PI],
        [m.x - 10.5, m.z + 10.2, 0],
      ];
      stallSlots.forEach(([sx, sz, rot], si) => {
        if (isSafeSidewalk(sx, sz) && !(m.id === 'kurmi')) {
          const stKey = marketKeys[(mi + si) % marketKeys.length];
          placeGlb(stKey, sx, sz, rot, 0.18, 0.96, true, false);
        }
      });
      // Real GLB shoppers & traders standing neatly at each market curb
      const traderSpots = [
        [m.x - 8.8, m.z + 8.8],
        [m.x + 8.8, m.z - 8.8],
        [m.x + 9.4, m.z + 8.8],
      ];
      traderSpots.forEach(([tx, tz], ti) => {
        if (isSafeSidewalk(tx, tz)) {
          const cKey = realCharKeys[(mi * 2 + ti) % realCharKeys.length];
          placeGlb(cKey, tx, tz, rand() * Math.PI * 2, 0.18, 1.0, false, false);
        }
      });
    });

    // Silence unused-var lint for shopperTransforms kept minimal for future instanced density
    void shopperTransforms;
    void bodyMat;
    void headMat;
    void shopperBodyGeo;
    void shopperHeadGeo;

    if (umbTransforms.length > 0) {
      const canopiesInst = new THREE.InstancedMesh(umbCanopyGeo, canopyMat, umbTransforms.length);
      const polesInst = new THREE.InstancedMesh(umbPoleGeo, poleMat, umbTransforms.length);
      tmpQuat.identity();
      tmpScale.set(1, 1, 1);
      umbTransforms.forEach((u, i) => {
        tmpPos.set(u.x, 0.16 + 2.42, u.z);
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
        canopiesInst.setMatrixAt(i, tmpMat);
        tmpCol.setHex(u.col);
        canopiesInst.setColorAt(i, tmpCol);

        tmpPos.set(u.x, 0.16 + 1.175, u.z);
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
        polesInst.setMatrixAt(i, tmpMat);
      });
      canopiesInst.instanceMatrix.needsUpdate = true;
      polesInst.instanceMatrix.needsUpdate = true;
      if (canopiesInst.instanceColor) canopiesInst.instanceColor.needsUpdate = true;
      canopiesInst.computeBoundingSphere();
      polesInst.computeBoundingSphere();
      group.add(canopiesInst, polesInst);
    }

    if (sackTransforms.length > 0) {
      const sacksInst = new THREE.InstancedMesh(sackGeo, sackMat, sackTransforms.length);
      tmpScale.set(1, 1, 1);
      sackTransforms.forEach((s, i) => {
        tmpQuat.setFromAxisAngle(upAxis, s.rotY);
        tmpPos.set(s.x, s.y, s.z);
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
        sacksInst.setMatrixAt(i, tmpMat);
        tmpCol.setHex(s.col);
        sacksInst.setColorAt(i, tmpCol);
      });
      sacksInst.instanceMatrix.needsUpdate = true;
      if (sacksInst.instanceColor) sacksInst.instanceColor.needsUpdate = true;
      sacksInst.computeBoundingSphere();
      group.add(sacksInst);
    }
  }

  // 9. REAL Working Dual-Axis 3D Traffic Light Stop Signals at Central Kano Intersections
  const signalMats: SignalMaterials = {
    nsRed: new THREE.MeshBasicMaterial({ color: 0x3b0d0d }),
    nsAmber: new THREE.MeshBasicMaterial({ color: 0x3b2806 }),
    nsGreen: new THREE.MeshBasicMaterial({ color: 0x22c55e }),
    ewRed: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    ewAmber: new THREE.MeshBasicMaterial({ color: 0x3b2806 }),
    ewGreen: new THREE.MeshBasicMaterial({ color: 0x0b3b20 }),
  };

  const signalIntersections: Array<{ x: number; z: number }> = [
    { x: -120, z: -60 },
    { x: -60, z: -60 },
    { x: 0, z: -60 },
    { x: 60, z: -60 },
    { x: 120, z: -60 },
    { x: -60, z: 0 },
    { x: 0, z: 0 },
    { x: 60, z: 0 },
    { x: -60, z: 60 },
    { x: 0, z: 60 },
    { x: 60, z: 60 },
    { x: 0, z: 180 },
  ];

  const sigPoleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 });
  const sigBoxMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const sigPoleGeo = new THREE.CylinderGeometry(0.11, 0.14, 5.4, 6);
  const sigArmGeo = new THREE.BoxGeometry(2.8, 0.16, 0.16);
  const sigHeadGeo = new THREE.BoxGeometry(0.46, 1.25, 0.36);
  const sigLampGeo = new THREE.CircleGeometry(0.145, 10);

  const buildSignalPole = (px: number, pz: number, rotY: number, axis: 'ns' | 'ew') => {
    const sg = new THREE.Group();
    const pole = new THREE.Mesh(sigPoleGeo, sigPoleMat);
    pole.position.y = 2.7;
    const arm = new THREE.Mesh(sigArmGeo, sigPoleMat);
    arm.position.set(1.25, 5.15, 0);
    const box = new THREE.Mesh(sigHeadGeo, sigBoxMat);
    box.position.set(2.35, 4.95, 0);
    sg.add(pole, arm, box);

    const redMat = axis === 'ns' ? signalMats.nsRed : signalMats.ewRed;
    const ambMat = axis === 'ns' ? signalMats.nsAmber : signalMats.ewAmber;
    const grnMat = axis === 'ns' ? signalMats.nsGreen : signalMats.ewGreen;

    [0.36, 0, -0.36].forEach((ly, idx) => {
      const m = idx === 0 ? redMat : idx === 1 ? ambMat : grnMat;
      const front = new THREE.Mesh(sigLampGeo, m);
      front.position.set(2.35, 4.95 + ly, 0.19);
      const back = new THREE.Mesh(sigLampGeo, m);
      back.position.set(2.35, 4.95 + ly, -0.19);
      back.rotation.y = Math.PI;
      sg.add(front, back);
    });

    sg.position.set(px, 0.02, pz);
    sg.rotation.y = rotY;
    group.add(sg);
  };

  signalIntersections.forEach(({ x, z }) => {
    const xOff = x === 0 && z >= FLYOVER_BOULEVARD_Z_MIN && z <= FLYOVER_BOULEVARD_Z_MAX ? 19.6 : 7.8;
    // NS mast on SW corner facing North/South drivers; EW mast on SE corner facing East/West drivers
    buildSignalPole(x - xOff, z + 7.8, 0, 'ns');
    buildSignalPole(x + xOff, z - 7.8, Math.PI, 'ns');
    buildSignalPole(x + xOff, z + 7.8, Math.PI / 2, 'ew');
    buildSignalPole(x - xOff, z - 7.8, -Math.PI / 2, 'ew');
    // Solid colliders for all 4 corner traffic light poles
    addPoleCollider(x - xOff, z + 7.8, 0.42);
    addPoleCollider(x + xOff, z - 7.8, 0.42);
    addPoleCollider(x + xOff, z + 7.8, 0.42);
    addPoleCollider(x - xOff, z - 7.8, 0.42);
  });

  [
    [-16, -34], [-14.2, -34], [14.2, -34],
  ].forEach(([cx, cz]) => {
    placeGlb('cone', cx, cz, 0, 0.02, 1.0);
  });

  // 10. RuffNeck Entertainment Compressed-WebP Billboards, Roadside Signs, Facade & Terminal Signboards (20 unique campaigns)
  mountRuffNeckBillboardsAndSigns(group, addPoleCollider, maxAnisotropy);

  // 10b. Kano Building, Top 10 Market & Landmark Title Signboards
  mountKanoBuildingTitles(group, maxAnisotropy);

  // Reusable high-contrast overhead signboard builder (sharp at distance in sunlit or dusk fog)
  const makeStopSign = (
    title: string,
    subtitle: string,
    bgHex: string,
    borderHex: string,
    accentHex: string,
  ): THREE.MeshBasicMaterial => {
    const sc = document.createElement('canvas');
    sc.width = 512;
    sc.height = 128;
    const ctx = sc.getContext('2d');
    if (ctx) {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = borderHex;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 502, 118);
      ctx.fillStyle = accentHex;
      ctx.font = '900 34px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, 256, 46, 470);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 26px system-ui, -apple-system, sans-serif';
      ctx.fillText(subtitle, 256, 90, 470);
    }
    const tex = new THREE.CanvasTexture(sc);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.min(16, Math.max(1, maxAnisotropy));
    tex.needsUpdate = true;
    return new THREE.MeshBasicMaterial({
      map: tex,
      side: THREE.DoubleSide,
      toneMapped: false,
      fog: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  };

  // 11. Roadside Fuel Stations (6 unmistakable stations with canopy, pumps, tall pylon & Shell GLB) & Repair Garages
  FUEL_STATIONS.forEach((fs) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.6, 4.75, 28),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        toneMapped: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(fs.x, 0.06, fs.z);
    group.add(ring);

    // Tall glowing roadside station pylon (visible well above traffic)
    const stationGroup = new THREE.Group();
    stationGroup.position.set(fs.x, 0, fs.z - 5.2);
    const pylonPole = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 7.2, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 }),
    );
    pylonPole.position.set(-4.1, 3.6, 0);
    const pylonHead = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 1.55, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.4, metalness: 0.3 }),
    );
    pylonHead.position.set(-4.1, 7.35, 0);
    const pylonSignMat = makeStopSign(
      'FUEL STATION',
      'PETROL · CNG · GAS',
      '#78350f',
      '#fbbf24',
      '#fde047',
    );
    const pylonFace = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.05), pylonSignMat);
    pylonFace.position.set(-4.1, 7.35, 0.18);
    const pylonBack = pylonFace.clone();
    pylonBack.position.z = -0.18;
    pylonBack.rotation.y = Math.PI;
    stationGroup.add(pylonPole, pylonHead, pylonFace, pylonBack);

    // Compact lit pump island canopy behind the open drive-in ring
    const canopyRoof = new THREE.Mesh(
      new THREE.BoxGeometry(6.6, 0.48, 3.2),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.25 }),
    );
    canopyRoof.position.set(0.4, 3.9, 0);
    const canopyTrim = new THREE.Mesh(
      new THREE.BoxGeometry(6.72, 0.18, 3.32),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false }),
    );
    canopyTrim.position.set(0.4, 3.66, 0);
    const colGeo = new THREE.CylinderGeometry(0.16, 0.18, 3.9, 8);
    const colMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const colL = new THREE.Mesh(colGeo, colMat);
    colL.position.set(-2.3, 1.95, 0);
    const colR = new THREE.Mesh(colGeo, colMat);
    colR.position.set(3.1, 1.95, 0);

    // Twin dispenser pumps + island curb
    const island = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.22, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 }),
    );
    island.position.set(0.4, 0.11, 0);
    const pumpMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.2 });
    const pumpScreenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    [-0.9, 1.7].forEach((px) => {
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.58, 0.56), pumpMat);
      pump.position.set(px, 1.0, 0);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.32), pumpScreenMat);
      scr.position.set(px, 1.38, 0.29);
      const scrB = scr.clone();
      scrB.position.z = -0.29;
      scrB.rotation.y = Math.PI;
      stationGroup.add(pump, scr, scrB);
    });

    const fasciaMat = makeStopSign(
      fs.name.toUpperCase(),
      'DRIVE UP TO REFUEL',
      '#1e293b',
      '#f59e0b',
      '#fde047',
    );
    const fascia = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.05), fasciaMat);
    fascia.position.set(0.4, 4.75, 1.55);
    const fasciaB = fascia.clone();
    fasciaB.position.z = -1.55;
    fasciaB.rotation.y = Math.PI;
    stationGroup.add(canopyRoof, canopyTrim, colL, colR, island, fascia, fasciaB);
    group.add(stationGroup);

    addPoleCollider(fs.x - 4.1, fs.z - 5.2, 0.45);
    colliders.push({
      minX: fs.x - 2.3,
      maxX: fs.x + 3.1,
      minZ: fs.z - 6.0,
      maxZ: fs.z - 4.4,
    });

    // Keep real GLB canopy neatly tucked further back without overlapping the new pad
    placeGlb('fuel-station', fs.x + 9.5, fs.z - 6.5, 0, 0.05, 0.68, true);
    placeGlb('fuel-pump', fs.x + 5.2, fs.z - 5.2, 0, 0.05, 1.0, true);
    placeGlb('motorcycle-low-poly', fs.x - 6.2, fs.z - 4.4, Math.PI / 3, 0.05, 1.0, true);
  });

  // 11a. Interactive Real-Life Kano Street Stops (Eat, Shop, POS Cash-Out, Bank ATM)
  STREET_STOPS.forEach((ss) => {
    const colorHex = new THREE.Color(ss.accentHex).getHex();
    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.65, 24),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        toneMapped: false,
      }),
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(ss.x, 0.06, ss.z);
    group.add(padRing);

    const stopGroup = new THREE.Group();
    const backDist = 3.8;
    const bx = ss.x - Math.sin(ss.rotY) * backDist;
    const bz = ss.z - Math.cos(ss.rotY) * backDist;
    stopGroup.position.set(bx, 0, bz);
    stopGroup.rotation.y = ss.rotY;

    const kindLabel =
      ss.kind === 'food'
        ? `EAT · ${ss.name.toUpperCase()}`
        : ss.kind === 'shop'
          ? `SHOP · ${ss.name.toUpperCase()}`
          : ss.kind === 'pos'
            ? `POS · ${ss.name.toUpperCase()}`
            : `ATM · ${ss.name.toUpperCase()}`;
    const bgHex =
      ss.kind === 'food'
        ? '#431407'
        : ss.kind === 'shop'
          ? '#052e16'
          : ss.kind === 'pos'
            ? '#083344'
            : '#172554';
    const signMat = makeStopSign(kindLabel, ss.subtitle.toUpperCase(), bgHex, ss.accentHex, '#fef08a');
    const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.15), signMat);
    signBoard.position.set(0, 3.75, 0.55);
    const signBoardBack = signBoard.clone();
    signBoardBack.position.z = -0.55;
    signBoardBack.rotation.y = Math.PI;
    stopGroup.add(signBoard, signBoardBack);

    if (ss.kind === 'food') {
      const foodVisual = new THREE.Group();
      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 1.05, 1.1),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 }),
      );
      counter.position.set(0, 0.525, 0);
      const cloth = new THREE.Mesh(
        new THREE.BoxGeometry(3.48, 0.14, 1.18),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 }),
      );
      cloth.position.set(0, 1.06, 0);
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 0.18, 2.5),
        new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.65 }),
      );
      canopy.position.set(0, 2.85, 0.15);
      canopy.rotation.x = 0.08;
      const postGeo = new THREE.CylinderGeometry(0.08, 0.09, 2.9, 6);
      const postMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
      [-1.7, 1.7].forEach((px) => {
        const p = new THREE.Mesh(postGeo, postMat);
        p.position.set(px, 1.45, -0.5);
        foodVisual.add(p);
      });
      const lantern = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xfde047, toneMapped: false }),
      );
      lantern.position.set(0, 2.52, 0.65);
      foodVisual.add(counter, cloth, canopy, lantern);
      if (!placeGlb('roadside-food-stall', bx, bz, ss.rotY, 0.02, 1.0, true)) {
        stopGroup.add(foodVisual);
        const slot = deferredSlots[deferredSlots.length - 1];
        if (slot && slot.key === 'roadside-food-stall') slot.fallbackObj = foodVisual;
      }
      const pxPoster = bx + Math.cos(ss.rotY) * 2.9;
      const pzPoster = bz - Math.sin(ss.rotY) * 2.9;
      placeGlb('fast-food-poster', pxPoster, pzPoster, ss.rotY, 0.02, 0.9, true);
    } else if (ss.kind === 'shop') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 2.75, 1.8),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 }),
      );
      body.position.set(0, 1.375, -0.2);
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(4.1, 0.22, 1.4),
        new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.48 }),
      );
      awning.position.set(0, 2.65, 0.95);
      awning.rotation.x = 0.22;
      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.95, 0.72),
        new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.55 }),
      );
      counter.position.set(0, 0.475, 0.85);
      stopGroup.add(body, awning, counter);
      placeGlb('vespa-rider', bx + Math.cos(ss.rotY) * 3.2, bz - Math.sin(ss.rotY) * 3.2, ss.rotY + 0.5, 0.02, 1.0, false);
    } else if (ss.kind === 'pos') {
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 1.0, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x0891b2, roughness: 0.42 }),
      );
      desk.position.set(0, 0.5, 0);
      const posBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.14, 0.22),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, toneMapped: false }),
      );
      posBox.position.set(0.35, 1.07, 0.12);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.09, 3.1, 6),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.4 }),
      );
      pole.position.set(0, 1.55, -0.2);
      const umbrella = new THREE.Mesh(
        new THREE.ConeGeometry(2.15, 0.82, 8),
        new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.5 }),
      );
      umbrella.position.set(0, 2.95, -0.2);
      stopGroup.add(desk, posBox, pole, umbrella);
      placeGlb('motorcycle-low-poly', bx - Math.cos(ss.rotY) * 3.0, bz + Math.sin(ss.rotY) * 3.0, ss.rotY - 0.6, 0.02, 1.0, false);
    } else {
      // Bank ATM gallery booth (upgrades smoothly to real LifeStyle ATM GLB when hydrated)
      const atmFallback = new THREE.Group();
      const booth = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 2.95, 1.55),
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35, metalness: 0.4 }),
      );
      booth.position.set(0, 1.475, -0.15);
      const machine = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.85, 0.35),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.72 }),
      );
      machine.position.set(0, 1.25, 0.65);
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.76, 0.52),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false }),
      );
      screen.position.set(0, 1.62, 0.84);
      const headerGlow = new THREE.Mesh(
        new THREE.BoxGeometry(2.7, 0.24, 1.65),
        new THREE.MeshBasicMaterial({ color: 0x60a5fa, toneMapped: false }),
      );
      headerGlow.position.set(0, 2.98, -0.15);
      atmFallback.add(booth, machine, screen, headerGlow);
      if (!placeGlb('atm', bx, bz, ss.rotY, 0.02, 1.12, false)) {
        stopGroup.add(atmFallback);
        const slot = deferredSlots[deferredSlots.length - 1];
        if (slot && slot.key === 'atm') slot.fallbackObj = atmFallback;
      }
    }

    group.add(stopGroup);
    addPoleCollider(bx, bz, 1.1);
  });

  REPAIR_GARAGES.forEach((rg) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 4.4, 28),
      new THREE.MeshBasicMaterial({
        color: 0x0ea5e9,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
        polygonOffset: true,
        polygonOffsetFactor: -3,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(rg.x, 0.055, rg.z);
    group.add(ring);

    // Mount roadside Mai GYARA workshop bay cleanly behind the parking ring (off asphalt!)
    const bay = buildRepairWorkshopBay(rg.name.toUpperCase());
    bay.position.set(rg.x, 0.02, rg.z - 5.2);
    group.add(bay);
    // Solid collider for the workshop rear wall/pillars only (keeps parking pad 100% open!)
    colliders.push({
      minX: rg.x - 4.4,
      maxX: rg.x + 4.4,
      minZ: rg.z - 7.8,
      maxZ: rg.z - 4.0,
    });
    placeGlb('repair-kits', rg.x + 2.8, rg.z - 2.35, -Math.PI / 6, 0.06, 1.65, false);
    placeGlb('motorcycle-low-poly', rg.x - 5.2, rg.z - 3.4, Math.PI / 4, 0.04, 1.0, false);
  });

  // 11b. Visible Physical Entry / Exit Doorways & Signs for Home, Mosque, Church, Mall & Shops
  KANO_LIFE_PLACES.forEach((lp) => {
    const accentHex = new THREE.Color(lp.accentHex).getHex();
    const portal = new THREE.Group();
    portal.position.set(lp.x, 0, lp.z);

    // Glowing floor entry ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.85, 28),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        toneMapped: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.07;
    portal.add(ring);

    // Architectural Entry/Exit twin pillars + illuminated header beam
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.3 });
    const glowMat = new THREE.MeshBasicMaterial({ color: accentHex, toneMapped: false });
    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.1, 0.42), pillarMat);
    leftPillar.position.set(-2.35, 2.05, 0);
    const rightPillar = leftPillar.clone();
    rightPillar.position.x = 2.35;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.55, 0.55), glowMat);
    lintel.position.set(0, 4.15, 0);
    portal.add(leftPillar, rightPillar, lintel);

    // High-contrast double-sided ENTRY / EXIT signboard
    const bgHex =
      lp.kind === 'MOSQUE'
        ? '#052e16'
        : lp.kind === 'CHURCH'
          ? '#082f49'
          : lp.kind === 'HOME'
            ? '#2e1065'
            : '#431407';
    const signMat = makeStopSign(
      `ENTRY / EXIT · ${lp.kind}`,
      `${lp.name.toUpperCase()}`,
      bgHex,
      lp.accentHex,
      '#fef9c3',
    );
    const signFront = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.38), signMat);
    signFront.position.set(0, 4.95, 0.3);
    const signBack = signFront.clone();
    signBack.position.z = -0.3;
    signBack.rotation.y = Math.PI;
    portal.add(signFront, signBack);

    // Ensure physical building / storefront is visibly present right behind the Entry/Exit doorway
    if (lp.kind === 'SHOP') {
      const facadeMat = new THREE.MeshStandardMaterial({
        color: lp.id === 'sufi-mart' ? 0x0f766e : lp.id === 'sabon-gari-mall' ? 0x1d4ed8 : 0xb45309,
        roughness: 0.65,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(9.6, 5.2, 6.0), facadeMat);
      body.position.set(0, 2.6, -5.8);
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(10.0, 0.35, 2.4),
        new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.45 }),
      );
      awning.position.set(0, 3.3, -2.5);
      portal.add(body, awning);
      placeGlb(
        lp.id === 'sabon-gari-mall' ? 'mall' : 'kirana',
        lp.x,
        lp.z - 8.5,
        0,
        0.04,
        lp.id === 'sabon-gari-mall' ? 0.45 : 0.9,
        false,
      );
    } else if (lp.kind === 'HOME') {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(8.5, 4.0, 6.0),
        new THREE.MeshStandardMaterial({ color: 0xddd6fe, roughness: 0.8 }),
      );
      wall.position.set(0, 2.0, -5.4);
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(9.2, 0.45, 6.6),
        new THREE.MeshStandardMaterial({ color: 0x581c87, roughness: 0.55 }),
      );
      roof.position.set(0, 4.2, -5.4);
      portal.add(wall, roof);
    } else if (lp.kind === 'MOSQUE') {
      placeGlb('mosque', lp.x, lp.z - 12.0, 0, 0.04, 0.52, false);
    } else if (lp.kind === 'CHURCH') {
      const nave = new THREE.Mesh(
        new THREE.BoxGeometry(8.8, 6.2, 9.0),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 }),
      );
      nave.position.set(0, 3.1, -6.8);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.2, 0.25), glowMat);
      crossV.position.set(0, 7.2, -3.2);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.28, 0.25), glowMat);
      crossH.position.set(0, 7.55, -3.2);
      portal.add(nave, crossV, crossH);
    }

    group.add(portal);
  });

  // 11b. Official Keke NAPEP Queue Stops (roadside bays where multiple passengers line up per destination)
  KEKE_QUEUE_STOPS.forEach((qs) => {
    const padMatQ = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.1, 24), padMatQ);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(qs.x, 0.055, qs.z);
    group.add(ring);

    const sc = document.createElement('canvas');
    sc.width = 512;
    sc.height = 128;
    const sctx = sc.getContext('2d');
    if (sctx) {
      sctx.fillStyle = '#064e3b';
      sctx.fillRect(0, 0, 512, 128);
      sctx.strokeStyle = '#34d399';
      sctx.lineWidth = 8;
      sctx.strokeRect(4, 4, 504, 120);
      sctx.fillStyle = '#fef08a';
      sctx.font = '900 32px system-ui, -apple-system, sans-serif';
      sctx.textAlign = 'center';
      sctx.textBaseline = 'middle';
      sctx.fillText(`KEKE STOP · ${qs.name.toUpperCase()}`, 256, 42);
      sctx.fillStyle = '#f8fafc';
      sctx.font = '700 26px system-ui, -apple-system, sans-serif';
      sctx.fillText(`QUEUE TO: ${qs.destinationName.toUpperCase()} (₦${qs.farePerPax})`, 256, 90);
    }
    const sTex = new THREE.CanvasTexture(sc);
    sTex.colorSpace = THREE.SRGBColorSpace;
    sTex.wrapS = THREE.ClampToEdgeWrapping;
    sTex.wrapT = THREE.ClampToEdgeWrapping;
    sTex.generateMipmaps = true;
    sTex.minFilter = THREE.LinearMipmapLinearFilter;
    sTex.magFilter = THREE.LinearFilter;
    sTex.anisotropy = Math.min(16, Math.max(1, maxAnisotropy));
    sTex.needsUpdate = true;
    const poleMatQ = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.5, metalness: 0.6 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.8, 6), poleMatQ);
    post.position.set(qs.x, 1.9, qs.z - 2.6);
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 1.15),
      new THREE.MeshBasicMaterial({ map: sTex, side: THREE.DoubleSide, toneMapped: false, fog: false }),
    );
    board.position.set(qs.x, 3.65, qs.z - 2.6);
    board.rotation.y = qs.rotY;
    group.add(post, board);
    addPoleCollider(qs.x, qs.z - 2.6, 0.34);
    placeGlb('keke-stop', qs.x, qs.z - 4.8, qs.rotY, 0.04, 0.92, false);
  });

  // 12. Open Horizon — no hard perimeter wall! Traffic & player seamlessly loop through Kano's avenues.
  // Place scenic road arches / distant trees along ±390 avenues instead of dead-end barriers.
  const scenicOffset = WORLD_HALF_SIZE - 30;
  for (let p = -360; p <= 360; p += 120) {
    placeGlb('tree', p + 14, -scenicOffset - 10, rand() * Math.PI * 2, 0.0, 1.05);
    placeGlb('tree', p - 14, scenicOffset + 10, rand() * Math.PI * 2, 0.0, 1.05);
  }

  // 13. Three Iconic Landscaped Kano Roundabouts (circular asphalt plaza, red/white curb, grass island & monument)
  {
    const rbApronMat = new THREE.MeshStandardMaterial({
      color: 0x333942,
      roughness: 0.9,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const rbRingLineMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const rbGrassMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.88, metalness: 0.0 });
    const rbCurbRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 });
    const rbCurbWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.68 });
    const rbPlinthMat = new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.78 });
    const rbGoldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.78 });
    const rbApronGeo = new THREE.CircleGeometry(13.0, 32);
    const rbLaneGeo = new THREE.RingGeometry(8.1, 8.42, 32);
    const rbOuterWhiteGeo = new THREE.RingGeometry(12.45, 12.78, 32);
    const rbIslandGeo = new THREE.CylinderGeometry(4.05, 4.25, 0.42, 24);
    const rbCurbSegGeo = new THREE.BoxGeometry(1.12, 0.46, 0.42);
    const rbPlinthGeo = new THREE.CylinderGeometry(1.45, 1.85, 1.15, 10);
    const rbSpireGeo = new THREE.ConeGeometry(0.92, 3.6, 8);
    const rbOrbGeo = new THREE.SphereGeometry(0.55, 12, 10);

    for (const rb of KANO_ROUNDABOUTS) {
      const rg = new THREE.Group();
      rg.name = `kano-roundabout-${rb.id}`;
      rg.position.set(rb.x, 0, rb.z);

      const apron = new THREE.Mesh(rbApronGeo, rbApronMat);
      apron.rotation.x = -Math.PI / 2;
      apron.position.y = 0.026;
      apron.receiveShadow = true;
      rg.add(apron);

      const innerGuide = new THREE.Mesh(rbLaneGeo, rbRingLineMat);
      innerGuide.rotation.x = -Math.PI / 2;
      innerGuide.position.y = 0.04;
      rg.add(innerGuide);

      const outerEdge = new THREE.Mesh(rbOuterWhiteGeo, whiteMat);
      outerEdge.rotation.x = -Math.PI / 2;
      outerEdge.position.y = 0.039;
      rg.add(outerEdge);

      // Raised green central island
      const grass = new THREE.Mesh(rbIslandGeo, rbGrassMat);
      grass.position.y = 0.21;
      grass.receiveShadow = true;
      rg.add(grass);

      // Red-and-white striped Kano curb ring (20 blocks around perimeter)
      const curbCount = 20;
      for (let c = 0; c < curbCount; c++) {
        const ang = (c / curbCount) * Math.PI * 2;
        const seg = new THREE.Mesh(rbCurbSegGeo, c % 2 === 0 ? rbCurbRedMat : rbCurbWhiteMat);
        seg.position.set(Math.sin(ang) * 4.2, 0.23, Math.cos(ang) * 4.2);
        seg.rotation.y = ang;
        rg.add(seg);
      }

      // Traditional Kano monument plinth + golden spire + crowning orb
      const plinth = new THREE.Mesh(rbPlinthGeo, rbPlinthMat);
      plinth.position.y = 0.95;
      plinth.castShadow = true;
      const spire = new THREE.Mesh(rbSpireGeo, rbGoldMat);
      spire.position.y = 3.25;
      spire.castShadow = true;
      const orb = new THREE.Mesh(rbOrbGeo, rbGoldMat);
      orb.position.y = 5.3;
      rg.add(plinth, spire, orb);

      group.add(rg);

      // Solid island collider so vehicles bounce/steer around the center monument instead of clipping through it
      const half = 2.95;
      colliders.push({
        minX: rb.x - half,
        maxX: rb.x + half,
        minZ: rb.z - half,
        maxZ: rb.z + half,
      });
    }
  }

  return {
    group,
    colliders,
    flyoverObjects,
    lampBulbMat,
    lampGlowMat,
    roadMat,
    roadMatH,
    padMat,
    pickupPoints,
    signalIntersections,
    signalMats,
    hydrateDeferredAssets: (lib: KanoAssetLibrary): number => {
      let hydrated = 0;
      const bldgSet = new Set(buildingKeys.concat(['roadside-bldg']));
      let hydratedBldgs = 0;
      for (let i = deferredSlots.length - 1; i >= 0; i--) {
        const s = deferredSlots[i];
        if (!lib.has(s.key)) continue;
        // ALWAYS add a collider if no fallback box collider was previously created for this slot!
        const ok = mountGlb(
          lib,
          s.key,
          s.x,
          s.z,
          s.rotY,
          s.yOffset,
          s.scaleMul,
          s.addCollider && !s.hasFallbackCollider,
          s.allowShadow,
        );
        if (ok) {
          if (s.fallbackObj) s.fallbackObj.parent?.remove(s.fallbackObj);
          if (bldgSet.has(s.key)) hydratedBldgs++;
          deferredSlots.splice(i, 1);
          hydrated++;
        }
      }
      // Keep fallback blocks visible until ALL deferred building GLBs hydrate so blocks never vanish mid-drive
      if (fbInst) {
        const remainingBldgSlots = deferredSlots.filter((d) => bldgSet.has(d.key)).length;
        if (remainingBldgSlots === 0) {
          group.remove(fbInst);
          fbInst.geometry.dispose();
          (fbInst.material as THREE.Material).dispose();
          fbInst = null;
        }
      }
      return hydrated;
    },
    dispose: () => {
      asphaltV.dispose();
      asphaltH.dispose();
      asphaltPad.dispose();
      lampGlowTex.dispose();
      Object.values(signalMats).forEach((m) => m.dispose());
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    },
  };
}
