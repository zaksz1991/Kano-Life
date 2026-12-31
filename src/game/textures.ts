import * as THREE from 'three';

export interface ProceduralTexturePack {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  lateriteGround: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  buildingMaps: THREE.CanvasTexture[];
  buildingRoughness: THREE.CanvasTexture;
  marketAwning: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  plateTexture: THREE.CanvasTexture;
  billboardMaps: THREE.CanvasTexture[];
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  tex: THREE.CanvasTexture,
  maxAnisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(16, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const all: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // 1. Asphalt Road Surface (sun-baked warm weathered Kano charcoal with Sahel dust edges)
  const [ac, actx] = makeCanvas(512, 512);
  actx.fillStyle = '#56534e';
  actx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 68 + Math.floor(Math.random() * 38);
    const warm = Math.floor(Math.random() * 8);
    actx.fillStyle = `rgb(${v + warm}, ${v + 2}, ${v - 2})`;
    actx.fillRect(x, y, 2, 2);
  }
  // Subtle dusty shoulders on left and right edges
  const leftDust = actx.createLinearGradient(0, 0, 56, 0);
  leftDust.addColorStop(0, 'rgba(196, 148, 102, 0.52)');
  leftDust.addColorStop(1, 'rgba(196, 148, 102, 0)');
  actx.fillStyle = leftDust;
  actx.fillRect(0, 0, 56, 512);
  const rightDust = actx.createLinearGradient(456, 0, 512, 0);
  rightDust.addColorStop(0, 'rgba(196, 148, 102, 0)');
  rightDust.addColorStop(1, 'rgba(196, 148, 102, 0.52)');
  actx.fillStyle = rightDust;
  actx.fillRect(456, 0, 56, 512);
  // Subtle tire tracks & crisp aggregate micro-contrast for road readability
  actx.fillStyle = 'rgba(38, 35, 32, 0.28)';
  actx.fillRect(112, 0, 44, 512);
  actx.fillRect(356, 0, 44, 512);
  actx.fillStyle = 'rgba(218, 210, 198, 0.08)';
  for (let i = 0; i < 1600; i++) {
    actx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5);
  }
  const asphaltMap = track(configureTexture(new THREE.CanvasTexture(ac), maxAnisotropy, true, 1, 1));

  // Asphalt roughness
  const [arc, arctx] = makeCanvas(256, 256);
  arctx.fillStyle = '#cfcfcf';
  arctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const g = 175 + Math.floor(Math.random() * 70);
    arctx.fillStyle = `rgb(${g},${g},${g})`;
    arctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const asphaltRoughness = track(configureTexture(new THREE.CanvasTexture(arc), maxAnisotropy, false, 1, 1));

  // 2. Sahel Laterite Ground (warm sunlit terracotta sand with dry scrub speckles)
  const [lc, lctx] = makeCanvas(512, 512);
  lctx.fillStyle = '#cca072';
  lctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 178 + Math.floor(Math.random() * 48);
    const g = 134 + Math.floor(Math.random() * 40);
    const b = 90 + Math.floor(Math.random() * 28);
    lctx.fillStyle = `rgb(${r},${g},${b})`;
    lctx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 2);
  }
  // Faint dune streaks
  for (let i = 0; i < 32; i++) {
    lctx.fillStyle = 'rgba(155, 108, 66, 0.14)';
    lctx.fillRect(0, Math.random() * 512, 512, 3 + Math.random() * 6);
  }
  const lateriteGround = track(configureTexture(new THREE.CanvasTexture(lc), maxAnisotropy, true, 24, 24));

  // 3. Sidewalk / Interlock Pavers
  const [sc, sctx] = makeCanvas(256, 256);
  sctx.fillStyle = '#a89a87';
  sctx.fillRect(0, 0, 256, 256);
  sctx.strokeStyle = 'rgba(72, 58, 46, 0.35)';
  sctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    const offset = ((y / 32) % 2) * 16;
    for (let x = -16; x < 272; x += 32) {
      const shade = 152 + Math.floor(Math.random() * 28);
      sctx.fillStyle = `rgb(${shade}, ${shade - 14}, ${shade - 28})`;
      sctx.fillRect(x + offset + 1, y + 1, 30, 30);
      sctx.strokeRect(x + offset, y, 32, 32);
    }
  }
  const sidewalkMap = track(configureTexture(new THREE.CanvasTexture(sc), maxAnisotropy, true, 3, 3));

  // 4. Kano Architectural Facades (Hausa tubali earth plaster, cream/ochre/terracotta/emerald modern plaza)
  const palettes = [
    { wall: '#c9885b', trim: '#f2e4ce', win: '#1f2d38', accent: '#9a3412' }, // Terracotta tubali
    { wall: '#e2cfa8', trim: '#a66538', win: '#23313f', accent: '#b45309' }, // Warm sandstone plaster
    { wall: '#d6a468', trim: '#f7eedb', win: '#1c2b36', accent: '#14532d' }, // Golden ochre market building
    { wall: '#d8d2c7', trim: '#0f766e', win: '#1e3242', accent: '#d97706' }, // Modern Kano plaza
  ];

  const buildingMaps = palettes.map((pal) => {
    const [bc, bctx] = makeCanvas(512, 512);
    bctx.fillStyle = pal.wall;
    bctx.fillRect(0, 0, 512, 512);

    // Subtle plaster grain
    for (let i = 0; i < 6500; i++) {
      const alpha = Math.random() * 0.08;
      bctx.fillStyle = Math.random() > 0.5 ? `rgba(255,248,230,${alpha})` : `rgba(60,30,15,${alpha})`;
      bctx.fillRect(Math.random() * 512, Math.random() * 512, 4, 4);
    }

    // Horizontal Hausa decorative frieze band (zayyana motif)
    bctx.fillStyle = pal.trim;
    bctx.fillRect(0, 18, 512, 22);
    bctx.fillRect(0, 240, 512, 12);
    bctx.fillStyle = pal.accent;
    for (let x = 0; x < 512; x += 32) {
      bctx.beginPath();
      bctx.moveTo(x + 16, 20);
      bctx.lineTo(x + 28, 38);
      bctx.lineTo(x + 4, 38);
      bctx.closePath();
      bctx.fill();
    }

    // Ground floor shopfronts / arches
    for (let x = 24; x < 490; x += 118) {
      bctx.fillStyle = pal.trim;
      bctx.fillRect(x - 6, 360, 96, 152);
      bctx.fillStyle = '#251a14';
      bctx.beginPath();
      bctx.arc(x + 42, 410, 40, Math.PI, 0);
      bctx.lineTo(x + 82, 512);
      bctx.lineTo(x + 2, 512);
      bctx.closePath();
      bctx.fill();
      // Subtle awning overhang stripe
      bctx.fillStyle = pal.accent;
      bctx.fillRect(x - 8, 344, 100, 20);
    }

    // Upper floor recessed windows
    const rows = [78, 162, 268];
    rows.forEach((ry) => {
      for (let x = 36; x < 480; x += 92) {
        bctx.fillStyle = pal.trim;
        bctx.fillRect(x - 5, ry - 5, 58, 56);
        bctx.fillStyle = pal.win;
        bctx.fillRect(x, ry, 48, 46);
        // Window reflection sheen
        bctx.fillStyle = 'rgba(255, 224, 165, 0.25)';
        bctx.beginPath();
        bctx.moveTo(x, ry + 46);
        bctx.lineTo(x + 26, ry);
        bctx.lineTo(x + 38, ry);
        bctx.lineTo(x + 12, ry + 46);
        bctx.closePath();
        bctx.fill();
        // Mullion
        bctx.fillStyle = pal.trim;
        bctx.fillRect(x + 22, ry, 3, 46);
      }
    });

    // Bottom weathering gradient
    const baseGrad = bctx.createLinearGradient(0, 440, 0, 512);
    baseGrad.addColorStop(0, 'rgba(92, 54, 28, 0)');
    baseGrad.addColorStop(1, 'rgba(92, 54, 28, 0.42)');
    bctx.fillStyle = baseGrad;
    bctx.fillRect(0, 440, 512, 72);

    return track(configureTexture(new THREE.CanvasTexture(bc), maxAnisotropy, true, 1, 1));
  });

  // Building roughness map
  const [brc, brctx] = makeCanvas(256, 256);
  brctx.fillStyle = '#dcdcdc';
  brctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const v = 190 + Math.floor(Math.random() * 55);
    brctx.fillStyle = `rgb(${v},${v},${v})`;
    brctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  const buildingRoughness = track(configureTexture(new THREE.CanvasTexture(brc), maxAnisotropy, false, 1, 1));

  // 5. Market Awning (striped fabric)
  const [mc, mctx] = makeCanvas(256, 256);
  const stripes = ['#dc2626', '#fef3c7', '#047857', '#fef3c7', '#d97706', '#fef3c7'];
  const sw = 256 / stripes.length;
  stripes.forEach((col, i) => {
    mctx.fillStyle = col;
    mctx.fillRect(i * sw, 0, sw + 1, 256);
  });
  const marketAwning = track(configureTexture(new THREE.CanvasTexture(mc), maxAnisotropy, true, 1, 1));

  // 6. Soft radial contact shadow
  const [cc, cctx] = makeCanvas(128, 128);
  const rad = cctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  rad.addColorStop(0, 'rgba(12, 8, 5, 0.72)');
  rad.addColorStop(0.55, 'rgba(12, 8, 5, 0.32)');
  rad.addColorStop(1, 'rgba(12, 8, 5, 0)');
  cctx.fillStyle = rad;
  cctx.fillRect(0, 0, 128, 128);
  const contactShadow = track(new THREE.CanvasTexture(cc));
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 7. Kano License Plate Texture (supersampled 512x256 for crisp close-up legibility)
  const [pc, pctx] = makeCanvas(512, 256);
  pctx.fillStyle = '#f8fafc';
  pctx.fillRect(0, 0, 512, 256);
  pctx.strokeStyle = '#15803d';
  pctx.lineWidth = 18;
  pctx.strokeRect(10, 10, 492, 236);
  pctx.fillStyle = '#15803d';
  pctx.font = '800 58px system-ui, -apple-system, sans-serif';
  pctx.textAlign = 'center';
  pctx.fillText('KANO', 256, 84);
  pctx.fillStyle = '#0f172a';
  pctx.font = '900 102px monospace';
  pctx.fillText('KN-402', 256, 198);
  const plateTexture = track(configureTexture(new THREE.CanvasTexture(pc), maxAnisotropy, true, 1, 1));
  plateTexture.wrapS = THREE.ClampToEdgeWrapping;
  plateTexture.wrapT = THREE.ClampToEdgeWrapping;

  // 8. Local Sponsor / City Welcome Billboards (supersampled 1024x512 crisp vector lettering)
  const billboardSpecs = [
    { bg: '#064e3b', accent: '#fbbf24', title: 'BARKA DA ZUWA', sub: 'KANO CITY · CENTER OF COMMERCE' },
    { bg: '#7c2d12', accent: '#fde68a', title: 'KASUWAR KURMI', sub: 'SPICES · TEXTILES · LEATHER' },
    { bg: '#1e3a8a', accent: '#fbbf24', title: 'KANO RUN EXPRESS', sub: 'SAFE RIDES · FAIR FARES' },
  ];
  const billboardMaps = billboardSpecs.map((spec) => {
    const [bbc, bbctx] = makeCanvas(1024, 512);
    bbctx.fillStyle = spec.bg;
    bbctx.fillRect(0, 0, 1024, 512);
    bbctx.strokeStyle = spec.accent;
    bbctx.lineWidth = 22;
    bbctx.strokeRect(18, 18, 988, 476);
    bbctx.strokeStyle = 'rgba(255,255,255,0.28)';
    bbctx.lineWidth = 4;
    bbctx.strokeRect(42, 42, 940, 428);
    bbctx.textAlign = 'center';
    bbctx.textBaseline = 'middle';
    bbctx.lineWidth = 8;
    bbctx.strokeStyle = 'rgba(0,0,0,0.65)';
    bbctx.font = '900 94px system-ui, -apple-system, sans-serif';
    bbctx.strokeText(spec.title, 512, 224, 920);
    bbctx.fillStyle = spec.accent;
    bbctx.fillText(spec.title, 512, 224, 920);
    bbctx.font = '800 42px system-ui, -apple-system, sans-serif';
    bbctx.strokeStyle = 'rgba(0,0,0,0.5)';
    bbctx.lineWidth = 5;
    bbctx.strokeText(spec.sub, 512, 336, 900);
    bbctx.fillStyle = '#f8fafc';
    bbctx.fillText(spec.sub, 512, 336, 900);
    const t = track(configureTexture(new THREE.CanvasTexture(bbc), maxAnisotropy, true, 1, 1));
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  });

  return {
    asphaltMap,
    asphaltRoughness,
    lateriteGround,
    sidewalkMap,
    buildingMaps,
    buildingRoughness,
    marketAwning,
    contactShadow,
    plateTexture,
    billboardMaps,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
