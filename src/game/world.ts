import * as THREE from 'three';
import {
  BLOCK_SIZE,
  FUEL_STATIONS,
  REPAIR_GARAGES,
  ROAD_CENTERS,
  ROAD_WIDTH,
  WORLD_HALF_SIZE,
} from './data';
import { KanoAssetLibrary } from './assets';
import { ProceduralTexturePack } from './textures';
import { buildKanoCityGate, buildMarketStall } from './models';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface SpawnPoint {
  x: number;
  z: number;
  label: string;
}

export interface KanoWorld {
  group: THREE.Group;
  colliders: ColliderBox[];
  flyoverObjects: THREE.Object3D[];
  lampBulbMat: THREE.MeshStandardMaterial;
  roadMat: THREE.MeshStandardMaterial;
  pickupPoints: SpawnPoint[];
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

export function isPointOnRoad(x: number, z: number): boolean {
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

  // Load real road asphalt photo texture from Kano Run assets
  const texLoader = new THREE.TextureLoader();
  const realAsphalt = texLoader.load('/assets/models/world/asphalt.jpg');
  realAsphalt.colorSpace = THREE.SRGBColorSpace;
  realAsphalt.wrapS = THREE.RepeatWrapping;
  realAsphalt.wrapT = THREE.RepeatWrapping;
  realAsphalt.repeat.set(1, 140);
  realAsphalt.anisotropy = maxAnisotropy;

  const realAsphaltH = realAsphalt.clone();
  realAsphaltH.needsUpdate = true;
  realAsphaltH.repeat.set(140, 1);

  // 1. Vast Sahel ground plane extending far beyond the horizon haze
  const groundGeo = new THREE.PlaneGeometry(3600, 3600);
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.lateriteGround,
    roughness: 0.96,
    metalness: 0.0,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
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

  // 3. Endless-look Road Grid extending 1400m in every direction into Harmattan fog
  const roadLen = 2800;
  const roadMat = new THREE.MeshStandardMaterial({
    map: realAsphalt,
    roughnessMap: textures.asphaltRoughness,
    roughness: 0.84,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const roadMatH = roadMat.clone();
  roadMatH.map = realAsphaltH;

  const horizGeo = new THREE.PlaneGeometry(roadLen, ROAD_WIDTH);
  const vertGeo = new THREE.PlaneGeometry(ROAD_WIDTH, roadLen);

  ROAD_CENTERS.forEach((rc) => {
    const rh = new THREE.Mesh(horizGeo, roadMatH);
    rh.rotation.x = -Math.PI / 2;
    rh.position.set(0, 0.012, rc);
    rh.receiveShadow = true;
    group.add(rh);

    const rv = new THREE.Mesh(vertGeo, roadMat);
    rv.rotation.x = -Math.PI / 2;
    rv.position.set(rc, 0.018, 0);
    rv.receiveShadow = true;
    group.add(rv);
  });

  // 4. Instanced center dashed lane lines & crosswalk zebra stripes
  const dashGeo = new THREE.PlaneGeometry(0.28, 3.8);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, polygonOffset: true, polygonOffsetFactor: -2 });
  const zebraMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, polygonOffset: true, polygonOffsetFactor: -2 });
  const dashMatrices: THREE.Matrix4[] = [];
  const zebraMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  ROAD_CENTERS.forEach((rc) => {
    for (let pos = -900; pos <= 900; pos += 14) {
      if (ROAD_CENTERS.some((cross) => Math.abs(pos - cross) < ROAD_WIDTH * 0.62)) continue;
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
  });

  // Zebra stripes near central intersections
  [-120, -60, 0, 60, 120].forEach((ix) => {
    [-120, -60, 0, 60, 120].forEach((iz) => {
      for (let s = -4.2; s <= 4.2; s += 1.65) {
        dummy.position.set(ix + s, 0.038, iz + ROAD_WIDTH * 0.52 + 1.0);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(2.4, 0.52, 1);
        dummy.updateMatrix();
        zebraMatrices.push(dummy.matrix.clone());

        dummy.position.set(ix + ROAD_WIDTH * 0.52 + 1.0, 0.038, iz + s);
        dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
        dummy.updateMatrix();
        zebraMatrices.push(dummy.matrix.clone());
      }
    });
  });

  const dashMesh = new THREE.InstancedMesh(dashGeo, dashMat, dashMatrices.length);
  dashMatrices.forEach((m, i) => dashMesh.setMatrixAt(i, m));
  dashMesh.instanceMatrix.needsUpdate = true;
  dashMesh.computeBoundingSphere();
  group.add(dashMesh);

  if (zebraMatrices.length > 0) {
    const zebraMesh = new THREE.InstancedMesh(dashGeo, zebraMat, zebraMatrices.length);
    zebraMatrices.forEach((m, i) => zebraMesh.setMatrixAt(i, m));
    zebraMesh.instanceMatrix.needsUpdate = true;
    zebraMesh.computeBoundingSphere();
    group.add(zebraMesh);
  }

  // Helper to safely place a cloned GLB model with optional collider and shadow control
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
    const cloned = assets.clone(key);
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
      const halfX = (Math.abs(Math.cos(rotY)) * cloned.size.x + Math.abs(Math.sin(rotY)) * cloned.size.z) * 0.44 * scaleMul;
      const halfZ = (Math.abs(Math.sin(rotY)) * cloned.size.x + Math.abs(Math.cos(rotY)) * cloned.size.z) * 0.44 * scaleMul;
      colliders.push({
        minX: x - halfX,
        maxX: x + halfX,
        minZ: z - halfZ,
        maxZ: z + halfZ,
      });
    }
    return true;
  };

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
      dummy.position.set(bx, 0.08, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sidewalkInst.setMatrixAt(swIdx++, dummy.matrix);

      // Roadside passenger pickup spots
      const label =
        bx < -60 && bz < 0
          ? 'Kurmi Market'
          : bx > 60 && bz < 0
            ? 'Sabon Gari'
            : bz < -60
              ? "Emir's Palace"
              : bx > 60 && bz > 60
                ? 'Bompai'
                : bz > 60
                  ? 'Zoo Road'
                  : bx > 0 && bz > 0
                    ? 'Nassarawa GRA'
                    : bx < -60
                      ? 'Dala Hill Gate'
                      : 'Kofar Nassarawa';
      pickupPoints.push({ x: bx - blockSpan * 0.48 - 1.2, z: bz + (rand() - 0.5) * 14, label });
      pickupPoints.push({ x: bx + (rand() - 0.5) * 14, z: bz + blockSpan * 0.48 + 1.2, label });

      // Streetlamp corners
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
      });

      // Block (-90, -90): Emirate Mosque Landmark
      if (bx === -90 && bz === -90) {
        if (!placeGlb('mosque', bx, bz, 0, 0.18, 1.15, true)) {
          colliders.push({ minX: bx - 15, maxX: bx + 15, minZ: bz - 13, maxZ: bz + 13 });
        }
        placeGlb('tree', bx - 17, bz + 16, rand() * 6, 0.18, 0.95);
        placeGlb('tree', bx + 17, bz + 16, rand() * 6, 0.18, 0.95);
        continue;
      }

      // Block (90, -30): Sabon Gari Shopping Mall
      if (bx === 90 && bz === -30) {
        placeGlb('mall', bx, bz, 0, 0.18, 1.0, true);
        placeGlb('tree', bx - 18, bz + 18, 0, 0.18, 0.85);
        continue;
      }

      // Block (30, -30): Keke Station Terminal
      if (bx === 30 && bz === -30) {
        placeGlb('keke-station', bx, bz + 6, Math.PI, 0.18, 1.05, true);
        placeGlb('kirana', bx, bz - 12, 0, 0.18, 1.05, true);
        placeGlb('traffic-light', bx - lo + 0.5, bz + lo - 0.5, 0, 0.18, 1.0);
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
            }
          }
        }
        placeGlb('goat', bx - 16, bz + 15, rand() * 6, 0.18, 1.0);
        placeGlb('goat', bx - 14, bz + 16.5, rand() * 6, 0.18, 0.92);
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
        }
      });

      // Stationary traders/shoppers along inner sidewalks (zero sliding!)
      if (Math.abs(bx) <= 90 && Math.abs(bz) <= 90 && rand() > 0.3) {
        const standers = ['hijab-woman', 'hijab-woman-2', 'muslim-girl', 'keke-female', 'hausa-flagging'];
        const sk = standers[Math.floor(rand() * standers.length)];
        placeGlb(sk, bx - lo + 1.4, bz + (rand() - 0.5) * 14, -Math.PI / 2, 0.18, 1.0);
      }

      if (rand() > 0.35) {
        placeGlb('pole', bx + lo - 0.8, bz - lo + 0.8, rand() > 0.5 ? 0 : Math.PI / 2, 0.18, 1.0);
      }
      if (Math.abs(bx) <= 90 && Math.abs(bz) <= 90 && rand() > 0.65) {
        placeGlb('stop-sign', bx - lo + 0.6, bz + lo - 0.6, Math.PI, 0.18, 1.0);
      }
      if (Math.abs(bx) === 30 && Math.abs(bz) === 30) {
        placeGlb('karota-officer', bx - lo + 1.0, bz - lo + 1.0, Math.PI / 4, 0.18, 1.05);
      }
    }
  }
  sidewalkInst.receiveShadow = true;
  sidewalkInst.instanceMatrix.needsUpdate = true;
  sidewalkInst.computeBoundingSphere();
  group.add(sidewalkInst);

  if (fallbackBoxMatrices.length > 0) {
    const fbInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ map: textures.buildingMaps[0], roughness: 0.86 }),
      fallbackBoxMatrices.length,
    );
    fallbackBoxMatrices.forEach((m, i) => fbInst.setMatrixAt(i, m));
    fbInst.castShadow = true;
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

  const lampBulbGeo = new THREE.BoxGeometry(0.85, 0.18, 0.42);
  lampBulbGeo.translate(0, 6.25, 0);
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d0,
    emissive: 0xffb347,
    emissiveIntensity: 0.2,
    roughness: 0.18,
  });
  const lampBulbs = new THREE.InstancedMesh(lampBulbGeo, lampBulbMat, lampMatrices.length);

  lampMatrices.forEach((m, i) => {
    lampPoles.setMatrixAt(i, m);
    lampBulbs.setMatrixAt(i, m);
  });
  lampPoles.instanceMatrix.needsUpdate = true;
  lampBulbs.instanceMatrix.needsUpdate = true;
  lampPoles.computeBoundingSphere();
  lampBulbs.computeBoundingSphere();
  group.add(lampPoles, lampBulbs);

  // 7. Iconic Kofar Nassarawa City Gate spanning the main boulevard
  const gate = buildKanoCityGate(textures);
  gate.position.set(0, 0, -24);
  group.add(gate);
  colliders.push({ minX: -12.6, maxX: -7.0, minZ: -27.2, maxZ: -20.8 });
  colliders.push({ minX: 7.0, maxX: 12.6, minZ: -27.2, maxZ: -20.8 });

  // 8. Real Kano Urban Flyover spanning Zoo Road (Z ∈ [74..166], X ∈ [-5.4..5.4])
  // Deck mesh (`Flyover_01`) starts at raw scaled Y=0.91m; scaling Y by 1.45 & sinking by -1.30m
  // anchors the ramp ends flush onto the road asphalt (0.02m) with zero cliff/burying!
  {
    const fly = assets.clone('flyover');
    if (fly) {
      // Local X = 92m length (becomes world Z after PI/2), Y = height, Z = width (7.47m -> 10.8m)
      fly.group.scale.set(1.0, 1.45, 1.45);
      fly.group.position.set(0, -1.30, 120);
      fly.group.rotation.y = Math.PI / 2;
      fly.group.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        obj.castShadow = false;
        obj.receiveShadow = true;
        if (/Flyover_01/i.test(obj.name) || /Flyover_01/i.test(obj.parent?.name || '')) {
          flyoverObjects.push(obj);
        }
      });
      fly.group.updateMatrixWorld(true);
      // Fallback: if mesh names differed, expose whole group
      if (flyoverObjects.length === 0) flyoverObjects.push(fly.group);
      group.add(fly.group);

      // Smooth flush asphalt entry/exit apron strips at Z=74 and Z=166 so there is zero seam
      const apronGeo = new THREE.BoxGeometry(10.8, 0.14, 10.5);
      const apronMat = new THREE.MeshStandardMaterial({
        map: realAsphalt,
        roughness: 0.88,
        metalness: 0.05,
      });
      const southApron = new THREE.Mesh(apronGeo, apronMat);
      southApron.position.set(0, -0.02, 70.5);
      southApron.rotation.x = -0.015;
      southApron.receiveShadow = true;
      group.add(southApron);
      const northApron = new THREE.Mesh(apronGeo, apronMat);
      northApron.position.set(0, -0.02, 169.5);
      northApron.rotation.x = 0.015;
      northApron.receiveShadow = true;
      group.add(northApron);
    }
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
    canvas.width = 512;
    canvas.height = 112;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, 512, 112);
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, 0, 512, 12);
      ctx.fillRect(0, 100, 512, 12);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 36px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 256, 46);
      ctx.fillStyle = accentHex;
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(sub, 256, 80);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(15.2, 2.2, 0.25),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    board.position.set(0, 6.2, 0);
    bGroup.add(board);
    bGroup.position.set(x, 0, z);
    bGroup.rotation.y = rotY;
    group.add(bGroup);
  };
  makeOverheadBanner('KANO RUN · BARKA DA ZUWA', 'HAUSA · YORUBA · IGBO CHALLENGE', '#064e3b', '#facc15', 0, 4, 0);
  makeOverheadBanner('ZOO ROAD FLYOVER', 'CLIMB OVER BRIDGE · DRIVE SAFE', '#7c2d12', '#fbbf24', 0, 64, 0);
  makeOverheadBanner('SABON GARI · NNỌỌ', 'COMMERCIAL HUSTLE DISTRICT', '#0c4a6e', '#38bdf8', 120, -24, 0);
  makeOverheadBanner('KURMI MARKET · KASUWA', 'SLOW DOWN · PICK UP PASSENGERS', '#78350f', '#f59e0b', -120, -24, 0);

  // 9. Traffic Lights & Construction Cones near central junctions
  [
    [-8.5, -8.5], [8.5, 8.5], [-8.5, 68.5], [68.5, -8.5],
  ].forEach(([tx, tz]) => {
    placeGlb('traffic-light', tx, tz, 0, 0.02, 1.0);
  });
  [
    [-16, -34], [-14.2, -34], [14.2, -34],
  ].forEach(([cx, cz]) => {
    placeGlb('cone', cx, cz, 0, 0.02, 1.0);
  });

  // 10. Welcome / Local Sponsor Billboards
  const bbPostMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 });
  [
    { x: 10.5, z: 32, rotY: 0 },
    { x: -72, z: -26, rotY: Math.PI / 2 },
    { x: 70, z: -32, rotY: -Math.PI / 2 },
  ].forEach((loc, i) => {
    const bbGroup = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 7.2, 8), bbPostMat);
    post.position.y = 3.6;
    bbGroup.add(post);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 3.6, 0.35),
      new THREE.MeshStandardMaterial({
        map: textures.billboardMaps[i % textures.billboardMaps.length],
        roughness: 0.45,
      }),
    );
    board.position.y = 7.4;
    board.castShadow = true;
    bbGroup.add(board);
    bbGroup.position.set(loc.x, 0, loc.z);
    bbGroup.rotation.y = loc.rotY;
    group.add(bbGroup);
  });

  // 11. Fuel Stations (with real Shell Canopy GLB!) & Repair Garages
  FUEL_STATIONS.forEach((fs) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 4.4, 28),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
        polygonOffset: true,
        polygonOffsetFactor: -3,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(fs.x, 0.055, fs.z);
    group.add(ring);

    placeGlb('fuel-station', fs.x + 11.5, fs.z, 0, 0.05, 0.72, false);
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
  });

  // 12. Open Horizon — no hard perimeter wall! Traffic & player seamlessly loop through Kano's avenues.
  // Place scenic road arches / distant trees along ±390 avenues instead of dead-end barriers.
  const scenicOffset = WORLD_HALF_SIZE - 30;
  for (let p = -360; p <= 360; p += 120) {
    placeGlb('tree', p + 14, -scenicOffset - 10, rand() * Math.PI * 2, 0.0, 1.05);
    placeGlb('tree', p - 14, scenicOffset + 10, rand() * Math.PI * 2, 0.0, 1.05);
  }

  return {
    group,
    colliders,
    flyoverObjects,
    lampBulbMat,
    roadMat,
    pickupPoints,
    dispose: () => {
      realAsphalt.dispose();
      realAsphaltH.dispose();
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
