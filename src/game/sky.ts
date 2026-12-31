import * as THREE from 'three';

export interface SkyWeatherParams {
  dust: number;
  rain: number;
  storm: number;
  lightningFlash: number;
}

export interface AtmosphericSky {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  update: (sunDir: THREE.Vector3, sunElev: number, time: number, weather?: SkyWeatherParams) => void;
  dispose: () => void;
}

/**
 * Custom GLSL atmospheric sky dome with zenith-to-horizon gradient,
 * warm Harmattan sun scatter, tropical storm clouds, lightning flashes,
 * soft procedural drifting clouds, and night stars.
 */
export function createAtmosphericSky(): AtmosphericSky {
  const geo = new THREE.SphereGeometry(420, 32, 20);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.5).normalize() },
      uZenithColor: { value: new THREE.Color(0x2d6aa8) },
      uHorizonColor: { value: new THREE.Color(0xe8c99d) },
      uGroundColor: { value: new THREE.Color(0x8e623f) },
      uSunColor: { value: new THREE.Color(0xfff0c4) },
      uCloudColor: { value: new THREE.Color(0xfff5e6) },
      uCloudOpacity: { value: 0.42 },
      uCloudCoverage: { value: 0.47 },
      uSunStrength: { value: 1.0 },
      uStarStrength: { value: 0.0 },
      uLightning: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunColor;
      uniform vec3 uCloudColor;
      uniform float uCloudOpacity;
      uniform float uCloudCoverage;
      uniform float uSunStrength;
      uniform float uStarStrength;
      uniform float uLightning;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.54;
        for (int i = 0; i < 3; i++) {
          v += a * noise(p);
          p *= 2.08;
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;

        // Sky gradient
        vec3 sky = mix(uHorizonColor, uZenithColor, pow(clamp(h, 0.0, 1.0), 0.58));
        if (h < 0.0) {
          sky = mix(uHorizonColor, uGroundColor, clamp(-h * 3.5, 0.0, 1.0));
        }

        // Mie horizon & sun disc glow (diffuses gently under Harmattan dust & vanishes under thick rain)
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        sky += uSunColor * pow(sunDot, 10.0) * 0.34 * uSunStrength;
        sky += uSunColor * smoothstep(0.9965, 0.9992, sunDot) * 1.45 * uSunStrength;

        // Drifting Sahel high clouds / storm overcast
        if (h > 0.02 && uCloudOpacity > 0.01) {
          vec2 cloudUv = dir.xz / (h + 0.24) * 1.4 + vec2(uTime * 0.012, uTime * 0.006);
          float c = fbm(cloudUv);
          float mask = smoothstep(uCloudCoverage, uCloudCoverage + 0.31, c) * smoothstep(0.02, 0.22, h);
          vec3 cloudCol = mix(uCloudColor, uSunColor, pow(sunDot, 3.0) * 0.42 * uSunStrength);
          sky = mix(sky, cloudCol, mask * uCloudOpacity);
        }

        // Night stars
        if (uStarStrength > 0.01 && h > 0.08) {
          vec2 starUv = floor(dir.xz / (h + 0.1) * 115.0);
          float s = hash(starUv);
          float twinkle = smoothstep(0.992, 0.999, s);
          sky += vec3(0.92, 0.95, 1.0) * twinkle * uStarStrength * smoothstep(0.08, 0.35, h);
        }

        // Brief tropical lightning sheet flash across upper clouds
        if (uLightning > 0.01 && h > 0.0) {
          sky += vec3(0.76, 0.86, 1.0) * uLightning * (0.28 + 0.55 * clamp(h, 0.0, 1.0));
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;

  const dayZenith = new THREE.Color(0x3a82c9);
  const dayHorizon = new THREE.Color(0xf4dec0);
  const sunsetZenith = new THREE.Color(0x4c4076);
  const sunsetHorizon = new THREE.Color(0xf7a161);
  const nightZenith = new THREE.Color(0x13203b);
  const nightHorizon = new THREE.Color(0x2c3f63);

  const harmattanZenithDay = new THREE.Color(0xc4955e);
  const harmattanHorizonDay = new THREE.Color(0xe6be84);
  const harmattanZenithNight = new THREE.Color(0x33271d);
  const harmattanHorizonNight = new THREE.Color(0x523e2a);

  const rainZenithDay = new THREE.Color(0x4f5f72);
  const rainHorizonDay = new THREE.Color(0x8899ab);
  const stormZenithDay = new THREE.Color(0x2a3444);
  const stormHorizonDay = new THREE.Color(0x515f70);
  const rainZenithNight = new THREE.Color(0x0b1220);
  const rainHorizonNight = new THREE.Color(0x1c283b);

  const clearCloudCol = new THREE.Color(0xfff5e6);
  const rainCloudCol = new THREE.Color(0x5b697a);
  const stormCloudCol = new THREE.Color(0x2c3645);
  const harmattanCloudCol = new THREE.Color(0xe6c396);
  const tmpZ = new THREE.Color();
  const tmpH = new THREE.Color();
  const tmpC = new THREE.Color();

  const update = (sunDir: THREE.Vector3, elev: number, time: number, weather?: SkyWeatherParams) => {
    material.uniforms.uSunDir.value.copy(sunDir);
    material.uniforms.uTime.value = time;

    const dust = weather?.dust ?? 0;
    const rain = weather?.rain ?? 0;
    const storm = weather?.storm ?? 0;
    const lightning = weather?.lightningFlash ?? 0;
    const dayT = Math.max(0, Math.min(1, (elev + 0.04) / 0.42));

    let baseCloudOpacity = 0.44;
    let baseStarStrength = 0;

    if (elev > 0.32) {
      const t = Math.min(1, (elev - 0.32) / 0.5);
      tmpZ.copy(sunsetZenith).lerp(dayZenith, t * 0.8 + 0.2);
      tmpH.copy(sunsetHorizon).lerp(dayHorizon, t * 0.8 + 0.2);
      material.uniforms.uSunColor.value.set(0xfff1c7);
      baseCloudOpacity = 0.44;
      baseStarStrength = 0.0;
    } else if (elev > -0.02) {
      const t = (elev + 0.02) / 0.34;
      tmpZ.copy(nightZenith).lerp(sunsetZenith, t);
      tmpH.copy(nightHorizon).lerp(sunsetHorizon, t);
      material.uniforms.uSunColor.value.set(0xffa454);
      baseCloudOpacity = 0.32 * t + 0.08;
      baseStarStrength = Math.max(0, 1 - t * 2.2);
    } else {
      tmpZ.copy(nightZenith);
      tmpH.copy(nightHorizon);
      material.uniforms.uSunColor.value.set(0xa5b4fc);
      baseCloudOpacity = 0.06;
      baseStarStrength = 0.9;
    }

    tmpC.copy(clearCloudCol);

    // Blend Harmattan Sahara ochre sky
    if (dust > 0.01) {
      tmpZ.lerp(dayT > 0.2 ? harmattanZenithDay : harmattanZenithNight, dust * 0.82);
      tmpH.lerp(dayT > 0.2 ? harmattanHorizonDay : harmattanHorizonNight, dust * 0.9);
      tmpC.lerp(harmattanCloudCol, dust * 0.85);
      material.uniforms.uSunColor.value.lerp(harmattanHorizonDay, dust * 0.6);
    }

    // Blend Tropical Rain / Thunderstorm overcast
    if (rain > 0.01) {
      const rZ = dayT > 0.2 ? rainZenithDay : rainZenithNight;
      const rH = dayT > 0.2 ? rainHorizonDay : rainHorizonNight;
      tmpZ.lerp(rZ, Math.min(1, rain * 0.88));
      tmpH.lerp(rH, Math.min(1, rain * 0.88));
      tmpC.lerp(rainCloudCol, Math.min(1, rain * 0.85));
    }
    if (storm > 0.01) {
      const sZ = dayT > 0.2 ? stormZenithDay : rainZenithNight;
      const sH = dayT > 0.2 ? stormHorizonDay : rainHorizonNight;
      tmpZ.lerp(sZ, Math.min(1, storm * 0.72));
      tmpH.lerp(sH, Math.min(1, storm * 0.65));
      tmpC.lerp(stormCloudCol, Math.min(1, storm * 0.82));
    }

    material.uniforms.uZenithColor.value.copy(tmpZ);
    material.uniforms.uHorizonColor.value.copy(tmpH);
    material.uniforms.uCloudColor.value.copy(tmpC);
    material.uniforms.uCloudOpacity.value = Math.min(0.92, baseCloudOpacity + rain * 0.44 + storm * 0.14);
    material.uniforms.uCloudCoverage.value = Math.max(0.18, 0.47 - rain * 0.24 - storm * 0.08);
    material.uniforms.uSunStrength.value = Math.max(0.08, 1.0 - rain * 0.82 - dust * 0.35);
    material.uniforms.uStarStrength.value = baseStarStrength * Math.max(0, 1 - rain * 1.4 - dust * 0.85);
    material.uniforms.uLightning.value = lightning;
  };

  return {
    mesh,
    material,
    update,
    dispose: () => {
      geo.dispose();
      material.dispose();
    },
  };
}
