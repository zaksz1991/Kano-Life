import * as THREE from 'three';

export interface KanoBuildingSignSpec {
  id: string;
  title: string;
  subtitle: string;
  bgHex: string;
  accentHex: string;
  x: number;
  z: number;
  y: number;
  rotY: number;
  width?: number;
  height?: number;
  twinPost?: boolean;
}

/**
 * Crisp 3D title signboards for Kano's iconic buildings, Top 10 markets,
 * heritage monuments, hospitals, malls, gates, plazas, and campus landmarks.
 * Placed safely on sidewalks/block centers away from roads & RuffNeck billboards.
 */
export const KANO_BUILDING_SIGNS: KanoBuildingSignSpec[] = [
  // Heritage & Royal Landmarks
  {
    id: 'gidan-rumfa',
    title: 'GIDAN RUMFA',
    subtitle: "Emir's Palace · Est. 15th Century",
    bgHex: '#451a03',
    accentHex: '#facc15',
    x: -60,
    z: -130,
    y: 5.4,
    rotY: 0,
    width: 9.6,
    height: 1.9,
    twinPost: true,
  },
  {
    id: 'gidan-makama',
    title: 'GIDAN MAKAMA MUSEUM',
    subtitle: 'Kano National Monument',
    bgHex: '#78350f',
    accentHex: '#fde68a',
    x: -90,
    z: -140.5,
    y: 5.8,
    rotY: 0,
    width: 10.2,
    height: 1.95,
    twinPost: true,
  },
  {
    id: 'central-mosque',
    title: 'KANO CENTRAL MOSQUE',
    subtitle: 'Great Jumu’ah Mosque · Mandawari',
    bgHex: '#064e3b',
    accentHex: '#facc15',
    x: -90,
    z: -74.5,
    y: 6.2,
    rotY: 0,
    width: 10.8,
    height: 2.0,
    twinPost: true,
  },
  {
    id: 'kakaki-monument',
    title: 'KAKAKI MONUMENT PLAZA',
    subtitle: 'Royal Trumpet Heritage',
    bgHex: '#7f1d1d',
    accentHex: '#fbbf24',
    x: 30,
    z: -79.5,
    y: 4.9,
    rotY: 0,
    width: 8.8,
    height: 1.7,
    twinPost: true,
  },
  {
    id: 'badalar-kano',
    title: 'BADALAR KANO WALL',
    subtitle: 'Ancient City Ramparts',
    bgHex: '#57534e',
    accentHex: '#f59e0b',
    x: -29.5,
    z: -140.0,
    y: 5.1,
    rotY: 0,
    width: 8.6,
    height: 1.65,
    twinPost: true,
  },
  {
    id: 'kofar-dan-agundi-sign',
    title: 'KOFAR DAN AGUNDI',
    subtitle: 'Historic Gate · Est. 1499',
    bgHex: '#991b1b',
    accentHex: '#fef3c7',
    x: 29.5,
    z: -140.0,
    y: 5.1,
    rotY: 0,
    width: 8.6,
    height: 1.65,
    twinPost: true,
  },
  {
    id: 'dala-hill-gate',
    title: 'DALA HILL GATE',
    subtitle: 'Dutsen Dala · Historic Kano',
    bgHex: '#7c2d12',
    accentHex: '#fde047',
    x: -228,
    z: 108,
    y: 5.0,
    rotY: Math.PI / 4,
    width: 8.6,
    height: 1.65,
    twinPost: true,
  },

  // Top 10 Largest Markets in Kano State
  {
    id: 'mkt-dawanau',
    title: 'DAWANAU MARKET',
    subtitle: 'No. 1 Grain Market in West Africa',
    bgHex: '#0c4a6e',
    accentHex: '#38bdf8',
    x: -228,
    z: -168,
    y: 5.6,
    rotY: 0,
    width: 9.8,
    height: 1.85,
    twinPost: true,
  },
  {
    id: 'mkt-sabon-gari',
    title: 'SABON GARI MARKET',
    subtitle: 'Electronics, Textiles & General',
    bgHex: '#075985',
    accentHex: '#7dd3fc',
    x: 106,
    z: -48,
    y: 5.5,
    rotY: 0,
    width: 9.4,
    height: 1.8,
    twinPost: true,
  },
  {
    id: 'mkt-kantin-kwari',
    title: 'KANTIN KWARI MARKET',
    subtitle: 'Fabrics, Lace & Textiles Hub',
    bgHex: '#831843',
    accentHex: '#f9a8d4',
    x: 48,
    z: -108,
    y: 5.4,
    rotY: 0,
    width: 9.8,
    height: 1.8,
    twinPost: true,
  },
  {
    id: 'mkt-kurmi',
    title: 'KURMI MARKET',
    subtitle: 'Founded 15th C. · Crafts & Spices',
    bgHex: '#9a3412',
    accentHex: '#fde047',
    x: -106,
    z: -48,
    y: 5.5,
    rotY: 0,
    width: 9.2,
    height: 1.8,
    twinPost: true,
  },
  {
    id: 'mkt-wambai',
    title: 'WAMBAI MARKET',
    subtitle: 'Kasuwar Wambai · Traders Hub',
    bgHex: '#92400e',
    accentHex: '#fcd34d',
    x: -48,
    z: -48,
    y: 5.1,
    rotY: 0,
    width: 8.6,
    height: 1.7,
    twinPost: true,
  },
  {
    id: 'mkt-singer',
    title: 'SINGER MARKET',
    subtitle: 'Wholesale Food & Provisions',
    bgHex: '#854d0e',
    accentHex: '#fef08a',
    x: 48,
    z: -48,
    y: 5.1,
    rotY: 0,
    width: 8.6,
    height: 1.7,
    twinPost: true,
  },
  {
    id: 'mkt-kofar-wambai',
    title: 'KOFAR WAMBAI MARKET',
    subtitle: 'Clothing, Shoes & Accessories',
    bgHex: '#c2410c',
    accentHex: '#fed7aa',
    x: -108,
    z: -108,
    y: 5.1,
    rotY: 0,
    width: 9.6,
    height: 1.7,
    twinPost: true,
  },
  {
    id: 'mkt-farm-centre',
    title: 'FARM CENTRE GSM MARKET',
    subtitle: 'Phones, Laptops & Tech Hub',
    bgHex: '#1e3a8a',
    accentHex: '#60a5fa',
    x: 168,
    z: 72,
    y: 5.4,
    rotY: -Math.PI / 2,
    width: 10.2,
    height: 1.8,
    twinPost: true,
  },
  {
    id: 'mkt-galadima',
    title: 'GALADIMA MARKET',
    subtitle: 'Produce, Spices & Tailors',
    bgHex: '#14532d',
    accentHex: '#4ade80',
    x: 108,
    z: -168,
    y: 5.1,
    rotY: 0,
    width: 8.8,
    height: 1.7,
    twinPost: true,
  },
  {
    id: 'mkt-yankaba',
    title: 'YANKABA MARKET',
    subtitle: 'Fresh Tomatoes, Pepper & Produce',
    bgHex: '#991b1b',
    accentHex: '#fca5a5',
    x: 168,
    z: -108,
    y: 5.1,
    rotY: -Math.PI / 2,
    width: 8.8,
    height: 1.7,
    twinPost: true,
  },

  // Malls, Plazas & Transport Terminals
  {
    id: 'ado-bayero-mall',
    title: 'ADO BAYERO MALL',
    subtitle: 'Shoprite · Zoo Road Shopping',
    bgHex: '#0f172a',
    accentHex: '#f59e0b',
    x: 33.5,
    z: 152,
    y: 8.8,
    rotY: -Math.PI / 2,
    width: 11.4,
    height: 2.1,
    twinPost: false,
  },
  {
    id: 'sufi-mart',
    title: 'SUFI MART HYPERMARKET',
    subtitle: 'Groceries · Everyday Essentials',
    bgHex: '#1e293b',
    accentHex: '#38bdf8',
    x: -90,
    z: 39.2,
    y: 6.4,
    rotY: 0,
    width: 10.6,
    height: 1.9,
    twinPost: true,
  },
  {
    id: 'sabon-gari-mall',
    title: 'SABON GARI PLAZA',
    subtitle: 'Commercial Mall & Offices',
    bgHex: '#1e1b4b',
    accentHex: '#c084fc',
    x: 90,
    z: -17.5,
    y: 5.5,
    rotY: 0,
    width: 9.2,
    height: 1.75,
    twinPost: true,
  },
  {
    id: 'kano-city-plaza',
    title: 'KANO CITY PLAZA',
    subtitle: 'Zoo Road Business Centre',
    bgHex: '#172554',
    accentHex: '#fbbf24',
    x: 24.5,
    z: 36,
    y: 5.2,
    rotY: -Math.PI / 2,
    width: 8.4,
    height: 1.6,
    twinPost: true,
  },
  {
    id: 'keke-terminal',
    title: 'KEKE NAPEP STATION',
    subtitle: 'Central Adaidaita Sahu Terminal',
    bgHex: '#065f46',
    accentHex: '#facc15',
    x: 30,
    z: -16.5,
    y: 5.2,
    rotY: 0,
    width: 9.6,
    height: 1.75,
    twinPost: true,
  },
  {
    id: 'makia-airport',
    title: 'MAKIA AIRPORT TERMINAL',
    subtitle: 'Mallam Aminu Kano Int’l Airport',
    bgHex: '#0f172a',
    accentHex: '#38bdf8',
    x: 150,
    z: 136,
    y: 7.4,
    rotY: Math.PI,
    width: 11.8,
    height: 2.1,
    twinPost: true,
  },

  // Civic, Health, Education, Park & Industrial Districts
  {
    id: 'murtala-hospital',
    title: 'MURTALA HOSPITAL',
    subtitle: 'General Care · Pharmacy & Clinic',
    bgHex: '#14532d',
    accentHex: '#f8fafc',
    x: -48,
    z: 12,
    y: 5.3,
    rotY: Math.PI / 2,
    width: 9.2,
    height: 1.75,
    twinPost: true,
  },
  {
    id: 'akth-hospital',
    title: 'AMINU KANO HOSPITAL',
    subtitle: 'Teaching Hospital · Health Wing',
    bgHex: '#064e3b',
    accentHex: '#6ee7b7',
    x: 108,
    z: 108,
    y: 5.3,
    rotY: 0,
    width: 9.6,
    height: 1.75,
    twinPost: true,
  },
  {
    id: 'buk-campus',
    title: 'BAYERO UNIVERSITY (BUK)',
    subtitle: 'Education & Research Hub',
    bgHex: '#1e3a8a',
    accentHex: '#fde047',
    x: -168,
    z: 12,
    y: 5.4,
    rotY: 0,
    width: 10.4,
    height: 1.85,
    twinPost: true,
  },
  {
    id: 'bompai-industrial',
    title: 'BOMPAI INDUSTRIAL ZONE',
    subtitle: 'Factories, Warehouses & Logistics',
    bgHex: '#334155',
    accentHex: '#f59e0b',
    x: 228,
    z: 228,
    y: 5.4,
    rotY: Math.PI,
    width: 10.4,
    height: 1.85,
    twinPost: true,
  },
  {
    id: 'nassarawa-park',
    title: 'NASSARAWA GRA PARK',
    subtitle: 'Green Shade & Community Rest',
    bgHex: '#166534',
    accentHex: '#bef264',
    x: 35,
    z: 18,
    y: 4.8,
    rotY: 0,
    width: 8.8,
    height: 1.65,
    twinPost: true,
  },
  {
    id: 'kofar-nassarawa-info',
    title: 'KOFAR NASSARAWA',
    subtitle: 'Old City Commercial Heart',
    bgHex: '#713f12',
    accentHex: '#fde68a',
    x: -22.2,
    z: 36,
    y: 4.1,
    rotY: Math.PI - 0.35,
    width: 8.6,
    height: 1.65,
    twinPost: true,
  },
  {
    id: 'zoo-road-gantry',
    title: 'WELCOME TO KANO · ZOO ROAD',
    subtitle: '← Kurmi Market  |  Sabon Gari Market →',
    bgHex: '#064e3b',
    accentHex: '#facc15',
    x: 0,
    z: 232,
    y: 5.9,
    rotY: Math.PI,
    width: 14.5,
    height: 1.95,
    twinPost: true,
  },
  {
    id: 'kofar-south-gantry',
    title: 'KANO CITY · KOFAR NASSARAWA',
    subtitle: 'Emir’s Palace · Kurmi · Sabon Gari',
    bgHex: '#451a03',
    accentHex: '#facc15',
    x: 0,
    z: -18,
    y: 5.9,
    rotY: 0,
    width: 14.5,
    height: 1.95,
    twinPost: true,
  },
  {
    id: 'opening-kurmi-dir',
    title: 'KURMI & GIDAN RUMFA ←',
    subtitle: 'Emir’s Palace · Central Mosque',
    bgHex: '#9a3412',
    accentHex: '#fde047',
    x: -22.2,
    z: 70,
    y: 4.2,
    rotY: Math.PI - 0.28,
    width: 8.8,
    height: 1.65,
    twinPost: true,
  },
  {
    id: 'opening-sabon-dir',
    title: 'SABON GARI & MALL →',
    subtitle: 'Ado Bayero Mall · Farm Centre GSM',
    bgHex: '#075985',
    accentHex: '#7dd3fc',
    x: 22.2,
    z: 70,
    y: 4.2,
    rotY: Math.PI + 0.28,
    width: 8.8,
    height: 1.65,
    twinPost: true,
  },
];

function createBuildingSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich dark-tinted backdrop with high-contrast architectural border
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Bold top/bottom accent strips
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, canvas.width, 16);
    ctx.fillRect(0, canvas.height - 14, canvas.width, 14);

    // Inner hairline frame
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 24, canvas.width - 28, canvas.height - 46);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 2;
    ctx.shadowOffsetY = 1;

    // Crisp ultra-bold title with sharp dark edge for long-distance readability
    const fontSize = title.length > 24 ? 54 : title.length > 18 ? 64 : 74;
    ctx.font = `900 ${fontSize}px system-ui, -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeText(title, canvas.width / 2, 102, canvas.width - 64);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(title, canvas.width / 2, 102, canvas.width - 64);

    // Crisp bold subtitle
    ctx.font = '800 40px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(subtitle, canvas.width / 2, 184, canvas.width - 64);
    ctx.fillStyle = accentHex;
    ctx.fillText(subtitle, canvas.width / 2, 184, canvas.width - 64);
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
  return tex;
}

export function mountKanoBuildingTitles(
  group: THREE.Group,
  maxAnisotropy: number,
): void {
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.55,
    metalness: 0.45,
  });
  const backingMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
    metalness: 0.25,
  });
  const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 1, 6);

  for (const spec of KANO_BUILDING_SIGNS) {
    const w = spec.width ?? 9.2;
    const h = spec.height ?? 1.95;
    const holder = new THREE.Group();
    holder.name = `kano-building-sign-${spec.id}`;
    holder.position.set(spec.x, 0.16, spec.z);
    holder.rotation.y = spec.rotY;

    const tex = createBuildingSignTexture(
      spec.title,
      spec.subtitle,
      spec.bgHex,
      spec.accentHex,
      maxAnisotropy,
    );
    const faceMat = new THREE.MeshBasicMaterial({
      map: tex,
      side: THREE.FrontSide,
      toneMapped: false,
      fog: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    // Solid slim backing plate for physical presence from both sides
    const plate = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), backingMat);
    plate.position.set(0, spec.y, 0);
    holder.add(plate);

    const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.08), faceMat);
    frontFace.position.set(0, spec.y, 0.14);
    holder.add(frontFace);

    const backFace = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.08), faceMat);
    backFace.position.set(0, spec.y, -0.14);
    backFace.rotation.y = Math.PI;
    holder.add(backFace);

    if (spec.twinPost !== false) {
      const postH = Math.max(2.0, spec.y - h * 0.45);
      const offsetX = w > 12 ? w * 0.51 : Math.max(2.2, w * 0.36);
      [-offsetX, offsetX].forEach((px) => {
        const post = new THREE.Mesh(postGeo, postMat);
        post.scale.set(1, postH, 1);
        post.position.set(px, postH * 0.5, 0);
        holder.add(post);
      });
    }

    group.add(holder);
  }
}
