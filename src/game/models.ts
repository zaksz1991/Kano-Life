import * as THREE from 'three';
import { PaintFinish, VehicleSpec } from './types';
import { ProceduralTexturePack } from './textures';

export interface KekeRig {
  root: THREE.Group;
  bodyGroup: THREE.Group; // pitches/rolls on suspension springs
  frontFork: THREE.Group; // steers with input
  wheels: THREE.Mesh[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  headlightSpot: THREE.SpotLight | null;
  paintMaterials: {
    body: THREE.MeshPhysicalMaterial;
    canopy: THREE.MeshStandardMaterial;
    trim: THREE.MeshStandardMaterial;
  };
  passengerMesh: THREE.Group;
  dispose: () => void;
}

/**
 * Builds the iconic Adaidaita Sahu (Keke Napep) composite 3D vehicle (12+ parts)
 * with steering front fork, spinning wheels, suspension body group, headlights,
 * taillights, license plate, driver, and visible passenger silhouette.
 */
export function buildPlayerKeke(
  spec: VehicleSpec,
  paint: PaintFinish,
  textures: ProceduralTexturePack,
  enableSpotLight: boolean,
): KekeRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paint.bodyHex),
    roughness: 0.28,
    metalness: paint.tier === 'Metallic' ? 0.55 : 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const canopyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(paint.canopyHex),
    roughness: 0.78,
    metalness: 0.05,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(paint.trimHex),
    roughness: 0.35,
    metalness: 0.72,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a1d,
    roughness: 0.92,
    metalness: 0.05,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8cc2d9,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.52,
    clearcoat: 1.0,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff7dc,
    emissive: 0xffe49c,
    emissiveIntensity: 0.5,
    roughness: 0.1,
    metalness: 0.2,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0xef4444,
    emissiveIntensity: 0.4,
    roughness: 0.25,
    metalness: 0.1,
  });

  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x3f2e21,
    roughness: 0.88,
    metalness: 0.02,
  });

  const widthScale = spec.bodyStyle === 'royal' ? 1.12 : spec.bodyStyle === 'executive' ? 1.06 : 1.0;

  // 1. Contact shadow grounded cleanly at y = 0.025
  const shadowGeo = new THREE.PlaneGeometry(2.5 * widthScale, 3.6);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  // 2. Floorboard chassis
  const floorGeo = new THREE.BoxGeometry(1.38 * widthScale, 0.14, 2.35);
  const floorMesh = new THREE.Mesh(floorGeo, trimMat);
  floorMesh.position.set(0, 0.42, 0.02);
  floorMesh.castShadow = true;
  floorMesh.receiveShadow = true;
  bodyGroup.add(floorMesh);

  // 3. Rear passenger tub / body shell
  const rearTubGeo = new THREE.BoxGeometry(1.42 * widthScale, 0.72, 1.38);
  const rearTub = new THREE.Mesh(rearTubGeo, bodyMat);
  rearTub.position.set(0, 0.82, -0.45);
  rearTub.castShadow = true;
  rearTub.receiveShadow = true;
  bodyGroup.add(rearTub);

  // Rear fenders (flared arches)
  const fenderGeo = new THREE.BoxGeometry(0.22, 0.34, 0.82);
  [-0.78 * widthScale, 0.78 * widthScale].forEach((fx) => {
    const f = new THREE.Mesh(fenderGeo, bodyMat);
    f.position.set(fx, 0.56, -0.78);
    f.castShadow = true;
    bodyGroup.add(f);
  });

  // 4. Tapered nose cowling (iconic curved keke front)
  const noseShape = new THREE.Shape();
  noseShape.moveTo(-0.56 * widthScale, 0);
  noseShape.quadraticCurveTo(0, 0.36, 0.56 * widthScale, 0);
  noseShape.lineTo(0.46 * widthScale, -0.62);
  noseShape.lineTo(-0.46 * widthScale, -0.62);
  noseShape.closePath();
  const noseGeo = new THREE.ExtrudeGeometry(noseShape, {
    depth: 0.76,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  noseGeo.rotateX(Math.PI / 2);
  const noseMesh = new THREE.Mesh(noseGeo, bodyMat);
  noseMesh.position.set(0, 1.18, 1.02);
  noseMesh.castShadow = true;
  bodyGroup.add(noseMesh);

  // Front chrome bumper bar
  const bumperGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.24 * widthScale, 10);
  bumperGeo.rotateZ(Math.PI / 2);
  const bumper = new THREE.Mesh(bumperGeo, chromeMat);
  bumper.position.set(0, 0.52, 1.44);
  bodyGroup.add(bumper);

  // 5. Windshield frame + glass
  const wsFrameGeo = new THREE.BoxGeometry(1.18 * widthScale, 0.62, 0.06);
  const wsFrame = new THREE.Mesh(wsFrameGeo, trimMat);
  wsFrame.position.set(0, 1.46, 0.86);
  wsFrame.rotation.x = -0.22;
  bodyGroup.add(wsFrame);

  const wsGlassGeo = new THREE.BoxGeometry(1.06 * widthScale, 0.50, 0.07);
  const wsGlass = new THREE.Mesh(wsGlassGeo, glassMat);
  wsGlass.position.set(0, 1.46, 0.86);
  wsGlass.rotation.x = -0.22;
  bodyGroup.add(wsGlass);

  // 6. Canopy support struts (4 slender steel tubes)
  const strutGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.88, 8);
  const strutCoords = [
    [-0.56 * widthScale, 1.44, 0.72, -0.18],
    [0.56 * widthScale, 1.44, 0.72, -0.18],
    [-0.64 * widthScale, 1.44, -1.04, 0.14],
    [0.64 * widthScale, 1.44, -1.04, 0.14],
  ];
  strutCoords.forEach(([sx, sy, sz, tilt]) => {
    const s = new THREE.Mesh(strutGeo, chromeMat);
    s.position.set(sx, sy, sz);
    s.rotation.x = tilt;
    bodyGroup.add(s);
  });

  // 7. Curved Adaidaita Sahu canopy roof
  const roofGeo = new THREE.BoxGeometry(1.44 * widthScale, 0.12, 2.04);
  const roof = new THREE.Mesh(roofGeo, canopyMat);
  roof.position.set(0, 1.86, -0.15);
  roof.castShadow = true;
  roof.receiveShadow = true;
  bodyGroup.add(roof);

  // Roof trim stripe & crest ridge
  const roofStripeGeo = new THREE.BoxGeometry(1.48 * widthScale, 0.055, 1.98);
  const roofStripe = new THREE.Mesh(roofStripeGeo, bodyMat);
  roofStripe.position.set(0, 1.92, -0.15);
  bodyGroup.add(roofStripe);

  // Optional sport/royal roof spoiler or crown rail
  if (spec.bodyStyle === 'sport' || spec.bodyStyle === 'royal') {
    const railGeo = new THREE.BoxGeometry(1.24 * widthScale, 0.07, 0.22);
    const rail = new THREE.Mesh(railGeo, trimMat);
    rail.position.set(0, 2.0, -1.02);
    bodyGroup.add(rail);
  }

  // 8. Interior seats + driver silhouette
  const rearSeat = new THREE.Mesh(new THREE.BoxGeometry(1.24 * widthScale, 0.22, 0.56), seatMat);
  rearSeat.position.set(0, 0.86, -0.78);
  bodyGroup.add(rearSeat);
  const rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.24 * widthScale, 0.52, 0.14), seatMat);
  rearBack.position.set(0, 1.18, -1.02);
  bodyGroup.add(rearBack);

  const driverSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.42), seatMat);
  driverSeat.position.set(0, 0.72, 0.22);
  bodyGroup.add(driverSeat);

  // Driver torso & head (cap)
  const driverTorsoMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x5c3a24, roughness: 0.78 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82 });
  const driverTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.34, 4, 8), driverTorsoMat);
  driverTorso.position.set(0, 1.08, 0.22);
  bodyGroup.add(driverTorso);
  const driverHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), skinMat);
  driverHead.position.set(0, 1.44, 0.24);
  bodyGroup.add(driverHead);
  const driverCap = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.145, 0.08, 10), capMat);
  driverCap.position.set(0, 1.54, 0.24);
  bodyGroup.add(driverCap);

  // Handlebar inside cab
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8), chromeMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.12, 0.62);
  bodyGroup.add(handlebar);

  // Visible passenger silhouette (shown only when carrying a fare)
  const passengerMesh = new THREE.Group();
  const paxRobeMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.84 });
  const paxTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.32, 4, 8), paxRobeMat);
  paxTorso.position.set(0.16, 1.12, -0.72);
  passengerMesh.add(paxTorso);
  const paxHead = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), skinMat);
  paxHead.position.set(0.16, 1.46, -0.70);
  passengerMesh.add(paxHead);
  passengerMesh.visible = false;
  bodyGroup.add(passengerMesh);

  // 9. Headlight & taillights + license plate
  const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.08, 14), headlightMat);
  headlight.rotation.x = Math.PI / 2;
  headlight.position.set(0, 0.86, 1.40);
  bodyGroup.add(headlight);

  // Side amber turn signals
  const signalMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.5,
  });
  [-0.44 * widthScale, 0.44 * widthScale].forEach((sx) => {
    const sig = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.05), signalMat);
    sig.position.set(sx, 0.82, 1.32);
    bodyGroup.add(sig);
  });

  // Rear taillights
  [-0.56 * widthScale, 0.56 * widthScale].forEach((tx) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.12, 0.06), taillightMat);
    tl.position.set(tx, 0.84, -1.16);
    bodyGroup.add(tl);
  });

  // Rear license plate
  const plateMat = new THREE.MeshStandardMaterial({ map: textures.plateTexture, roughness: 0.4 });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.22), plateMat);
  plate.rotation.y = Math.PI;
  plate.position.set(0, 0.66, -1.155);
  bodyGroup.add(plate);

  // Exhaust pipe
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.62, 8), chromeMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.48 * widthScale, 0.34, -1.08);
  bodyGroup.add(exhaust);

  // Optional real headlight SpotLight
  let headlightSpot: THREE.SpotLight | null = null;
  if (enableSpotLight) {
    headlightSpot = new THREE.SpotLight(0xfff1cc, 0, 26, Math.PI / 5, 0.45, 1.6);
    headlightSpot.position.set(0, 0.92, 1.48);
    headlightSpot.target.position.set(0, 0.1, 14);
    bodyGroup.add(headlightSpot);
    bodyGroup.add(headlightSpot.target);
  }

  // 10. Wheels & Steering Front Fork
  const wheelRadius = 0.29;
  const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.18, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.20, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const makeWheel = () => {
    const tire = new THREE.Mesh(wheelGeo, rubberMat);
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    tire.add(rim);
    tire.castShadow = true;
    return tire;
  };

  const frontFork = new THREE.Group();
  frontFork.position.set(0, wheelRadius, 1.06);
  const frontWheel = makeWheel();
  frontFork.add(frontWheel);
  // Front mudguard
  const frontMud = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.56), bodyMat);
  frontMud.position.set(0, 0.29, 0.02);
  frontFork.add(frontMud);
  root.add(frontFork);

  const rearLeft = makeWheel();
  rearLeft.position.set(-0.74 * widthScale, wheelRadius, -0.78);
  root.add(rearLeft);

  const rearRight = makeWheel();
  rearRight.position.set(0.74 * widthScale, wheelRadius, -0.78);
  root.add(rearRight);

  const wheels = [frontWheel, rearLeft, rearRight];

  return {
    root,
    bodyGroup,
    frontFork,
    wheels,
    headlightMat,
    taillightMat,
    headlightSpot,
    paintMaterials: { body: bodyMat, canopy: canopyMat, trim: trimMat },
    passengerMesh,
    dispose: () => {
      root.traverse((obj) => {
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

/**
 * Builds composite NPC traffic vehicles (sedan, danfo bus, rival keke)
 */
export function buildTrafficVehicle(
  kind: 'sedan' | 'bus' | 'keke',
  colorHex: number,
  textures: ProceduralTexturePack,
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.36,
    metalness: 0.45,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e2d3b,
    roughness: 0.15,
    metalness: 0.65,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffdf85,
    emissiveIntensity: 0.6,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0xef4444,
    emissiveIntensity: 0.5,
  });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(kind === 'bus' ? 2.8 : 2.3, kind === 'bus' ? 5.6 : kind === 'sedan' ? 4.8 : 3.0),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, depthWrite: false, opacity: 0.62 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  g.add(shadow);

  if (kind === 'keke') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.72, 2.2), bodyMat);
    hull.position.set(0, 0.68, 0);
    hull.castShadow = true;
    g.add(hull);
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 0.16, 1.9),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 }),
    );
    roof.position.set(0, 1.72, -0.1);
    roof.castShadow = true;
    g.add(roof);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.58, 0.1), glassMat);
    glass.position.set(0, 1.36, 0.78);
    g.add(glass);
  } else if (kind === 'bus') {
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.4, 4.9), bodyMat);
    lower.position.set(0, 1.05, 0);
    lower.castShadow = true;
    g.add(lower);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.9, 4.7), glassMat);
    upper.position.set(0, 1.95, 0);
    g.add(upper);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.22, 4.9), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.7 }));
    cap.position.set(0, 2.45, 0);
    cap.castShadow = true;
    g.add(cap);
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    [[-1.06, 0.42, 1.5], [1.06, 0.42, 1.5], [-1.06, 0.42, -1.5], [1.06, 0.42, -1.5]].forEach(([x, y, z]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(x, y, z);
      g.add(w);
    });
  } else {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.62, 4.25), bodyMat);
    base.position.set(0, 0.66, 0);
    base.castShadow = true;
    g.add(base);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.56, 2.1), glassMat);
    cabin.position.set(0, 1.24, -0.22);
    g.add(cabin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.1, 1.8), bodyMat);
    roof.position.set(0, 1.55, -0.24);
    roof.castShadow = true;
    g.add(roof);
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    [[-0.94, 0.36, 1.3], [0.94, 0.36, 1.3], [-0.94, 0.36, -1.3], [0.94, 0.36, -1.3]].forEach(([x, y, z]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(x, y, z);
      g.add(w);
    });
  }

  // Headlights & taillights
  const frontZ = kind === 'bus' ? 2.46 : kind === 'sedan' ? 2.13 : 1.12;
  const lightX = kind === 'bus' ? 0.72 : kind === 'sedan' ? 0.62 : 0.0;
  if (kind === 'keke') {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.06), headlightMat);
    hl.position.set(0, 0.76, frontZ);
    g.add(hl);
  } else {
    [-lightX, lightX].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), headlightMat);
      hl.position.set(lx, 0.76, frontZ);
      g.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), tailMat);
      tl.position.set(lx, 0.76, -frontZ);
      g.add(tl);
    });
  }

  return g;
}

/**
 * Builds articulated pedestrian walker (head, cap/headwrap, kaftan robe, legs, arms)
 */
export function buildPedestrian(robeHex: number, capHex: number, skinHex = 0x5c3a24): {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
} {
  const group = new THREE.Group();
  const robeMat = new THREE.MeshStandardMaterial({ color: robeHex, roughness: 0.88 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.8 });
  const capMat = new THREE.MeshStandardMaterial({ color: capHex, roughness: 0.82 });

  const legGeo = new THREE.BoxGeometry(0.16, 0.56, 0.16);
  const leftLeg = new THREE.Mesh(legGeo, robeMat);
  leftLeg.position.set(-0.12, 0.28, 0);
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, robeMat);
  rightLeg.position.set(0.12, 0.28, 0);
  group.add(rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.78, 0.26), robeMat);
  torso.position.set(0, 0.92, 0);
  torso.castShadow = true;
  group.add(torso);

  const armGeo = new THREE.BoxGeometry(0.13, 0.58, 0.13);
  const leftArm = new THREE.Mesh(armGeo, robeMat);
  leftArm.position.set(-0.31, 0.94, 0);
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, robeMat);
  rightArm.position.set(0.31, 0.94, 0);
  group.add(rightArm);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), skinMat);
  head.position.set(0, 1.50, 0);
  group.add(head);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.185, 0.12, 10), capMat);
  cap.position.set(0, 1.62, 0);
  group.add(cap);

  return { group, leftLeg, rightLeg, leftArm, rightArm };
}

/**
 * Builds iconic Kano City Gate (Kofar Nassarawa inspired grand terracotta arch)
 */
export function buildKanoCityGate(textures: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();
  const mudMat = new THREE.MeshStandardMaterial({
    color: 0xc27b4b,
    roughness: 0.92,
    metalness: 0.02,
    map: textures.buildingMaps[0],
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf1e3cc, roughness: 0.88 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.75 });

  // Two monumental gateway towers straddling the road
  [-9.8, 9.8].forEach((tx) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(5.6, 13.5, 6.2), mudMat);
    tower.position.set(tx, 6.75, 0);
    tower.castShadow = true;
    tower.receiveShadow = true;
    g.add(tower);

    // Traditional Hausa stepped pinnacles (zanko) on corners
    [[-2.2, -2.5], [2.2, -2.5], [-2.2, 2.5], [2.2, 2.5]].forEach(([px, pz]) => {
      const zanko = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.6, 4), trimMat);
      zanko.position.set(tx + px, 14.8, pz);
      zanko.rotation.y = Math.PI / 4;
      g.add(zanko);
    });
  });

  // Grand spanning bridge / arch lintel over roadway (clear height ~ 9m)
  const span = new THREE.Mesh(new THREE.BoxGeometry(20.5, 3.6, 4.8), mudMat);
  span.position.set(0, 10.6, 0);
  span.castShadow = true;
  g.add(span);

  const frieze = new THREE.Mesh(new THREE.BoxGeometry(21.2, 0.75, 5.2), trimMat);
  frieze.position.set(0, 12.6, 0);
  g.add(frieze);

  const crest = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.35, 16), accentMat);
  crest.rotation.x = Math.PI / 2;
  crest.position.set(0, 10.6, 2.45);
  g.add(crest);

  const crestBack = crest.clone();
  crestBack.position.z = -2.45;
  g.add(crestBack);

  return g;
}

/**
 * Builds Emirate Mosque silhouette landmark (central green dome + 2 minarets)
 */
export function buildKanoMosque(): THREE.Group {
  const g = new THREE.Group();
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xefe5d4, roughness: 0.85 });
  const domeMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45, metalness: 0.25 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.25, metalness: 0.85 });

  const hall = new THREE.Mesh(new THREE.BoxGeometry(28, 10, 24), plasterMat);
  hall.position.y = 5;
  hall.castShadow = true;
  hall.receiveShadow = true;
  g.add(hall);

  const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 2.6, 16), plasterMat);
  domeBase.position.y = 11.2;
  g.add(domeBase);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(7.0, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  dome.position.y = 12.4;
  dome.castShadow = true;
  g.add(dome);

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.8, 8), goldMat);
  finial.position.y = 20.6;
  g.add(finial);

  [-14, 14].forEach((mx) => {
    const minaret = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.65, 26, 10), plasterMat);
    minaret.position.set(mx, 13, 10);
    minaret.castShadow = true;
    g.add(minaret);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
    cap.position.set(mx, 26, 10);
    g.add(cap);
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.6, 8), goldMat);
    top.position.set(mx, 28, 10);
    g.add(top);
  });

  return g;
}

/**
 * Builds Kurmi Market stall cluster with striped awnings & spice/fabric crates
 */
export function buildMarketStall(textures: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
  const awningMat = new THREE.MeshStandardMaterial({
    map: textures.marketAwning,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });

  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.95, 1.8), woodMat);
  counter.position.y = 0.475;
  counter.castShadow = true;
  g.add(counter);

  const roof = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.8), awningMat);
  roof.position.set(0, 2.45, 0.25);
  roof.rotation.x = -Math.PI / 2 + 0.28;
  roof.castShadow = true;
  g.add(roof);

  // Corner poles
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6);
  [[-2.1, -0.8], [2.1, -0.8], [-2.1, 0.8], [2.1, 0.8]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(poleGeo, woodMat);
    p.position.set(px, 1.2, pz);
    g.add(p);
  });

  // Colorful spice/fabric goods sacks on counter
  const goodsColors = [0xdc2626, 0xeab308, 0x16a34a, 0xea580c];
  goodsColors.forEach((hex, idx) => {
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.45, 0.72),
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.88 }),
    );
    crate.position.set(-1.35 + idx * 0.9, 1.15, 0.15);
    g.add(crate);
  });

  return g;
}
