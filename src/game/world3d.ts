import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { applyHeroAuraState, createDetailedHeroModel, type DetailedHeroRig } from './heroModels3d';
import type { HeroVisualMods } from './gearSystem';
import { createRuinedBuilding3D, createTerrainDetail3D, type RuinKind, type TerrainDetailKind } from './environmentModels3d';
import {
  createCompanionModel,
  createEnemyModel,
  createLandmark3D,
  createPickup3D,
  createStylizedTree,
  type CompanionModelRig,
  type EnemyModelRig,
} from './models3d';
import { ELEMENT_META } from './data';
import { getTerrainDetailNormalMap, getTerrainRoughnessMap } from './textures3d';
import type { BiomeDefinition, BiomeId, CreatureDefinition, ElementType, EnemyArchetype, GraphicsQuality, HeroDefinition } from './types';
import {
  createAoERingVfx,
  createBoltSegment,
  createClassMuzzleVfx,
  createExplosionVfx,
  createMeteorVfx,
  createProjectileVfx,
  createSlashVfx,
  getGlowSpriteTexture,
  updateProjectileVfx,
  type AoERingVfxRig,
  type BoltSegmentRig,
  type ClassMuzzleVfxRig,
  type ExplosionVfxRig,
  type MeteorVfxRig,
  type ProjectileVfxRig,
  type SlashVfxRig,
} from './vfx3d';
import { WeatherSystem3D } from './weather3d';

export const WORLD_SCALE = 1 / 28;

// Expressive rolling Azeroth-style hills, ridges & shallow hollows (smooth for readable combat!)
export function groundHeightAt(wx: number, wz: number): number {
  const macro =
    Math.sin(wx * 0.044) * Math.cos(wz * 0.039) * 0.92 +
    Math.sin(wx * 0.017 + wz * 0.022) * 1.35 +
    Math.cos(wx * 0.011 - wz * 0.015) * 0.78;
  const micro = Math.cos(wz * 0.072 - wx * 0.034) * 0.26 + Math.sin((wx + wz) * 0.055) * 0.14;
  return macro + micro;
}

interface BiomeVisualTheme {
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  groundTint: number;
  foliageA: string;
  foliageB: string;
  trunk: number;
}

const BIOME_THEMES: Record<BiomeId, BiomeVisualTheme> = {
  emerald_canopy: {
    // Classic Elwynn Forest daylight warmth
    skyTop: 0x3b6e9c,
    skyHorizon: 0xb4cfa8,
    fogColor: 0x89a888,
    fogDensity: 0.011,
    sunColor: 0xfff0c2,
    sunIntensity: 2.35,
    hemiSky: 0x99ccff,
    hemiGround: 0x3e542a,
    hemiIntensity: 1.05,
    groundTint: 0x8ab369,
    foliageA: '#2d6b34',
    foliageB: '#4c8c3a',
    trunk: 0x4f3520,
  },
  amber_hollow: {
    // Autumn Westfall / Azshara golden sunset
    skyTop: 0x4f4369,
    skyHorizon: 0xd9a268,
    fogColor: 0xb07f55,
    fogDensity: 0.0115,
    sunColor: 0xffd28a,
    sunIntensity: 2.4,
    hemiSky: 0xf0be8e,
    hemiGround: 0x4d341c,
    hemiIntensity: 0.95,
    groundTint: 0xc29855,
    foliageA: '#9e4c1d',
    foliageB: '#d18828',
    trunk: 0x472d1c,
  },
  mistfall_ruins: {
    // Duskwood / Tirisfal eerie blue-green twilight
    skyTop: 0x162436,
    skyHorizon: 0x43636e,
    fogColor: 0x304752,
    fogDensity: 0.0135,
    sunColor: 0x9fcce0,
    sunIntensity: 1.65,
    hemiSky: 0x6c9eb5,
    hemiGround: 0x20332d,
    hemiIntensity: 0.9,
    groundTint: 0x5c7d78,
    foliageA: '#21453e',
    foliageB: '#2d5e54',
    trunk: 0x312c2a,
  },
  ember_ridge: {
    // Searing Gorge / Hellfire volcanic ember skies
    skyTop: 0x261212,
    skyHorizon: 0x993a20,
    fogColor: 0x59261b,
    fogDensity: 0.0125,
    sunColor: 0xff9d5c,
    sunIntensity: 2.4,
    hemiSky: 0xd97343,
    hemiGround: 0x2b1612,
    hemiIntensity: 0.92,
    groundTint: 0x80513f,
    foliageA: '#3d251e',
    foliageB: '#7a331d',
    trunk: 0x241714,
  },
  frostveil_clearing: {
    // Winterspring / Northrend alpine crisp sky
    skyTop: 0x2b4f78,
    skyHorizon: 0xbdd9f0,
    fogColor: 0x98bdd9,
    fogDensity: 0.011,
    sunColor: 0xedf6ff,
    sunIntensity: 2.25,
    hemiSky: 0xb8dcff,
    hemiGround: 0x4c6882,
    hemiIntensity: 1.12,
    groundTint: 0xd4e7f2,
    foliageA: '#3b6478',
    foliageB: '#6a96ad',
    trunk: 0x42352f,
  },
  astral_sanctum: {
    // Netherstorm / Twisting Nether arcane twilight
    skyTop: 0x170e33,
    skyHorizon: 0x5a3b8c,
    fogColor: 0x352459,
    fogDensity: 0.012,
    sunColor: 0xd4b0ff,
    sunIntensity: 2.0,
    hemiSky: 0xa478f0,
    hemiGround: 0x24193d,
    hemiIntensity: 1.0,
    groundTint: 0x7c68a6,
    foliageA: '#43286e',
    foliageB: '#6c42a3',
    trunk: 0x2b1d42,
  },
};

export interface RenderEnemyState {
  id: number;
  archetypeId: string;
  arch: EnemyArchetype;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  seed: number;
  hitFlash: number;
  burn: number;
  chill: number;
  poison: number;
  shock: number;
  isElite: boolean;
  isBoss: boolean;
  isFinalBoss?: boolean;
}

export interface RenderCompanionState {
  id: string;
  shiny: boolean;
  def: CreatureDefinition;
  x: number;
  y: number;
  facing: number;
  facingAngle?: number;
  attackPulse?: number;
  joyPulse?: number;
  rageActive?: boolean;
  chargeRatio?: number;
  level?: number;
}

export interface RenderProjectileState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  kind: 'bolt' | 'arrow' | 'wave' | 'lance' | 'petal' | 'spark' | 'orb';
  angle: number;
  life: number;
  maxLife: number;
  heightOffset?: number;
  classStyle?: HeroDefinition['weaponType'];
}

export interface RenderAreaState {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'ring' | 'slash' | 'meteor_telegraph' | 'lightning' | 'explosion' | 'boss_telegraph';
  angle?: number;
  points?: { x: number; y: number }[];
}

export interface RenderPickupState {
  ref: object;
  x: number;
  y: number;
  kind: 'xp' | 'gold' | 'berry' | 'magnet' | 'chest' | 'crystal' | 'stone' | 'gem' | 'gear';
  color: string;
}

export interface RenderParticleState {
  x: number;
  y: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface RenderFloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
  kind?: 'normal' | 'crit' | 'dot' | 'status' | 'advantage' | 'heal' | 'hurt';
  tag?: string;
  glow?: string;
  statusKey?: 'burn' | 'chill' | 'poison' | 'shock';
}

export interface WorldRenderPayload {
  titleMode: boolean;
  elapsedTime: number;
  dt: number;
  hero: HeroDefinition;
  biome: BiomeDefinition;
  forgeLevel: number;
  forgeElement: ElementType;
  heroVisualMods?: HeroVisualMods;
  hordeRageActive?: boolean;
  overchargeActive?: boolean;
  px: number;
  py: number;
  pvx: number;
  pvy: number;
  facingAngle: number;
  hurtFlash: number;
  heroAttackTimer?: number;
  heroAttackDuration?: number;
  heroAttackColor?: string;
  heroAttackHand?: 'left' | 'right';
  shakeMag: number;
  enemies: RenderEnemyState[];
  companions: RenderCompanionState[];
  projectiles: RenderProjectileState[];
  areas: RenderAreaState[];
  pickups: RenderPickupState[];
  particles: RenderParticleState[];
  floatingNumbers: RenderFloatingText[];
  showHealthBars?: boolean;
}

// Reusable module-scope math temporaries (zero GC in render loop)
const _vec3 = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _lookAtPos = new THREE.Vector3();
const _whiteColor = new THREE.Color(0xffffff);
const _blackColor = new THREE.Color(0x000000);
const _tmpColor = new THREE.Color();
const _weatherFlashColor = new THREE.Color();

export type WorldCollider =
  | { kind: 'circle'; wx: number; wz: number; r: number }
  | { kind: 'box'; wx: number; wz: number; halfW: number; halfD: number; cos: number; sin: number };

const CHUNK_SIZE = 24;

function makeBoxCollider(wx: number, wz: number, halfW: number, halfD: number, rotY: number): WorldCollider {
  return { kind: 'box', wx, wz, halfW, halfD, cos: Math.cos(rotY), sin: Math.sin(rotY) };
}

function getBuildingCollider(rKind: RuinKind, rx: number, rz: number, scale: number, rotY: number): WorldCollider {
  switch (rKind) {
    case 'well':
      return { kind: 'circle', wx: rx, wz: rz, r: 1.24 * scale };
    case 'watchtower':
      return { kind: 'circle', wx: rx, wz: rz, r: 2.25 * scale };
    case 'windmill':
      return { kind: 'circle', wx: rx, wz: rz, r: 2.48 * scale };
    case 'keep':
      return makeBoxCollider(rx, rz, 3.35 * scale, 1.95 * scale, rotY);
    case 'chapel':
      return makeBoxCollider(rx, rz, 2.58 * scale, 2.08 * scale, rotY);
    case 'crypt':
      return makeBoxCollider(rx, rz, 2.52 * scale, 2.15 * scale, rotY);
    case 'smith':
      return makeBoxCollider(rx, rz, 2.58 * scale, 1.95 * scale, rotY);
    case 'cottage':
    default:
      return makeBoxCollider(rx, rz, 2.48 * scale, 1.92 * scale, rotY);
  }
}

function getDetailCollider(dKind: TerrainDetailKind, wx: number, wz: number, scale: number, rotY: number): WorldCollider | null {
  switch (dKind) {
    case 'grass':
      return null; // Soft wild grass tufts remain walkable!
    case 'stone_wall':
      return makeBoxCollider(wx, wz, 2.86 * scale, 0.48 * scale, rotY);
    case 'stone_pillar_row':
      return makeBoxCollider(wx, wz, 2.42 * scale, 0.56 * scale, rotY);
    case 'iron_fence':
      return makeBoxCollider(wx, wz, 2.48 * scale, 0.34 * scale, rotY);
    case 'wood_fence_long':
      return makeBoxCollider(wx, wz, 2.48 * scale, 0.24 * scale, rotY);
    case 'fence':
      return makeBoxCollider(wx, wz, 1.5 * scale, 0.24 * scale, rotY);
    case 'wagon':
      return makeBoxCollider(wx, wz, 1.42 * scale, 0.92 * scale, rotY);
    case 'log':
      return makeBoxCollider(wx, wz, 1.72 * scale, 0.42 * scale, rotY);
    case 'stump':
      return { kind: 'circle', wx, wz, r: 0.56 * scale };
    case 'brazier':
      return { kind: 'circle', wx, wz, r: 0.6 * scale };
    case 'signpost':
      return { kind: 'circle', wx, wz, r: 0.34 * scale };
    case 'crate_barrel_stack':
      return { kind: 'circle', wx, wz, r: 1.05 * scale };
    case 'gravestone_cluster':
      return { kind: 'circle', wx, wz, r: 0.85 * scale };
    case 'shrub_cluster':
      return { kind: 'circle', wx, wz, r: 0.92 * scale };
    case 'boulder_cluster':
      return { kind: 'circle', wx, wz, r: 1.48 * scale };
    case 'cliff_arch':
      return { kind: 'circle', wx, wz, r: 1.45 * scale };
    case 'mound':
      return { kind: 'circle', wx, wz, r: 1.72 * scale };
    default:
      return null;
  }
}

export class WorldRenderer3D {
  public readonly isSoftwareGl: boolean;
  public readonly domElement: HTMLCanvasElement;
  public readonly overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private skyMat: THREE.ShaderMaterial;
  private terrainMesh: THREE.Mesh;
  private terrainGeo: THREE.PlaneGeometry;
  private terrainMat: THREE.MeshStandardMaterial;
  private textureLoader = new THREE.TextureLoader();
  private biomeTextures = new Map<string, THREE.Texture>();
  private currentBiomeId: BiomeId | null = null;

  private heroRig: DetailedHeroRig;
  private heroMuzzleVfx: ClassMuzzleVfxRig;
  private heroFillLight: THREE.PointLight;
  private currentHeroId = '';
  private currentForgeLevel = -1;
  private currentForgeEl: ElementType = 'earth';
  private currentVisualKey = '';

  private enemyRigs = new Map<number, EnemyModelRig>();
  private phaseRings = new Map<
    number,
    {
      group: THREE.Group;
      outer: THREE.Mesh;
      inner: THREE.Mesh;
      pips: THREE.Mesh[];
      matOuter: THREE.MeshBasicMaterial;
      matInner: THREE.MeshBasicMaterial;
      matPip: THREE.MeshBasicMaterial;
    }
  >();
  private companionRigs = new Map<string, CompanionModelRig>();
  private pickupMeshes = new Map<object, THREE.Group>();
  private chunkGroups = new Map<string, THREE.Group>();
  private minimapCanvas: HTMLCanvasElement | null = null;
  private minimapCtx: CanvasRenderingContext2D | null = null;
  private minimapTerrainCanvas: HTMLCanvasElement;
  private minimapTerrainCtx: CanvasRenderingContext2D | null;
  private minimapCacheX = 9999;
  private minimapCacheZ = 9999;
  private minimapCacheBiome: BiomeId | null = null;
  private minimapCacheRange = -1;
  public minimapRange = 36; // toggles between 36 (1x) and 58 (1.6x wide)
  private projPool: ProjectileVfxRig[] = [];
  private ringPool: AoERingVfxRig[] = [];
  private slashPool: SlashVfxRig[] = [];
  private meteorPool: MeteorVfxRig[] = [];
  private explosionPool: ExplosionVfxRig[] = [];
  private boltPool: BoltSegmentRig[] = [];
  private particlePoints: THREE.Points;
  private particlePositions: Float32Array;
  private particleColors: Float32Array;
  private motePoints: THREE.Points;
  private motePositions: Float32Array;
  private weather: WeatherSystem3D;
  private baseSunIntensity = 2.35;
  private baseHemiIntensity = 1.05;
  private baseHorizonColor = new THREE.Color(0xb4cfa8);
  private grassMesh: THREE.InstancedMesh;
  private grassMat: THREE.MeshStandardMaterial;
  private flowerMesh: THREE.InstancedMesh;
  private flowerMat: THREE.MeshStandardMaterial;
  private pebbleMesh: THREE.InstancedMesh;
  private pebbleMat: THREE.MeshStandardMaterial;
  private grassWindUniform = { value: 0 };
  private grassCenterX = 9999;
  private grassCenterZ = 9999;
  private grassThemeA = new THREE.Color(0x4d8a42);
  private grassThemeB = new THREE.Color(0x7ab852);
  private flowerAccent = new THREE.Color(0xfbbf24);
  private graphicsQuality: GraphicsQuality = 'high';
  private maxParticleDraw = 420;

  // WoW / Azeroth Survivors Camera Rig state
  public camYaw = 0; // radians around player (0 = looking North / -Z)
  public camPitch = 0.72; // radians from horizontal (0.34 close over-shoulder -> 1.05 high overhead)
  public camDistance = 21; // mouse wheel zoom target
  public camLocked = true; // C key toggles lock / free orbit & pan
  private currentYaw = 0;
  private currentPitch = 0.72;
  private currentDistance = 21;
  private camFocusX = 0;
  private camFocusZ = 0;
  private freePanX = 0;
  private freePanZ = 0;

  private viewW = 1280;
  private viewH = 720;
  private terrainCenterX = 9999;
  private terrainCenterZ = 9999;

  private disposables: { dispose: () => void }[] = [];

  constructor(mountEl: HTMLElement, initialHero: HeroDefinition, initialBiome: BiomeDefinition) {
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x000000, 0);

    this.domElement = this.renderer.domElement;
    this.domElement.style.width = '100%';
    this.domElement.style.height = '100%';
    this.domElement.style.display = 'block';
    this.domElement.style.position = 'absolute';
    this.domElement.style.inset = '0';
    mountEl.appendChild(this.domElement);

    // Lightweight 2D overlay strictly for razor-sharp projected damage numbers & mini enemy HP bars
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.style.width = '100%';
    this.overlayCanvas.style.height = '100%';
    this.overlayCanvas.style.display = 'block';
    this.overlayCanvas.style.position = 'absolute';
    this.overlayCanvas.style.inset = '0';
    this.overlayCanvas.style.pointerEvents = 'none';
    mountEl.appendChild(this.overlayCanvas);
    const octx = this.overlayCanvas.getContext('2d');
    if (!octx) throw new Error('Overlay 2D context unavailable');
    this.overlayCtx = octx;

    this.scene = new THREE.Scene();

    // Studio RoomEnvironment reflection map so armor, crowns, shields & crystals gleam
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposables.push(envTex);
    pmrem.dispose();

    // Perspective camera matching classic Azeroth Survivors / WoW ARPG feel
    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 220);

    // Atmospheric MMORPG sky dome with sun disc, Mie scattering glow & slow drifting painterly clouds
    const skyGeo = new THREE.SphereGeometry(165, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x3b6e9c) },
        horizonColor: { value: new THREE.Color(0xb4cfa8) },
        sunColor: { value: new THREE.Color(0xfff0c2) },
        sunDir: { value: new THREE.Vector3(22, 34, 18).normalize() },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 sunColor;
        uniform vec3 sunDir;
        uniform float uTime;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          for (int i = 0; i < 3; i++) {
            v += amp * vnoise(p);
            p *= 2.03;
            amp *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = dir.y;
          float t = smoothstep(-0.08, 0.68, h);
          vec3 sky = mix(horizonColor, topColor, t);

          // Soft atmospheric horizon haze band
          float band = exp(-max(h, 0.0) * 6.5);
          sky = mix(sky, mix(horizonColor, sunColor, 0.25), band * 0.45);

          // Stylized painterly drifting cloud wisps above horizon
          if (h > 0.02) {
            vec2 cloudUv = dir.xz / (h + 0.28) * 1.45 + vec2(uTime * 0.014, uTime * 0.008);
            float cl = fbm(cloudUv);
            float cloudMask = smoothstep(0.46, 0.78, cl) * smoothstep(0.02, 0.22, h) * (1.0 - smoothstep(0.65, 0.98, h) * 0.4);
            vec3 cloudCol = mix(horizonColor * 1.12, sunColor * 1.08, 0.58);
            sky = mix(sky, cloudCol, cloudMask * 0.42);
          }

          // Warm Mie sun halo & crisp glowing sun disc
          float sunDot = max(dot(dir, normalize(sunDir)), 0.0);
          sky += sunColor * pow(sunDot, 10.0) * 0.34;
          sky += sunColor * smoothstep(0.9965, 0.9992, sunDot) * 1.25;

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    skyMesh.name = 'skyDome';
    this.scene.add(skyMesh);

    // Classic warm-sun / cool-sky outdoor lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x99ccff, 0x3e542a, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0c2, 2.35);
    this.sunLight.position.set(22, 34, 18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 95;
    const sd = 28;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.shadow.radius = 2.6;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x88b8ff, 0.95);
    this.rimLight.position.set(-20, 14, -22);
    this.scene.add(this.rimLight);

    // Undulating expansive Warcraft terrain plane recentered seamlessly around hero
    this.terrainGeo = new THREE.PlaneGeometry(210, 210, 80, 80);
    this.terrainGeo.rotateX(-Math.PI / 2);
    this.terrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1.0,
      roughnessMap: getTerrainRoughnessMap(),
      normalMap: getTerrainDetailNormalMap(),
      normalScale: new THREE.Vector2(1.05, 1.05),
      metalness: 0.03,
      vertexColors: true,
    });
    this.terrainMesh = new THREE.Mesh(this.terrainGeo, this.terrainMat);
    this.terrainMesh.receiveShadow = true;
    this.scene.add(this.terrainMesh);

    // Instanced wind-swaying biome grass tuft carpet (5 tapered lush blades per tuft + GPU wind wave)
    const grassGridSide = this.isSoftwareGl ? 13 : 21; // 169 or 441 world-locked meadow cells
    const grassCount = grassGridSide * grassGridSide;
    const tuftPositions: number[] = [];
    const tuftNormals: number[] = [];
    const bladeCount = 5;
    for (let bi = 0; bi < bladeCount; bi++) {
      const ang = (bi / bladeCount) * Math.PI * 2 + (bi % 2) * 0.25;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const bw = 0.19 + (bi % 2) * 0.04;
      const bh = 0.5 + (bi % 3) * 0.11;
      const lean = 0.14 + (bi % 2) * 0.05;
      const offX = c * 0.08;
      const offZ = s * 0.08;
      tuftPositions.push(
        offX - c * bw, 0, offZ - s * bw,
        offX + c * bw, 0, offZ + s * bw,
        offX - s * lean, bh, offZ + c * lean
      );
      tuftNormals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    }
    const grassGeo = new THREE.BufferGeometry();
    grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(tuftPositions, 3));
    grassGeo.setAttribute('normal', new THREE.Float32BufferAttribute(tuftNormals, 3));
    this.grassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.03,
      side: THREE.DoubleSide,
    });
    this.grassMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = this.grassWindUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             float hWeight = clamp(position.y * 1.65, 0.0, 1.0);
             vec4 wOrigin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
             float gust = sin(uWindTime * 2.1 + wOrigin.x * 0.24 + wOrigin.z * 0.19)
                        + 0.45 * cos(uWindTime * 3.4 - wOrigin.x * 0.35 + wOrigin.z * 0.28);
             transformed.x += gust * 0.13 * hWeight * hWeight;
             transformed.z += gust * 0.08 * hWeight * hWeight;
           #endif`
        );
    };
    this.grassMesh = new THREE.InstancedMesh(grassGeo, this.grassMat, grassCount);
    this.grassMesh.frustumCulled = false;
    this.grassMesh.receiveShadow = true;
    this.grassMesh.castShadow = false;
    this.scene.add(this.grassMesh);
    this.disposables.push(grassGeo, this.grassMat);

    // Instanced stylized biome wildflowers / glowing mana blooms nestled among grass
    const flowerCount = this.isSoftwareGl ? 60 : 140;
    const flowerGeo = new THREE.DodecahedronGeometry(0.14, 0);
    flowerGeo.scale(1.15, 0.55, 1.15);
    this.flowerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.55,
      metalness: 0.04,
      emissive: 0xffffff,
      emissiveIntensity: 0.14,
    });
    this.flowerMesh = new THREE.InstancedMesh(flowerGeo, this.flowerMat, flowerCount);
    this.flowerMesh.frustumCulled = false;
    this.flowerMesh.castShadow = false;
    this.flowerMesh.receiveShadow = false;
    this.scene.add(this.flowerMesh);
    this.disposables.push(flowerGeo, this.flowerMat);

    // Instanced low-poly ground pebbles & road stepping stones for crisp micro-terrain detail
    const pebbleCount = this.isSoftwareGl ? 70 : 160;
    const pebbleGeo = new THREE.DodecahedronGeometry(0.22, 0);
    pebbleGeo.scale(1.25, 0.42, 0.96);
    this.pebbleMat = new THREE.MeshStandardMaterial({
      color: 0x9aa096,
      roughness: 0.86,
      metalness: 0.08,
    });
    this.pebbleMesh = new THREE.InstancedMesh(pebbleGeo, this.pebbleMat, pebbleCount);
    this.pebbleMesh.frustumCulled = false;
    this.pebbleMesh.receiveShadow = true;
    this.pebbleMesh.castShadow = false;
    this.scene.add(this.pebbleMesh);
    this.disposables.push(pebbleGeo, this.pebbleMat);

    // Highly detailed smooth-shaded PBR hero class rig
    this.heroRig = createDetailedHeroModel(initialHero);
    this.heroRig.root.scale.setScalar(1.16);
    this.currentHeroId = initialHero.id;
    this.scene.add(this.heroRig.root);
    this.heroMuzzleVfx = createClassMuzzleVfx();
    this.scene.add(this.heroMuzzleVfx.root);

    // Subtle soft hero key/fill light so eyes, glossy hair halo, gold clasps & feathers gleam
    this.heroFillLight = new THREE.PointLight(0xfff1d6, 2.65, 14, 1.65);
    this.heroFillLight.position.set(0, 3.2, 3.2);
    this.scene.add(this.heroFillLight);

    // Dynamic VFX particle buffer (luminous combat burst orbs)
    const maxParticles = 420;
    const glowTex = getGlowSpriteTexture();
    this.particlePositions = new Float32Array(maxParticles * 3);
    this.particleColors = new Float32Array(maxParticles * 3);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    pGeo.setDrawRange(0, 0);
    const pMat = new THREE.PointsMaterial({
      size: 0.92,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      alphaTest: 0.01,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.particlePoints = new THREE.Points(pGeo, pMat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    // Ambient floating fireflies / dust motes / embers in 3D space
    const moteCount = 90;
    this.motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      this.motePositions[i * 3] = (Math.random() - 0.5) * 48;
      this.motePositions[i * 3 + 1] = 0.6 + Math.random() * 8.5;
      this.motePositions[i * 3 + 2] = (Math.random() - 0.5) * 48;
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(this.motePositions, 3));
    const mMat = new THREE.PointsMaterial({
      size: 0.48,
      map: glowTex,
      color: 0xffe99c,
      transparent: true,
      opacity: 0.78,
      alphaTest: 0.01,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.motePoints = new THREE.Points(mGeo, mMat);
    this.motePoints.frustumCulled = false;
    this.scene.add(this.motePoints);

    // Dynamic biome weather (pollen, glowing spores, thunderstorm rain & lightning, embers, arcane blizzard, celestial rune storm)
    this.weather = new WeatherSystem3D();
    this.scene.add(this.weather.group);

    this.minimapTerrainCanvas = document.createElement('canvas');
    this.minimapTerrainCanvas.width = 128;
    this.minimapTerrainCanvas.height = 128;
    this.minimapTerrainCtx = this.minimapTerrainCanvas.getContext('2d');

    this.applyBiomeTheme(initialBiome);
    this.resize(mountEl.clientWidth || window.innerWidth, mountEl.clientHeight || window.innerHeight);
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null) {
    this.minimapCanvas = canvas;
    this.minimapCtx = canvas ? canvas.getContext('2d') : null;
  }

  public toggleMinimapZoom(): number {
    this.minimapRange = this.minimapRange < 46 ? 58 : 36;
    return this.minimapRange;
  }

  private getBiomeTexture(url: string): THREE.Texture {
    const existing = this.biomeTextures.get(url);
    if (existing) return existing;
    const tex = this.textureLoader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.biomeTextures.set(url, tex);
    return tex;
  }

  public applyBiomeTheme(biome: BiomeDefinition) {
    if (this.currentBiomeId === biome.id) return;
    this.currentBiomeId = biome.id;
    const theme = BIOME_THEMES[biome.id] ?? BIOME_THEMES.emerald_canopy;

    this.skyMat.uniforms.topColor.value.setHex(theme.skyTop);
    this.skyMat.uniforms.horizonColor.value.setHex(theme.skyHorizon);
    this.skyMat.uniforms.sunColor.value.setHex(theme.sunColor);
    this.baseHorizonColor.setHex(theme.skyHorizon);
    this.grassThemeA.set(theme.foliageA);
    this.grassThemeB.set(theme.foliageB);
    this.flowerAccent.set(biome.accentColor);
    this.flowerMat.emissive.set(biome.accentColor);
    this.grassCenterX = 9999;
    this.grassCenterZ = 9999;
    this.scene.fog = new THREE.FogExp2(theme.fogColor, theme.fogDensity);
    this.sunLight.color.setHex(theme.sunColor);
    this.sunLight.intensity = theme.sunIntensity;
    this.baseSunIntensity = theme.sunIntensity;
    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiIntensity;
    this.baseHemiIntensity = theme.hemiIntensity;
    this.terrainMat.color.setHex(theme.groundTint);
    this.terrainMat.map = this.getBiomeTexture(biome.mapTextureUrl);
    this.terrainMat.needsUpdate = true;

    (this.motePoints.material as THREE.PointsMaterial).color.set(biome.ambientParticleColor);
    this.weather.setBiome(biome.id);

    // Clear old terrain prop chunks so trees/shrines match the new biome!
    for (const [, grp] of this.chunkGroups) {
      this.scene.remove(grp);
    }
    this.chunkGroups.clear();
    this.terrainCenterX = 9999;
    this.terrainCenterZ = 9999;
  }

  public setGraphicsQuality(quality: GraphicsQuality) {
    this.graphicsQuality = quality;
    const dpr = window.devicePixelRatio || 1;
    if (quality === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      this.grassMesh.visible = false;
      this.flowerMesh.visible = false;
      this.pebbleMesh.visible = false;
      this.maxParticleDraw = 140;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.sunLight.castShadow = !this.isSoftwareGl;
      this.grassMesh.visible = true;
      this.flowerMesh.visible = false;
      this.pebbleMesh.visible = false;
      this.maxParticleDraw = 260;
    } else {
      this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.sunLight.castShadow = !this.isSoftwareGl;
      this.grassMesh.visible = true;
      this.flowerMesh.visible = true;
      this.pebbleMesh.visible = true;
      this.maxParticleDraw = 420;
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.grassCenterX = 9999;
    this.grassCenterZ = 9999;
  }

  public getGraphicsQuality(): GraphicsQuality {
    return this.graphicsQuality;
  }

  public resize(w: number, h: number) {
    this.viewW = Math.max(240, w);
    this.viewH = Math.max(160, h);
    this.camera.aspect = this.viewW / this.viewH;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.viewW, this.viewH, false);

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.overlayCanvas.width = Math.round(this.viewW * dpr);
    this.overlayCanvas.height = Math.round(this.viewH * dpr);
    this.overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public zoomBy(deltaY: number) {
    const step = deltaY * 0.018;
    this.camDistance = THREE.MathUtils.clamp(this.camDistance + step, 9.5, 42);
    // Just like wow.aethus.pl (Azeroth Survivors): zooming in tilts closer to over-the-shoulder,
    // zooming out raises overhead into a tactical isometric view!
    const t = (this.camDistance - 9.5) / (42 - 9.5);
    this.camPitch = THREE.MathUtils.lerp(0.32, 1.04, t);
  }

  public orbitBy(dx: number, dy: number) {
    this.camYaw -= dx * 0.0062;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0048, 0.26, 1.24);
  }

  public panFree(dx: number, dy: number) {
    if (this.camLocked) return;
    const speed = this.camDistance * 0.0022;
    const sin = Math.sin(this.camYaw);
    const cos = Math.cos(this.camYaw);
    this.freePanX += (-cos * dx - sin * dy) * speed;
    this.freePanZ += (sin * dx - cos * dy) * speed;
    // Clamp free pan distance reasonably
    const dist = Math.hypot(this.freePanX, this.freePanZ);
    if (dist > 36) {
      this.freePanX = (this.freePanX / dist) * 36;
      this.freePanZ = (this.freePanZ / dist) * 36;
    }
  }

  public toggleCameraLock(): boolean {
    this.camLocked = !this.camLocked;
    if (this.camLocked) {
      this.freePanX = 0;
      this.freePanZ = 0;
    }
    return this.camLocked;
  }

  public resetCamera() {
    this.camYaw = 0;
    this.camPitch = 0.72;
    this.camDistance = 21;
    this.currentYaw = 0;
    this.currentPitch = 0.72;
    this.currentDistance = 21;
    this.camLocked = true;
    this.freePanX = 0;
    this.freePanZ = 0;
  }

  // Convert screen pointer coordinates onto ground plane Y = heroY for manual aiming
  public screenToWorldSim(clientX: number, clientY: number, refSimX: number, refSimY: number): { x: number; y: number } | null {
    const rect = this.domElement.getBoundingClientRect();
    const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;

    _projVec.set(nx, ny, 0.5).unproject(this.camera);
    _projVec.sub(this.camera.position).normalize();
    if (Math.abs(_projVec.y) < 0.001) return null;
    const heroGroundY = groundHeightAt(refSimX * WORLD_SCALE, refSimY * WORLD_SCALE);
    const t = (heroGroundY - this.camera.position.y) / _projVec.y;
    if (t <= 0) return null;
    const wx = this.camera.position.x + _projVec.x * t;
    const wz = this.camera.position.z + _projVec.z * t;
    return { x: wx / WORLD_SCALE, y: wz / WORLD_SCALE };
  }

  private updateTerrain(centerX: number, centerZ: number) {
    // Snap terrain plane in coarse steps so texture stays locked cleanly to world coordinates
    const step = 4;
    const snapX = Math.floor(centerX / step) * step;
    const snapZ = Math.floor(centerZ / step) * step;
    if (Math.abs(snapX - this.terrainCenterX) < 0.1 && Math.abs(snapZ - this.terrainCenterZ) < 0.1) return;

    this.terrainCenterX = snapX;
    this.terrainCenterZ = snapZ;
    this.terrainMesh.position.set(snapX, 0, snapZ);

    const pos = this.terrainGeo.attributes.position as THREE.BufferAttribute;
    const uv = this.terrainGeo.attributes.uv as THREE.BufferAttribute;
    let colAttr = this.terrainGeo.attributes.color as THREE.BufferAttribute | undefined;
    if (!colAttr) {
      colAttr = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
      this.terrainGeo.setAttribute('color', colAttr);
    }

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wx = snapX + lx;
      const wz = snapZ + lz;
      const h = groundHeightAt(wx, wz);
      pos.setY(i, h);

      // World-locked UV tiling (crisp painterly ground detail!)
      uv.setXY(i, wx * 0.085, wz * 0.085);

      // Primary & secondary winding dirt crossroads + slope rock + elevation AO shading
      const roadA = Math.abs(Math.sin(wz * 0.032) * 14 - wx * 0.45);
      const roadB = Math.abs(Math.cos(wx * 0.028 + 0.6) * 12 - wz * 0.42);
      const roadBlend = Math.max(Math.max(0, 1 - roadA / 3.6), Math.max(0, 1 - roadB / 2.8) * 0.85);

      const hxSlope = groundHeightAt(wx + 1.0, wz) - h;
      const hzSlope = groundHeightAt(wx, wz + 1.0) - h;
      const slope = Math.min(1, Math.hypot(hxSlope, hzSlope) * 1.9);

      const patchNoise = 0.5 + 0.5 * Math.sin(wx * 0.095 + Math.cos(wz * 0.085) * 1.4);
      const elevTint = THREE.MathUtils.clamp(0.84 + h * 0.11, 0.7, 1.14) * (0.94 + patchNoise * 0.1);
      // Warm dirt on roads, cool stony slate tint on steeper hill slopes
      let r = THREE.MathUtils.lerp(elevTint, elevTint * 1.14, roadBlend * 0.58);
      let g = THREE.MathUtils.lerp(elevTint, elevTint * 0.96, roadBlend * 0.58);
      let b = THREE.MathUtils.lerp(elevTint, elevTint * 0.7, roadBlend * 0.58);
      r = THREE.MathUtils.lerp(r, r * 0.86, slope * 0.42);
      g = THREE.MathUtils.lerp(g, g * 0.85, slope * 0.42);
      b = THREE.MathUtils.lerp(b, b * 0.88, slope * 0.42);
      colAttr.setXYZ(i, r, g, b);
    }

    pos.needsUpdate = true;
    uv.needsUpdate = true;
    colAttr.needsUpdate = true;
    this.terrainGeo.computeVertexNormals();
  }

  private updateGrassCarpet(centerX: number, centerZ: number) {
    const step = 4;
    const snapX = Math.floor(centerX / step) * step;
    const snapZ = Math.floor(centerZ / step) * step;
    if (Math.abs(snapX - this.grassCenterX) < 0.1 && Math.abs(snapZ - this.grassCenterZ) < 0.1) return;
    this.grassCenterX = snapX;
    this.grassCenterZ = snapZ;

    const grassCount = this.grassMesh.count;
    const side = Math.round(Math.sqrt(grassCount));
    const half = Math.floor(side / 2);
    const cellSpacing = 2.65;
    const baseCellX = Math.round(snapX / cellSpacing);
    const baseCellZ = Math.round(snapZ / cellSpacing);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const warmBloom = new THREE.Color(0xfff1a8);
    let gIdx = 0;
    let fIdx = 0;
    let pIdx = 0;
    const fMax = this.flowerMesh.count;
    const pMax = this.pebbleMesh.count;

    for (let gz = -half; gz <= half && gIdx < grassCount; gz++) {
      for (let gx = -half; gx <= half && gIdx < grassCount; gx++) {
        const cellX = baseCellX + gx;
        const cellZ = baseCellZ + gz;
        const h1 = Math.sin(cellX * 127.1 + cellZ * 311.7) * 43758.5453;
        const h2 = Math.sin(cellX * 269.5 + cellZ * 183.3) * 43758.5453;
        const h3 = Math.sin(cellX * 419.2 + cellZ * 71.9) * 43758.5453;
        const rx = h1 - Math.floor(h1);
        const rz = h2 - Math.floor(h2);
        const rf = h3 - Math.floor(h3);
        const wx = cellX * cellSpacing + (rx - 0.5) * 2.25;
        const wz = cellZ * cellSpacing + (rz - 0.5) * 2.25;

        const roadA = Math.abs(Math.sin(wz * 0.032) * 14 - wx * 0.45);
        const roadB = Math.abs(Math.cos(wx * 0.028 + 0.6) * 12 - wz * 0.42);
        const onRoad = roadA < 2.25 || roadB < 2.0;
        const wy = groundHeightAt(wx, wz);

        // Scatter low-poly stepping stones & pebbles mostly near road verges
        if (pIdx < pMax && ((onRoad && rf > 0.62) || (!onRoad && rf > 0.88))) {
          const ps = 0.55 + rx * 0.95;
          dummy.position.set(wx + (rz - 0.5) * 0.9, wy + 0.015, wz + (rx - 0.5) * 0.9);
          dummy.rotation.set(0, rf * Math.PI * 2, 0);
          dummy.scale.set(ps, ps * (0.7 + rz * 0.5), ps * (0.85 + rf * 0.4));
          dummy.updateMatrix();
          this.pebbleMesh.setMatrixAt(pIdx, dummy.matrix);
          col.setHex(onRoad ? 0x9c8e78 : 0x7c8580).multiplyScalar(0.84 + rx * 0.34);
          this.pebbleMesh.setColorAt(pIdx, col);
          pIdx++;
        }

        if (onRoad) continue;

        const sc = 0.78 + rx * 0.96;
        dummy.position.set(wx, wy - 0.03, wz);
        dummy.rotation.set(0, rx * Math.PI * 2, 0);
        dummy.scale.set(sc, sc * (0.85 + rz * 0.68), sc);
        dummy.updateMatrix();
        this.grassMesh.setMatrixAt(gIdx, dummy.matrix);
        col.copy(this.grassThemeA).lerp(this.grassThemeB, rz * 0.9);
        col.multiplyScalar(0.86 + rx * 0.32);
        this.grassMesh.setColorAt(gIdx, col);
        gIdx++;

        // Cluster stylized wildflowers & mana blooms gently beside meadow grass
        if (fIdx < fMax && rf > 0.63) {
          const fs = 0.75 + rz * 0.9;
          dummy.position.set(wx + (rf - 0.5) * 0.85, wy + 0.24 + rx * 0.14, wz + (rx - 0.5) * 0.85);
          dummy.rotation.set(rx * 0.25, rf * Math.PI * 2, rz * 0.25);
          dummy.scale.setScalar(fs);
          dummy.updateMatrix();
          this.flowerMesh.setMatrixAt(fIdx, dummy.matrix);
          col.copy(this.flowerAccent).lerp(warmBloom, rx > 0.55 ? 0.55 : 0.12);
          col.multiplyScalar(0.95 + rz * 0.25);
          this.flowerMesh.setColorAt(fIdx, col);
          fIdx++;
        }
      }
    }

    // Hide unused instances cleanly below terrain
    dummy.position.set(0, -100, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    for (let j = gIdx; j < grassCount; j++) this.grassMesh.setMatrixAt(j, dummy.matrix);
    for (let j = fIdx; j < fMax; j++) this.flowerMesh.setMatrixAt(j, dummy.matrix);
    for (let j = pIdx; j < pMax; j++) this.pebbleMesh.setMatrixAt(j, dummy.matrix);

    this.grassMesh.instanceMatrix.needsUpdate = true;
    if (this.grassMesh.instanceColor) this.grassMesh.instanceColor.needsUpdate = true;
    this.flowerMesh.instanceMatrix.needsUpdate = true;
    if (this.flowerMesh.instanceColor) this.flowerMesh.instanceColor.needsUpdate = true;
    this.pebbleMesh.instanceMatrix.needsUpdate = true;
    if (this.pebbleMesh.instanceColor) this.pebbleMesh.instanceColor.needsUpdate = true;
  }

  private updateWorldChunks(centerX: number, centerZ: number, biome: BiomeDefinition) {
    const chunkSize = CHUNK_SIZE;
    const radius = 3; // 7x7 chunks = 168m x 168m rich inhabited horizon
    const cx = Math.floor(centerX / chunkSize);
    const cz = Math.floor(centerZ / chunkSize);
    const theme = BIOME_THEMES[biome.id] ?? BIOME_THEMES.emerald_canopy;

    const activeKeys = new Set<string>();
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const kx = cx + dx;
        const kz = cz + dz;
        const key = `${kx}_${kz}`;
        activeKeys.add(key);
        if (this.chunkGroups.has(key)) continue;

        const grp = new THREE.Group();
        const propList: { wx: number; wz: number; kind: string }[] = [];
        const colliders: WorldCollider[] = [];
        const shrineList: THREE.Group[] = [];
        const treeList: THREE.Group[] = [];
        const sailList: THREE.Object3D[] = [];
        const flameList: THREE.Object3D[] = [];
        const occupiedSpots: { x: number; z: number; r: number }[] = [];
        const seedBase = Math.sin(kx * 127.1 + kz * 311.7) * 43758.5453;
        const rand = (n: number) => {
          const s = Math.sin(seedBase + n * 78.233) * 43758.5453;
          return s - Math.floor(s);
        };

        const isClear = (x: number, z: number, pad: number) => {
          if (Math.hypot(x, z) < 9.5) return false;
          for (const s of occupiedSpots) {
            if (Math.hypot(x - s.x, z - s.z) < s.r + pad) return false;
          }
          return true;
        };

        const trackAnim = (obj: THREE.Object3D) => {
          if (obj.userData.spinSails) sailList.push(obj.userData.spinSails as THREE.Object3D);
          if (obj.userData.flickerFlame) flameList.push(obj.userData.flickerFlame as THREE.Object3D);
        };

        // 1) Old run-down buildings / abandoned landmarks (~72% of outer chunks!)
        if (rand(91) < 0.72) {
          const rx = kx * chunkSize + (0.2 + rand(92) * 0.6) * chunkSize;
          const rz = kz * chunkSize + (0.2 + rand(93) * 0.6) * chunkSize;
          if (Math.hypot(rx, rz) > 13.0) {
            const pickR = rand(94);
            const rKind: RuinKind =
              pickR < 0.16
                ? 'cottage'
                : pickR < 0.29
                  ? 'chapel'
                  : pickR < 0.42
                    ? 'watchtower'
                    : pickR < 0.54
                      ? 'keep'
                      : pickR < 0.66
                        ? 'windmill'
                        : pickR < 0.78
                          ? 'crypt'
                          : pickR < 0.9
                            ? 'smith'
                            : 'well';
            const ruin = createRuinedBuilding3D(rKind, theme.foliageA, biome.accentColor);
            const rScale = rKind === 'well' ? 0.98 + rand(95) * 0.25 : 0.88 + rand(95) * 0.26;
            ruin.scale.setScalar(rScale);
            ruin.position.set(rx, groundHeightAt(rx, rz), rz);
            ruin.rotation.y = rand(96) * Math.PI * 2;
            trackAnim(ruin);
            grp.add(ruin);
            const fp = rKind === 'well' ? 2.5 : rKind === 'keep' ? 5.0 : 4.4;
            occupiedSpots.push({ x: rx, z: rz, r: fp });
            propList.push({ wx: rx, wz: rz, kind: `ruin_${rKind}` });
            colliders.push(getBuildingCollider(rKind, rx, rz, rScale, ruin.rotation.y));

            // Contextual perimeter walls, iron fences, graves, braziers & cargo around each building!
            const rot = ruin.rotation.y;
            const addCompanion = (dKind: TerrainDetailKind, dist: number, angOff: number, faceOff: number, mapKind?: string) => {
              const fa = rot + angOff;
              const fx = rx + Math.cos(fa) * dist;
              const fz = rz + Math.sin(fa) * dist;
              if (!isClear(fx, fz, 0.9)) return;
              const comp = createTerrainDetail3D(dKind, theme.foliageB, theme.trunk, biome.accentColor);
              comp.position.set(fx, groundHeightAt(fx, fz), fz);
              comp.rotation.y = fa + faceOff;
              trackAnim(comp);
              grp.add(comp);
              occupiedSpots.push({ x: fx, z: fz, r: 1.7 });
              if (mapKind) propList.push({ wx: fx, wz: fz, kind: mapKind });
              const col = getDetailCollider(dKind, fx, fz, 1, comp.rotation.y);
              if (col) colliders.push(col);
            };

            if (rKind === 'keep') {
              addCompanion('stone_wall', 5.8, 0, Math.PI / 2, 'wall');
              addCompanion('stone_wall', 5.8, Math.PI, Math.PI / 2, 'wall');
              addCompanion('brazier', 4.1, Math.PI / 2 + 0.4, 0, 'brazier');
            } else if (rKind === 'crypt') {
              addCompanion('iron_fence', 4.6, 0.4, Math.PI / 2, 'wall');
              addCompanion('gravestone_cluster', 4.4, -1.0, 0.2);
            } else if (rKind === 'chapel') {
              addCompanion('stone_pillar_row', 5.2, 0.9, Math.PI / 2, 'wall');
              addCompanion('gravestone_cluster', 4.6, -1.2, -0.3);
            } else if (rKind === 'smith') {
              addCompanion('brazier', 3.9, 1.35, 0, 'brazier');
              addCompanion('crate_barrel_stack', 3.8, -0.85, 0.4);
            } else if (rKind === 'windmill') {
              addCompanion('wood_fence_long', 4.8, 0.75, Math.PI / 2, 'wall');
              addCompanion('wagon', 5.2, -1.2, 0.5);
            } else {
              addCompanion(rand(97) < 0.55 ? 'wood_fence_long' : 'fence', 4.2, 0.9 + rand(98) * 1.1, Math.PI / 2, 'wall');
              if (rand(99) < 0.75) addCompanion('crate_barrel_stack', 3.6, -1.2, 0.3);
            }
          }
        }

        // 2) Trees, shrines, lanterns, crystals & realistic mossy boulders
        const propCount = 6;
        for (let i = 0; i < propCount; i++) {
          const wx = kx * chunkSize + rand(i * 3 + 1) * chunkSize;
          const wz = kz * chunkSize + rand(i * 3 + 2) * chunkSize;
          if (!isClear(wx, wz, 2.1)) continue;

          const pick = rand(i * 3 + 3);
          let obj: THREE.Group;
          let kind: string;
          if (pick < 0.31) {
            kind = 'pine';
            obj = createStylizedTree('pine', theme.foliageA, theme.trunk, biome.accentColor);
            obj.scale.setScalar(0.8 + rand(i + 20) * 0.6);
            treeList.push(obj);
          } else if (pick < 0.56) {
            kind = 'oak';
            obj = createStylizedTree('oak', theme.foliageB, theme.trunk, biome.accentColor);
            obj.scale.setScalar(0.78 + rand(i + 30) * 0.5);
            treeList.push(obj);
          } else if (pick < 0.65) {
            kind = 'shrine';
            obj = createLandmark3D('shrine', biome.accentColor);
            shrineList.push(obj);
          } else if (pick < 0.74) {
            kind = 'lantern';
            obj = createLandmark3D('lantern', biome.accentColor);
          } else if (pick < 0.84) {
            kind = 'crystal';
            obj = createLandmark3D('crystal', biome.accentColor);
          } else {
            kind = 'rock';
            obj = createLandmark3D('rock', biome.accentColor);
            obj.scale.setScalar(0.85 + rand(i + 40) * 0.82);
          }
          obj.position.set(wx, groundHeightAt(wx, wz), wz);
          obj.rotation.y = rand(i + 50) * Math.PI * 2;
          grp.add(obj);
          occupiedSpots.push({ x: wx, z: wz, r: 1.75 });
          propList.push({ wx, wz, kind });
          const sc = obj.scale.x;
          if (kind === 'pine' || kind === 'oak') {
            colliders.push({ kind: 'circle', wx, wz, r: 0.52 * sc });
          } else if (kind === 'shrine') {
            colliders.push({ kind: 'circle', wx, wz, r: 1.38 * sc });
          } else if (kind === 'lantern') {
            colliders.push({ kind: 'circle', wx, wz, r: 0.44 * sc });
          } else if (kind === 'crystal') {
            colliders.push({ kind: 'circle', wx, wz, r: 0.82 * sc });
          } else if (kind === 'rock') {
            colliders.push({ kind: 'circle', wx, wz, r: 1.24 * sc });
          }
        }

        // 3) Dense layered map dressing (stone walls, iron fences, ruined arches, boulders, crags, wagons, barrels, braziers, signposts, graves, shrubs, logs, stumps, grass!)
        const detailCount = 9;
        for (let d = 0; d < detailCount; d++) {
          const wx = kx * chunkSize + rand(200 + d * 4 + 1) * chunkSize;
          const wz = kz * chunkSize + rand(200 + d * 4 + 2) * chunkSize;
          if (!isClear(wx, wz, 1.2)) continue;
          const dp = rand(200 + d * 4 + 3);
          const dKind: TerrainDetailKind =
            dp < 0.1
              ? 'stone_wall'
              : dp < 0.16
                ? 'iron_fence'
                : dp < 0.22
                  ? 'stone_pillar_row'
                  : dp < 0.3
                    ? 'wood_fence_long'
                    : dp < 0.39
                      ? 'boulder_cluster'
                      : dp < 0.45
                        ? 'cliff_arch'
                        : dp < 0.51
                          ? 'wagon'
                          : dp < 0.57
                            ? 'crate_barrel_stack'
                            : dp < 0.62
                              ? 'brazier'
                              : dp < 0.67
                                ? 'signpost'
                                : dp < 0.72
                                  ? 'gravestone_cluster'
                                  : dp < 0.79
                                    ? 'shrub_cluster'
                                    : dp < 0.85
                                      ? 'log'
                                      : dp < 0.9
                                        ? 'stump'
                                        : dp < 0.95
                                          ? 'grass'
                                          : 'mound';
          const detail = createTerrainDetail3D(dKind, theme.foliageB, theme.trunk, biome.accentColor);
          const ds =
            dKind === 'grass' || dKind === 'shrub_cluster'
              ? 0.85 + rand(240 + d) * 0.7
              : dKind === 'mound' || dKind === 'boulder_cluster' || dKind === 'cliff_arch'
                ? 0.88 + rand(240 + d) * 0.62
                : 0.88 + rand(240 + d) * 0.28;
          detail.scale.setScalar(ds);
          detail.position.set(wx, groundHeightAt(wx, wz), wz);
          detail.rotation.y = rand(260 + d) * Math.PI * 2;
          trackAnim(detail);
          grp.add(detail);
          const dCol = getDetailCollider(dKind, wx, wz, ds, detail.rotation.y);
          if (dCol) colliders.push(dCol);

          if (dKind === 'stone_wall' || dKind === 'iron_fence' || dKind === 'stone_pillar_row' || dKind === 'wood_fence_long') {
            occupiedSpots.push({ x: wx, z: wz, r: 2.3 });
            propList.push({ wx, wz, kind: 'wall' });
          } else if (dKind === 'boulder_cluster' || dKind === 'cliff_arch' || dKind === 'mound') {
            occupiedSpots.push({ x: wx, z: wz, r: 2.1 });
            propList.push({ wx, wz, kind: 'rock' });
          } else if (dKind === 'brazier') {
            occupiedSpots.push({ x: wx, z: wz, r: 1.2 });
            propList.push({ wx, wz, kind: 'brazier' });
          } else if (dKind === 'wagon' || dKind === 'crate_barrel_stack') {
            occupiedSpots.push({ x: wx, z: wz, r: 1.8 });
          }
        }

        grp.userData.props = propList;
        grp.userData.colliders = colliders;
        grp.userData.shrines = shrineList;
        grp.userData.trees = treeList;
        grp.userData.sails = sailList;
        grp.userData.flames = flameList;
        this.chunkGroups.set(key, grp);
        this.scene.add(grp);
      }
    }

    for (const [key, grp] of this.chunkGroups) {
      if (!activeKeys.has(key)) {
        this.scene.remove(grp);
        this.chunkGroups.delete(key);
      }
    }
  }

  // Exact O(1) spatial-chunk collision resolver (circle-vs-circle & rotated circle-vs-OBB)
  // Returns pushed sim coordinates plus last contact normal so AI smoothly skirts around corners!
  public resolveWorldCollision(
    simX: number,
    simY: number,
    simRadius: number,
    out: { x: number; y: number; hit: boolean; nx: number; nz: number } = { x: 0, y: 0, hit: false, nx: 0, nz: 0 }
  ): { x: number; y: number; hit: boolean; nx: number; nz: number } {
    let wx = simX * WORLD_SCALE;
    let wz = simY * WORLD_SCALE;
    const rad = Math.max(0.18, simRadius * WORLD_SCALE);
    let hit = false;
    let lastNx = 0;
    let lastNz = 0;

    const ccx = Math.floor(wx / CHUNK_SIZE);
    const ccz = Math.floor(wz / CHUNK_SIZE);

    for (let iter = 0; iter < 2; iter++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const grp = this.chunkGroups.get(`${ccx + dx}_${ccz + dz}`);
          if (!grp) continue;
          const cols = grp.userData.colliders as WorldCollider[] | undefined;
          if (!cols) continue;

          for (let i = 0; i < cols.length; i++) {
            const c = cols[i];
            if (c.kind === 'circle') {
              const vx = wx - c.wx;
              const vz = wz - c.wz;
              const minD = c.r + rad;
              const dSq = vx * vx + vz * vz;
              if (dSq < minD * minD) {
                const d = Math.sqrt(dSq);
                const nx = d > 0.0001 ? vx / d : 1;
                const nz = d > 0.0001 ? vz / d : 0;
                const push = minD - d;
                wx += nx * push;
                wz += nz * push;
                hit = true;
                lastNx = nx;
                lastNz = nz;
              }
            } else {
              // Transform world delta into OBB local frame
              const ddx = wx - c.wx;
              const ddz = wz - c.wz;
              const lx = ddx * c.cos - ddz * c.sin;
              const lz = ddx * c.sin + ddz * c.cos;

              const clx = Math.max(-c.halfW, Math.min(c.halfW, lx));
              const clz = Math.max(-c.halfD, Math.min(c.halfD, lz));
              const nlx = lx - clx;
              const nlz = lz - clz;
              const dSq = nlx * nlx + nlz * nlz;

              if (dSq < rad * rad) {
                let pushLX = 0;
                let pushLZ = 0;
                let localNx = 0;
                let localNz = 0;
                if (dSq < 0.000001) {
                  // Center is inside box — eject along shallowest face
                  const penX = c.halfW - Math.abs(lx);
                  const penZ = c.halfD - Math.abs(lz);
                  if (penX < penZ) {
                    localNx = lx >= 0 ? 1 : -1;
                    pushLX = localNx * (penX + rad);
                  } else {
                    localNz = lz >= 0 ? 1 : -1;
                    pushLZ = localNz * (penZ + rad);
                  }
                } else {
                  const d = Math.sqrt(dSq);
                  localNx = nlx / d;
                  localNz = nlz / d;
                  const push = rad - d;
                  pushLX = localNx * push;
                  pushLZ = localNz * push;
                }
                // Rotate push & normal back to world space
                wx += pushLX * c.cos + pushLZ * c.sin;
                wz += -pushLX * c.sin + pushLZ * c.cos;
                lastNx = localNx * c.cos + localNz * c.sin;
                lastNz = -localNx * c.sin + localNz * c.cos;
                hit = true;
              }
            }
          }
        }
      }
    }

    out.x = wx / WORLD_SCALE;
    out.y = wz / WORLD_SCALE;
    out.hit = hit;
    out.nx = lastNx;
    out.nz = lastNz;
    return out;
  }

  public clearRunMeshes() {
    for (const [, rig] of this.enemyRigs) this.scene.remove(rig.root);
    this.enemyRigs.clear();
    for (const [, pr] of this.phaseRings) this.scene.remove(pr.group);
    this.phaseRings.clear();
    for (const [, rig] of this.companionRigs) this.scene.remove(rig.root);
    this.companionRigs.clear();
    for (const [, m] of this.pickupMeshes) this.scene.remove(m);
    this.pickupMeshes.clear();
    for (const p of this.projPool) p.root.visible = false;
    for (const r of this.ringPool) r.root.visible = false;
    for (const s of this.slashPool) s.root.visible = false;
    for (const m of this.meteorPool) m.root.visible = false;
    for (const ex of this.explosionPool) ex.root.visible = false;
    for (const b of this.boltPool) {
      b.core.visible = false;
      b.glow.visible = false;
    }
    this.overlayCtx.clearRect(0, 0, this.viewW, this.viewH);
  }

  private createPhaseRing(isBoss: boolean, element: ElementType) {
    const group = new THREE.Group();
    const baseRadius = isBoss ? 2.25 : 1.32;
    const matOuter = new THREE.MeshBasicMaterial({
      color: new THREE.Color(isBoss ? ELEMENT_META[element].color : '#f0b84d'),
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const matInner = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffe49c'),
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const matPip = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffe07d'),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const outerGeo = new THREE.RingGeometry(baseRadius * 0.88, baseRadius, 6, 1);
    const outer = new THREE.Mesh(outerGeo, matOuter);
    outer.rotation.x = -Math.PI / 2;
    group.add(outer);

    const innerGeo = new THREE.RingGeometry(baseRadius * 0.56, baseRadius * 0.66, isBoss ? 32 : 16);
    const inner = new THREE.Mesh(innerGeo, matInner);
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = 0.02;
    group.add(inner);

    const pipGeo = new THREE.OctahedronGeometry(isBoss ? 0.22 : 0.13, 0);
    const pips: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const pip = new THREE.Mesh(pipGeo, matPip);
      group.add(pip);
      pips.push(pip);
    }

    return { group, outer, inner, pips, matOuter, matInner, matPip };
  }

  public render(state: WorldRenderPayload) {
    const octx = this.overlayCtx;
    octx.clearRect(0, 0, this.viewW, this.viewH);

    if (state.titleMode) {
      this.renderer.clear();
      return;
    }

    this.applyBiomeTheme(state.biome);

    const hx = state.px * WORLD_SCALE;
    const hz = state.py * WORLD_SCALE;
    const hy = groundHeightAt(hx, hz);

    // Hero visual update (reflects equipped weapon/shield rarity, socketed gem crystals & Forge aura)
    const vMods = state.heroVisualMods;
    const vKey = `${vMods?.weaponRarity ?? ''}_${vMods?.shieldRarity ?? ''}_${vMods?.gemColor ?? ''}_${vMods?.gemTier ?? 0}_${(vMods?.weaponGemColors ?? []).join(',')}`;
    if (
      state.hero.id !== this.currentHeroId ||
      state.forgeLevel !== this.currentForgeLevel ||
      state.forgeElement !== this.currentForgeEl ||
      vKey !== this.currentVisualKey
    ) {
      this.heroRig.setHeroVisual(state.hero, state.forgeLevel, state.forgeElement, vMods);
      this.currentHeroId = state.hero.id;
      this.currentForgeLevel = state.forgeLevel;
      this.currentForgeEl = state.forgeElement;
      this.currentVisualKey = vKey;
    }

    this.heroRig.root.position.set(hx, hy, hz);
    // In Three.js +Z faces viewer; sim angle 0 is +X, +PI/2 is +Z => yaw = PI/2 - facingAngle
    this.heroRig.root.rotation.y = Math.PI / 2 - state.facingAngle;

    // Keep soft hero fill light floating gently in front-above camera side for glossy hair & eyes
    this.heroFillLight.position.set(
      hx + Math.sin(this.currentYaw) * 2.4 + 0.8,
      hy + 2.9,
      hz + Math.cos(this.currentYaw) * 2.4 + 0.8
    );

    const moveSpeed = Math.hypot(state.pvx, state.pvy) * WORLD_SCALE;
    const runFactor = Math.min(1, moveSpeed / 7.5);
    const cycle = state.elapsedTime * 11.5;
    const stride = Math.sin(cycle) * runFactor;
    const breathe = Math.sin(state.elapsedTime * 2.8) * (1 - runFactor * 0.7);

    // Expressive RPG running forward-lunge tilt (just like reference video frame 00:02!)
    this.heroRig.body.rotation.x = runFactor * 0.34;
    this.heroRig.body.position.y = Math.abs(Math.cos(cycle)) * 0.14 * runFactor + breathe * 0.03;

    // Articulated leg stride from hip pivots
    this.heroRig.leftLegPivot.rotation.x = stride * 0.72;
    this.heroRig.rightLegPivot.rotation.x = -stride * 0.72;

    // Expressive weapon arm swing, poise & class-distinct attack channel / draw / slash animation!
    const atkT = state.heroAttackTimer ?? 0;
    const atkDur = Math.max(0.05, state.heroAttackDuration ?? 0.28);
    const atkP = atkT > 0 ? 1 - atkT / atkDur : 0;
    const atkEnv = atkT > 0 ? Math.sin(Math.min(1, atkP) * Math.PI) : 0;
    const wt = state.hero.weaponType;

    let lArmX = -stride * 0.55 - runFactor * 0.25 + breathe * 0.04;
    let rArmX = stride * 0.55 - runFactor * 0.15 - breathe * 0.04;
    let lArmZ = -0.14 - runFactor * 0.16;
    let rArmZ = 0.14 + runFactor * 0.16;
    let bodyTwist = 0;

    if (atkEnv > 0.001) {
      if (wt === 'staff') {
        // Arcanist raises crescent staff high & thrusts forward to unleash magic
        rArmX = -1.48 * atkEnv + rArmX * (1 - atkEnv);
        rArmZ = 0.22 * atkEnv;
        lArmX = -0.6 * atkEnv;
        bodyTwist = -0.16 * atkEnv;
      } else if (wt === 'bow') {
        // Scout snaps bow arm straight forward while drawing string arm back
        lArmX = -1.45 * atkEnv;
        lArmZ = -0.05;
        rArmX = -0.85 * atkEnv;
        rArmZ = 0.52 * atkEnv;
        bodyTwist = 0.34 * atkEnv;
      } else if (wt === 'lotus') {
        // Weaver sweeps glowing lotus lantern gracefully outward in an arc
        rArmX = -1.18 * atkEnv;
        rArmZ = 0.48 * Math.sin(atkP * Math.PI);
        lArmX = -0.82 * atkEnv;
        bodyTwist = Math.sin(atkP * Math.PI) * -0.22;
      } else if (wt === 'blade') {
        // Duelist alternates ferocious left/right dual-mace cross-cleaves
        const useLeft = state.heroAttackHand === 'left';
        const swing = Math.sin(atkP * Math.PI * 1.15);
        if (useLeft) {
          lArmX = -1.55 * swing;
          lArmZ = -0.55 + atkP * 0.7;
          bodyTwist = 0.42 * atkEnv;
        } else {
          rArmX = -1.55 * swing;
          rArmZ = 0.55 - atkP * 0.7;
          bodyTwist = -0.42 * atkEnv;
        }
      } else {
        // Guardian forward rune-sword thrust + braced shield bash!
        rArmX = -1.35 * atkEnv;
        lArmX = -0.95 * atkEnv;
        lArmZ = -0.35 * atkEnv;
        bodyTwist = -0.22 * atkEnv;
      }
    }

    this.heroRig.body.rotation.y = bodyTwist;
    this.heroRig.leftArmPivot.rotation.x = lArmX;
    this.heroRig.rightArmPivot.rotation.x = rArmX;
    this.heroRig.leftArmPivot.rotation.z = lArmZ;
    this.heroRig.rightArmPivot.rotation.z = rArmZ;

    // Head stabilizes upward while running so painted eyes stay expressive & readable
    this.heroRig.headGroup.rotation.x = -runFactor * 0.26 + breathe * 0.025;
    this.heroRig.headGroup.rotation.z = Math.sin(cycle * 0.5) * 0.035 * runFactor;

    // Dynamic secondary hair physics reacting to movement stride, turning twist & attacks
    this.heroRig.hairBackGroup.rotation.x =
      0.04 + runFactor * 0.42 + Math.sin(state.elapsedTime * 5.8) * 0.055 * (0.45 + runFactor) + atkEnv * 0.24;
    this.heroRig.hairBackGroup.rotation.z = Math.sin(cycle * 0.5) * 0.05 * runFactor - bodyTwist * 0.35;
    this.heroRig.sideLocksGroup.rotation.x =
      0.02 + runFactor * 0.22 + Math.cos(state.elapsedTime * 5.2) * 0.045 * (0.4 + runFactor);
    this.heroRig.sideLocksGroup.rotation.z = Math.sin(cycle * 0.5) * 0.04 * runFactor - bodyTwist * 0.22;

    // Billowing feathered shoulder mantle & multi-tiered pleated skirt flutter
    this.heroRig.mantleGroup.rotation.x = runFactor * 0.22 + Math.sin(state.elapsedTime * 6.5) * 0.04 * (0.3 + runFactor);
    this.heroRig.skirtGroup.rotation.x = runFactor * 0.18 + Math.cos(cycle) * 0.05 * runFactor;
    this.heroRig.forgeAura.rotation.z = state.elapsedTime * 1.1;

    // Animate weapon rarity sheen, gem crystal glow, shield energy barrier & Overcharge / Horde Rage auras
    const ocActive = Boolean(state.overchargeActive || state.heroVisualMods?.overcharge);
    const rageActive = Boolean(state.hordeRageActive || state.heroVisualMods?.hordeRage);
    applyHeroAuraState(this.heroRig, state.elapsedTime, atkEnv, ocActive, rageActive);
    this.heroRig.forgeAura.scale.setScalar(
      rageActive
        ? 1.24 + Math.sin(state.elapsedTime * 11) * 0.09
        : ocActive
          ? 1.12 + Math.sin(state.elapsedTime * 8) * 0.06
          : 1
    );
    this.heroRig.root.updateMatrixWorld(true);
    const muzzleObj = (state.heroAttackHand === 'left' || wt === 'bow') && wt !== 'staff' && wt !== 'lotus' && wt !== 'shield'
      ? this.heroRig.leftMuzzle
      : this.heroRig.rightMuzzle;
    const activeMuzzle = wt === 'bow' ? this.heroRig.leftMuzzle : muzzleObj;
    if (atkEnv > 0.02) {
      activeMuzzle.getWorldPosition(_vec3);
      const mz = this.heroMuzzleVfx;
      const col = state.heroAttackColor ?? state.hero.cloakTrim;
      mz.root.visible = true;
      mz.root.position.copy(_vec3);
      mz.root.rotation.y = Math.PI / 2 - state.facingAngle;

      const coreMat = mz.core.material as THREE.MeshBasicMaterial;
      const ringMat = mz.ring.material as THREE.MeshBasicMaterial;
      const rayAMat = mz.rayA.material as THREE.MeshBasicMaterial;
      const rayBMat = mz.rayB.material as THREE.MeshBasicMaterial;
      coreMat.color.set(wt === 'lotus' ? '#fff8d4' : '#ffffff');
      coreMat.opacity = atkEnv * 0.95;
      ringMat.color.set(col);
      ringMat.opacity = atkEnv * 0.88;
      rayAMat.color.set(col);
      rayBMat.color.set(col);
      rayAMat.opacity = atkEnv * 0.85;
      rayBMat.opacity = atkEnv * 0.85;

      // Distinct weapon muzzle silhouette per hero class!
      mz.lotusGroup.visible = wt === 'lotus';
      mz.sparkGroup.visible = wt === 'blade';
      mz.rayA.visible = wt !== 'lotus';
      mz.rayB.visible = wt === 'shield' || wt === 'staff';
      mz.ring.visible = wt !== 'blade';

      if (wt === 'staff') {
        // Arcanist: spinning arcane sigil bloom around crescent orb
        mz.core.scale.setScalar(0.85 + atkEnv * 1.15);
        mz.ring.scale.setScalar(0.6 + atkP * 1.45);
        mz.ring.rotation.z = state.elapsedTime * 8;
        mz.rayA.scale.set(0.8, 0.8, 0.9 + atkEnv * 1.4);
        mz.rayB.scale.set(0.8, 0.8, 0.6 + atkEnv * 1.0);
      } else if (wt === 'bow') {
        // Scout: crisp forward wind-slipstream ring & arrow streak
        mz.core.scale.set(0.55, 0.55, 1.35 * atkEnv);
        mz.ring.scale.setScalar(0.45 + atkP * 1.15);
        mz.rayA.scale.set(0.55, 0.55, 1.65 + atkEnv * 1.2);
      } else if (wt === 'lotus') {
        // Weaver: unfolding 6-petal glowing aqua/gold lotus blossom!
        mz.core.scale.setScalar(0.75 + atkEnv * 0.8);
        mz.ring.scale.setScalar(0.65 + atkP * 1.3);
        mz.lotusGroup.scale.setScalar(0.45 + atkP * 1.35);
        mz.lotusGroup.rotation.z = atkP * 1.4;
        for (const ch of mz.lotusGroup.children) {
          ((ch as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = atkEnv * 0.92;
        }
      } else if (wt === 'blade') {
        // Duelist: crackling high-voltage electric cross-flash
        mz.core.scale.setScalar(0.65 + atkEnv * 1.0);
        mz.sparkGroup.scale.setScalar(0.6 + atkEnv * 1.15);
        mz.sparkGroup.rotation.z = state.elapsedTime * 22;
        mz.rayA.scale.set(0.5, 0.5, 1.2 + atkEnv * 0.9);
        for (const ch of mz.sparkGroup.children) {
          ((ch as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = atkEnv * 0.96;
        }
      } else {
        // Guardian: golden-emerald forged bastion rune burst!
        mz.core.scale.setScalar(0.9 + atkEnv * 0.95);
        mz.ring.scale.setScalar(0.75 + atkP * 1.4);
        mz.ring.rotation.z = -atkP * 1.2;
        mz.rayA.scale.set(1.1, 1.1, 1.0 + atkEnv * 0.9);
        mz.rayB.scale.set(1.1, 1.1, 0.85 + atkEnv * 0.7);
      }
      mz.light.color.set(col);
      mz.light.intensity = atkEnv * 3.8;
    } else {
      this.heroMuzzleVfx.root.visible = false;
      this.heroMuzzleVfx.light.intensity = 0;
    }

    for (const m of this.heroRig.materials) {
      if (state.hurtFlash > 0) {
        m.emissive.setHex(0xff3838);
        m.emissiveIntensity = state.hurtFlash * 2.5;
      } else {
        m.emissive.copy(_blackColor);
        m.emissiveIntensity = 0;
      }
    }

    // Smooth camera follow (with Azeroth Survivors look-ahead, zoom, orbit & unlock!)
    const dt = Math.min(0.05, Math.max(0.001, state.dt));
    this.currentYaw = THREE.MathUtils.damp(this.currentYaw, this.camYaw, 10, dt);
    this.currentPitch = THREE.MathUtils.damp(this.currentPitch, this.camPitch, 9, dt);
    this.currentDistance = THREE.MathUtils.damp(this.currentDistance, this.camDistance, 9, dt);

    const targetFocusX = this.camLocked ? hx + state.pvx * WORLD_SCALE * 0.16 : hx + this.freePanX;
    const targetFocusZ = this.camLocked ? hz + state.pvy * WORLD_SCALE * 0.16 : hz + this.freePanZ;
    this.camFocusX = THREE.MathUtils.damp(this.camFocusX, targetFocusX, 9.5, dt);
    this.camFocusZ = THREE.MathUtils.damp(this.camFocusZ, targetFocusZ, 9.5, dt);
    const focusY = groundHeightAt(this.camFocusX, this.camFocusZ) + 1.05;

    const horiz = Math.cos(this.currentPitch) * this.currentDistance;
    const vert = Math.sin(this.currentPitch) * this.currentDistance;
    const shakeX = state.shakeMag > 0 ? (Math.random() - 0.5) * state.shakeMag * 0.08 : 0;
    const shakeY = state.shakeMag > 0 ? (Math.random() - 0.5) * state.shakeMag * 0.08 : 0;

    _camTargetPos.set(
      this.camFocusX + Math.sin(this.currentYaw) * horiz + shakeX,
      focusY + vert + shakeY,
      this.camFocusZ + Math.cos(this.currentYaw) * horiz
    );
    this.camera.position.copy(_camTargetPos);
    _lookAtPos.set(this.camFocusX, focusY, this.camFocusZ);
    this.camera.lookAt(_lookAtPos);

    // Keep sky dome, clouds, sun light & shadow frustum locked smoothly around hero
    this.skyMat.uniforms.uTime.value = state.elapsedTime;
    const sky = this.scene.getObjectByName('skyDome');
    if (sky) sky.position.set(this.camFocusX, focusY, this.camFocusZ);
    this.sunLight.position.set(this.camFocusX + 20, focusY + 32, this.camFocusZ + 18);
    this.sunLight.target.position.set(this.camFocusX, focusY, this.camFocusZ);
    this.sunLight.target.updateMatrixWorld();

    // Update rolling terrain, swaying grass carpet & nearby chunks
    this.updateTerrain(this.camFocusX, this.camFocusZ);
    this.updateGrassCarpet(this.camFocusX, this.camFocusZ);
    this.updateWorldChunks(this.camFocusX, this.camFocusZ, state.biome);

    // Update Enemies (velocity-driven natural locomotion, zero bounce-walk, articulated limbs & horror sway)
    const aliveEnemyIds = new Set<number>();
    const dampYaw = (curr: number, target: number, lambda: number) => {
      let diff = ((target - curr + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      return curr + diff * (1 - Math.exp(-lambda * dt));
    };

    for (const e of state.enemies) {
      aliveEnemyIds.add(e.id);
      let rig = this.enemyRigs.get(e.id);
      if (!rig) {
        const isRiftGuardian = e.isBoss && !e.isFinalBoss;
        rig = createEnemyModel(e.arch, e.isElite, e.isBoss, isRiftGuardian);
        rig.root.rotation.y = Math.PI / 2 - Math.atan2(state.py - e.y, state.px - e.x);
        this.enemyRigs.set(e.id, rig);
        this.scene.add(rig.root);
      }
      const ex = e.x * WORLD_SCALE;
      const ez = e.y * WORLD_SCALE;
      const ey = groundHeightAt(ex, ez);
      rig.root.position.set(ex, ey, ez);

      const speed = Math.hypot(e.vx, e.vy) * WORLD_SCALE;
      const moveBlend = Math.min(1, speed / (e.isBoss ? 2.4 : 3.4));
      const desiredAng =
        speed > 0.35 ? Math.atan2(e.vy, e.vx) : Math.atan2(state.py - e.y, state.px - e.x);
      rig.root.rotation.y = dampYaw(rig.root.rotation.y, Math.PI / 2 - desiredAng, e.isBoss ? 4.5 : 8.0);

      const prevPhase = rig.gaitPhase ?? e.seed;
      const phaseRate =
        rig.locomotion === 'skitter'
          ? 4.2 + speed * 3.8
          : rig.locomotion === 'boss'
            ? 1.5 + speed * 1.45
            : rig.locomotion === 'slither'
              ? 2.2 + speed * 1.4
              : 2.0 + speed * 2.15;
      const phase = prevPhase + dt * phaseRate;
      rig.gaitPhase = phase;

      const t = state.elapsedTime;
      const sP = Math.sin(phase);
      const cP = Math.cos(phase);

      if (rig.locomotion === 'hover') {
        // Graceful aerial figure-8 drift with subtle banking & pitch
        const driftY = Math.sin(t * 2.8 + e.seed) * 0.16 + Math.sin(t * 5.2 + e.seed * 1.7) * 0.04;
        rig.body.position.y = rig.floatHeight + driftY;
        rig.body.position.x = Math.sin(t * 1.9 + e.seed) * 0.05;
        rig.body.rotation.x = 0.08 + moveBlend * 0.22 + Math.sin(t * 2.4 + e.seed) * 0.04;
        rig.body.rotation.z = Math.sin(t * 2.1 + e.seed) * 0.09 * (0.4 + moveBlend);
        rig.body.scale.set(1, 1, 1);
        if (rig.leftWing && rig.rightWing) {
          const flapFreq = e.isBoss ? 4.4 : 8.8 + moveBlend * 2.6;
          const flap = Math.sin(t * flapFreq + e.seed) * (0.52 + moveBlend * 0.18);
          rig.leftWing.rotation.y = -flap;
          rig.rightWing.rotation.y = flap;
          rig.leftWing.rotation.z = Math.cos(t * flapFreq + e.seed) * 0.14;
          rig.rightWing.rotation.z = -Math.cos(t * flapFreq + e.seed) * 0.14;
        }
        if (rig.leftArm && rig.rightArm) {
          rig.leftArm.rotation.x = -0.15 + Math.sin(t * 2.6 + e.seed) * 0.12;
          rig.rightArm.rotation.x = -0.25 + Math.cos(t * 2.6 + e.seed) * 0.1;
        }
        if (rig.leftLeg && rig.rightLeg) {
          rig.leftLeg.rotation.x = 0.28 + Math.sin(t * 3.1 + e.seed) * 0.14;
          rig.rightLeg.rotation.x = 0.36 + Math.cos(t * 3.1 + e.seed) * 0.14;
        }
        if (rig.tail) {
          rig.tail.rotation.y = Math.sin(t * 4.4 + e.seed) * 0.34;
          rig.tail.rotation.x = Math.cos(t * 3.2 + e.seed) * 0.12;
        }
        if (rig.cape) {
          rig.cape.rotation.x = 0.16 + moveBlend * 0.26 + Math.sin(t * 5.2 + e.seed) * 0.08;
        }
        if (rig.tentacles) {
          for (let i = 0; i < rig.tentacles.length; i++) {
            const st = rig.tentacles[i];
            st.rotation.x = Math.sin(t * 3.6 + e.seed + i * 1.3) * 0.26;
            st.rotation.z = Math.cos(t * 3.1 + e.seed + i * 1.9) * 0.26;
          }
        }
      } else if (rig.locomotion === 'skitter') {
        // Zero vertical bounce: grounded, predatory scuttling with alternating tripod leg ripples
        rig.body.position.y = 0.0;
        rig.body.rotation.x = moveBlend * 0.12 + Math.sin(phase * 2) * 0.025 * moveBlend;
        rig.body.rotation.z = sP * 0.055 * moveBlend;
        rig.body.scale.set(1, 1 + Math.sin(t * 3.5 + e.seed) * 0.015, 1);
        if (rig.leftLeg && rig.rightLeg) {
          rig.leftLeg.rotation.y = sP * 0.16 * (0.25 + moveBlend);
          rig.rightLeg.rotation.y = -sP * 0.16 * (0.25 + moveBlend);
          rig.leftLeg.rotation.x = cP * 0.06 * moveBlend;
          rig.rightLeg.rotation.x = -cP * 0.06 * moveBlend;
        }
      } else if (rig.locomotion === 'slither') {
        // Grounded oozing squash-and-stretch creep (no bouncing!)
        const pulse = Math.sin(phase) * (0.045 + moveBlend * 0.06);
        rig.body.position.y = 0.0;
        rig.body.scale.set(1 - pulse * 0.65, 1 + pulse, 1 + pulse * 0.45);
        rig.body.rotation.x = moveBlend * 0.16 + Math.cos(phase) * 0.04 * moveBlend;
        rig.body.rotation.z = Math.sin(phase * 0.5) * 0.05 * moveBlend;
      } else {
        // Natural grounded biped & boss stride (tiny hip weight settle, zero hopping!)
        const strideAmp = (rig.locomotion === 'boss' ? 0.46 : 0.58) * (0.15 + moveBlend * 0.85);
        const hipDrop = Math.cos(phase * 2) * (rig.locomotion === 'boss' ? 0.028 : 0.02) * moveBlend;
        rig.body.position.y = Math.max(-0.04, hipDrop);
        rig.body.rotation.x = moveBlend * (rig.locomotion === 'boss' ? 0.09 : 0.14) + Math.sin(t * 2.2 + e.seed) * 0.018;
        rig.body.rotation.z = sP * (rig.locomotion === 'boss' ? 0.065 : 0.05) * (0.2 + moveBlend);
        rig.body.scale.set(1, 1 + Math.sin(t * 2.8 + e.seed) * 0.014, 1);

        if (rig.leftLeg && rig.rightLeg) {
          rig.leftLeg.rotation.x = sP * strideAmp;
          rig.rightLeg.rotation.x = -sP * strideAmp;
        }
        if (rig.leftArm && rig.rightArm) {
          rig.leftArm.rotation.x = -sP * strideAmp * 0.68 - 0.12;
          rig.rightArm.rotation.x = sP * strideAmp * 0.52 - 0.24;
        }
        if (rig.head) {
          rig.head.rotation.x = -moveBlend * 0.08 + Math.sin(t * 2.0 + e.seed) * 0.04;
          rig.head.rotation.y = Math.sin(phase * 0.5) * 0.06 * (1 - moveBlend * 0.4);
        }
        if (rig.cape) {
          rig.cape.rotation.x = 0.08 + moveBlend * 0.28 + Math.sin(t * 4.2 + e.seed) * 0.06;
        }
        if (rig.leftWing && rig.rightWing) {
          const flap = Math.sin(t * 3.8 + e.seed) * 0.36;
          rig.leftWing.rotation.y = -flap;
          rig.rightWing.rotation.y = flap;
        }
        const halo = rig.body.getObjectByName('sovereignHalo');
        if (halo) {
          halo.rotation.z = t * 0.55 + e.seed;
        }
        const riftHalo = rig.body.getObjectByName('riftHalo');
        if (riftHalo) {
          riftHalo.rotation.z = -t * 0.9 + e.seed;
          const inner = riftHalo.getObjectByName('riftInnerRing');
          if (inner) {
            inner.rotation.z = t * 1.45;
            inner.rotation.x = 0.45 + Math.sin(t * 1.6 + e.seed) * 0.14;
          }
        }
        const riftShards = rig.body.getObjectByName('riftShards');
        if (riftShards) {
          riftShards.rotation.y = t * 1.15 + e.seed;
        }
      }

      for (const mat of rig.flashMaterials) {
        if (e.hitFlash > 0) {
          mat.emissive.copy(_whiteColor);
          mat.emissiveIntensity = 0.85;
        } else if (e.burn > 0) {
          mat.emissive.setHex(0xff5a1f);
          mat.emissiveIntensity = 0.35;
        } else if (e.chill > 0) {
          mat.emissive.setHex(0x4fc3ff);
          mat.emissiveIntensity = 0.32;
        } else if (e.poison > 0) {
          mat.emissive.setHex(0x7be02f);
          mat.emissiveIntensity = 0.32;
        } else if (e.shock > 0) {
          mat.emissive.setHex(0xffe047);
          mat.emissiveIntensity = 0.3;
        } else {
          mat.emissive.copy(_blackColor);
          mat.emissiveIntensity = 0;
        }
      }
      // Attach & animate 3D Phase Indicator Rings for Bosses & Elite Horde Commanders
      if (e.isBoss || e.isElite) {
        let pRing = this.phaseRings.get(e.id);
        if (!pRing) {
          pRing = this.createPhaseRing(e.isBoss, e.arch.element);
          this.phaseRings.set(e.id, pRing);
          this.scene.add(pRing.group);
        }
        const hpRatio = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
        const phase = hpRatio <= 0.33 ? 3 : hpRatio <= 0.66 ? 2 : 1;
        pRing.group.position.set(ex, ey + 0.08, ez);
        const spinSpeed = phase === 3 ? 2.4 : phase === 2 ? 1.55 : 0.95;
        pRing.outer.rotation.z = t * spinSpeed;
        pRing.inner.rotation.z = -t * spinSpeed * 1.45;
        const pulse = 1 + Math.sin(t * (phase === 3 ? 8 : phase === 2 ? 5 : 3)) * (phase === 3 ? 0.1 : 0.055);
        pRing.outer.scale.set(pulse, pulse, 1);

        // Shift ring palette as Boss / Commander drops across Phase I -> II -> III
        if (phase === 3) {
          pRing.matOuter.color.setHex(0xff3347);
          pRing.matOuter.opacity = 0.92;
          pRing.matInner.color.setHex(0xff8c52);
          pRing.matInner.opacity = 0.68;
          pRing.matPip.color.setHex(0xff4254);
        } else if (phase === 2) {
          pRing.matOuter.color.setHex(0xff9f2e);
          pRing.matOuter.opacity = 0.85;
          pRing.matInner.color.setHex(0xffdc6b);
          pRing.matInner.opacity = 0.56;
          pRing.matPip.color.setHex(0xffb84d);
        } else {
          const isRift = e.isBoss && !e.isFinalBoss;
          pRing.matOuter.color.set(isRift ? '#a855f7' : e.isBoss ? ELEMENT_META[e.arch.element].color : '#f0b84d');
          pRing.matOuter.opacity = isRift ? 0.84 : 0.78;
          pRing.matInner.color.setHex(isRift ? 0xe879f9 : e.isBoss ? 0xffe49c : 0xffdf85);
          pRing.matInner.opacity = isRift ? 0.52 : 0.44;
          pRing.matPip.color.setHex(isRift ? 0xc084fc : 0xffe07d);
        }

        // Orbiting phase diamond pips (3 active in Phase I, 2 in II, 1 in III)
        const remainingPhases = 4 - phase;
        const pipRadius = e.isBoss ? 2.55 : 1.55;
        for (let pi = 0; pi < pRing.pips.length; pi++) {
          const pip = pRing.pips[pi];
          pip.visible = pi < remainingPhases;
          if (pip.visible) {
            const ang = t * (spinSpeed * 1.15) + (pi * Math.PI * 2) / 3;
            pip.position.set(
              Math.cos(ang) * pipRadius,
              0.38 + Math.sin(t * 3.8 + pi * 2.1) * 0.14,
              Math.sin(ang) * pipRadius
            );
            pip.rotation.y = ang * 1.5;
          }
        }
      }
    }
    for (const [id, rig] of this.enemyRigs) {
      if (!aliveEnemyIds.has(id)) {
        this.scene.remove(rig.root);
        this.enemyRigs.delete(id);
        const pRing = this.phaseRings.get(id);
        if (pRing) {
          this.scene.remove(pRing.group);
          this.phaseRings.delete(id);
        }
      }
    }

    // Update Companion Pets (lifelike velocity-driven gaits, 4-leg trot, wagging tails, fluttering wings & breathing idle)
    const aliveCompKeys = new Set<string>();
    for (const c of state.companions) {
      const key = `${c.id}_${c.shiny ? '1' : '0'}`;
      aliveCompKeys.add(key);
      let rig = this.companionRigs.get(key);
      if (!rig) {
        rig = createCompanionModel(c.def, c.shiny);
        rig.lastX = c.x * WORLD_SCALE;
        rig.lastZ = c.y * WORLD_SCALE;
        rig.root.rotation.y = c.facingAngle !== undefined ? Math.PI / 2 - c.facingAngle : this.heroRig.root.rotation.y;
        this.companionRigs.set(key, rig);
        this.scene.add(rig.root);
      }
      const cx = c.x * WORLD_SCALE;
      const cz = c.y * WORLD_SCALE;
      const cy = groundHeightAt(cx, cz);
      const pvX = cx - (rig.lastX ?? cx);
      const pvZ = cz - (rig.lastZ ?? cz);
      rig.lastX = cx;
      rig.lastZ = cz;
      const petSpeed = Math.hypot(pvX, pvZ) / dt;
      const petBlend = Math.min(1, petSpeed / 4.2);

      rig.root.position.set(cx, cy, cz);
      const petTargetYaw = c.facingAngle !== undefined ? Math.PI / 2 - c.facingAngle : this.heroRig.root.rotation.y;
      rig.root.rotation.y = dampYaw(rig.root.rotation.y, petTargetYaw, 10.5);

      const pt = state.elapsedTime;
      const atk = c.attackPulse ?? 0;
      const joy = c.joyPulse ?? 0;
      const rage = Boolean(c.rageActive);
      const chg = c.chargeRatio ?? 0;
      const speedBoost = rage ? 1.45 : 1.0;
      const pPhase = (rig.gaitPhase ?? 0) + dt * speedBoost * (rig.locomotion === 'crawler' ? 5.5 + petSpeed * 4.8 : 3.2 + petSpeed * 3.1);
      rig.gaitPhase = pPhase;
      const sPet = Math.sin(pPhase);
      const breathePet = Math.sin(pt * 3.2);
      const joyHop = Math.sin(joy * Math.PI) * 0.28;
      const atkLunge = Math.sin(atk * Math.PI) * 0.22;

      if (rig.locomotion === 'quadruped') {
        // Grounded 4-leg diagonal trot/gallop + happy wagging tail + alert head
        rig.body.position.y = Math.abs(sPet) * 0.036 * petBlend + joyHop;
        rig.body.rotation.x = petBlend * 0.08 + sPet * 0.035 * petBlend + atkLunge * 0.85;
        rig.body.rotation.z = Math.cos(pPhase) * 0.035 * petBlend;
        rig.body.scale.set(
          1 + atk * 0.06,
          1 + breathePet * 0.022 * (1 - petBlend * 0.6) + atk * 0.04,
          1 + atk * 0.08
        );
        const legSwing = 0.58 * petBlend * (rage ? 1.18 : 1);
        if (rig.frontLeftLeg) rig.frontLeftLeg.rotation.x = sPet * legSwing;
        if (rig.backRightLeg) rig.backRightLeg.rotation.x = sPet * legSwing * 0.92;
        if (rig.frontRightLeg) rig.frontRightLeg.rotation.x = -sPet * legSwing;
        if (rig.backLeftLeg) rig.backLeftLeg.rotation.x = -sPet * legSwing * 0.92;
        if (rig.tail) {
          rig.tail.rotation.y = Math.sin(pt * (4.4 + petBlend * 6.8 + (rage ? 5 : 0))) * (0.3 + petBlend * 0.24);
          rig.tail.rotation.x = -0.08 + petBlend * 0.16;
        }
        if (rig.head) {
          rig.head.rotation.x = -petBlend * 0.06 + breathePet * 0.035 - atkLunge * 0.9;
          rig.head.rotation.y = Math.sin(pt * 1.8) * 0.08 * (1 - petBlend * 0.7);
        }
      } else if (rig.locomotion === 'hop') {
        const hopLift = Math.max(0, Math.sin(pPhase)) * 0.18 * petBlend;
        rig.body.position.y = hopLift + joyHop;
        rig.body.rotation.x = Math.cos(pPhase) * 0.18 * petBlend + atkLunge;
        rig.body.scale.set(1 + atk * 0.08, 1 + breathePet * 0.032 * (1 - petBlend * 0.5), 1 + atk * 0.08);
        if (rig.backLeftLeg && rig.backRightLeg) {
          const kick = hopLift > 0.03 || joyHop > 0.04 ? -0.58 : 0.05;
          rig.backLeftLeg.rotation.x = kick;
          rig.backRightLeg.rotation.x = kick;
        }
      } else if (rig.locomotion === 'swim') {
        rig.body.position.y = 0.24 + Math.sin(pt * 3.1) * 0.08 + joyHop * 0.8;
        rig.body.rotation.y = Math.sin(pt * 3.8 + pPhase * 0.2) * 0.09 * (0.4 + petBlend);
        rig.body.rotation.x = petBlend * 0.08 + atkLunge * 0.6;
        if (rig.tail) rig.tail.rotation.y = Math.sin(pt * (5.4 + petBlend * 4.5 + (rage ? 4 : 0))) * 0.44;
        if (rig.frontLeftLeg) rig.frontLeftLeg.rotation.x = sPet * 0.28;
        if (rig.frontRightLeg) rig.frontRightLeg.rotation.x = -sPet * 0.28;
        if (rig.backLeftLeg) rig.backLeftLeg.rotation.x = -sPet * 0.28;
        if (rig.backRightLeg) rig.backRightLeg.rotation.x = sPet * 0.28;
      } else if (rig.locomotion === 'crawler') {
        // True 6-legged alternating tripod scarab scuttle + buzzing wings!
        rig.body.position.y = joyHop * 0.6;
        rig.body.rotation.z = sPet * 0.045 * petBlend;
        rig.body.rotation.x = atkLunge * 0.7;
        const sc = sPet * 0.38 * (0.2 + petBlend);
        if (rig.frontLeftLeg) rig.frontLeftLeg.rotation.x = sc;
        if (rig.midRightLeg) rig.midRightLeg.rotation.x = sc;
        if (rig.backLeftLeg) rig.backLeftLeg.rotation.x = sc;
        if (rig.frontRightLeg) rig.frontRightLeg.rotation.x = -sc;
        if (rig.midLeftLeg) rig.midLeftLeg.rotation.x = -sc;
        if (rig.backRightLeg) rig.backRightLeg.rotation.x = -sc;
        if (rig.leftWing && rig.rightWing) {
          const buzz = Math.sin(pt * (rage ? 38 : 28)) * (0.28 * petBlend + atk * 0.35);
          rig.leftWing.rotation.y = -buzz;
          rig.rightWing.rotation.y = buzz;
        }
      } else {
        // Bird, butterfly/flutter & spirit: soaring with wingbeats, banking & attack flare
        const baseLift = rig.locomotion === 'spirit' ? 0.56 : 0.62;
        rig.body.position.y = baseLift + Math.sin(pt * (rig.locomotion === 'flutter' ? 6.4 : 4.2)) * 0.14 + joyHop * 0.8;
        rig.body.rotation.x = petBlend * 0.18 + Math.sin(pt * 3.0) * 0.04 + atkLunge * 0.8;
        rig.body.rotation.z = Math.sin(pt * 2.8) * 0.09;
        if (rig.leftWing && rig.rightWing) {
          const flapSpeed = (rig.locomotion === 'flutter' ? 16 : 12 + petBlend * 4) * speedBoost;
          const flap = Math.sin(pt * flapSpeed) * (rig.locomotion === 'flutter' ? 0.72 : 0.58);
          rig.leftWing.rotation.y = -flap;
          rig.rightWing.rotation.y = flap;
        }
        if (rig.tail) rig.tail.rotation.x = Math.sin(pt * 4.5) * 0.16 - 0.08;
        if (rig.orbitRingA) rig.orbitRingA.rotation.z = pt * (1.5 + (rage ? 2.4 : 0) + atk * 3.0);
        if (rig.orbitRingB) rig.orbitRingB.rotation.z = -pt * (1.1 + (rage ? 2.0 : 0) + atk * 2.5);
      }

      // Orbiting elemental crystal satellites (speed up with Overcharge readiness, attack, & Horde Rage!)
      if (rig.wispGroup) {
        const orbitSpeed = 1.6 + chg * 1.4 + (rage ? 3.2 : 0) + atk * 4.5;
        rig.wispGroup.rotation.y = pt * orbitSpeed;
        rig.wispGroup.position.y = 0.68 + Math.sin(pt * 3.6) * 0.1 + atk * 0.18;
        const satScale = 1 + atk * 0.35 + (rage ? 0.18 : 0);
        rig.wispGroup.scale.setScalar(satScale);
      }

      // Ground glowing rune aura ring
      if (rig.auraRing && rig.auraMat) {
        const pulse = Math.sin(pt * (rage ? 9 : 3.4)) * 0.08;
        const scale = 1 + atk * 0.55 + chg * 0.12 + pulse + (rage ? 0.22 : 0);
        rig.auraRing.scale.setScalar(scale);
        rig.auraRing.rotation.z = pt * (rage ? 2.2 : 0.6);
        rig.auraMat.color.set(rage ? 0xff6b3d : c.shiny ? 0xffe47a : ELEMENT_META[c.def.element].color);
        rig.auraMat.opacity = Math.min(0.92, (rage ? 0.62 : 0.28 + chg * 0.16) + atk * 0.42);
      }

      // Flare emissive rune & crystal materials during attacks, Overcharge charge, and Horde Rage
      if (rig.emissiveMats && rig.baseEmissiveIntensities) {
        const mult = 1 + atk * 2.2 + chg * 0.45 + (rage ? 1.15 : 0);
        for (let m = 0; m < rig.emissiveMats.length; m++) {
          rig.emissiveMats[m].emissiveIntensity = rig.baseEmissiveIntensities[m] * mult;
        }
      }
    }
    for (const [k, rig] of this.companionRigs) {
      if (!aliveCompKeys.has(k)) {
        this.scene.remove(rig.root);
        this.companionRigs.delete(k);
      }
    }

    // Pickups (XP crystals, gold coins, berries, magnets, 3D treasure chests)
    const livePickups = new Set<object>();
    for (const pk of state.pickups) {
      livePickups.add(pk.ref);
      let m = this.pickupMeshes.get(pk.ref);
      if (!m) {
        m = createPickup3D(pk.kind, pk.color);
        this.pickupMeshes.set(pk.ref, m);
        this.scene.add(m);
      }
      const x = pk.x * WORLD_SCALE;
      const z = pk.y * WORLD_SCALE;
      const y = groundHeightAt(x, z);
      const isGroundedBeacon = pk.kind === 'chest' || pk.kind === 'gear';
      const bob = isGroundedBeacon
        ? 0
        : pk.kind === 'gem' || pk.kind === 'stone' || pk.kind === 'crystal'
          ? 0.62 + Math.sin(state.elapsedTime * 4.2 + x * 2) * 0.16
          : 0.45 + Math.sin(state.elapsedTime * 5 + x * 2) * 0.14;
      m.position.set(x, y + bob, z);
      if (!isGroundedBeacon) {
        m.rotation.y = state.elapsedTime * (pk.kind === 'gold' ? 4 : pk.kind === 'gem' ? 2.8 : 2.2) + x;
      } else {
        if (m.userData.spinRune) {
          (m.userData.spinRune as THREE.Object3D).rotation.z = state.elapsedTime * 0.95;
        }
        if (m.userData.spinCore) {
          const core = m.userData.spinCore as THREE.Object3D;
          core.rotation.y = state.elapsedTime * 2.2;
          core.position.y = 0.92 + Math.sin(state.elapsedTime * 3.8 + x) * 0.12;
        }
        if (m.userData.spinRing) {
          const rg = m.userData.spinRing as THREE.Object3D;
          rg.rotation.y = -state.elapsedTime * 1.4;
          rg.position.y = 0.92 + Math.sin(state.elapsedTime * 3.8 + x) * 0.12;
        }
      }
    }
    for (const [ref, m] of this.pickupMeshes) {
      if (!livePickups.has(ref)) {
        this.scene.remove(m);
        this.pickupMeshes.delete(ref);
      }
    }

    // 3D Projectiles (multi-layered comet bolts, glowing spears, wave blades, lotus petals)
    this.syncProjectiles(state.projectiles, state.elapsedTime);

    // 3D Area VFX (rune shockwave rings, dual-edge slashes, comet meteors, plasma explosions, volumetric lightning)
    this.syncAreas(state.areas, state.elapsedTime);

    // 3D Combat Burst Particles
    const pCount = Math.min(420, state.particles.length);
    for (let i = 0; i < pCount; i++) {
      const p = state.particles[i];
      const wx = p.x * WORLD_SCALE;
      const wz = p.y * WORLD_SCALE;
      const wy = groundHeightAt(wx, wz) + 0.72 + (1 - p.life / p.maxLife) * 1.55;
      this.particlePositions[i * 3] = wx;
      this.particlePositions[i * 3 + 1] = wy;
      this.particlePositions[i * 3 + 2] = wz;
      _tmpColor.set(p.color).multiplyScalar(Math.max(0, p.life / p.maxLife));
      this.particleColors[i * 3] = _tmpColor.r;
      this.particleColors[i * 3 + 1] = _tmpColor.g;
      this.particleColors[i * 3 + 2] = _tmpColor.b;
    }
    this.particlePoints.geometry.setDrawRange(0, Math.min(pCount, this.maxParticleDraw));
    this.particlePoints.geometry.attributes.position.needsUpdate = true;
    this.particlePoints.geometry.attributes.color.needsUpdate = true;

    // Ambient floating fireflies / dust motes orbiting camera
    this.motePoints.position.set(this.camFocusX, Math.sin(state.elapsedTime * 0.6) * 0.4, this.camFocusZ);

    // Dynamic biome weather & lightning / magma / aurora flashes
    const weatherFlash = this.weather.update(dt, state.elapsedTime, this.camFocusX, focusY, this.camFocusZ);
    if (weatherFlash.flash > 0.001) {
      this.sunLight.intensity = this.baseSunIntensity + weatherFlash.flash * 2.2;
      this.hemiLight.intensity = this.baseHemiIntensity + weatherFlash.flash * 1.4;
      _weatherFlashColor.setHex(weatherFlash.colorHex);
      this.skyMat.uniforms.horizonColor.value
        .copy(this.baseHorizonColor)
        .lerp(_weatherFlashColor, Math.min(0.68, weatherFlash.flash * 0.62));
    } else {
      this.sunLight.intensity = this.baseSunIntensity;
      this.hemiLight.intensity = this.baseHemiIntensity;
      this.skyMat.uniforms.horizonColor.value.copy(this.baseHorizonColor);
    }

    // Update GPU wind wave uniform for meadow grass carpet
    this.grassWindUniform.value = state.elapsedTime;

    // Animate nearby shrines, gentle forest tree sway, creaking windmill sails & flickering war braziers
    for (const [, grp] of this.chunkGroups) {
      const shrines = grp.userData.shrines as THREE.Group[] | undefined;
      if (shrines) {
        for (const sh of shrines) {
          const gem = sh.userData.spinGem as THREE.Object3D | undefined;
          const rA = sh.userData.spinRingA as THREE.Object3D | undefined;
          const rB = sh.userData.spinRingB as THREE.Object3D | undefined;
          const rune = sh.userData.spinRune as THREE.Object3D | undefined;
          if (gem) {
            gem.position.y = 3.25 + Math.sin(state.elapsedTime * 2.2 + sh.position.x) * 0.14;
            gem.rotation.y = state.elapsedTime * 1.1;
          }
          if (rA) rA.rotation.z = state.elapsedTime * 0.9;
          if (rB) rB.rotation.z = -state.elapsedTime * 0.65;
          if (rune) rune.rotation.z = state.elapsedTime * 0.32;
        }
      }
      const trees = grp.userData.trees as THREE.Group[] | undefined;
      if (trees) {
        for (let i = 0; i < trees.length; i++) {
          const tr = trees[i];
          const phase = tr.position.x * 0.18 + tr.position.z * 0.14;
          tr.rotation.z = Math.sin(state.elapsedTime * 1.15 + phase) * 0.022;
          tr.rotation.x = Math.cos(state.elapsedTime * 0.92 + phase) * 0.015;
        }
      }
      const sails = grp.userData.sails as THREE.Object3D[] | undefined;
      if (sails) {
        for (let i = 0; i < sails.length; i++) {
          sails[i].rotation.z = state.elapsedTime * 0.28 + i * 1.1;
        }
      }
      const flames = grp.userData.flames as THREE.Object3D[] | undefined;
      if (flames) {
        for (let i = 0; i < flames.length; i++) {
          const fl = flames[i];
          const flick = 0.88 + Math.sin(state.elapsedTime * 11 + i * 2.7) * 0.14 + Math.cos(state.elapsedTime * 19 + i) * 0.08;
          fl.scale.set(0.95 + (flick - 0.9) * 0.6, flick * 1.08, 0.95 + (flick - 0.9) * 0.6);
        }
      }
    }

    // Render crisp 3D world
    this.renderer.render(this.scene, this.camera);

    // Render razor-sharp projected enemy HP bars & floating combat numbers
    this.renderOverlayHud(octx, state);

    // Render live stylish circular radar minimap
    this.renderMinimap(state, hx, hz);
  }

  private renderMinimap(state: WorldRenderPayload, hx: number, hz: number) {
    const canvas = this.minimapCanvas;
    const ctx = this.minimapCtx;
    if (!canvas || !ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rectW = Math.max(80, canvas.clientWidth || 132);
    const rectH = Math.max(80, canvas.clientHeight || 132);
    const targetW = Math.round(rectW * dpr);
    const targetH = Math.round(rectH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const size = Math.min(rectW, rectH);
    const cx = rectW / 2;
    const cy = rectH / 2;
    const rad = size / 2 - 2;
    const range = this.minimapRange;
    const scale = rad / range;

    // Refresh cached offscreen terrain map only when hero moves >0.65m or biome/zoom changes
    if (
      this.minimapTerrainCtx &&
      (this.minimapCacheBiome !== state.biome.id ||
        this.minimapCacheRange !== range ||
        Math.hypot(hx - this.minimapCacheX, hz - this.minimapCacheZ) > 0.65)
    ) {
      this.minimapCacheX = hx;
      this.minimapCacheZ = hz;
      this.minimapCacheBiome = state.biome.id;
      this.minimapCacheRange = range;
      const tCtx = this.minimapTerrainCtx;
      const tSize = this.minimapTerrainCanvas.width;
      const theme = BIOME_THEMES[state.biome.id] ?? BIOME_THEMES.emerald_canopy;
      const baseC = new THREE.Color(theme.groundTint);
      const roadC = baseC.clone().lerp(new THREE.Color(0xc4a474), 0.45);
      const img = tCtx.createImageData(tSize, tSize);
      const d = img.data;
      for (let py = 0; py < tSize; py++) {
        const wz = hz + ((py / (tSize - 1)) * 2 - 1) * range;
        for (let px = 0; px < tSize; px++) {
          const wx = hx + ((px / (tSize - 1)) * 2 - 1) * range;
          const h = groundHeightAt(wx, wz);
          const roadA = Math.abs(Math.sin(wz * 0.032) * 14 - wx * 0.45);
          const roadB = Math.abs(Math.cos(wx * 0.028 + 0.6) * 12 - wz * 0.42);
          const roadBlend = Math.max(Math.max(0, 1 - roadA / 3.6), Math.max(0, 1 - roadB / 2.8) * 0.85);
          const shade = THREE.MathUtils.clamp(0.42 + h * 0.12, 0.22, 0.74);
          const r = THREE.MathUtils.lerp(baseC.r, roadC.r, roadBlend * 0.68) * shade;
          const g = THREE.MathUtils.lerp(baseC.g, roadC.g, roadBlend * 0.68) * shade;
          const b = THREE.MathUtils.lerp(baseC.b, roadC.b, roadBlend * 0.68) * shade;
          // Subtle topographic contour rings
          const contour = Math.abs(((h + 3) * 1.6) % 1 - 0.5) < 0.035 ? 1.16 : 1;
          const idx = (py * tSize + px) * 4;
          d[idx] = Math.min(255, Math.round(r * contour * 255));
          d[idx + 1] = Math.min(255, Math.round(g * contour * 255));
          d[idx + 2] = Math.min(255, Math.round(b * contour * 255));
          d[idx + 3] = 255;
        }
      }
      tCtx.putImageData(img, 0, 0);
    }

    ctx.clearRect(0, 0, rectW, rectH);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.clip();

    // Paint cached terrain map shifted by tiny sub-pixel delta since cache update
    const shiftX = (this.minimapCacheX - hx) * scale;
    const shiftY = (this.minimapCacheZ - hz) * scale;
    ctx.drawImage(this.minimapTerrainCanvas, cx - rad + shiftX, cy - rad + shiftY, rad * 2, rad * 2);

    // Subtle concentric distance rings & crosshairs
    ctx.strokeStyle = 'rgba(240, 206, 128, 0.14)';
    ctx.lineWidth = 1;
    for (const f of [0.38, 0.72]) {
      ctx.beginPath();
      ctx.arc(cx, cy, rad * f, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - rad, cy);
    ctx.lineTo(cx + rad, cy);
    ctx.moveTo(cx, cy - rad);
    ctx.lineTo(cx, cy + rad);
    ctx.stroke();

    // Live camera FOV cone rotated to match camera yaw
    const lookDir = Math.atan2(-Math.cos(this.currentYaw), -Math.sin(this.currentYaw));
    const fovGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad * 0.78);
    fovGrad.addColorStop(0, 'rgba(255, 226, 148, 0.22)');
    fovGrad.addColorStop(1, 'rgba(255, 226, 148, 0)');
    ctx.fillStyle = fovGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, rad * 0.78, lookDir - 0.56, lookDir + 0.56);
    ctx.closePath();
    ctx.fill();

    // Static world props synced directly from active 3D chunks
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsedTime * 5.2);
    for (const [, grp] of this.chunkGroups) {
      const props = grp.userData.props as { wx: number; wz: number; kind: string }[] | undefined;
      if (!props) continue;
      for (const p of props) {
        const dx = (p.wx - hx) * scale;
        const dz = (p.wz - hz) * scale;
        if (dx * dx + dz * dz > rad * rad) continue;
        const sx = cx + dx;
        const sy = cy + dz;
        if (p.kind === 'pine' || p.kind === 'oak') {
          ctx.fillStyle = 'rgba(10, 22, 16, 0.52)';
          ctx.beginPath();
          ctx.arc(sx, sy, 2.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'rock') {
          ctx.fillStyle = 'rgba(165, 175, 170, 0.45)';
          ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
        } else if (p.kind === 'lantern' || p.kind === 'brazier') {
          ctx.fillStyle = p.kind === 'brazier' ? '#ff9d3b' : '#ffcb6b';
          ctx.beginPath();
          ctx.arc(sx, sy, p.kind === 'brazier' ? 2.4 : 2.0, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'wall') {
          ctx.fillStyle = 'rgba(130, 128, 120, 0.72)';
          ctx.fillRect(sx - 2.4, sy - 1.2, 4.8, 2.4);
        } else if (p.kind === 'crystal') {
          ctx.fillStyle = state.biome.accentColor;
          ctx.beginPath();
          ctx.moveTo(sx, sy - 3);
          ctx.lineTo(sx + 2.5, sy);
          ctx.lineTo(sx, sy + 3);
          ctx.lineTo(sx - 2.5, sy);
          ctx.closePath();
          ctx.fill();
        } else if (p.kind.startsWith('ruin_')) {
          const isWell = p.kind === 'ruin_well';
          const sz = isWell ? 2.6 : 4.2;
          ctx.fillStyle = isWell ? 'rgba(95, 110, 108, 0.85)' : 'rgba(138, 122, 98, 0.88)';
          ctx.strokeStyle = 'rgba(42, 34, 26, 0.9)';
          ctx.lineWidth = 0.9;
          if (isWell) {
            ctx.beginPath();
            ctx.arc(sx, sy, sz * 0.55, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fillRect(sx - sz * 0.55, sy - sz * 0.42, sz * 1.1, sz * 0.84);
            ctx.strokeRect(sx - sz * 0.55, sy - sz * 0.42, sz * 1.1, sz * 0.84);
          }
        } else if (p.kind === 'shrine') {
          ctx.strokeStyle = state.biome.accentColor;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(sx, sy, 4 + pulse * 1.6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(sx, sy - 4);
          ctx.lineTo(sx + 3.2, sy);
          ctx.lineTo(sx, sy + 4);
          ctx.lineTo(sx - 3.2, sy);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Live pickups (chests pulse gold with radiating halo; berries rose; magnets cyan)
    for (const pk of state.pickups) {
      const dx = (pk.x * WORLD_SCALE - hx) * scale;
      const dz = (pk.y * WORLD_SCALE - hz) * scale;
      if (dx * dx + dz * dz > rad * rad) continue;
      const sx = cx + dx;
      const sy = cy + dz;
      if (pk.kind === 'chest') {
        ctx.strokeStyle = `rgba(255, 224, 110, ${0.45 + pulse * 0.5})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5 + pulse * 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd966';
        ctx.strokeStyle = '#3d2408';
        ctx.lineWidth = 1;
        ctx.fillRect(sx - 3.4, sy - 2.6, 6.8, 5.2);
        ctx.strokeRect(sx - 3.4, sy - 2.6, 6.8, 5.2);
      } else if (pk.kind === 'gear') {
        ctx.strokeStyle = pk.color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.2 + pulse * 2.0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = pk.color;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 3.6);
        ctx.lineTo(sx + 3.2, sy);
        ctx.lineTo(sx, sy + 3.6);
        ctx.lineTo(sx - 3.2, sy);
        ctx.closePath();
        ctx.fill();
      } else if (pk.kind === 'gem') {
        ctx.fillStyle = pk.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 3.2);
        ctx.lineTo(sx + 2.8, sy);
        ctx.lineTo(sx, sy + 3.2);
        ctx.lineTo(sx - 2.8, sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (pk.kind === 'stone') {
        ctx.fillStyle = pk.color;
        ctx.fillRect(sx - 2.2, sy - 2.2, 4.4, 4.4);
      } else if (pk.kind === 'crystal') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 2.8);
        ctx.lineTo(sx + 2.1, sy);
        ctx.lineTo(sx, sy + 2.8);
        ctx.lineTo(sx - 2.1, sy);
        ctx.closePath();
        ctx.fill();
      } else if (pk.kind === 'berry') {
        ctx.fillStyle = '#ff6b8b';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (pk.kind === 'magnet') {
        ctx.fillStyle = '#6ce0ff';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Live enemies (crimson dots, golden-rimmed elites, pulsing horned Boss marker clamped to edge!)
    for (const e of state.enemies) {
      let dx = (e.x * WORLD_SCALE - hx) * scale;
      let dz = (e.y * WORLD_SCALE - hz) * scale;
      const dist = Math.hypot(dx, dz);
      if (e.isBoss) {
        if (dist > rad - 7) {
          dx = (dx / dist) * (rad - 7);
          dz = (dz / dist) * (rad - 7);
        }
        const sx = cx + dx;
        const sy = cy + dz;
        ctx.strokeStyle = `rgba(255, 198, 92, ${0.5 + pulse * 0.5})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(sx, sy, 5.5 + pulse * 2.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ff3848';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 5);
        ctx.lineTo(sx + 4.5, sy);
        ctx.lineTo(sx, sy + 5);
        ctx.lineTo(sx - 4.5, sy);
        ctx.closePath();
        ctx.fill();
      } else {
        if (dist > rad - 2) continue;
        const sx = cx + dx;
        const sy = cy + dz;
        if (e.isElite) {
          ctx.fillStyle = '#ffb84d';
          ctx.strokeStyle = '#401208';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = '#f05252';
          ctx.beginPath();
          ctx.arc(sx, sy, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Companion pets trailing behind player
    for (const c of state.companions) {
      const dx = (c.x * WORLD_SCALE - hx) * scale;
      const dz = (c.y * WORLD_SCALE - hz) * scale;
      if (dx * dx + dz * dz > rad * rad) continue;
      const sx = cx + dx;
      const sy = cy + dz;
      ctx.fillStyle = c.shiny ? '#ffe875' : '#6ef5b2';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 2.6);
      ctx.lineTo(sx + 2.4, sy);
      ctx.lineTo(sx, sy + 2.6);
      ctx.lineTo(sx - 2.4, sy);
      ctx.closePath();
      ctx.fill();
    }

    // Hero directional arrow at center
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.facingAngle);
    ctx.fillStyle = '#fff5cf';
    ctx.strokeStyle = '#1b1408';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6.2, 0);
    ctx.lineTo(-4.2, -4.4);
    ctx.lineTo(-2.0, 0);
    ctx.lineTo(-4.2, 4.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Recessed glass inner vignette rim
    const vig = ctx.createRadialGradient(cx, cy, rad * 0.62, cx, cy, rad);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,10,8,0.68)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, rectW, rectH);
    ctx.restore();
  }

  private syncProjectiles(projs: RenderProjectileState[], elapsedTime: number) {
    while (this.projPool.length < projs.length) {
      const rig = createProjectileVfx();
      this.scene.add(rig.root);
      this.projPool.push(rig);
    }
    for (let i = 0; i < this.projPool.length; i++) {
      const rig = this.projPool[i];
      if (i < projs.length) {
        const p = projs[i];
        const wx = p.x * WORLD_SCALE;
        const wz = p.y * WORLD_SCALE;
        rig.root.visible = true;
        rig.root.position.set(wx, groundHeightAt(wx, wz) + (p.heightOffset ?? 1.05), wz);
        updateProjectileVfx(rig, p, WORLD_SCALE, elapsedTime);
      } else {
        rig.root.visible = false;
      }
    }
  }

  private syncAreas(areas: RenderAreaState[], elapsedTime: number) {
    let ringIdx = 0;
    let slashIdx = 0;
    let meteorIdx = 0;
    let expIdx = 0;
    let boltIdx = 0;

    const up = new THREE.Vector3(0, 1, 0);
    const ptA = new THREE.Vector3();
    const ptB = new THREE.Vector3();
    const dirVec = new THREE.Vector3();

    for (const a of areas) {
      const ratio = Math.max(0, a.life / Math.max(0.01, a.maxLife));
      const wx = a.x * WORLD_SCALE;
      const wz = a.y * WORLD_SCALE;
      const wy = groundHeightAt(wx, wz) + 0.16;

      if (a.kind === 'ring' || a.kind === 'meteor_telegraph' || a.kind === 'boss_telegraph') {
        if (ringIdx >= this.ringPool.length) {
          const rig = createAoERingVfx();
          this.scene.add(rig.root);
          this.ringPool.push(rig);
        }
        const rig = this.ringPool[ringIdx++];
        const isTelegraph = a.kind !== 'ring';
        const progress = 1 - ratio;
        const r = Math.max(0.55, (a.kind === 'ring' ? a.radius : a.maxRadius) * WORLD_SCALE);

        rig.root.visible = true;
        rig.root.position.set(wx, wy, wz);
        rig.root.scale.setScalar(r);

        // Swirling animated GLSL plasma ground disc + rising danger fill (sharper pulse on boss telegraphs!)
        const isBossTelegraph = a.kind === 'boss_telegraph';
        const warnPulse = isBossTelegraph ? 0.5 + 0.5 * Math.sin(elapsedTime * 16) : 0;
        rig.plasmaMat.uniforms.uColor.value.set(a.color);
        rig.plasmaMat.uniforms.uTime.value = elapsedTime;
        rig.plasmaMat.uniforms.uFill.value = Math.min(0.98, progress);
        rig.plasmaMat.uniforms.uMode.value = isTelegraph ? 1.0 : 0.0;
        rig.plasmaMat.uniforms.uIntensity.value = isTelegraph
          ? 0.68 + progress * 0.44 + warnPulse * 0.24
          : ratio * 0.96;

        // Crisp counter-rotating 512px runic perimeter & inner arcane sigil
        rig.runeOuter.rotation.y = elapsedTime * (isTelegraph ? (isBossTelegraph ? -2.4 : -1.4) : 2.1);
        const outerMat = rig.runeOuter.material as THREE.MeshBasicMaterial;
        outerMat.color.set(isBossTelegraph && warnPulse > 0.65 ? '#fff0d4' : a.color);
        outerMat.opacity = isTelegraph ? Math.min(1, 0.56 + progress * 0.42 + warnPulse * 0.18) : ratio * 0.85;

        rig.sigilInner.rotation.y = -elapsedTime * (isTelegraph ? 1.8 : 2.8);
        rig.sigilInner.scale.setScalar(isTelegraph ? 0.45 + progress * 0.52 : 0.62 + progress * 0.25);
        const innerMat = rig.sigilInner.material as THREE.MeshBasicMaterial;
        innerMat.color.set(a.color);
        innerMat.opacity = isTelegraph ? 0.42 + progress * 0.42 : ratio * 0.62;

        // Rising cylindrical energy curtain (gives true 3D volume to AoEs!)
        rig.curtainMat.uniforms.uColor.value.set(a.color);
        rig.curtainMat.uniforms.uTime.value = elapsedTime;
        rig.curtainMat.uniforms.uOpacity.value = isTelegraph
          ? 0.3 + progress * 0.44 + warnPulse * 0.14
          : ratio * 0.68;
        rig.curtain.scale.set(1, isTelegraph ? 0.46 + progress * 0.48 : Math.max(0.2, 0.95 - progress * 0.4), 1);

        // Molten volcanic meteor descending from the sky onto telegraph!
        if (a.kind === 'meteor_telegraph') {
          if (meteorIdx >= this.meteorPool.length) {
            const metRig = createMeteorVfx();
            this.scene.add(metRig.root);
            this.meteorPool.push(metRig);
          }
          const met = this.meteorPool[meteorIdx++];
          met.root.visible = true;
          met.root.position.set(wx, wy + ratio * 21, wz);
          met.rock.rotation.x += 0.14;
          met.rock.rotation.z += 0.11;
          met.rockMat.uniforms.uColor.value.set(a.color);
          met.rockMat.uniforms.uTime.value = elapsedTime;
          met.shellMat.uniforms.uColor.value.set(a.color);
          met.shellMat.uniforms.uTime.value = elapsedTime;
          met.trailMat.uniforms.uColor.value.set(a.color);
          met.trailMat.uniforms.uTime.value = elapsedTime;
        }
      } else if (a.kind === 'explosion') {
        if (expIdx >= this.explosionPool.length) {
          const exRig = createExplosionVfx();
          this.scene.add(exRig.root);
          this.explosionPool.push(exRig);
        }
        const ex = this.explosionPool[expIdx++];
        ex.root.visible = true;
        ex.root.position.set(wx, wy, wz);
        const progress = 1 - ratio;
        const r = Math.max(0.75, a.maxRadius * WORLD_SCALE * (0.34 + progress * 0.88));

        // Turbulent Fresnel plasma blast dome with dissolve edge
        ex.dome.scale.set(r, r * (0.9 + progress * 0.35), r);
        ex.domeMat.uniforms.uColor.value.set(a.color);
        ex.domeMat.uniforms.uTime.value = elapsedTime;
        ex.domeMat.uniforms.uProgress.value = progress;

        // White-hot impact core flash fading fast into shockwave
        ex.core.scale.setScalar(r * Math.max(0.18, 1.05 - progress * 1.1));
        (ex.core.material as THREE.MeshBasicMaterial).opacity = Math.pow(ratio, 2.2) * 0.96;

        // Expanding supersonic ground shockwave ring
        ex.shockwave.scale.setScalar(r * (1.05 + progress * 0.42));
        ex.shockMat.uniforms.uColor.value.set(a.color);
        ex.shockMat.uniforms.uTime.value = elapsedTime;
        ex.shockMat.uniforms.uProgress.value = progress;

        // Skyward energy blast plume
        ex.pillar.scale.set(r * Math.max(0.25, 0.85 - progress * 0.55), r * (0.9 + progress * 1.15), r * Math.max(0.25, 0.85 - progress * 0.55));
        ex.pillarMat.uniforms.uColor.value.set(a.color);
        ex.pillarMat.uniforms.uTime.value = elapsedTime;
        ex.pillarMat.uniforms.uProgress.value = progress;

        // Crisp 512px runic shock ring expanding along the ground
        ex.ring.scale.setScalar(r * 1.18);
        ex.ring.rotation.y = elapsedTime * 2.2;
        (ex.ring.material as THREE.MeshBasicMaterial).color.set(a.color);
        (ex.ring.material as THREE.MeshBasicMaterial).opacity = ratio * 0.78;

        // Flying ballistic ember/spark shards exploding outward!
        const shAttr = ex.shards.geometry.attributes.position as THREE.BufferAttribute;
        const seeds = ex.shardSeeds;
        const sCount = seeds.length / 4;
        for (let s = 0; s < sCount; s++) {
          const dx = seeds[s * 4];
          const upV = seeds[s * 4 + 1];
          const dz = seeds[s * 4 + 2];
          const spd = seeds[s * 4 + 3];
          const dist = r * (0.18 + progress * 1.35 * spd);
          const py = Math.max(0.05, upV * progress * r * 0.82 - 1.9 * progress * progress * r * 0.5);
          shAttr.setXYZ(s, dx * dist, py, dz * dist);
        }
        shAttr.needsUpdate = true;
        (ex.shards.material as THREE.PointsMaterial).color.set(a.color).lerp(_whiteColor, 0.45);
        (ex.shards.material as THREE.PointsMaterial).opacity = Math.pow(ratio, 0.85);

        // Dynamic explosion light illuminating surrounding ruins, grass & walls!
        ex.light.color.set(a.color);
        ex.light.intensity = Math.pow(ratio, 1.4) * 9.5;
      } else if (a.kind === 'slash' && a.angle !== undefined) {
        if (slashIdx >= this.slashPool.length) {
          const slRig = createSlashVfx();
          this.scene.add(slRig.root);
          this.slashPool.push(slRig);
        }
        const sl = this.slashPool[slashIdx++];
        sl.root.visible = true;
        sl.root.position.set(wx, wy + 0.96, wz);
        sl.root.rotation.y = -a.angle;
        sl.root.rotation.z = Math.sin(elapsedTime * 12) * 0.14;
        const r = Math.max(1.12, a.radius * WORLD_SCALE * (1.06 + (1 - ratio) * 0.22));
        sl.root.scale.setScalar(r);
        sl.arcMat.uniforms.uColor.value.set(a.color);
        sl.arcMat.uniforms.uTime.value = elapsedTime;
        sl.arcMat.uniforms.uRatio.value = ratio;
        sl.echoMat.uniforms.uColor.value.set(a.color);
        sl.echoMat.uniforms.uTime.value = elapsedTime + 1.4;
        sl.echoMat.uniforms.uRatio.value = ratio * 0.85;
      } else if (a.kind === 'lightning' && a.points && a.points.length > 1) {
        // Volumetric glowing 3D cylinder bolt segments (bright white core + colored outer sheath)
        for (let p = 0; p < a.points.length - 1; p++) {
          if (boltIdx >= this.boltPool.length) {
            const seg = createBoltSegment();
            this.scene.add(seg.glow, seg.core);
            this.boltPool.push(seg);
          }
          const seg = this.boltPool[boltIdx++];
          const p0 = a.points[p];
          const p1 = a.points[p + 1];
          const x0 = p0.x * WORLD_SCALE;
          const z0 = p0.y * WORLD_SCALE;
          const x1 = p1.x * WORLD_SCALE;
          const z1 = p1.y * WORLD_SCALE;
          if (p === 0 && this.heroMuzzleVfx.root.visible) {
            ptA.copy(this.heroMuzzleVfx.root.position);
          } else {
            ptA.set(x0, groundHeightAt(x0, z0) + 1.18, z0);
          }
          ptB.set(x1, groundHeightAt(x1, z1) + 1.05, z1);
          dirVec.subVectors(ptB, ptA);
          const len = Math.max(0.05, dirVec.length());
          dirVec.normalize();

          seg.core.visible = true;
          seg.glow.visible = true;
          seg.core.position.lerpVectors(ptA, ptB, 0.5);
          seg.glow.position.copy(seg.core.position);
          seg.core.quaternion.setFromUnitVectors(up, dirVec);
          seg.glow.quaternion.copy(seg.core.quaternion);

          const thick = 0.068 + ratio * 0.058;
          seg.core.scale.set(thick, len, thick);
          seg.glow.scale.set(thick * 3.4, len, thick * 3.4);
          (seg.core.material as THREE.MeshBasicMaterial).opacity = Math.min(1, ratio * 1.35);
          (seg.glow.material as THREE.MeshBasicMaterial).color.set(a.color);
          (seg.glow.material as THREE.MeshBasicMaterial).opacity = ratio * 0.62;
        }
      }
    }

    for (let i = ringIdx; i < this.ringPool.length; i++) this.ringPool[i].root.visible = false;
    for (let i = slashIdx; i < this.slashPool.length; i++) this.slashPool[i].root.visible = false;
    for (let i = meteorIdx; i < this.meteorPool.length; i++) this.meteorPool[i].root.visible = false;
    for (let i = expIdx; i < this.explosionPool.length; i++) {
      this.explosionPool[i].root.visible = false;
      this.explosionPool[i].light.intensity = 0;
    }
    for (let i = boltIdx; i < this.boltPool.length; i++) {
      this.boltPool[i].core.visible = false;
      this.boltPool[i].glow.visible = false;
    }
  }

  private renderOverlayHud(ctx: CanvasRenderingContext2D, state: WorldRenderPayload) {
    const w = this.viewW;
    const h = this.viewH;

    // Crisp enemy health bars projected above damaged foes (classic WoW nameplate feel!)
    for (const e of state.enemies) {
      if (e.isBoss || e.hp >= e.maxHp) continue;
      const wx = e.x * WORLD_SCALE;
      const wz = e.y * WORLD_SCALE;
      const wy = groundHeightAt(wx, wz) + (e.isElite ? 3.2 : e.arch.winged ? 2.6 : 2.1);
      _vec3.set(wx, wy, wz).project(this.camera);
      if (_vec3.z > 1 || _vec3.z < -1) continue;
      const sx = (_vec3.x * 0.5 + 0.5) * w;
      const sy = (-_vec3.y * 0.5 + 0.5) * h;
      if (sx < -40 || sx > w + 40 || sy < -20 || sy > h + 20) continue;

      const barW = e.isElite ? 52 : 28;
      const barH = e.isElite ? 6 : 4;
      const pct = Math.max(0, Math.min(1, e.hp / e.maxHp));
      const phase = pct <= 0.33 ? 3 : pct <= 0.66 ? 2 : 1;
      ctx.fillStyle = 'rgba(8, 12, 10, 0.85)';
      ctx.fillRect(sx - barW / 2 - 1, sy - 1, barW + 2, barH + 2);
      if (e.isElite) {
        ctx.fillStyle = phase === 3 ? '#ff4254' : phase === 2 ? '#ff9f2e' : '#ffcb57';
        ctx.fillRect(sx - barW / 2, sy, barW * pct, barH);
        // Phase divider ticks at 33% & 66%
        ctx.fillStyle = 'rgba(8, 12, 10, 0.9)';
        ctx.fillRect(sx - barW / 2 + barW * 0.33, sy, 1.5, barH);
        ctx.fillRect(sx - barW / 2 + barW * 0.66, sy, 1.5, barH);
        // Small commander crest diamond
        ctx.fillStyle = phase === 3 ? '#ff5e6e' : '#ffe07d';
        ctx.beginPath();
        ctx.moveTo(sx - barW / 2 - 5, sy + barH / 2 - 3.5);
        ctx.lineTo(sx - barW / 2 - 1.5, sy + barH / 2);
        ctx.lineTo(sx - barW / 2 - 5, sy + barH / 2 + 3.5);
        ctx.lineTo(sx - barW / 2 - 8.5, sy + barH / 2);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#eb4d4d';
        ctx.fillRect(sx - barW / 2, sy, barW * pct, barH);
      }
    }

    // Stylish floating crit numbers & elemental status affliction popups
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of state.floatingNumbers) {
      const wx = f.x * WORLD_SCALE;
      const wz = f.y * WORLD_SCALE;
      const progress = Math.max(0, Math.min(1, 1 - f.life / Math.max(0.01, f.maxLife)));
      // Smooth ease-out upward rise with higher lift for crits & status afflictions
      const riseEase = 1 - Math.pow(1 - progress, 2.35);
      const isCrit = f.kind === 'crit';
      const isStatus = f.kind === 'status';
      const isDot = f.kind === 'dot';
      const baseLift = isStatus ? 2.85 : isCrit ? 2.35 : 2.05;
      const riseAmp = isStatus ? 2.15 : isCrit ? 2.65 : isDot ? 1.25 : 1.75;
      const wy = groundHeightAt(wx, wz) + baseLift + riseEase * riseAmp;

      _vec3.set(wx, wy, wz).project(this.camera);
      if (_vec3.z > 1 || _vec3.z < -1) continue;
      const sx = (_vec3.x * 0.5 + 0.5) * w;
      const sy = (-_vec3.y * 0.5 + 0.5) * h;
      if (sx < -60 || sx > w + 60 || sy < -60 || sy > h + 60) continue;

      // Elastic pop-in curve (0..18% pops big then settles)
      let animScale = 1.0;
      if (progress < 0.16) {
        const u = progress / 0.16;
        animScale = isCrit ? 0.5 + 0.92 * Math.sin(u * Math.PI * 0.72) : isStatus ? 0.55 + 0.65 * Math.sin(u * Math.PI * 0.72) : 0.72 + 0.36 * u;
      } else if (progress < 0.32) {
        const u = (progress - 0.16) / 0.16;
        animScale = isCrit ? 1.18 - 0.18 * u : isStatus ? 1.08 - 0.08 * u : 1.04 - 0.04 * u;
      } else {
        // Gentle shrink near end of fade
        animScale = 1.0 - Math.max(0, (progress - 0.72) / 0.28) * 0.14;
      }

      // Smooth fade-in (first 8%) and cubic fade-out (last 38%)
      const fadeIn = Math.min(1, progress / 0.08);
      const fadeOut = progress > 0.62 ? Math.pow(1 - (progress - 0.62) / 0.38, 1.6) : 1;
      const alpha = Math.max(0, Math.min(1, fadeIn * fadeOut));
      if (alpha < 0.02) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(sx, sy);
      ctx.scale(animScale, animScale);

      if (isStatus) {
        const label = f.text;
        ctx.font = '800 12px "Cinzel", Georgia, serif';
        const textW = ctx.measureText(label).width;
        const iconOffset = textW * 0.5 + 10;

        if (f.glow) {
          ctx.shadowColor = f.glow;
          ctx.shadowBlur = 10;
        }
        // Subtle crisp outline so text pops cleanly over explosions
        ctx.lineWidth = 3.6;
        ctx.strokeStyle = 'rgba(6, 9, 12, 0.92)';
        ctx.strokeText(label, 5, 0);
        ctx.fillStyle = f.color;
        ctx.fillText(label, 5, 0);

        // Drawn vector elemental glyph on left of status text
        const ix = -iconOffset + 5;
        ctx.fillStyle = f.color;
        ctx.strokeStyle = 'rgba(6, 9, 12, 0.9)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        if (f.statusKey === 'shock') {
          ctx.moveTo(ix + 1, -6);
          ctx.lineTo(ix - 3.5, 0.5);
          ctx.lineTo(ix + 0.5, 0.5);
          ctx.lineTo(ix - 1.5, 6);
          ctx.lineTo(ix + 4, -1);
          ctx.lineTo(ix + 0.2, -1);
          ctx.closePath();
        } else if (f.statusKey === 'chill') {
          ctx.moveTo(ix, -5.5);
          ctx.lineTo(ix + 4.5, 0);
          ctx.lineTo(ix, 5.5);
          ctx.lineTo(ix - 4.5, 0);
          ctx.closePath();
        } else if (f.statusKey === 'burn') {
          ctx.moveTo(ix, -6);
          ctx.quadraticCurveTo(ix + 5, -0.5, ix + 3.2, 4.2);
          ctx.quadraticCurveTo(ix, 6.2, ix - 3.2, 4.2);
          ctx.quadraticCurveTo(ix - 5, -0.5, ix, -6);
          ctx.closePath();
        } else {
          // poison droplet
          ctx.moveTo(ix, -5.5);
          ctx.quadraticCurveTo(ix + 4.8, 0.5, ix + 3.2, 4);
          ctx.arc(ix, 2.6, 3.2, 0.3, Math.PI - 0.3);
          ctx.quadraticCurveTo(ix - 4.8, 0.5, ix, -5.5);
          ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();
      } else if (isCrit) {
        const fontSize = Math.round(16 * f.scale);
        if (f.glow) {
          ctx.shadowColor = f.glow;
          ctx.shadowBlur = 14;
        }
        // Micro CRIT eyebrow label
        ctx.font = '800 9px "JetBrains Mono", monospace';
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = 'rgba(10, 6, 4, 0.94)';
        ctx.strokeText(f.tag ?? 'CRIT', 0, -fontSize * 0.72);
        ctx.fillStyle = '#fff5c2';
        ctx.fillText(f.tag ?? 'CRIT', 0, -fontSize * 0.72);

        // Bold gradient golden crit value
        ctx.font = `900 ${fontSize}px "JetBrains Mono", monospace`;
        ctx.lineWidth = 4.2;
        ctx.strokeStyle = 'rgba(14, 7, 4, 0.95)';
        ctx.strokeText(f.text, 0, 0);
        const grad = ctx.createLinearGradient(0, -fontSize * 0.5, 0, fontSize * 0.5);
        grad.addColorStop(0, '#fffbe0');
        grad.addColorStop(0.55, '#ffd857');
        grad.addColorStop(1, '#ff8e2b');
        ctx.fillStyle = grad;
        ctx.fillText(f.text, 0, 0);
      } else {
        const fontSize = Math.round(13.5 * f.scale);
        if (f.glow) {
          ctx.shadowColor = f.glow;
          ctx.shadowBlur = isDot ? 6 : 8;
        }
        ctx.font = `${isDot ? 600 : 700} ${fontSize}px "JetBrains Mono", monospace`;
        ctx.strokeStyle = 'rgba(8, 10, 12, 0.92)';
        ctx.lineWidth = isDot ? 2.6 : 3.2;
        ctx.strokeText(f.text, 0, 0);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, 0, 0);
      }

      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'alphabetic';
  }

  public dispose() {
    this.clearRunMeshes();
    this.weather.dispose();
    for (const [, tex] of this.biomeTextures) tex.dispose();
    this.biomeTextures.clear();
    for (const d of this.disposables) d.dispose();
    this.renderer.dispose();
    if (this.domElement.parentNode) this.domElement.parentNode.removeChild(this.domElement);
    if (this.overlayCanvas.parentNode) this.overlayCanvas.parentNode.removeChild(this.overlayCanvas);
  }
}
