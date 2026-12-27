import * as THREE from 'three';

export interface AtmosphericSky {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  update: (sunDir: THREE.Vector3, sunElev: number, time: number) => void;
  dispose: () => void;
}

/**
 * Custom GLSL atmospheric sky dome with zenith-to-horizon gradient,
 * warm Harmattan sun scatter, soft procedural drifting clouds, and night stars.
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
      uCloudOpacity: { value: 0.42 },
      uStarStrength: { value: 0.0 },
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
      uniform float uCloudOpacity;
      uniform float uStarStrength;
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

        // Mie horizon & sun disc glow
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        sky += uSunColor * pow(sunDot, 10.0) * 0.34;
        sky += uSunColor * smoothstep(0.9965, 0.9992, sunDot) * 1.45;

        // Drifting Sahel high clouds
        if (h > 0.03 && uCloudOpacity > 0.01) {
          vec2 cloudUv = dir.xz / (h + 0.24) * 1.4 + vec2(uTime * 0.008, uTime * 0.004);
          float c = fbm(cloudUv);
          float mask = smoothstep(0.47, 0.78, c) * smoothstep(0.03, 0.24, h);
          vec3 cloudCol = mix(vec3(1.0, 0.96, 0.90), uSunColor, pow(sunDot, 3.0) * 0.55);
          sky = mix(sky, cloudCol, mask * uCloudOpacity);
        }

        // Night stars
        if (uStarStrength > 0.01 && h > 0.08) {
          vec2 starUv = floor(dir.xz / (h + 0.1) * 115.0);
          float s = hash(starUv);
          float twinkle = smoothstep(0.992, 0.999, s);
          sky += vec3(0.92, 0.95, 1.0) * twinkle * uStarStrength * smoothstep(0.08, 0.35, h);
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

  const update = (sunDir: THREE.Vector3, elev: number, time: number) => {
    material.uniforms.uSunDir.value.copy(sunDir);
    material.uniforms.uTime.value = time;

    if (elev > 0.32) {
      const t = Math.min(1, (elev - 0.32) / 0.5);
      material.uniforms.uZenithColor.value.copy(sunsetZenith).lerp(dayZenith, t * 0.8 + 0.2);
      material.uniforms.uHorizonColor.value.copy(sunsetHorizon).lerp(dayHorizon, t * 0.8 + 0.2);
      material.uniforms.uSunColor.value.set(0xfff1c7);
      material.uniforms.uCloudOpacity.value = 0.44;
      material.uniforms.uStarStrength.value = 0.0;
    } else if (elev > -0.02) {
      const t = (elev + 0.02) / 0.34;
      material.uniforms.uZenithColor.value.copy(nightZenith).lerp(sunsetZenith, t);
      material.uniforms.uHorizonColor.value.copy(nightHorizon).lerp(sunsetHorizon, t);
      material.uniforms.uSunColor.value.set(0xffa454);
      material.uniforms.uCloudOpacity.value = 0.32 * t + 0.08;
      material.uniforms.uStarStrength.value = Math.max(0, 1 - t * 2.2);
    } else {
      material.uniforms.uZenithColor.value.copy(nightZenith);
      material.uniforms.uHorizonColor.value.copy(nightHorizon);
      material.uniforms.uSunColor.value.set(0xa5b4fc);
      material.uniforms.uCloudOpacity.value = 0.06;
      material.uniforms.uStarStrength.value = 0.9;
    }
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
