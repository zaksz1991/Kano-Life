import * as THREE from 'three';
import type { ActiveWeather, WeatherMode } from './types';

export interface WeatherState {
  active: ActiveWeather;
  mode: WeatherMode;
  dust: number;      // 0..1 Harmattan intensity
  rain: number;      // 0..1 tropical rain intensity
  storm: number;     // 0..1 thunderstorm intensity (wind + dark clouds + lightning)
  wetness: number;   // 0..1 road & surface wetness (lingers after rain stops)
  windX: number;
  windZ: number;
  lightningFlash: number; // 0..1 momentary flash intensity
  thunderQueued: number;  // >0 when thunder sound should fire this frame (value = intensity)
}

export interface KanoWeatherSystemOptions {
  scene: THREE.Scene;
  isMobile: boolean;
  isSoftwareGl: boolean;
  isSmallMobile: boolean;
}

const AUTO_SEQUENCE: Array<{ weather: ActiveWeather; durationSec: number }> = [
  { weather: 'CLEAR', durationSec: 58 },
  { weather: 'HARMATTAN', durationSec: 52 },
  { weather: 'CLEAR', durationSec: 44 },
  { weather: 'RAIN', durationSec: 56 },
  { weather: 'STORM', durationSec: 36 },
  { weather: 'RAIN', durationSec: 28 },
];

export const WEATHER_META: Record<
  ActiveWeather,
  { label: string; surgeBonus: number; gripFactor: number; engineCoolBonus: number }
> = {
  CLEAR: { label: 'Clear', surgeBonus: 0, gripFactor: 1.0, engineCoolBonus: 0 },
  HARMATTAN: { label: 'Harmattan', surgeBonus: 0.15, gripFactor: 0.94, engineCoolBonus: -0.04 },
  RAIN: { label: 'Rain', surgeBonus: 0.2, gripFactor: 0.84, engineCoolBonus: 0.38 },
  STORM: { label: 'Storm', surgeBonus: 0.3, gripFactor: 0.76, engineCoolBonus: 0.55 },
};

// Reusable scratch objects (zero GC in render loop)
const _dummy = new THREE.Object3D();
const _rainColorDay = new THREE.Color(0xcde2f8);
const _rainColorNight = new THREE.Color(0x6e8eb0);
const _rainColorTmp = new THREE.Color();
const _dustColorDay = new THREE.Color(0xdba66a);
const _dustColorNight = new THREE.Color(0x6b5138);
const _dustColorTmp = new THREE.Color();

function createSoftMistTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, 'rgba(232, 182, 118, 0.36)');
    grad.addColorStop(0.42, 'rgba(218, 160, 96, 0.18)');
    grad.addColorStop(1.0, 'rgba(218, 160, 96, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSoftPuddleTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, 6, size * 0.5, size * 0.5, size * 0.46);
    grad.addColorStop(0.0, 'rgba(130, 158, 190, 0.44)');
    grad.addColorStop(0.55, 'rgba(98, 122, 152, 0.24)');
    grad.addColorStop(0.82, 'rgba(72, 92, 118, 0.09)');
    grad.addColorStop(1.0, 'rgba(72, 92, 118, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(size * 0.5, size * 0.5, size * 0.46, size * 0.34, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Dynamic Harmattan Dust Haze + Tropical Rain / Storm system for Kano Run.
 * Uses GPU-light LineSegments for slanted rain streaks, Points + soft mist billboards
 * for Sahara Harmattan gusts, InstancedMesh rain splash ripples, reflective road puddles,
 * and procedural lightning cadence. Zero per-frame heap allocations.
 */
export class KanoWeatherSystem {
  private readonly scene: THREE.Scene;
  private readonly root: THREE.Group;

  // Rain streaks (LineSegments)
  private readonly rainCount: number;
  private readonly rainGeo: THREE.BufferGeometry;
  private readonly rainMat: THREE.LineBasicMaterial;
  private readonly rainMesh: THREE.LineSegments;
  private readonly rainPos: Float32Array;
  private readonly rainSeeds: Float32Array; // baseX, y, baseZ, speedMul

  // Ground splash ripples (InstancedMesh)
  private readonly rippleCount: number;
  private readonly rippleGeo: THREE.RingGeometry;
  private readonly rippleMat: THREE.MeshBasicMaterial;
  private readonly rippleInst: THREE.InstancedMesh;
  private readonly rippleData: Float32Array; // x, z, phase, speed

  // Roadside wet puddles (InstancedMesh)
  private readonly puddleCount: number;
  private readonly puddleGeo: THREE.PlaneGeometry;
  private readonly puddleMat: THREE.MeshStandardMaterial;
  private readonly puddleInst: THREE.InstancedMesh;
  private readonly puddleTex: THREE.CanvasTexture;

  // Harmattan heavy Sahara dust streaks (LineSegments — windswept fine sand)
  private readonly dustStreakCount: number;
  private readonly dustStreakGeo: THREE.BufferGeometry;
  private readonly dustStreakMat: THREE.LineBasicMaterial;
  private readonly dustStreakMesh: THREE.LineSegments;
  private readonly dustStreakPos: Float32Array;
  private readonly dustStreakSeeds: Float32Array;

  // Harmattan rolling ochre haze ribbons (soft additive/alpha sprites around horizon & road)
  private readonly mistTex: THREE.CanvasTexture;
  private readonly mistMat: THREE.MeshBasicMaterial;
  private readonly mistGeo: THREE.PlaneGeometry;
  private readonly mistMeshes: Array<{
    mesh: THREE.Mesh;
    ox: number;
    oz: number;
    baseY: number;
    speedMul: number;
    phase: number;
  }> = [];

  // Auto cycle & lightning timers
  private autoIndex = 0;
  private autoTimer = AUTO_SEQUENCE[0].durationSec;
  private lightningCooldown = 6.5;
  private lightningSeqTimer = 0;
  private lightningDoublePending = false;
  private thunderDelayTimer = 0;
  private thunderPendingIntensity = 0;
  private lastRainBoxX = 0;
  private lastRainBoxZ = 0;
  private rainBoxInit = false;

  public readonly state: WeatherState = {
    active: 'CLEAR',
    mode: 'AUTO',
    dust: 0,
    rain: 0,
    storm: 0,
    wetness: 0,
    windX: 2.2,
    windZ: 0.7,
    lightningFlash: 0,
    thunderQueued: 0,
  };

  private lastReportedActive: ActiveWeather = 'CLEAR';
  public onWeatherChanged?: (next: ActiveWeather, prev: ActiveWeather) => void;

  constructor(opts: KanoWeatherSystemOptions) {
    this.scene = opts.scene;
    this.root = new THREE.Group();
    this.root.name = 'kano_weather_system';
    this.scene.add(this.root);

    const low = opts.isSmallMobile || opts.isSoftwareGl;
    const med = opts.isMobile && !low;

    // 1. Slanted Rain Streaks
    this.rainCount = low ? 260 : med ? 480 : 880;
    this.rainPos = new Float32Array(this.rainCount * 6);
    this.rainSeeds = new Float32Array(this.rainCount * 4);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainSeeds[i * 4] = (Math.random() - 0.5) * 68;
      this.rainSeeds[i * 4 + 1] = Math.random() * 26;
      this.rainSeeds[i * 4 + 2] = (Math.random() - 0.5) * 68;
      this.rainSeeds[i * 4 + 3] = 0.8 + Math.random() * 0.55;
    }
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xcde2f8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.rainMesh = new THREE.LineSegments(this.rainGeo, this.rainMat);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    this.rainMesh.renderOrder = 6;
    this.root.add(this.rainMesh);

    // 2. Ground Rain Splash Ripples
    this.rippleCount = low ? 22 : med ? 42 : 72;
    this.rippleGeo = new THREE.RingGeometry(0.14, 0.22, 12);
    this.rippleGeo.rotateX(-Math.PI / 2);
    this.rippleMat = new THREE.MeshBasicMaterial({
      color: 0xd8ecff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.rippleInst = new THREE.InstancedMesh(this.rippleGeo, this.rippleMat, this.rippleCount);
    this.rippleInst.frustumCulled = false;
    this.rippleInst.visible = false;
    this.rippleData = new Float32Array(this.rippleCount * 4);
    for (let i = 0; i < this.rippleCount; i++) {
      this.rippleData[i * 4] = (Math.random() - 0.5) * 44;
      this.rippleData[i * 4 + 1] = (Math.random() - 0.5) * 44;
      this.rippleData[i * 4 + 2] = Math.random();
      this.rippleData[i * 4 + 3] = 1.4 + Math.random() * 1.1;
    }
    this.root.add(this.rippleInst);

    // 3. Dynamic Reflective Road Puddles (aligned loosely along the 60m grid avenues)
    this.puddleTex = createSoftPuddleTexture();
    this.puddleCount = low ? 28 : med ? 44 : 64;
    this.puddleGeo = new THREE.PlaneGeometry(5.2, 3.6);
    this.puddleGeo.rotateX(-Math.PI / 2);
    this.puddleMat = new THREE.MeshStandardMaterial({
      map: this.puddleTex,
      color: 0x8ea9c4,
      roughness: 0.08,
      metalness: 0.82,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.puddleInst = new THREE.InstancedMesh(this.puddleGeo, this.puddleMat, this.puddleCount);
    this.puddleInst.frustumCulled = false;
    this.puddleInst.visible = false;
    for (let i = 0; i < this.puddleCount; i++) {
      const roadLine = (Math.floor(Math.random() * 9) - 4) * 60;
      const along = (Math.random() - 0.5) * 460;
      const laneOff = (Math.random() > 0.5 ? 1 : -1) * (1.5 + Math.random() * 2.8);
      const isNS = i % 2 === 0;
      _dummy.position.set(isNS ? roadLine + laneOff : along, 0.036, isNS ? along : roadLine + laneOff);
      _dummy.rotation.set(0, Math.random() * Math.PI, 0);
      const sx = 0.72 + Math.random() * 0.9;
      const sz = 0.65 + Math.random() * 0.8;
      _dummy.scale.set(sx, 1, sz);
      _dummy.updateMatrix();
      this.puddleInst.setMatrixAt(i, _dummy.matrix);
    }
    this.puddleInst.instanceMatrix.needsUpdate = true;
    this.root.add(this.puddleInst);

    // 4. Harmattan Windswept Sand Streaks
    this.dustStreakCount = low ? 110 : med ? 210 : 340;
    this.dustStreakPos = new Float32Array(this.dustStreakCount * 6);
    this.dustStreakSeeds = new Float32Array(this.dustStreakCount * 4);
    for (let i = 0; i < this.dustStreakCount; i++) {
      this.dustStreakSeeds[i * 4] = (Math.random() - 0.5) * 76;
      this.dustStreakSeeds[i * 4 + 1] = 0.5 + Math.random() * 14.5;
      this.dustStreakSeeds[i * 4 + 2] = (Math.random() - 0.5) * 76;
      this.dustStreakSeeds[i * 4 + 3] = 0.65 + Math.random() * 0.85;
    }
    this.dustStreakGeo = new THREE.BufferGeometry();
    this.dustStreakGeo.setAttribute('position', new THREE.BufferAttribute(this.dustStreakPos, 3));
    this.dustStreakMat = new THREE.LineBasicMaterial({
      color: 0xdba66a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.dustStreakMesh = new THREE.LineSegments(this.dustStreakGeo, this.dustStreakMat);
    this.dustStreakMesh.frustumCulled = false;
    this.dustStreakMesh.visible = false;
    this.dustStreakMesh.renderOrder = 5;
    this.root.add(this.dustStreakMesh);

    // 5. Rolling Harmattan Ochre Mist Sheets (soft horizon-hugging dust clouds)
    this.mistTex = createSoftMistTexture();
    this.mistGeo = new THREE.PlaneGeometry(34, 14);
    this.mistMat = new THREE.MeshBasicMaterial({
      map: this.mistTex,
      color: 0xe2b073,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mistCount = low ? 8 : med ? 12 : 18;
    for (let i = 0; i < mistCount; i++) {
      const m = new THREE.Mesh(this.mistGeo, this.mistMat);
      m.visible = false;
      m.renderOrder = 4;
      const angle = (i / mistCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const dist = 18 + Math.random() * 44;
      const ox = Math.cos(angle) * dist;
      const oz = Math.sin(angle) * dist;
      const baseY = 2.6 + Math.random() * 6.8;
      const sc = 0.75 + Math.random() * 0.9;
      m.scale.set(sc, sc * 0.85, 1);
      this.root.add(m);
      this.mistMeshes.push({
        mesh: m,
        ox,
        oz,
        baseY,
        speedMul: 0.7 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  public setMode(mode: WeatherMode): void {
    this.state.mode = mode;
    if (mode === 'AUTO') {
      this.autoTimer = AUTO_SEQUENCE[this.autoIndex].durationSec;
      this.applyActiveWeather(AUTO_SEQUENCE[this.autoIndex].weather);
    } else {
      this.applyActiveWeather(mode);
    }
  }

  public forceNextAutoPhase(): ActiveWeather {
    this.autoIndex = (this.autoIndex + 1) % AUTO_SEQUENCE.length;
    this.autoTimer = AUTO_SEQUENCE[this.autoIndex].durationSec;
    this.applyActiveWeather(AUTO_SEQUENCE[this.autoIndex].weather);
    return this.state.active;
  }

  private applyActiveWeather(next: ActiveWeather): void {
    if (next === this.lastReportedActive && this.state.active === next) return;
    const prev = this.lastReportedActive;
    this.state.active = next;
    this.lastReportedActive = next;
    if (next === 'STORM') {
      this.lightningCooldown = 1.6 + Math.random() * 2.4;
    }
    this.onWeatherChanged?.(next, prev);
  }

  public getGripFactor(): number {
    const rainGrip = THREE.MathUtils.lerp(1.0, 0.78, Math.min(1, this.state.wetness));
    const dustGrip = THREE.MathUtils.lerp(1.0, 0.94, this.state.dust);
    return Math.min(rainGrip, dustGrip);
  }

  public getSurgeBonus(): number {
    return Math.max(
      this.state.dust * WEATHER_META.HARMATTAN.surgeBonus,
      this.state.rain * WEATHER_META.RAIN.surgeBonus,
      this.state.storm * WEATHER_META.STORM.surgeBonus,
    );
  }

  public getEngineCoolBonus(): number {
    return this.state.rain * 0.42 + this.state.storm * 0.2 - this.state.dust * 0.05;
  }

  public getIntensity(): number {
    return Math.max(this.state.dust, this.state.rain, this.state.storm);
  }

  public update(
    dt: number,
    elapsed: number,
    px: number,
    pz: number,
    camX: number,
    camZ: number,
    playerSpeed: number,
    sunElev: number,
    isPlaying: boolean,
    reducedMotion: boolean,
  ): void {
    this.state.thunderQueued = 0;

    // 1. Auto weather progression during active driving (gentle & cinematic)
    if (this.state.mode === 'AUTO' && isPlaying) {
      this.autoTimer -= dt;
      if (this.autoTimer <= 0) {
        this.autoIndex = (this.autoIndex + 1) % AUTO_SEQUENCE.length;
        this.autoTimer = AUTO_SEQUENCE[this.autoIndex].durationSec;
        this.applyActiveWeather(AUTO_SEQUENCE[this.autoIndex].weather);
      }
    }

    // 2. Smooth atmospheric blending toward active weather
    const tDust = this.state.active === 'HARMATTAN' ? 1 : 0;
    const tRain = this.state.active === 'RAIN' ? 0.78 : this.state.active === 'STORM' ? 1.0 : 0;
    const tStorm = this.state.active === 'STORM' ? 1 : 0;

    const blendSpeed = 0.55;
    this.state.dust = THREE.MathUtils.damp(this.state.dust, tDust, blendSpeed, dt);
    this.state.rain = THREE.MathUtils.damp(this.state.rain, tRain, blendSpeed * 1.15, dt);
    this.state.storm = THREE.MathUtils.damp(this.state.storm, tStorm, blendSpeed, dt);

    // Road wetness rises quickly during rain and dries slowly after clouds pass
    const wetTarget = Math.min(1, this.state.rain * 1.15);
    const wetRate = wetTarget > this.state.wetness ? 0.48 : 0.08;
    this.state.wetness = THREE.MathUtils.damp(this.state.wetness, wetTarget, wetRate, dt);

    // Wind gusts (Harmattan blows dry NE->SW across Kano; storms whip rain diagonally)
    const gust = 0.75 + 0.35 * Math.sin(elapsed * 0.62) + 0.18 * Math.sin(elapsed * 1.9);
    const baseWindX = this.state.dust * 12.5 * gust + this.state.rain * 3.8 + this.state.storm * 8.2 * gust;
    const baseWindZ = this.state.dust * 4.5 * gust + this.state.rain * 1.4 + this.state.storm * 3.2 * gust;
    this.state.windX = THREE.MathUtils.damp(this.state.windX, baseWindX, 2.5, dt);
    this.state.windZ = THREE.MathUtils.damp(this.state.windZ, baseWindZ, 2.5, dt);

    // 3. Lightning & delayed thunder during tropical storms
    if (this.state.storm > 0.35 && !reducedMotion) {
      if (this.lightningSeqTimer > 0) {
        this.lightningSeqTimer -= dt;
        this.state.lightningFlash = Math.max(0, this.lightningSeqTimer / 0.18);
        if (this.lightningSeqTimer <= 0 && this.lightningDoublePending) {
          this.lightningDoublePending = false;
          this.lightningSeqTimer = 0.12;
          this.state.lightningFlash = 0.85;
        }
      } else {
        this.state.lightningFlash = THREE.MathUtils.damp(this.state.lightningFlash, 0, 14, dt);
        this.lightningCooldown -= dt;
        if (this.lightningCooldown <= 0) {
          this.lightningSeqTimer = 0.18;
          this.lightningDoublePending = Math.random() < 0.52;
          this.state.lightningFlash = 1.0;
          this.thunderDelayTimer = 0.35 + Math.random() * 1.3;
          this.thunderPendingIntensity = 0.65 + Math.random() * 0.35;
          this.lightningCooldown = 6.2 + Math.random() * 7.8;
        }
      }
      if (this.thunderDelayTimer > 0) {
        this.thunderDelayTimer -= dt;
        if (this.thunderDelayTimer <= 0) {
          this.state.thunderQueued = this.thunderPendingIntensity;
        }
      }
    } else {
      this.state.lightningFlash = THREE.MathUtils.damp(this.state.lightningFlash, 0, 10, dt);
      this.lightningSeqTimer = 0;
      this.lightningDoublePending = false;
      this.thunderDelayTimer = 0;
    }

    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.08) / 0.42, 0, 1);

    // Reset wrap anchor smoothly if player teleports across the 780m endless loop
    if (!this.rainBoxInit || Math.hypot(px - this.lastRainBoxX, pz - this.lastRainBoxZ) > 90) {
      this.lastRainBoxX = px;
      this.lastRainBoxZ = pz;
      this.rainBoxInit = true;
    } else {
      this.lastRainBoxX = px;
      this.lastRainBoxZ = pz;
    }

    // 4. Update Rain Streaks (LineSegments wrapping seamlessly around player)
    const showRain = this.state.rain > 0.02;
    this.rainMesh.visible = showRain;
    if (showRain) {
      const rInt = this.state.rain;
      _rainColorTmp.copy(_rainColorNight).lerp(_rainColorDay, dayFactor);
      if (this.state.lightningFlash > 0.05) {
        _rainColorTmp.lerp(_rainColorDay, Math.min(1, this.state.lightningFlash * 0.9));
      }
      this.rainMat.color.copy(_rainColorTmp);
      this.rainMat.opacity = Math.min(0.62, rInt * (dayFactor > 0.25 ? 0.52 : 0.42));

      const fallSpeed = 24 + this.state.storm * 12;
      const windStreakScale = 0.055;
      const speedTilt = THREE.MathUtils.clamp(playerSpeed * 0.015, -0.5, 0.7);
      const streakLenY = 1.05 + rInt * 0.95 + Math.abs(speedTilt) * 0.35;
      const box = 68;
      const half = 34;
      const arr = this.rainPos;
      const seeds = this.rainSeeds;
      const activeLimit = Math.floor(this.rainCount * Math.min(1, 0.35 + rInt * 0.65));

      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 6;
        if (i >= activeLimit) {
          arr[idx] = arr[idx + 1] = arr[idx + 2] = -9999;
          arr[idx + 3] = arr[idx + 4] = arr[idx + 5] = -9999;
          continue;
        }
        const si = i * 4;
        const spd = seeds[si + 3];
        let x = seeds[si] + this.state.windX * dt * spd;
        let y = seeds[si + 1] - fallSpeed * dt * spd;
        let z = seeds[si + 2] + this.state.windZ * dt * spd;

        if (y < 0.05) {
          y += 26;
          x = (Math.random() - 0.5) * box;
          z = (Math.random() - 0.5) * box;
        }
        if (x > half) x -= box;
        else if (x < -half) x += box;
        if (z > half) z -= box;
        else if (z < -half) z += box;

        seeds[si] = x;
        seeds[si + 1] = y;
        seeds[si + 2] = z;

        const wx = px + x;
        const wz = pz + z;
        arr[idx] = wx;
        arr[idx + 1] = y;
        arr[idx + 2] = wz;
        arr[idx + 3] = wx - this.state.windX * windStreakScale;
        arr[idx + 4] = y + streakLenY;
        arr[idx + 5] = wz - this.state.windZ * windStreakScale;
      }
      (this.rainGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }

    // 5. Update Ground Rain Splash Ripples
    const showRipples = this.state.rain > 0.08 && !reducedMotion;
    this.rippleInst.visible = showRipples;
    if (showRipples) {
      this.rippleMat.opacity = Math.min(0.45, this.state.rain * (0.28 + dayFactor * 0.14));
      for (let i = 0; i < this.rippleCount; i++) {
        const ri = i * 4;
        let phase = this.rippleData[ri + 2] + dt * this.rippleData[ri + 3];
        if (phase >= 1) {
          phase -= 1;
          this.rippleData[ri] = (Math.random() - 0.5) * 44;
          this.rippleData[ri + 1] = (Math.random() - 0.5) * 44;
        }
        this.rippleData[ri + 2] = phase;
        const sc = 0.25 + phase * 1.95;
        _dummy.position.set(px + this.rippleData[ri], 0.042, pz + this.rippleData[ri + 1]);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(sc * (1 - phase * 0.15), 1, sc * (1 - phase * 0.15));
        _dummy.updateMatrix();
        this.rippleInst.setMatrixAt(i, _dummy.matrix);
      }
      this.rippleInst.instanceMatrix.needsUpdate = true;
    }

    // 6. Wet Road Puddles
    const showPuddles = this.state.wetness > 0.1;
    this.puddleInst.visible = showPuddles;
    if (showPuddles) {
      this.puddleMat.opacity = Math.min(0.72, (this.state.wetness - 0.1) * 0.85);
      this.puddleMat.roughness = THREE.MathUtils.lerp(0.28, 0.05, this.state.wetness);
    }

    // 7. Harmattan Windswept Sand Streaks
    const showDust = this.state.dust > 0.03;
    this.dustStreakMesh.visible = showDust;
    if (showDust) {
      const dInt = this.state.dust;
      _dustColorTmp.copy(_dustColorNight).lerp(_dustColorDay, dayFactor);
      this.dustStreakMat.color.copy(_dustColorTmp);
      this.dustStreakMat.opacity = Math.min(0.46, dInt * (0.28 + dayFactor * 0.18));

      const box = 76;
      const half = 38;
      const arr = this.dustStreakPos;
      const seeds = this.dustStreakSeeds;
      const activeLimit = Math.floor(this.dustStreakCount * Math.min(1, 0.35 + dInt * 0.65));

      for (let i = 0; i < this.dustStreakCount; i++) {
        const idx = i * 6;
        if (i >= activeLimit) {
          arr[idx] = arr[idx + 1] = arr[idx + 2] = -9999;
          arr[idx + 3] = arr[idx + 4] = arr[idx + 5] = -9999;
          continue;
        }
        const si = i * 4;
        const spd = seeds[si + 3];
        let x = seeds[si] + (this.state.windX * 1.15 + 3.2) * dt * spd;
        let y = seeds[si + 1] + Math.sin(elapsed * 1.4 + i) * 0.45 * dt;
        let z = seeds[si + 2] + this.state.windZ * dt * spd;
        if (x > half) x -= box;
        else if (x < -half) x += box;
        if (z > half) z -= box;
        else if (z < -half) z += box;
        if (y < 0.35) y = 14.5;
        else if (y > 15.2) y = 0.7;
        seeds[si] = x;
        seeds[si + 1] = y;
        seeds[si + 2] = z;

        const wx = px + x;
        const wz = pz + z;
        const tail = 1.45 + dInt * 2.1 * spd;
        arr[idx] = wx;
        arr[idx + 1] = y;
        arr[idx + 2] = wz;
        arr[idx + 3] = wx - tail;
        arr[idx + 4] = y + 0.08 * spd;
        arr[idx + 5] = wz - tail * 0.32;
      }
      (this.dustStreakGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }

    // 8. Rolling Harmattan Ochre Mist Sheets
    const showMist = this.state.dust > 0.04;
    if (showMist) {
      this.mistMat.color.copy(_dustColorTmp);
      this.mistMat.opacity = Math.min(0.24, this.state.dust * (0.14 + dayFactor * 0.1));
    }
    for (let i = 0; i < this.mistMeshes.length; i++) {
      const item = this.mistMeshes[i];
      item.mesh.visible = showMist;
      if (!showMist) continue;
      item.ox += this.state.windX * 0.35 * item.speedMul * dt;
      item.oz += this.state.windZ * 0.35 * item.speedMul * dt;
      if (item.ox > 62) item.ox = -62;
      else if (item.ox < -62) item.ox = 62;
      if (item.oz > 62) item.oz = -62;
      else if (item.oz < -62) item.oz = 62;
      item.mesh.position.set(
        px + item.ox,
        item.baseY + Math.sin(elapsed * 0.35 + item.phase) * 0.85,
        pz + item.oz,
      );
      item.mesh.lookAt(camX, item.mesh.position.y, camZ);
    }
  }

  public dispose(): void {
    this.rainGeo.dispose();
    this.rainMat.dispose();
    this.rippleGeo.dispose();
    this.rippleMat.dispose();
    this.puddleGeo.dispose();
    this.puddleMat.dispose();
    this.puddleTex.dispose();
    this.dustStreakGeo.dispose();
    this.dustStreakMat.dispose();
    this.mistGeo.dispose();
    this.mistMat.dispose();
    this.mistTex.dispose();
    this.scene.remove(this.root);
  }
}
