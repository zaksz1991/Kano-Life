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

export type KanoCharacterRole =
  | 'hausa-man'
  | 'hijab-woman'
  | 'almajiri'
  | 'hawker-female'
  | 'yan-daba';

export interface ArticulatedKanoChar {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  role: KanoCharacterRole;
}

/**
 * Builds culturally authentic Northern Nigerian / Kano 3D street characters:
 * - hausa-man: flowing Babban Riga gown + embroidered chest trim + Hula/Zanna Bukar cap
 * - hijab-woman: floor-length Atampa wrapper + draped Hijab & Gyale scarf
 * - almajiri: smaller boy figure holding a shiny enamel begging bowl (kwano) forward
 * - hawker-female: Atampa wrapper + head-tie scarf carrying aluminum tray of pure water/fruit on head
 * - yan-daba: street-hazard corner tout in dark vest/bandana holding a wooden stick/club (non-graphic)
 */
export function buildKanoCharacter(
  role: KanoCharacterRole,
  primaryHex: number,
  accentHex: number,
  skinHex = 0x563420,
): ArticulatedKanoChar {
  const group = new THREE.Group();
  const primaryMat = new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.86 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.76 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.82 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });

  const scale = role === 'almajiri' ? 0.74 : role === 'hijab-woman' || role === 'hawker-female' ? 0.95 : 1.02;

  // Legs
  const legGeo = new THREE.CylinderGeometry(0.075, 0.068, 0.56, 7);
  const legMat = role === 'hijab-woman' || role === 'hawker-female' ? primaryMat : darkMat;
  const leftLeg = new THREE.Mesh(legGeo, legMat);
  leftLeg.position.set(-0.11, 0.28, 0);
  const rightLeg = new THREE.Mesh(legGeo, legMat);
  rightLeg.position.set(0.11, 0.28, 0);
  group.add(leftLeg, rightLeg);

  // Feet / sandals
  const footGeo = new THREE.BoxGeometry(0.13, 0.06, 0.22);
  const lf = new THREE.Mesh(footGeo, darkMat);
  lf.position.set(0, -0.28, 0.04);
  leftLeg.add(lf);
  const rf = new THREE.Mesh(footGeo, darkMat);
  rf.position.set(0, -0.28, 0.04);
  rightLeg.add(rf);

  // Torso / Garment silhouette
  if (role === 'hausa-man') {
    // Flowing Babban Riga wide robe
    const gown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.02, 8), primaryMat);
    gown.position.set(0, 0.86, 0);
    group.add(gown);
    // Embroidered chest placket
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 0.04), accentMat);
    trim.position.set(0, 1.12, 0.26);
    group.add(trim);
  } else if (role === 'hijab-woman' || role === 'hawker-female') {
    // Floor-length flared Atampa wrapper/skirt
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.33, 0.72, 9), accentMat);
    skirt.position.set(0, 0.56, 0);
    group.add(skirt);
    // Blouse / upper robe
    const blouse = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.48, 8), primaryMat);
    blouse.position.set(0, 1.08, 0);
    group.add(blouse);
  } else if (role === 'almajiri') {
    // Simple muted tunic kaftan
    const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.25, 0.74, 8), primaryMat);
    tunic.position.set(0, 0.86, 0);
    group.add(tunic);
  } else {
    // Yan Daba street tout (dark vest/shirt + belt)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.26), primaryMat);
    torso.position.set(0, 0.96, 0);
    group.add(torso);
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.29), accentMat);
    sash.position.set(0, 0.72, 0);
    group.add(sash);
  }

  // Articulated arms (wide sleeves for Babban Riga)
  const armGeo = new THREE.CylinderGeometry(role === 'hausa-man' ? 0.11 : 0.065, role === 'hausa-man' ? 0.13 : 0.055, 0.54, 7);
  const leftArm = new THREE.Mesh(armGeo, role === 'yan-daba' ? skinMat : primaryMat);
  leftArm.position.set(role === 'hausa-man' ? -0.34 : -0.26, 0.96, 0);
  const rightArm = new THREE.Mesh(armGeo, role === 'yan-daba' ? skinMat : primaryMat);
  rightArm.position.set(role === 'hausa-man' ? 0.34 : 0.26, 0.96, 0);
  group.add(leftArm, rightArm);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 10, 8), skinMat);
  head.position.set(0, 1.48, 0);
  group.add(head);

  // Role-specific headgear & authentic Kano props
  if (role === 'hausa-man') {
    // Embroidered cylindrical Hausa Hula (Zanna Bukar cap)
    const hula = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.175, 0.14, 10), accentMat);
    hula.position.set(0, 1.62, 0);
    group.add(hula);
  } else if (role === 'hijab-woman') {
    // Flowing Hijab / Gyale hood + draped shoulder wrap
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), accentMat);
    hood.position.set(0, 1.49, -0.02);
    group.add(hood);
    const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.32, 0.58, 9), accentMat);
    drape.position.set(0, 1.22, -0.02);
    group.add(drape);
    // Face cutout slightly forward
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.135, 8, 8), skinMat);
    face.position.set(0, 1.47, 0.08);
    group.add(face);
  } else if (role === 'hawker-female') {
    // Tied head-scarf (dankwali)
    const scarf = new THREE.Mesh(new THREE.SphereGeometry(0.18, 9, 8), accentMat);
    scarf.position.set(0, 1.54, -0.02);
    group.add(scarf);
    // Large aluminum hawking tray (faifai / kwano) balanced on head
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.28, 0.11, 12), metalMat);
    tray.position.set(0, 1.76, 0);
    group.add(tray);
    // Loaded pure-water sachets (blue) & oranges / groundnut goods on tray
    const sachetMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.22, metalness: 0.15 });
    const fruitMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      const item = new THREE.Mesh(
        k % 2 === 0 ? new THREE.BoxGeometry(0.15, 0.09, 0.2) : new THREE.SphereGeometry(0.085, 7, 6),
        k % 2 === 0 ? sachetMat : fruitMat,
      );
      item.position.set(Math.cos(ang) * 0.16, 1.85, Math.sin(ang) * 0.16);
      group.add(item);
    }
    // Right arm lifted to steady tray
    rightArm.rotation.z = -2.45;
    rightArm.position.set(0.28, 1.42, 0.02);
  } else if (role === 'almajiri') {
    // Small woven cap
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.155, 0.08, 8), darkMat);
    cap.position.set(0, 1.60, 0);
    group.add(cap);
    // Extended begging bowl (kwano) held clearly in outstretched right hand!
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.11, 10), metalMat);
    bowl.position.set(0.18, 1.02, 0.42);
    group.add(bowl);
    const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.014, 6, 12), accentMat);
    bowlRim.rotation.x = Math.PI / 2;
    bowlRim.position.set(0.18, 1.07, 0.42);
    group.add(bowlRim);
    rightArm.rotation.x = -1.25;
    rightArm.position.set(0.22, 1.04, 0.22);
  } else {
    // Yan Daba head bandana + wooden stick/club prop
    const bandana = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.1, 10), accentMat);
    bandana.position.set(0, 1.56, 0);
    group.add(bandana);
    const stickMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.9 });
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.96, 6), stickMat);
    stick.position.set(0.04, -0.32, 0.18);
    stick.rotation.x = 0.72;
    rightArm.add(stick);
  }

  group.scale.setScalar(scale);
  return { group, leftLeg, rightLeg, leftArm, rightArm, role };
}

/**
 * Builds an authentic Kano wheelbarrow pusher (Mai Amalanke) pushing a loaded cart of produce sacks
 */
export function buildWheelbarrowPusher(shirtHex = 0x1d4ed8, capHex = 0xf59e0b): ArticulatedKanoChar {
  const ch = buildKanoCharacter('hausa-man', shirtHex, capHex);
  const g = ch.group;

  // Raise both arms forward holding wheelbarrow handles
  ch.leftArm.rotation.x = -1.1;
  ch.leftArm.position.set(-0.28, 0.94, 0.22);
  ch.rightArm.rotation.x = -1.1;
  ch.rightArm.position.set(0.28, 0.94, 0.22);

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.65 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.92 });
  const sackMat = new THREE.MeshStandardMaterial({ color: 0xd6b37c, roughness: 0.92 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.72 });

  const cart = new THREE.Group();
  cart.position.set(0, 0, 1.05);

  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.88), metalMat);
  tray.position.set(0, 0.68, 0);
  cart.add(tray);

  // Handles reaching back to pusher's hands
  [-0.26, 0.26].forEach((hx) => {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.82, 6), metalMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(hx, 0.74, -0.58);
    cart.add(handle);
  });

  // Front wheel
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12), tireMat);
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(0, 0.22, 0.36);
  cart.add(wheel);

  // Front support legs
  [-0.24, 0.24].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.04), metalMat);
    leg.position.set(lx, 0.32, -0.22);
    cart.add(leg);
  });

  // Loaded produce sacks & oranges
  const sack1 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.38), sackMat);
  sack1.position.set(0, 0.94, -0.14);
  cart.add(sack1);
  const sack2 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 7), orangeMat);
  sack2.position.set(0, 0.94, 0.22);
  cart.add(sack2);

  g.add(cart);
  return ch;
}

/**
 * Builds an authentic bicycle WITH a seated Hausa rider gripping handlebars and pedaling
 */
export function buildBicycleWithRider(frameHex = 0x0f766e, shirtHex = 0xf8fafc, capHex = 0x15803d): THREE.Group {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: frameHex, roughness: 0.38, metalness: 0.65 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.24, metalness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x563420, roughness: 0.78 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.85 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
  const capMat = new THREE.MeshStandardMaterial({ color: capHex, roughness: 0.82 });

  // Front & rear spoked-look wheels
  [-0.58, 0.58].forEach((wz) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 7, 16), tireMat);
    rim.rotation.y = Math.PI / 2;
    rim.position.set(0, 0.34, wz);
    g.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 8), chromeMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(0, 0.34, wz);
    g.add(hub);
  });

  // Diamond bicycle frame
  const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.88, 6), frameMat);
  topTube.rotation.x = Math.PI / 2;
  topTube.position.set(0, 0.78, 0.05);
  g.add(topTube);

  const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.92, 6), frameMat);
  downTube.rotation.x = Math.PI / 3;
  downTube.position.set(0, 0.58, 0.16);
  g.add(downTube);

  const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.56, 6), frameMat);
  seatTube.position.set(0, 0.62, -0.22);
  seatTube.rotation.x = -0.18;
  g.add(seatTube);

  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.68, 6), chromeMat);
  fork.position.set(0, 0.66, 0.48);
  fork.rotation.x = -0.22;
  g.add(fork);

  const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 6), chromeMat);
  handleBar.rotation.z = Math.PI / 2;
  handleBar.position.set(0, 1.0, 0.44);
  g.add(handleBar);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.28), tireMat);
  saddle.position.set(0, 0.92, -0.24);
  g.add(saddle);

  // Seated Rider firmly gripping handlebars!
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.34, 4, 8), shirtMat);
  torso.position.set(0, 1.24, -0.12);
  torso.rotation.x = 0.26;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), skinMat);
  head.position.set(0, 1.59, 0.02);
  g.add(head);

  const hula = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.148, 0.1, 10), capMat);
  hula.position.set(0, 1.69, 0.02);
  g.add(hula);

  [-0.18, 0.18].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.56, 6), shirtMat);
    arm.position.set(ax, 1.18, 0.18);
    arm.rotation.x = -1.12;
    g.add(arm);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.52, 6), pantsMat);
    leg.position.set(ax * 0.72, 0.68, -0.12 + (ax > 0 ? 0.06 : -0.06));
    leg.rotation.x = ax > 0 ? 0.32 : -0.18;
    g.add(leg);
  });

  return g;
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

export interface KarotaOfficerRig {
  group: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  paddleMat: THREE.MeshBasicMaterial;
}

/**
 * Builds an unmistakable Kano KAROTA traffic enforcement officer:
 * - High-visibility bright YELLOW shirt with dark shoulder epaulets & green chest badge
 * - Crisp BLACK trousers & black leather boots
 * - Black peaked beret/cap
 * - Handheld red/green traffic control baton paddle
 */
export function buildKarotaOfficer(): KarotaOfficerRig {
  const group = new THREE.Group();
  const yellowShirtMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.58, metalness: 0.04 });
  const blackTrousersMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, metalness: 0.05 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x563420, roughness: 0.78 });
  const badgeGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 });
  const reflectMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xd1fae5,
    emissiveIntensity: 0.25,
    roughness: 0.25,
  });

  // Black trousers + boots
  const legGeo = new THREE.CylinderGeometry(0.088, 0.08, 0.72, 8);
  const leftLeg = new THREE.Mesh(legGeo, blackTrousersMat);
  leftLeg.position.set(-0.12, 0.36, 0);
  const rightLeg = new THREE.Mesh(legGeo, blackTrousersMat);
  rightLeg.position.set(0.12, 0.36, 0);
  group.add(leftLeg, rightLeg);

  const bootGeo = new THREE.BoxGeometry(0.15, 0.09, 0.25);
  [-0.12, 0.12].forEach((bx) => {
    const boot = new THREE.Mesh(bootGeo, blackTrousersMat);
    boot.position.set(bx, 0.045, 0.05);
    group.add(boot);
  });

  // Black utility belt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.29), blackTrousersMat);
  belt.position.set(0, 0.74, 0);
  group.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.03), reflectMat);
  buckle.position.set(0, 0.74, 0.15);
  group.add(buckle);

  // Bright YELLOW KAROTA uniform shirt torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.27), yellowShirtMat);
  torso.position.set(0, 1.08, 0);
  torso.castShadow = true;
  group.add(torso);

  // Shoulder epaulets + green badge + reflective cross sash
  [-0.18, 0.18].forEach((ex) => {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.04, 0.29), blackTrousersMat);
    ep.position.set(ex, 1.39, 0);
    group.add(ep);
  });
  const chestBadge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.03), badgeGreenMat);
  chestBadge.position.set(0.12, 1.2, 0.145);
  group.add(chestBadge);
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.29), reflectMat);
  sash.position.set(0, 1.02, 0);
  group.add(sash);

  // Crisp YELLOW short-sleeved arms + dark skin forearms
  const armGeo = new THREE.CylinderGeometry(0.072, 0.062, 0.56, 7);
  const leftArm = new THREE.Mesh(armGeo, yellowShirtMat);
  leftArm.position.set(-0.3, 1.12, 0);
  const rightArm = new THREE.Mesh(armGeo, yellowShirtMat);
  rightArm.position.set(0.3, 1.12, 0);
  group.add(leftArm, rightArm);

  // Traffic baton / whistle stop paddle in right hand
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 6), blackTrousersMat);
  stick.position.set(0, -0.34, 0.08);
  stick.rotation.x = Math.PI / 2;
  rightArm.add(stick);
  const paddleMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const paddle = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.035, 10), paddleMat);
  paddle.rotation.x = Math.PI / 2;
  paddle.position.set(0, -0.34, 0.28);
  rightArm.add(paddle);

  // Head + black peaked traffic cap with yellow band
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 10, 8), skinMat);
  head.position.set(0, 1.56, 0);
  group.add(head);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.175, 0.12, 10), blackTrousersMat);
  cap.position.set(0, 1.69, 0);
  group.add(cap);
  const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.176, 0.176, 0.035, 10), yellowShirtMat);
  capBand.position.set(0, 1.65, 0);
  group.add(capBand);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.15), blackTrousersMat);
  visor.position.set(0, 1.64, 0.14);
  group.add(visor);

  // Subtle floating mini "KAROTA" nameplate tag above shoulder height
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 44;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 160, 44);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 156, 40);
    ctx.fillStyle = '#facc15';
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KAROTA', 80, 23);
  }
  const tagTex = new THREE.CanvasTexture(c);
  tagTex.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex, depthTest: false }));
  tag.scale.set(1.25, 0.34, 1);
  tag.position.set(0, 2.25, 0);
  group.add(tag);

  group.scale.setScalar(1.06);
  return { group, leftArm, rightArm, paddleMat };
}

export interface MuhiyiPatrolRig {
  group: THREE.Group;
  redLightMat: THREE.MeshBasicMaterial;
  blueLightMat: THREE.MeshBasicMaterial;
  wheels: THREE.Mesh[];
}

/**
 * Builds the Muhiyi Magaji Rimingado Esq. Anti-Daba & Drugs Taskforce patrol SUV/pickup:
 * - Bold green/white Taskforce livery with side signage
 * - Heavy steel bullbar + tinted cabin + seated officer silhouettes
 * - Flashing red & blue roof lightbar for active chases
 */
export function buildMuhiyiPatrolVehicle(): MuhiyiPatrolRig {
  const group = new THREE.Group();
  const whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.15, clearcoat: 0.7 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.36, metalness: 0.22 });
  const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.7 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.75 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.92 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  // Lower armored patrol body (pickup/SUV silhouette)
  const lower = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.82, 4.7), greenMat);
  lower.position.set(0, 0.86, 0);
  lower.castShadow = true;
  lower.receiveShadow = true;
  group.add(lower);

  // Red taskforce waist stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.15, 4.74), redStripeMat);
  stripe.position.set(0, 0.95, 0);
  group.add(stripe);

  // White upper cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.76, 2.55), whiteMat);
  cabin.position.set(0, 1.62, 0.18);
  cabin.castShadow = true;
  group.add(cabin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.56, 2.38), glassMat);
  windshield.position.set(0, 1.62, 0.22);
  group.add(windshield);

  // Rear pickup utility bed walls + seated patrol officers
  const rearBed = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.36, 1.48), whiteMat);
  rearBed.position.set(0, 1.38, -1.55);
  group.add(rearBed);
  const officerVestMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x563420, roughness: 0.78 });
  [-0.5, 0.5].forEach((ox) => {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.52, 7), officerVestMat);
    body.position.set(ox, 1.68, -1.5);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), skinMat);
    head.position.set(ox, 2.02, -1.5);
    const helmet = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.145, 0.08, 8), darkMetalMat);
    helmet.position.set(ox, 2.1, -1.5);
    group.add(body, head, helmet);
  });

  // Heavy front bullbar + headlights/taillights
  const bullbar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.44, 0.18), darkMetalMat);
  bullbar.position.set(0, 0.82, 2.42);
  group.add(bullbar);
  [-0.72, 0.72].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), headMat);
    hl.position.set(lx, 0.94, 2.38);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), tailMat);
    tl.position.set(lx, 0.94, -2.38);
    group.add(hl, tl);
  });

  // Crisp side door signage ("MUHIYI TASKFORCE · ANTI-DABA & DRUGS")
  const sideCanvas = document.createElement('canvas');
  sideCanvas.width = 512;
  sideCanvas.height = 96;
  const sctx = sideCanvas.getContext('2d');
  if (sctx) {
    sctx.fillStyle = '#14532d';
    sctx.fillRect(0, 0, 512, 96);
    sctx.fillStyle = '#facc15';
    sctx.fillRect(0, 0, 512, 10);
    sctx.fillRect(0, 86, 512, 10);
    sctx.fillStyle = '#ffffff';
    sctx.font = '800 30px system-ui, sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('MUHIYI TASKFORCE', 256, 36);
    sctx.fillStyle = '#fde047';
    sctx.font = '700 20px system-ui, sans-serif';
    sctx.fillText('ANTI-DABA & DRUGS PATROL', 256, 67);
  }
  const sideTex = new THREE.CanvasTexture(sideCanvas);
  sideTex.colorSpace = THREE.SRGBColorSpace;
  const sideMat = new THREE.MeshBasicMaterial({ map: sideTex });
  const sideLeft = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.56), sideMat);
  sideLeft.position.set(-1.05, 0.86, 0);
  sideLeft.rotation.y = -Math.PI / 2;
  const sideRight = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.56), sideMat);
  sideRight.position.set(1.05, 0.86, 0);
  sideRight.rotation.y = Math.PI / 2;
  group.add(sideLeft, sideRight);

  // Flashing Red & Blue LED roof lightbar
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 0.34), darkMetalMat);
  barBase.position.set(0, 2.08, 0.42);
  group.add(barBase);
  const redLightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const blueLightMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const redPod = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.28), redLightMat);
  redPod.position.set(-0.36, 2.18, 0.42);
  const bluePod = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.28), blueLightMat);
  bluePod.position.set(0.36, 2.18, 0.42);
  group.add(redPod, bluePod);

  // Floating taskforce overhead label
  const tagC = document.createElement('canvas');
  tagC.width = 256;
  tagC.height = 54;
  const tctx = tagC.getContext('2d');
  if (tctx) {
    tctx.fillStyle = 'rgba(20, 83, 45, 0.94)';
    tctx.fillRect(0, 0, 256, 54);
    tctx.strokeStyle = '#facc15';
    tctx.lineWidth = 4;
    tctx.strokeRect(2, 2, 252, 50);
    tctx.fillStyle = '#fde047';
    tctx.font = '800 18px system-ui, sans-serif';
    tctx.textAlign = 'center';
    tctx.textBaseline = 'middle';
    tctx.fillText('MUHIYI ANTI-DABA', 128, 20);
    tctx.fillStyle = '#ffffff';
    tctx.font = '700 15px system-ui, sans-serif';
    tctx.fillText('DRUGS PATROL', 128, 40);
  }
  const tagTex = new THREE.CanvasTexture(tagC);
  tagTex.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex, depthTest: false }));
  tag.scale.set(2.8, 0.58, 1);
  tag.position.set(0, 3.05, 0);
  group.add(tag);

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels: THREE.Mesh[] = [];
  [[-1.02, 0.42, 1.46], [1.02, 0.42, 1.46], [-1.02, 0.42, -1.46], [1.02, 0.42, -1.46]].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    group.add(w);
    wheels.push(w);
  });

  return { group, redLightMat, blueLightMat, wheels };
}

/**
 * Builds a crisp double-sided 3D "NO PARKING" sign with red slashed circle + KAROTA fine plaque
 */
export function buildNoParkingSign(fineAmount = 500): THREE.Group {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 3.25, 8), poleMat);
  pole.position.y = 1.62;
  group.add(pole);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 320);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 310);

    // Classic NO PARKING red circle + slash over bold P
    ctx.fillStyle = '#111827';
    ctx.font = '900 132px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', 128, 118);

    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(128, 116, 86, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(68, 56);
    ctx.lineTo(188, 176);
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.fillRect(10, 224, 236, 86);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText('NO PARKING', 128, 252);
    ctx.fillStyle = '#fef08a';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(`KAROTA FINE ₦${fineAmount}`, 128, 286);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 1.44, 0.08),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  plate.position.set(0, 3.05, 0);
  group.add(plate);

  // Subtle ground red no-parking curb halo
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.8, 2.15, 24),
    new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.42, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.05, 0);
  group.add(ring);

  return group;
}

/**
 * Builds a curbside Market Loading Ticket Booth & KAROTA Overload Check sign (Max 5 passengers!)
 */
export function buildMarketCheckpointProp(marketName: string, ticketFee: number, overloadFine: number): THREE.Group {
  const group = new THREE.Group();
  const boothMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.65 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });

  // Ticket kiosk booth off to the side curb (does not block road lane)
  const kiosk = new THREE.Group();
  kiosk.position.set(8.8, 0.02, 0);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.35, 1.8), boothMat);
  body.position.y = 1.18;
  body.castShadow = true;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.24, 2.35), roofMat);
  roof.position.y = 2.48;
  kiosk.add(body, roof);
  group.add(kiosk);

  // High-contrast checkpoint sign above ticket booth
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 176;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(0, 0, 512, 176);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 166);
    ctx.fillStyle = '#facc15';
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(marketName.toUpperCase(), 256, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText(`LOADING TICKET: ₦${ticketFee} (3 MIN)`, 256, 92);
    ctx.fillStyle = '#fca5a5';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(`MAX 5 PASSENGERS · OVERLOAD ₦${overloadFine}`, 256, 138);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.5, 0.14), new THREE.MeshBasicMaterial({ map: tex }));
  sign.position.set(8.8, 3.65, 0);
  group.add(sign);

  // Ground amber painted loading/check zone ring in the road
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(4.6, 5.15, 32),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.045, 0);
  group.add(ring);

  return group;
}

export type KanoAnimalKind = 'goat' | 'dog' | 'chicken';

export interface KanoAnimalRig {
  group: THREE.Group;
  kind: KanoAnimalKind;
  head: THREE.Object3D;
  legs: THREE.Mesh[];
  tail?: THREE.Mesh;
}

/**
 * Lightweight, recognizable 3D Nigerian street animals for Kano neighborhoods & local sand areas:
 * - goat: Kano Sahel goat (brown/white/spotted) with curved horns, ears & wagging tail
 * - dog: local golden-brown dog with snout, pointed ears & curled tail
 * - chicken: hen/rooster with bright red comb, yellow beak & pecking head bob
 */
export function buildKanoAnimal(kind: KanoAnimalKind, coatHex?: number): KanoAnimalRig {
  const group = new THREE.Group();
  const legs: THREE.Mesh[] = [];
  const defaultCoat = kind === 'goat' ? 0xd6d3d1 : kind === 'dog' ? 0xb45309 : 0xfef3c7;
  const coatMat = new THREE.MeshStandardMaterial({ color: coatHex ?? defaultCoat, roughness: 0.88 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });

  if (kind === 'chicken') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 7, 6), coatMat);
    body.scale.set(0.9, 0.82, 1.25);
    body.position.set(0, 0.25, 0);
    group.add(body);

    const head = new THREE.Group();
    head.position.set(0, 0.36, 0.16);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), coatMat);
    const comb = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.08, 0.09),
      new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
    );
    comb.position.set(0, 0.08, 0.01);
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.028, 0.075, 5),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.01, 0.11);
    head.add(skull, comb, beak);
    group.add(head);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 5), darkMat);
    tail.rotation.x = -0.65;
    tail.position.set(0, 0.34, -0.2);
    group.add(tail);

    const legGeo = new THREE.CylinderGeometry(0.014, 0.012, 0.18, 4);
    const legMat = new THREE.MeshBasicMaterial({ color: 0xeab308 });
    [-0.06, 0.06].forEach((lx) => {
      const l = new THREE.Mesh(legGeo, legMat);
      l.position.set(lx, 0.09, 0);
      group.add(l);
      legs.push(l);
    });

    return { group, kind, head, legs, tail };
  }

  // Quadruped body (goat or dog)
  const isGoat = kind === 'goat';
  const bodyLen = isGoat ? 0.86 : 0.78;
  const bodyH = isGoat ? 0.4 : 0.32;
  const bodyW = isGoat ? 0.34 : 0.28;
  const legH = isGoat ? 0.42 : 0.36;

  const torso = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyLen), coatMat);
  torso.position.set(0, legH + bodyH * 0.45, 0);
  group.add(torso);

  const head = new THREE.Group();
  head.position.set(0, legH + bodyH * 0.92, bodyLen * 0.48);
  const skull = new THREE.Mesh(
    new THREE.BoxGeometry(isGoat ? 0.24 : 0.22, isGoat ? 0.24 : 0.2, isGoat ? 0.32 : 0.34),
    coatMat,
  );
  head.add(skull);

  if (isGoat) {
    // Curved horns + drooping ears
    const hornGeo = new THREE.ConeGeometry(0.032, 0.18, 5);
    [-0.08, 0.08].forEach((hx) => {
      const horn = new THREE.Mesh(hornGeo, darkMat);
      horn.position.set(hx, 0.18, -0.06);
      horn.rotation.x = -0.5;
      head.add(horn);
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.08), darkMat);
      ear.position.set(hx * 1.9, 0.04, -0.02);
      ear.rotation.z = hx > 0 ? -0.5 : 0.5;
      head.add(ear);
    });
  } else {
    // Dog snout + pointed ears
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.18), darkMat);
    snout.position.set(0, -0.02, 0.22);
    head.add(snout);
    [-0.08, 0.08].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 4), darkMat);
      ear.position.set(ex, 0.14, -0.04);
      head.add(ear);
    });
  }
  group.add(head);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, isGoat ? 0.18 : 0.32, 5), coatMat);
  tail.position.set(0, legH + bodyH * 0.72, -bodyLen * 0.54);
  tail.rotation.x = isGoat ? 0.6 : -0.9;
  group.add(tail);

  const legGeo = new THREE.BoxGeometry(0.08, legH, 0.08);
  [
    [-bodyW * 0.35, bodyLen * 0.32],
    [bodyW * 0.35, bodyLen * 0.32],
    [-bodyW * 0.35, -bodyLen * 0.32],
    [bodyW * 0.35, -bodyLen * 0.32],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, isGoat ? darkMat : coatMat);
    leg.position.set(lx, legH * 0.5, lz);
    group.add(leg);
    legs.push(leg);
  });

  return { group, kind, head, legs, tail };
}

function makeFasciaTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  borderHex: string,
  titleHex = '#ffffff',
  subHex = '#fde047',
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 118);
    ctx.fillStyle = titleHex;
    ctx.font = '900 38px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 46);
    ctx.fillStyle = subHex;
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(subtitle, 256, 90);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds recognizable Kano roadside commercial buildings:
 * - plaza: 2-storey modern Shopping Complex / Plaza with glass storefronts
 * - rufaidah: crisp white & royal-blue Rufaidah Yoghurt depot with chilled display cooler
 * - provision: teal/cream Provision Store stacked with everyday drinks & snacks
 */
export function buildKanoShopComplex(kind: 'plaza' | 'rufaidah' | 'provision', title?: string): THREE.Group {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.16, metalness: 0.55 });

  if (kind === 'plaza') {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.48 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(14, 7.6, 8.2), wallMat);
    base.position.y = 3.8;
    g.add(base);

    const band = new THREE.Mesh(new THREE.BoxGeometry(14.3, 0.9, 8.5), trimMat);
    band.position.y = 3.8;
    g.add(band);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.55, 8.6), trimMat);
    roofCap.position.y = 7.7;
    g.add(roofCap);

    // Ground & upper glass shopfront bays
    [-4.2, 0, 4.2].forEach((bx) => {
      const lowerWin = new THREE.Mesh(new THREE.BoxGeometry(3.3, 2.5, 0.16), glassMat);
      lowerWin.position.set(bx, 1.5, 4.12);
      const upperWin = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.9, 0.16), glassMat);
      upperWin.position.set(bx, 5.5, 4.12);
      g.add(lowerWin, upperWin);
    });

    const tex = makeFasciaTexture(
      title || 'KANO PLAZA',
      'SHOPPING COMPLEX · PHONES · SUPERMARKET',
      '#064e3b',
      '#facc15',
    );
    const sign = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.85, 0.18), new THREE.MeshBasicMaterial({ map: tex }));
    sign.position.set(0, 7.1, 4.35);
    g.add(sign);
    return g;
  }

  if (kind === 'rufaidah') {
    // Crisp white & royal-blue Rufaidah Yoghurt branded stand/depot
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.2, 4.2), whiteMat);
    body.position.y = 1.6;
    g.add(body);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.42, 1.8), blueMat);
    awning.position.set(0, 2.65, 2.5);
    awning.rotation.x = 0.22;
    g.add(awning);
    const cooler = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.25, 0.9), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.22 }));
    cooler.position.set(0, 0.65, 2.48);
    g.add(cooler);

    const tex = makeFasciaTexture(
      'RUFAIDAH YOGHURT',
      'FRESH & COLD · FURA DA NONO · JUICE',
      '#1e3a8a',
      '#38bdf8',
      '#ffffff',
      '#bae6fd',
    );
    const sign = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.15, 0.14), new THREE.MeshBasicMaterial({ map: tex }));
    sign.position.set(0, 3.7, 2.18);
    g.add(sign);
    return g;
  }

  // Provision Store
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.62 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.0, 3.8), creamMat);
  body.position.y = 1.5;
  g.add(body);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.95, 0.8), tealMat);
  counter.position.set(0, 0.48, 2.1);
  g.add(counter);
  // Colorful stacked provision cartons
  [0xef4444, 0xfacc15, 0x22c55e, 0x3b82f6, 0xf97316].forEach((hex, idx) => {
    const cBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.52, 0.58),
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7 }),
    );
    cBox.position.set(-1.5 + idx * 0.75, 1.22, 2.08);
    g.add(cBox);
  });
  const tex = makeFasciaTexture(
    'PROVISION STORE',
    'DRINKS · MILK · BISCUITS · PURE WATER',
    '#115e59',
    '#facc15',
  );
  const sign = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.1, 0.14), new THREE.MeshBasicMaterial({ map: tex }));
  sign.position.set(0, 3.45, 1.98);
  g.add(sign);
  return g;
}

/**
 * Builds a colorful roadside Kano market table piled with real goods:
 * - pepper-table: red tatashe, scotch bonnet attarugu & onions
 * - fruit-table: dates (dabino), green guava, yellow bananas & oranges
 * - meat-table: fresh butcher meat / suya grill table with spice bowls
 */
export function buildRoadsideTable(kind: 'pepper-table' | 'fruit-table' | 'meat-table'): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 1.35), woodMat);
  top.position.y = 0.88;
  g.add(top);

  const legGeo = new THREE.BoxGeometry(0.1, 0.86, 0.1);
  [[-1.4, -0.52], [1.4, -0.52], [-1.4, 0.52], [1.4, 0.52]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(lx, 0.43, lz);
    g.add(leg);
  });

  // Striped market umbrella/canopy pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.35, 6), woodMat);
  pole.position.set(0, 1.9, -0.35);
  g.add(pole);

  const canopyColor = kind === 'pepper-table' ? 0xdc2626 : kind === 'fruit-table' ? 0x16a34a : 0x92400e;
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(1.95, 0.6, 8),
    new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.78 }),
  );
  canopy.position.set(0, 2.95, -0.1);
  g.add(canopy);

  // Produce pyramids piled visibly on table
  if (kind === 'pepper-table') {
    [
      { x: -1.0, col: 0xdc2626 }, // red tatashe pepper
      { x: -0.32, col: 0xef4444 }, // tomatoes
      { x: 0.36, col: 0xf97316 }, // attarugu scotch bonnet
      { x: 1.0, col: 0x7e22ce }, // Kano red onions
    ].forEach((p) => {
      const pile = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.34, 7),
        new THREE.MeshStandardMaterial({ color: p.col, roughness: 0.55 }),
      );
      pile.position.set(p.x, 1.11, 0);
      g.add(pile);
    });
  } else if (kind === 'fruit-table') {
    [
      { x: -1.0, col: 0x451a03 }, // dates (dabino)
      { x: -0.35, col: 0x4ade80 }, // green guava
      { x: 0.35, col: 0xf97316 }, // sweet oranges
      { x: 1.0, col: 0xfacc15 }, // ripe bananas
    ].forEach((p) => {
      const pile = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 7, 6),
        new THREE.MeshStandardMaterial({ color: p.col, roughness: 0.48 }),
      );
      pile.scale.set(1.05, 0.65, 1.0);
      pile.position.set(p.x, 1.08, 0);
      g.add(pile);
    });
  } else {
    // Meat / Suya table with grill tray
    const meatMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55 });
    const tray = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.92), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }));
    tray.position.set(0, 1.0, 0);
    g.add(tray);
    [-0.9, -0.3, 0.3, 0.9].forEach((mx) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.52), meatMat);
      slab.position.set(mx, 1.12, 0);
      g.add(slab);
    });
  }

  // Tiny overhead label placard on table front
  const label =
    kind === 'pepper-table'
      ? ['PEPPER & TOMATOES', 'TATASHE · ONIONS', '#991b1b', '#facc15']
      : kind === 'fruit-table'
        ? ['DATES & FRUITS', 'DABINO · GUAVA · ORANGE', '#14532d', '#fde047']
        : ['FRESH MEAT & SUYA', 'TSIRE · KILISHI · YAJI', '#7c2d12', '#fca5a5'];
  const tex = makeFasciaTexture(label[0], label[1], label[2], label[3]);
  const placard = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.56, 0.08), new THREE.MeshBasicMaterial({ map: tex }));
  placard.position.set(0, 2.22, 0.5);
  g.add(placard);

  return g;
}


