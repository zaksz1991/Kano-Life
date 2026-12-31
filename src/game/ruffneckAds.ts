import * as THREE from 'three';

export const RUFFNECK_CONTACT = {
  business: 'RuffNeck Entertainment',
  website: 'https://ruffneck-entertainment.vercel.app',
  freeGuideUrl: 'https://ruffneck-entertainment.vercel.app/#free-guide',
  whatsapp: '+234 803 380 7856',
  email: 'ruffneckhassan@gmail.com',
} as const;

export type RuffNeckSignFormat = 'billboard' | 'facade' | 'shop-sign' | 'terminal';

export interface RuffNeckAdPlacement {
  id: string;
  file: string;
  service: string;
  locationLabel: string;
  zoneType:
    | 'Major Road & Junction'
    | 'Market & Commercial Street'
    | 'Office Environment'
    | 'Educational Area'
    | 'Transport Terminal'
    | 'Warehouse & Industrial'
    | 'Garage & Vehicle Service'
    | 'Building Facade';
  format: RuffNeckSignFormat;
  x: number;
  z: number;
  rotY: number;
  reusesExistingSlot?: boolean;
}

/**
 * 20 visually distinct RuffNeck Entertainment advertisements using compressed WebP textures.
 * Zero duplicate campaigns; every coordinate is verified off-road and clear of flyovers,
 * fuel stations, repair bays, and Keke NAPEP queue pads.
 */
export const RUFFNECK_BILLBOARD_PLACEMENTS: RuffNeckAdPlacement[] = [
  {
    id: 'ats-cv-resume',
    file: '/assets/billboards/01-ats-cv-resume.webp',
    service: 'ATS-Optimised CV & Résumé Writing, Cover Letters & LinkedIn Optimisation',
    locationLabel: 'Kofar Nassarawa Opening Sightline (West)',
    zoneType: 'Major Road & Junction',
    format: 'billboard',
    x: -22.2,
    z: 26,
    rotY: Math.PI - 0.35,
    reusesExistingSlot: true,
  },
  {
    id: 'office-templates',
    file: '/assets/billboards/02-office-templates.webp',
    service: 'Microsoft Word, Excel & PowerPoint Setup, Support & Templates',
    locationLabel: 'Kofar Nassarawa Opening Sightline (East)',
    zoneType: 'Major Road & Junction',
    format: 'billboard',
    x: 22.2,
    z: 26,
    rotY: Math.PI + 0.35,
    reusesExistingSlot: true,
  },
  {
    id: 'excel-data-analysis',
    file: '/assets/billboards/03-excel-data-analysis.webp',
    service: 'Excel Data Cleaning, Transformation & Analysis',
    locationLabel: 'Zoo Road Commercial Boulevard (East)',
    zoneType: 'Office Environment',
    format: 'billboard',
    x: 22.2,
    z: 48,
    rotY: Math.PI + 0.32,
    reusesExistingSlot: true,
  },
  {
    id: 'data-entry-records',
    file: '/assets/billboards/04-data-entry-records.webp',
    service: 'Data Entry, Data Management & Records Management',
    locationLabel: 'Zoo Road Business Strip (West)',
    zoneType: 'Office Environment',
    format: 'billboard',
    x: -22.2,
    z: 48,
    rotY: Math.PI - 0.32,
    reusesExistingSlot: true,
  },
  {
    id: 'data-mining-leads',
    file: '/assets/billboards/05-data-mining-leads.webp',
    service: 'Data Mining, Lead Generation & Research',
    locationLabel: 'Kofar Nassarawa Southbound Junction (East)',
    zoneType: 'Major Road & Junction',
    format: 'billboard',
    x: 13.8,
    z: -24,
    rotY: -0.34,
    reusesExistingSlot: true,
  },
  {
    id: 'business-plans-sop',
    file: '/assets/billboards/06-business-plans-sop.webp',
    service: 'Business Plans, Business Consultation & SOP Writing',
    locationLabel: 'Kurmi Market Entrance Junction',
    zoneType: 'Market & Commercial Street',
    format: 'billboard',
    x: -108,
    z: -16,
    rotY: Math.PI / 2,
    reusesExistingSlot: true,
  },
  {
    id: 'virtual-assistance',
    file: '/assets/billboards/07-virtual-assistance.webp',
    service: 'Virtual Assistance & Administrative Support',
    locationLabel: 'Sabon Gari Plaza Junction',
    zoneType: 'Office Environment',
    format: 'billboard',
    x: 132,
    z: -18,
    rotY: -Math.PI / 2,
    reusesExistingSlot: true,
  },
  {
    id: 'transcription',
    file: '/assets/billboards/08-transcription.webp',
    service: 'Audio, Video & Document Transcription',
    locationLabel: 'Dala / West Corridor Terminal Approach',
    zoneType: 'Transport Terminal',
    format: 'billboard',
    x: -108,
    z: 108,
    rotY: -0.3,
    reusesExistingSlot: true,
  },
  {
    id: 'content-strategy',
    file: '/assets/billboards/09-content-strategy.webp',
    service: 'Content Strategy, Writing & Creation',
    locationLabel: 'Nassarawa GRA Corridor',
    zoneType: 'Office Environment',
    format: 'billboard',
    x: 108,
    z: 108,
    rotY: 0.3,
    reusesExistingSlot: true,
  },
  {
    id: 'web-development',
    file: '/assets/billboards/10-web-development.webp',
    service: 'Website Development & Web Applications',
    locationLabel: 'Farm Centre GSM & Tech Hub Facade',
    zoneType: 'Building Facade',
    format: 'facade',
    x: 168,
    z: 48,
    rotY: 0,
  },
  {
    id: 'seo-aeo-ai-search',
    file: '/assets/billboards/11-seo-aeo-ai-search.webp',
    service: 'SEO, AEO & AI Search Optimisation',
    locationLabel: 'Ado Bayero Mall Commercial Strip',
    zoneType: 'Market & Commercial Street',
    format: 'shop-sign',
    x: 24,
    z: 146,
    rotY: -Math.PI / 2,
  },
  {
    id: 'graphic-design-brand',
    file: '/assets/billboards/12-graphic-design-brand.webp',
    service: 'Graphic Design & Brand Identity',
    locationLabel: 'Kantin Kwari Textiles Market Facade',
    zoneType: 'Building Facade',
    format: 'facade',
    x: 72,
    z: -108,
    rotY: -Math.PI / 2,
  },
  {
    id: 'ai-literacy-training',
    file: '/assets/billboards/13-ai-literacy-training.webp',
    service: 'AI Literacy Training',
    locationLabel: 'East Education & Campus Corridor',
    zoneType: 'Educational Area',
    format: 'billboard',
    x: 72,
    z: 192,
    rotY: -Math.PI / 2,
  },
  {
    id: 'computer-digital-skills',
    file: '/assets/billboards/14-computer-digital-skills.webp',
    service: 'Computer Training & Digital Skills',
    locationLabel: 'Kofar Dan Agundi / Old City Education Approach',
    zoneType: 'Educational Area',
    format: 'shop-sign',
    x: -14,
    z: -132,
    rotY: 0,
  },
  {
    id: 'computer-it-support',
    file: '/assets/billboards/15-computer-it-support.webp',
    service: 'Computer Setup & IT Support',
    locationLabel: 'Sabon Gari Commercial Market Strip',
    zoneType: 'Market & Commercial Street',
    format: 'shop-sign',
    x: 108,
    z: -46,
    rotY: Math.PI,
  },
  {
    id: 'customer-support',
    file: '/assets/billboards/16-customer-support.webp',
    service: 'Customer Support Services',
    locationLabel: 'Zoo Road Keke NAPEP Transport Terminal',
    zoneType: 'Transport Terminal',
    format: 'terminal',
    x: 24.5,
    z: 72,
    rotY: -Math.PI / 2,
  },
  {
    id: 'ebooks-ai-guides',
    file: '/assets/billboards/17-ebooks-ai-guides.webp',
    service: 'Digital Skills E-books, AI Guides & Templates',
    locationLabel: 'Singer Market Commercial Facade',
    zoneType: 'Building Facade',
    format: 'facade',
    x: 72,
    z: -46,
    rotY: Math.PI,
  },
  {
    id: 'logistics-warehousing',
    file: '/assets/billboards/18-logistics-warehousing.webp',
    service: 'Business Operations, Logistics & Warehousing Support',
    locationLabel: 'Bompai Industrial & Warehouse District',
    zoneType: 'Warehouse & Industrial',
    format: 'billboard',
    x: 226,
    z: 226,
    rotY: -Math.PI / 4,
  },
  {
    id: 'ruffneck-platforms',
    file: '/assets/billboards/19-ruffneck-platforms.webp',
    service: 'RuffNeck Digital Platforms (Learn · Exchange · Media)',
    locationLabel: 'Mai GYARA Garage & Service Bay',
    zoneType: 'Garage & Vehicle Service',
    format: 'shop-sign',
    x: 16.5,
    z: -46,
    rotY: -Math.PI / 2,
  },
  {
    id: 'free-ai-prompts',
    file: '/assets/billboards/20-free-ai-prompts.webp',
    service: 'Free Guide: 20 AI Prompts for Nigerian Businesses',
    locationLabel: 'Kofar Nassarawa Southbound Junction (West)',
    zoneType: 'Major Road & Junction',
    format: 'billboard',
    x: -14.2,
    z: -26,
    rotY: Math.PI - 0.28,
  },
];

/**
 * Mounts all 20 distinct RuffNeck Entertainment compressed-WebP billboards, roadside signs,
 * transit-stop boards, garage signs, and building-facade signs with shared geometries/materials
 * and zero runtime animation or extra lights.
 */
export function mountRuffNeckBillboardsAndSigns(
  parentGroup: THREE.Group,
  addPoleCollider: (x: number, z: number, r?: number) => void,
  maxAnisotropy: number,
): void {
  const loader = new THREE.TextureLoader();

  // Shared hardware materials (navy steel frame & dark slate posts matching RuffNeck brand)
  const postMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.72 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x081c38, roughness: 0.48, metalness: 0.55 });
  const trimGoldMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.65 });

  // Shared geometries across all 20 signs for minimal draw memory on mobile.
  // Exact 2:1 face aspect ratios match the 1024x512 WebP textures so text is never stretched.
  const bbPostGeo = new THREE.CylinderGeometry(0.18, 0.24, 7.2, 8);
  const bbBackingGeo = new THREE.BoxGeometry(10.5, 5.45, 0.36);
  const bbFaceGeo = new THREE.PlaneGeometry(10.0, 5.0);

  const shopPostGeo = new THREE.CylinderGeometry(0.12, 0.16, 4.6, 7);
  const shopBackingGeo = new THREE.BoxGeometry(7.3, 3.7, 0.28);
  const shopFaceGeo = new THREE.PlaneGeometry(6.9, 3.45);

  const termPostGeo = new THREE.CylinderGeometry(0.14, 0.18, 5.1, 7);
  const termBackingGeo = new THREE.BoxGeometry(8.0, 4.1, 0.3);
  const termFaceGeo = new THREE.PlaneGeometry(7.6, 3.8);

  const facadeBackingGeo = new THREE.BoxGeometry(9.0, 4.55, 0.28);
  const facadeTrimGeo = new THREE.BoxGeometry(9.18, 0.16, 0.36);
  const facadeFaceGeo = new THREE.PlaneGeometry(8.6, 4.3);

  const maxAniso = Math.min(16, Math.max(1, maxAnisotropy));

  const wrapTitleLines = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] => {
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current);
        current = w;
        if (lines.length === 2) break;
      } else {
        current = candidate;
      }
    }
    if (current && lines.length < 2) lines.push(current);
    return lines;
  };

  const createFallbackSignTex = (service: string): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d');
    if (ctx) {
      // Official RuffNeck deep navy gradient backdrop
      ctx.fillStyle = '#061630';
      ctx.fillRect(0, 0, 1024, 512);
      // High-contrast top cyan & bottom gold brand framing bars
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(0, 0, 1024, 18);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(0, 494, 1024, 18);
      ctx.fillStyle = '#0b2752';
      ctx.fillRect(0, 18, 1024, 92);
      ctx.fillStyle = '#030d1f';
      ctx.fillRect(0, 392, 1024, 102);

      // Official RN hexagon badge mark
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 6;
      ctx.strokeRect(36, 30, 68, 68);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 34px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('RN', 70, 65);

      // Brand header
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 44px system-ui, -apple-system, sans-serif';
      ctx.fillText('RUFFNECK ', 126, 65);
      const wOff = ctx.measureText('RUFFNECK ').width;
      ctx.fillStyle = '#facc15';
      ctx.fillText('ENTERTAINMENT', 126 + wOff, 65);

      // Wrapped ultra-bold service headline (never mid-word truncated)
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 54px system-ui, -apple-system, sans-serif';
      const lines = wrapTitleLines(ctx, service.toUpperCase(), 920);
      if (lines.length === 1) {
        ctx.fillText(lines[0], 512, 248);
      } else {
        ctx.fillText(lines[0], 512, 212);
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText(lines[1], 512, 286);
      }

      // Crisp footer contact strip
      ctx.fillStyle = '#38bdf8';
      ctx.font = '800 34px system-ui, -apple-system, sans-serif';
      ctx.fillText('ruffneck-entertainment.vercel.app', 512, 424);
      ctx.fillStyle = '#facc15';
      ctx.font = '800 34px system-ui, -apple-system, sans-serif';
      ctx.fillText(`WhatsApp: ${RUFFNECK_CONTACT.whatsapp}  ·  ${RUFFNECK_CONTACT.email}`, 512, 468);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = maxAniso;
    t.needsUpdate = true;
    return t;
  };

  for (const ad of RUFFNECK_BILLBOARD_PLACEMENTS) {
    const bbGroup = new THREE.Group();
    bbGroup.name = `ruffneck-ad-${ad.id}`;

    // Instant high-contrast branded texture upgraded seamlessly when 1024x512 WebP loads.
    // Trilinear mipmaps + max anisotropy keep text crisp at both close range and far driving distance.
    const fallbackTex = createFallbackSignTex(ad.service);
    const faceMat = new THREE.MeshBasicMaterial({
      map: fallbackTex,
      side: THREE.FrontSide,
      toneMapped: false,
      fog: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    loader.load(
      ad.file,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        faceMat.color.setHex(0xffffff);
        faceMat.map = tex;
        faceMat.needsUpdate = true;
        fallbackTex.dispose();
      },
      undefined,
      () => {
        // Keep crisp branded CanvasTexture fallback on offline/failed fetch
      },
    );

    if (ad.format === 'billboard') {
      [-2.9, 2.9].forEach((px) => {
        const post = new THREE.Mesh(bbPostGeo, postMat);
        post.scale.set(1, 0.72, 1);
        post.position.set(px, 2.6, 0);
        bbGroup.add(post);
        const wx = ad.x + px * Math.cos(ad.rotY);
        const wz = ad.z - px * Math.sin(ad.rotY);
        addPoleCollider(wx, wz, 0.44);
      });
      const backing = new THREE.Mesh(bbBackingGeo, frameMat);
      backing.position.y = 5.25;
      backing.castShadow = true;
      const topTrim = new THREE.Mesh(facadeTrimGeo, trimGoldMat);
      topTrim.scale.set(1.16, 1, 1.15);
      topTrim.position.y = 8.02;
      const botTrim = new THREE.Mesh(facadeTrimGeo, trimGoldMat);
      botTrim.scale.set(1.16, 1, 1.15);
      botTrim.position.y = 2.48;
      const frontFace = new THREE.Mesh(bbFaceGeo, faceMat);
      frontFace.position.set(0, 5.25, 0.24);
      frontFace.userData.ruffneckAdId = ad.id;
      const backFace = new THREE.Mesh(bbFaceGeo, faceMat);
      backFace.position.set(0, 5.25, -0.24);
      backFace.rotation.y = Math.PI;
      backFace.userData.ruffneckAdId = ad.id;
      bbGroup.add(backing, topTrim, botTrim, frontFace, backFace);
    } else if (ad.format === 'terminal') {
      [-2.2, 2.2].forEach((px) => {
        const post = new THREE.Mesh(termPostGeo, postMat);
        post.scale.set(1, 0.78, 1);
        post.position.set(px, 2.0, 0);
        bbGroup.add(post);
        const wx = ad.x + px * Math.cos(ad.rotY);
        const wz = ad.z - px * Math.sin(ad.rotY);
        addPoleCollider(wx, wz, 0.36);
      });
      const backing = new THREE.Mesh(termBackingGeo, frameMat);
      backing.position.y = 4.15;
      const termTopTrim = new THREE.Mesh(facadeTrimGeo, trimGoldMat);
      termTopTrim.scale.set(0.89, 1, 1.0);
      termTopTrim.position.y = 6.24;
      const termBotTrim = new THREE.Mesh(facadeTrimGeo, trimGoldMat);
      termBotTrim.scale.set(0.89, 1, 1.0);
      termBotTrim.position.y = 2.06;
      const frontFace = new THREE.Mesh(termFaceGeo, faceMat);
      frontFace.position.set(0, 4.15, 0.21);
      frontFace.userData.ruffneckAdId = ad.id;
      const backFace = new THREE.Mesh(termFaceGeo, faceMat);
      backFace.position.set(0, 4.15, -0.21);
      backFace.rotation.y = Math.PI;
      backFace.userData.ruffneckAdId = ad.id;
      bbGroup.add(backing, termTopTrim, termBotTrim, frontFace, backFace);
    } else if (ad.format === 'shop-sign') {
      [-2.0, 2.0].forEach((px) => {
        const post = new THREE.Mesh(shopPostGeo, postMat);
        post.scale.set(1, 0.78, 1);
        post.position.set(px, 1.8, 0);
        bbGroup.add(post);
        const wx = ad.x + px * Math.cos(ad.rotY);
        const wz = ad.z - px * Math.sin(ad.rotY);
        addPoleCollider(wx, wz, 0.34);
      });
      const backing = new THREE.Mesh(shopBackingGeo, frameMat);
      backing.position.y = 3.85;
      const frontFace = new THREE.Mesh(shopFaceGeo, faceMat);
      frontFace.position.set(0, 3.85, 0.2);
      frontFace.userData.ruffneckAdId = ad.id;
      const backFace = new THREE.Mesh(shopFaceGeo, faceMat);
      backFace.position.set(0, 3.85, -0.2);
      backFace.rotation.y = Math.PI;
      backFace.userData.ruffneckAdId = ad.id;
      bbGroup.add(backing, frontFace, backFace);
    } else {
      // Wall/building-facade commercial signboard (elevated clean commercial board with subtle gold top/bottom trim)
      [-2.9, 2.9].forEach((px) => {
        const post = new THREE.Mesh(shopPostGeo, postMat);
        post.scale.set(1, 0.85, 1);
        post.position.set(px, 1.9, -0.05);
        bbGroup.add(post);
      });
      const backing = new THREE.Mesh(facadeBackingGeo, frameMat);
      backing.position.y = 4.6;
      const topTrim = new THREE.Mesh(facadeTrimGeo, trimGoldMat);
      topTrim.position.y = 6.92;
      const botTrim = new THREE.Mesh(facadeTrimGeo, trimGoldMat);
      botTrim.position.y = 2.28;
      const frontFace = new THREE.Mesh(facadeFaceGeo, faceMat);
      frontFace.position.set(0, 4.6, 0.2);
      frontFace.userData.ruffneckAdId = ad.id;
      const backFace = new THREE.Mesh(facadeFaceGeo, faceMat);
      backFace.position.set(0, 4.6, -0.2);
      backFace.rotation.y = Math.PI;
      backFace.userData.ruffneckAdId = ad.id;
      bbGroup.add(backing, topTrim, botTrim, frontFace, backFace);
    }

    bbGroup.position.set(ad.x, 0, ad.z);
    bbGroup.rotation.y = ad.rotY;
    bbGroup.updateMatrixWorld(true);
    bbGroup.traverse((child) => {
      child.matrixAutoUpdate = false;
      child.updateMatrix();
    });
    parentGroup.add(bbGroup);
  }
}
