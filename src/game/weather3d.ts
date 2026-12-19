import * as THREE from 'three';
import type { BiomeId } from './types';
import { getGlowSpriteTexture } from './vfx3d';

interface WeatherConfig {
  moteCount: number;
  moteSize: number;
  moteOpacity: number;
  moteColors: number[];
  vyMin: number;
  vyMax: number;
  vxBase: number;
  vzBase: number;
  swirl: number;
  streakCount: number;
  streakLen: number;
  streakColor: number;
  streakOpacity: number;
  streakSpeedY: number;
  streakWindX: number;
  streakWindZ: number;
  flashIntervalMin: number;
  flashIntervalMax: number;
  flashColor: number;
  flashStrength: number;
  flashBolts: boolean;
}

const WEATHER_CONFIGS: Record<BiomeId, WeatherConfig> = {
  emerald_canopy: {
    // Drifting golden forest pollen & glowing emerald firefly motes
    moteCount: 160,
    moteSize: 0.56,
    moteOpacity: 0.85,
    moteColors: [0xffe98a, 0x8ef5a8, 0xc8ff82],
    vyMin: -0.45,
    vyMax: 0.55,
    vxBase: 1.4,
    vzBase: 0.8,
    swirl: 1.35,
    streakCount: 0,
    streakLen: 0,
    streakColor: 0xffffff,
    streakOpacity: 0,
    streakSpeedY: 0,
    streakWindX: 0,
    streakWindZ: 0,
    flashIntervalMin: 999,
    flashIntervalMax: 999,
    flashColor: 0xfff5c0,
    flashStrength: 0,
    flashBolts: false,
  },
  amber_hollow: {
    // Bioluminescent rising Glowing Spore Storm!
    moteCount: 240,
    moteSize: 0.72,
    moteOpacity: 0.9,
    moteColors: [0xffb347, 0x9bff6e, 0xff7b4d, 0xffe48f],
    vyMin: 0.65,
    vyMax: 1.85,
    vxBase: 0.5,
    vzBase: 0.3,
    swirl: 2.1,
    streakCount: 0,
    streakLen: 0,
    streakColor: 0xffc670,
    streakOpacity: 0,
    streakSpeedY: 0,
    streakWindX: 0,
    streakWindZ: 0,
    flashIntervalMin: 999,
    flashIntervalMax: 999,
    flashColor: 0xffb347,
    flashStrength: 0,
    flashBolts: false,
  },
  mistfall_ruins: {
    // Mystic Thunderstorm: slanting rain + forked lightning bolts + sky flashes!
    moteCount: 120,
    moteSize: 0.85,
    moteOpacity: 0.35,
    moteColors: [0x99d9e8, 0x70b8cc],
    vyMin: -0.25,
    vyMax: 0.25,
    vxBase: 1.8,
    vzBase: 1.1,
    swirl: 1.0,
    streakCount: 260,
    streakLen: 1.65,
    streakColor: 0xa6e0ff,
    streakOpacity: 0.42,
    streakSpeedY: -26,
    streakWindX: -4.2,
    streakWindZ: -2.4,
    flashIntervalMin: 3.2,
    flashIntervalMax: 7.4,
    flashColor: 0xd4f3ff,
    flashStrength: 1.0,
    flashBolts: true,
  },
  ember_ridge: {
    // Volcanic Ash & Rising Ember Tempest + magma glow surges
    moteCount: 220,
    moteSize: 0.58,
    moteOpacity: 0.92,
    moteColors: [0xff6b2b, 0xffc44d, 0xff3d24, 0x5c4c48],
    vyMin: 1.4,
    vyMax: 4.2,
    vxBase: 2.2,
    vzBase: -0.9,
    swirl: 2.4,
    streakCount: 110,
    streakLen: 0.9,
    streakColor: 0xff8c42,
    streakOpacity: 0.36,
    streakSpeedY: 9.5,
    streakWindX: 3.2,
    streakWindZ: -1.4,
    flashIntervalMin: 4.5,
    flashIntervalMax: 9.0,
    flashColor: 0xff7033,
    flashStrength: 0.55,
    flashBolts: false,
  },
  frostveil_clearing: {
    // Arcane Blizzard: howling diagonal snow flurries + sleet + icy aurora flashes!
    moteCount: 260,
    moteSize: 0.54,
    moteOpacity: 0.9,
    moteColors: [0xffffff, 0xb8f0ff, 0x99ccff],
    vyMin: -3.2,
    vyMax: -1.4,
    vxBase: -6.8,
    vzBase: 2.6,
    swirl: 2.5,
    streakCount: 190,
    streakLen: 1.1,
    streakColor: 0xd4f4ff,
    streakOpacity: 0.36,
    streakSpeedY: -10.5,
    streakWindX: -14.0,
    streakWindZ: 5.2,
    flashIntervalMin: 5.0,
    flashIntervalMax: 10.5,
    flashColor: 0x8be8ff,
    flashStrength: 0.45,
    flashBolts: false,
  },
  astral_sanctum: {
    // Celestial Rune Storm: cascading magenta/cyan stardust + astral sky lightning!
    moteCount: 240,
    moteSize: 0.68,
    moteOpacity: 0.92,
    moteColors: [0xe88cff, 0x70f3ff, 0xffe49c, 0xa875ff],
    vyMin: 0.5,
    vyMax: 2.2,
    vxBase: 1.2,
    vzBase: 0.8,
    swirl: 2.6,
    streakCount: 95,
    streakLen: 1.5,
    streakColor: 0xd699ff,
    streakOpacity: 0.4,
    streakSpeedY: -18,
    streakWindX: 3.5,
    streakWindZ: -1.5,
    flashIntervalMin: 3.8,
    flashIntervalMax: 8.2,
    flashColor: 0xdc9cff,
    flashStrength: 0.85,
    flashBolts: true,
  },
};

const MAX_MOTES = 280;
const MAX_STREAKS = 260;
const AREA_SPAN = 52;
const AREA_HEIGHT = 20;

export class WeatherSystem3D {
  public readonly group = new THREE.Group();
  private biomeId: BiomeId = 'emerald_canopy';
  private cfg: WeatherConfig = WEATHER_CONFIGS.emerald_canopy;

  private motePoints: THREE.Points;
  private motePos = new Float32Array(MAX_MOTES * 3);
  private moteCol = new Float32Array(MAX_MOTES * 3);
  private moteVel = new Float32Array(MAX_MOTES * 3);
  private motePhase = new Float32Array(MAX_MOTES);

  private streakLines: THREE.LineSegments;
  private streakPos = new Float32Array(MAX_STREAKS * 2 * 3);
  private streakBase = new Float32Array(MAX_STREAKS * 3);

  private boltCore: THREE.Line;
  private boltGlow: THREE.Line;
  private boltLife = 0;

  private flashTimer = 4.2;
  private flashIntensity = 0;
  private tmpColor = new THREE.Color();

  constructor() {
    const glowTex = getGlowSpriteTexture();

    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(this.motePos, 3));
    mGeo.setAttribute('color', new THREE.BufferAttribute(this.moteCol, 3));
    this.motePoints = new THREE.Points(
      mGeo,
      new THREE.PointsMaterial({
        size: 0.62,
        map: glowTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        alphaTest: 0.01,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.motePoints.frustumCulled = false;

    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(this.streakPos, 3));
    this.streakLines = new THREE.LineSegments(
      sGeo,
      new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.streakLines.frustumCulled = false;

    this.boltCore = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    this.boltGlow = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    this.boltCore.frustumCulled = false;
    this.boltGlow.frustumCulled = false;

    this.group.add(this.motePoints, this.streakLines, this.boltGlow, this.boltCore);
    this.setBiome('emerald_canopy');
  }

  public setBiome(biomeId: BiomeId) {
    this.biomeId = biomeId;
    this.cfg = WEATHER_CONFIGS[biomeId] ?? WEATHER_CONFIGS.emerald_canopy;
    const c = this.cfg;

    // Seed motes / spores / snowflakes / embers
    for (let i = 0; i < MAX_MOTES; i++) {
      this.motePos[i * 3] = (Math.random() - 0.5) * AREA_SPAN;
      this.motePos[i * 3 + 1] = Math.random() * AREA_HEIGHT;
      this.motePos[i * 3 + 2] = (Math.random() - 0.5) * AREA_SPAN;
      this.moteVel[i * 3] = c.vxBase * (0.7 + Math.random() * 0.6);
      this.moteVel[i * 3 + 1] = c.vyMin + Math.random() * (c.vyMax - c.vyMin);
      this.moteVel[i * 3 + 2] = c.vzBase * (0.7 + Math.random() * 0.6);
      this.motePhase[i] = Math.random() * Math.PI * 2;
      const hex = c.moteColors[i % c.moteColors.length];
      this.tmpColor.setHex(hex);
      this.moteCol[i * 3] = this.tmpColor.r;
      this.moteCol[i * 3 + 1] = this.tmpColor.g;
      this.moteCol[i * 3 + 2] = this.tmpColor.b;
    }
    this.motePoints.geometry.setDrawRange(0, c.moteCount);
    this.motePoints.geometry.attributes.position.needsUpdate = true;
    this.motePoints.geometry.attributes.color.needsUpdate = true;
    const mMat = this.motePoints.material as THREE.PointsMaterial;
    mMat.size = c.moteSize;
    mMat.opacity = c.moteOpacity;

    // Seed rain / sleet / stardust streaks
    for (let i = 0; i < MAX_STREAKS; i++) {
      this.streakBase[i * 3] = (Math.random() - 0.5) * AREA_SPAN;
      this.streakBase[i * 3 + 1] = Math.random() * AREA_HEIGHT;
      this.streakBase[i * 3 + 2] = (Math.random() - 0.5) * AREA_SPAN;
    }
    this.streakLines.geometry.setDrawRange(0, c.streakCount * 2);
    const sMat = this.streakLines.material as THREE.LineBasicMaterial;
    sMat.color.setHex(c.streakColor);
    sMat.opacity = c.streakOpacity;
    this.streakLines.visible = c.streakCount > 0;

    this.flashTimer = c.flashIntervalMin + Math.random() * Math.max(0.1, c.flashIntervalMax - c.flashIntervalMin);
    this.flashIntensity = 0;
    this.boltLife = 0;
    (this.boltCore.material as THREE.LineBasicMaterial).opacity = 0;
    (this.boltGlow.material as THREE.LineBasicMaterial).opacity = 0;
  }

  private spawnSkyBolt(centerX: number, centerZ: number, groundY: number) {
    const bx = centerX + (Math.random() - 0.5) * 38;
    const bz = centerZ + (Math.random() - 0.5) * 38;
    const segs = 9;
    const verts: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const y = groundY + (1 - t) * 28;
      const jitter = i === 0 || i === segs ? 0 : (Math.random() - 0.5) * 2.2;
      const jz = i === 0 || i === segs ? 0 : (Math.random() - 0.5) * 2.2;
      verts.push(bx + jitter, y, bz + jz);
    }
    this.boltCore.geometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    const glowVerts = verts.map((v, idx) => (idx % 3 === 0 ? v + 0.14 : v));
    this.boltGlow.geometry.setAttribute('position', new THREE.Float32BufferAttribute(glowVerts, 3));
    (this.boltGlow.material as THREE.LineBasicMaterial).color.setHex(this.cfg.flashColor);
    this.boltLife = 0.28;
  }

  // Returns active flash pulse (0..1) and flash color for subtle sky/light modulation
  public update(
    dt: number,
    elapsedTime: number,
    focusX: number,
    focusY: number,
    focusZ: number
  ): { flash: number; colorHex: number } {
    const c = this.cfg;
    const half = AREA_SPAN * 0.5;
    this.group.position.set(0, 0, 0);

    // Update drifting motes / spores / snow / embers around focus
    for (let i = 0; i < c.moteCount; i++) {
      const ix = i * 3;
      const ph = this.motePhase[i];
      let x = this.motePos[ix] + (this.moteVel[ix] + Math.sin(elapsedTime * 1.4 + ph) * c.swirl) * dt;
      let y = this.motePos[ix + 1] + this.moteVel[ix + 1] * dt;
      let z = this.motePos[ix + 2] + (this.moteVel[ix + 2] + Math.cos(elapsedTime * 1.2 + ph) * c.swirl) * dt;

      if (x < -half) x += AREA_SPAN;
      else if (x > half) x -= AREA_SPAN;
      if (z < -half) z += AREA_SPAN;
      else if (z > half) z -= AREA_SPAN;
      if (y < 0) y += AREA_HEIGHT;
      else if (y > AREA_HEIGHT) y -= AREA_HEIGHT;

      this.motePos[ix] = x;
      this.motePos[ix + 1] = y;
      this.motePos[ix + 2] = z;
    }
    this.motePoints.position.set(focusX, focusY - 1.0, focusZ);
    this.motePoints.geometry.attributes.position.needsUpdate = true;

    // Update rain / sleet / ember / stardust streaks
    if (c.streakCount > 0) {
      const norm = Math.hypot(c.streakWindX, c.streakSpeedY, c.streakWindZ) || 1;
      const dx = (c.streakWindX / norm) * c.streakLen;
      const dy = (c.streakSpeedY / norm) * c.streakLen;
      const dz = (c.streakWindZ / norm) * c.streakLen;

      for (let i = 0; i < c.streakCount; i++) {
        const ix = i * 3;
        let x = this.streakBase[ix] + c.streakWindX * dt;
        let y = this.streakBase[ix + 1] + c.streakSpeedY * dt;
        let z = this.streakBase[ix + 2] + c.streakWindZ * dt;

        if (x < -half) x += AREA_SPAN;
        else if (x > half) x -= AREA_SPAN;
        if (z < -half) z += AREA_SPAN;
        else if (z > half) z -= AREA_SPAN;
        if (y < 0) y += AREA_HEIGHT;
        else if (y > AREA_HEIGHT) y -= AREA_HEIGHT;

        this.streakBase[ix] = x;
        this.streakBase[ix + 1] = y;
        this.streakBase[ix + 2] = z;

        const si = i * 6;
        this.streakPos[si] = x;
        this.streakPos[si + 1] = y;
        this.streakPos[si + 2] = z;
        this.streakPos[si + 3] = x + dx;
        this.streakPos[si + 4] = y + dy;
        this.streakPos[si + 5] = z + dz;
      }
      this.streakLines.position.set(focusX, focusY - 1.0, focusZ);
      this.streakLines.geometry.attributes.position.needsUpdate = true;
    }

    // Periodic lightning flashes / magma surges / aurora pulses
    if (c.flashStrength > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.flashIntensity = c.flashStrength;
        this.flashTimer = c.flashIntervalMin + Math.random() * (c.flashIntervalMax - c.flashIntervalMin);
        if (c.flashBolts) this.spawnSkyBolt(focusX, focusZ, focusY);
      } else {
        this.flashIntensity = Math.max(0, this.flashIntensity - dt * (this.biomeId === 'mistfall_ruins' ? 2.8 : 1.6));
      }
    } else {
      this.flashIntensity = 0;
    }

    if (this.boltLife > 0) {
      this.boltLife = Math.max(0, this.boltLife - dt);
      const a = Math.min(1, this.boltLife / 0.2);
      (this.boltCore.material as THREE.LineBasicMaterial).opacity = a;
      (this.boltGlow.material as THREE.LineBasicMaterial).opacity = a * 0.65;
    }

    return { flash: this.flashIntensity, colorHex: c.flashColor };
  }

  public dispose() {
    this.motePoints.geometry.dispose();
    (this.motePoints.material as THREE.Material).dispose();
    this.streakLines.geometry.dispose();
    (this.streakLines.material as THREE.Material).dispose();
    this.boltCore.geometry.dispose();
    (this.boltCore.material as THREE.Material).dispose();
    this.boltGlow.geometry.dispose();
    (this.boltGlow.material as THREE.Material).dispose();
  }
}
