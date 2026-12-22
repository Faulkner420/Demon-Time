import * as THREE from 'three';
import {
  getArmorBundle,
  getBarkBundle,
  getBeholderIrisTexture,
  getCoinTexture,
  getFleshBundle,
  getFoliageBundle,
  getFurBundle,
  getMushroomCapTexture,
  getNormalFromBump,
  getRobeBundle,
  getRockBundle,
  getRunicBladeTexture,
  getScaleBundle,
  getSlimeTexture,
  getSpiderTexture,
  getStoneBundle,
  getWingMembraneTexture,
  getWoodBundle,
} from './textures3d';
import type { EnemyArchetype } from './types';
import { getRuneRingTexture } from './vfx3d';

export { createCompanionModel, type CompanionModelRig } from './companionModels3d';

const geoCache = new Map<string, THREE.BufferGeometry>();

function cachedGeo<T extends THREE.BufferGeometry>(key: string, create: () => T): T {
  const existing = geoCache.get(key);
  if (existing) return existing as T;
  const created = create();
  geoCache.set(key, created);
  return created;
}

function darkenHex(hex: string, factor: number): number {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return c.getHex();
}

function lightenHex(hex: string, amount: number): number {
  const c = new THREE.Color(hex);
  c.lerp(new THREE.Color(0xffffff), amount);
  return c.getHex();
}

function pbrMat(
  color: THREE.ColorRepresentation,
  opts: {
    roughness?: number;
    metalness?: number;
    clearcoat?: number;
    clearcoatRoughness?: number;
    emissive?: THREE.ColorRepresentation;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    map?: THREE.Texture;
    bumpMap?: THREE.Texture;
    bumpScale?: number;
    normalMap?: THREE.Texture;
    normalScale?: number;
    sheen?: number;
    sheenRoughness?: number;
    anisotropy?: number;
    anisotropyRotation?: number;
    iridescence?: number;
    iridescenceIOR?: number;
    envMapIntensity?: number;
    specularIntensity?: number;
  } = {}
): THREE.MeshPhysicalMaterial {
  const ns = opts.normalScale ?? (opts.normalMap ? 1.16 : 1);
  const metal = opts.metalness ?? 0.1;
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: opts.roughness ?? 0.48,
    metalness: metal,
    clearcoat: opts.clearcoat ?? (metal > 0.45 ? 0.24 : 0),
    clearcoatRoughness: opts.clearcoatRoughness ?? 0.22,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    ...(opts.map ? { map: opts.map } : {}),
    ...(!opts.normalMap && opts.bumpMap ? { bumpMap: opts.bumpMap } : {}),
    bumpScale: opts.normalMap ? 0 : (opts.bumpScale ?? (opts.bumpMap ? 0.055 : 0)),
    ...(opts.normalMap ? { normalMap: opts.normalMap } : {}),
    normalScale: new THREE.Vector2(ns, ns),
    sheen: opts.sheen ?? 0,
    sheenRoughness: opts.sheenRoughness ?? 0.65,
    anisotropy: opts.anisotropy ?? (metal > 0.6 ? 0.42 : 0),
    anisotropyRotation: opts.anisotropyRotation ?? 0,
    iridescence: opts.iridescence ?? 0,
    iridescenceIOR: opts.iridescenceIOR ?? 1.45,
    envMapIntensity: opts.envMapIntensity ?? (metal > 0.45 ? 1.65 : 1.38),
    specularIntensity: opts.specularIntensity ?? 1.12,
    flatShading: false,
  });
}

// Smooth organic displacement helper (eliminates faceted primitive feel!)
function displaceOrganic(geo: THREE.BufferGeometry, amp: number, freq = 2.6, seed = 1): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * freq + seed * 1.7) * Math.cos(y * freq * 1.15 - seed * 0.9) * Math.sin(z * freq * 0.9 + seed) +
      0.5 * Math.cos(x * freq * 2.1 - z * freq * 1.7 + seed);
    const len = Math.hypot(x, y, z) || 1;
    const d = amp * n;
    pos.setXYZ(i, x + (x / len) * d, y + (y / len) * d, z + (z / len) * d);
  }
  geo.computeVertexNormals();
  return geo;
}

// Sculpted anatomical LatheGeometry torso (narrow waist -> broad ribcage -> sloped traps)
function getSculptedTorsoGeo(key: string, scaleW = 1, scaleH = 1): THREE.LatheGeometry {
  return cachedGeo(`torso_lathe_${key}`, () => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.28 * scaleW, 0.04 * scaleH),
      new THREE.Vector2(0.24 * scaleW, 0.28 * scaleH),
      new THREE.Vector2(0.32 * scaleW, 0.56 * scaleH),
      new THREE.Vector2(0.42 * scaleW, 0.82 * scaleH),
      new THREE.Vector2(0.34 * scaleW, 0.98 * scaleH),
      new THREE.Vector2(0.18 * scaleW, 1.05 * scaleH),
      new THREE.Vector2(0.0, 1.06 * scaleH),
    ];
    const g = new THREE.LatheGeometry(pts, 28);
    g.computeVertexNormals();
    return g;
  });
}

// Flowing sculpted draped robe with flared rippled hem!
function getSculptedRobeGeo(key: string, height = 1.4, topR = 0.2, botR = 0.58): THREE.LatheGeometry {
  return cachedGeo(`robe_lathe_${key}`, () => {
    const pts = [
      new THREE.Vector2(botR, 0),
      new THREE.Vector2(botR * 0.9, height * 0.2),
      new THREE.Vector2(botR * 0.72, height * 0.5),
      new THREE.Vector2(botR * 0.54, height * 0.76),
      new THREE.Vector2(topR * 1.25, height * 0.92),
      new THREE.Vector2(topR, height),
    ];
    const g = new THREE.LatheGeometry(pts, 32);
    // Add organic cloth folds along bottom skirt hem!
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      const t = Math.max(0, 1 - y / height);
      const wave = (Math.sin(ang * 7) * 0.06 + Math.cos(ang * 11 + 1.2) * 0.03) * t * t;
      const r = Math.hypot(x, z) || 1;
      pos.setXYZ(i, x + (x / r) * wave, y + Math.sin(ang * 5) * 0.025 * t, z + (z / r) * wave);
    }
    g.computeVertexNormals();
    return g;
  });
}

// Curved drooping mushroom bell cap with thick rolled lip
function getMushroomBellGeo(): THREE.LatheGeometry {
  return cachedGeo('shroom_bell_hi', () => {
    const pts = [
      new THREE.Vector2(0.0, 0.56),
      new THREE.Vector2(0.22, 0.54),
      new THREE.Vector2(0.46, 0.44),
      new THREE.Vector2(0.64, 0.28),
      new THREE.Vector2(0.72, 0.1),
      new THREE.Vector2(0.68, -0.02),
      new THREE.Vector2(0.54, 0.04),
      new THREE.Vector2(0.28, 0.12),
    ];
    const g = new THREE.LatheGeometry(pts, 32);
    g.computeVertexNormals();
    return g;
  });
}

// Tapered curved spline demon horn
function addCurvedHornPair(
  parent: THREE.Group,
  color: THREE.ColorRepresentation,
  y: number,
  spread: number,
  scale = 1,
  sweepBack = 0.28
) {
  const mat = pbrMat(color, { roughness: 0.34, metalness: 0.22, clearcoat: 0.38 });
  const hornGeo = cachedGeo(`hi_horn_${scale.toFixed(2)}_${sweepBack.toFixed(2)}`, () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.18 * scale, 0.22 * scale, -0.05 * scale),
      new THREE.Vector3(0.3 * scale, 0.44 * scale, -sweepBack * scale),
      new THREE.Vector3(0.19 * scale, 0.65 * scale, -sweepBack * 0.55 * scale),
    ]);
    const g = new THREE.TubeGeometry(curve, 18, 0.072 * scale, 12, false);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const pts = curve.getPoints(18);
    for (let i = 0; i < pos.count; i++) {
      const ring = Math.floor(i / 13);
      const t = Math.min(1, ring / 18);
      const c = pts[Math.min(18, ring)];
      const factor = Math.max(0.06, 1 - t * 0.94);
      const rib = 1 + Math.sin(t * 28) * 0.06 * (1 - t); // Realistic ridged horn rings!
      pos.setXYZ(
        i,
        c.x + (pos.getX(i) - c.x) * factor * rib,
        c.y + (pos.getY(i) - c.y) * factor * rib,
        c.z + (pos.getZ(i) - c.z) * factor * rib
      );
    }
    g.computeVertexNormals();
    return g;
  });

  for (const dir of [-1, 1]) {
    const horn = new THREE.Mesh(hornGeo, mat);
    horn.scale.x = dir;
    horn.position.set(dir * spread, y, 0.04);
    horn.castShadow = true;
    parent.add(horn);
  }
}

// Sculpted glossy sinister eyes with brow ridge + glowing iris + specular glint
function addSinisterEyes(
  parent: THREE.Group,
  color: THREE.ColorRepresentation,
  browColor: THREE.ColorRepresentation,
  y: number,
  z: number,
  spread = 0.14,
  size = 0.068,
  angryTilt = 0.24
) {
  const spGeo = cachedGeo('hi_eye_sph', () => new THREE.SphereGeometry(1, 16, 12));
  const socketMat = new THREE.MeshStandardMaterial({ color: 0x0b0508, roughness: 0.35 });
  const browMat = pbrMat(browColor, { roughness: 0.5 });
  const irisMat = new THREE.MeshBasicMaterial({ color });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  for (const dir of [-1, 1]) {
    const socket = new THREE.Mesh(spGeo, socketMat);
    socket.scale.set(size * 1.48, size * 0.92, size * 0.65);
    socket.position.set(dir * spread, y, z - 0.015);
    socket.rotation.z = dir * -angryTilt;
    parent.add(socket);

    const eye = new THREE.Mesh(spGeo, irisMat);
    eye.scale.set(size * 1.15, size * 0.64, size * 0.55);
    eye.position.set(dir * spread, y, z + 0.012);
    eye.rotation.z = dir * -angryTilt;
    parent.add(eye);

    const cornea = new THREE.Mesh(spGeo, corneaMat);
    cornea.scale.set(size * 1.24, size * 0.72, size * 0.64);
    cornea.position.set(dir * spread, y, z + 0.02);
    cornea.rotation.z = dir * -angryTilt;
    parent.add(cornea);

    const glint = new THREE.Mesh(spGeo, glintMat);
    glint.scale.setScalar(size * 0.28);
    glint.position.set(dir * spread - size * 0.24, y + size * 0.22, z + size * 0.52);
    parent.add(glint);

    // Sculpted menacing brow ridge overhang
    const brow = new THREE.Mesh(cachedGeo('hi_brow', () => new THREE.CylinderGeometry(0.025, 0.032, 0.2, 8)), browMat);
    brow.scale.set(size * 14, size * 13, size * 14);
    brow.rotation.z = Math.PI / 2 - dir * (angryTilt + 0.14);
    brow.position.set(dir * spread, y + size * 0.92, z + size * 0.34);
    parent.add(brow);
  }
}

// Sculpted fangs/tusks under upper jaw
function addFangs(parent: THREE.Group, y: number, z: number, spread = 0.08, scale = 1) {
  const mat = pbrMat(0xefe4cc, { roughness: 0.28, clearcoat: 0.55 });
  const fangGeo = cachedGeo('hi_fang', () => new THREE.ConeGeometry(0.028, 0.11, 10));
  for (const dir of [-1, 1]) {
    const f = new THREE.Mesh(fangGeo, mat);
    f.scale.setScalar(scale);
    f.rotation.x = Math.PI;
    f.position.set(dir * spread, y, z);
    parent.add(f);
  }
}

// Articulated realistic humanoid/demonic arm (shoulder -> bicep -> elbow -> tapered gauntlet -> hand)
function addArticulatedArm(
  parent: THREE.Group,
  dir: number,
  y: number,
  xOff: number,
  mat: THREE.Material,
  armorMat: THREE.Material,
  scale = 1,
  poseForward = 0.38
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(dir * xOff, y, 0);

  const shoulder = new THREE.Mesh(cachedGeo('arm_sh', () => new THREE.SphereGeometry(0.16, 16, 12)), mat);
  shoulder.scale.setScalar(scale);
  shoulder.castShadow = true;
  g.add(shoulder);

  const upper = new THREE.Mesh(cachedGeo('arm_up', () => new THREE.CylinderGeometry(0.11, 0.095, 0.44, 14)), mat);
  upper.scale.setScalar(scale);
  upper.position.set(dir * 0.08 * scale, -0.22 * scale, 0.04 * scale);
  upper.rotation.z = dir * 0.24;
  upper.castShadow = true;
  g.add(upper);

  const elbow = new THREE.Mesh(cachedGeo('arm_el', () => new THREE.SphereGeometry(0.098, 12, 10)), armorMat);
  elbow.scale.setScalar(scale);
  elbow.position.set(dir * 0.14 * scale, -0.44 * scale, 0.06 * scale);
  g.add(elbow);

  const fore = new THREE.Mesh(cachedGeo('arm_fo', () => new THREE.CylinderGeometry(0.105, 0.078, 0.42, 14)), armorMat);
  fore.scale.setScalar(scale);
  fore.position.set(dir * 0.16 * scale, -0.58 * scale, 0.22 * scale);
  fore.rotation.x = -poseForward * 1.45;
  fore.castShadow = true;
  g.add(fore);

  const hand = new THREE.Mesh(cachedGeo('arm_hd', () => new THREE.SphereGeometry(0.088, 14, 12)), armorMat);
  hand.scale.set(0.95 * scale, 0.85 * scale, 1.2 * scale);
  hand.position.set(dir * 0.16 * scale, -0.68 * scale, 0.4 * scale);
  g.add(hand);

  parent.add(g);
  return g;
}

// Articulated leg (hip -> thigh -> knee guard -> flared greave -> foot)
function addArticulatedLeg(
  parent: THREE.Group,
  dir: number,
  y: number,
  xOff: number,
  mat: THREE.Material,
  armorMat: THREE.Material,
  trimMat: THREE.Material,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(dir * xOff, y, 0);

  const thigh = new THREE.Mesh(cachedGeo('leg_th', () => new THREE.CylinderGeometry(0.145, 0.11, 0.44, 14)), mat);
  thigh.scale.setScalar(scale);
  thigh.position.set(0, -0.2 * scale, 0);
  thigh.castShadow = true;
  g.add(thigh);

  const knee = new THREE.Mesh(cachedGeo('leg_kn', () => new THREE.SphereGeometry(0.112, 12, 10)), trimMat);
  knee.scale.set(1.0 * scale, 1.12 * scale, 0.85 * scale);
  knee.position.set(0, -0.4 * scale, 0.08 * scale);
  g.add(knee);

  const greave = new THREE.Mesh(cachedGeo('leg_gr', () => new THREE.CylinderGeometry(0.115, 0.135, 0.42, 16)), armorMat);
  greave.scale.setScalar(scale);
  greave.position.set(0, -0.62 * scale, -0.02 * scale);
  greave.castShadow = true;
  g.add(greave);

  const foot = new THREE.Mesh(cachedGeo('leg_ft', () => new THREE.SphereGeometry(0.125, 16, 12)), armorMat);
  foot.scale.set(1.0 * scale, 0.65 * scale, 1.55 * scale);
  foot.position.set(0, -0.82 * scale, 0.1 * scale);
  foot.castShadow = true;
  g.add(foot);

  parent.add(g);
  return g;
}

// Multi-strip flowing tattered cape pivoted at shoulder line for natural billowing
function addTatteredCape(parent: THREE.Group, mat: THREE.Material, y: number, z: number, width: number, height: number): THREE.Group {
  const capePivot = new THREE.Group();
  capePivot.position.set(0, y, z);
  const strips = 3;
  for (let i = 0; i < strips; i++) {
    const off = (i - 1) * (width * 0.31);
    const h = height * (i === 1 ? 1.08 : 0.9);
    const s = new THREE.Shape();
    const hw = width * 0.22;
    s.moveTo(-hw, 0);
    s.quadraticCurveTo(-hw * 1.15, -h * 0.55, -hw * 0.72, -h);
    s.lineTo(-hw * 0.26, -h * 0.8);
    s.lineTo(0, -h * 0.96);
    s.lineTo(hw * 0.3, -h * 0.78);
    s.lineTo(hw * 0.78, -h * 0.98);
    s.quadraticCurveTo(hw * 1.1, -h * 0.5, hw, 0);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.028, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) {
      const py = pos.getY(v);
      const t = Math.min(1, -py / h);
      pos.setZ(v, pos.getZ(v) - t * t * 0.34 - Math.sin(t * Math.PI) * 0.08);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.position.set(off, 0, i === 1 ? -0.04 : 0);
    m.rotation.y = (i - 1) * 0.22;
    m.castShadow = true;
    capePivot.add(m);
  }
  parent.add(capePivot);
  return capePivot;
}

// Helper: jagged iron crown of thorns / horror halo ring
function addIronCrown(parent: THREE.Group, mat: THREE.Material, y: number, z: number, radius: number, spikes = 7, spikeLen = 0.24): THREE.Group {
  const g = new THREE.Group();
  g.position.set(0, y, z);
  const band = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.1, 8, 24), mat);
  band.rotation.x = Math.PI / 2;
  g.add(band);
  const spGeo = cachedGeo('horror_crown_sp', () => new THREE.ConeGeometry(0.038, 1, 6));
  for (let i = 0; i < spikes; i++) {
    const a = (i / spikes) * Math.PI * 2;
    const sp = new THREE.Mesh(spGeo, mat);
    const len = spikeLen * (i % 2 === 0 ? 1.18 : 0.78);
    sp.scale.set(0.85 + radius * 0.8, len, 0.85 + radius * 0.8);
    sp.position.set(Math.sin(a) * radius, len * 0.44, Math.cos(a) * radius);
    sp.rotation.z = -Math.sin(a) * 0.24;
    sp.rotation.x = Math.cos(a) * 0.24;
    g.add(sp);
  }
  parent.add(g);
  return g;
}

// Helper: exposed curved bone ribcage bars for horror undead/demons
function addRibcage(parent: THREE.Group, boneMat: THREE.Material, y: number, z: number, width: number, count = 4) {
  const ribGeo = cachedGeo('horror_rib', () => new THREE.TorusGeometry(1, 0.085, 8, 16, Math.PI * 0.88));
  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count - 1);
    const r = width * (1.0 - Math.abs(t - 0.35) * 0.42);
    const rib = new THREE.Mesh(ribGeo, boneMat);
    rib.scale.set(r, r * 0.65, r * 0.9);
    rib.position.set(0, y - i * (width * 0.34), z);
    rib.rotation.x = Math.PI * 0.46;
    rib.rotation.z = Math.PI * 0.06;
    parent.add(rib);
  }
  const sternum = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.08, width * 0.06, width * (count * 0.34), 8), boneMat);
  sternum.position.set(0, y - (count - 1) * width * 0.17, z + width * 0.56);
  parent.add(sternum);
}

// Helper: serrated jagged horror maw with upper & lower teeth
function addJaggedMaw(parent: THREE.Group, y: number, z: number, width: number, toothMat: THREE.Material, teeth = 6) {
  const mouthVoid = new THREE.Mesh(
    new THREE.SphereGeometry(width * 0.55, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0x090206 })
  );
  mouthVoid.scale.set(1.35, 0.48, 0.45);
  mouthVoid.position.set(0, y, z - 0.03);
  parent.add(mouthVoid);
  const tGeo = cachedGeo('horror_tooth', () => new THREE.ConeGeometry(0.024, 0.095, 6));
  for (let i = 0; i < teeth; i++) {
    const x = ((i / (teeth - 1)) - 0.5) * width * 1.15;
    const scale = 0.72 + Math.sin((i / (teeth - 1)) * Math.PI) * 0.55;
    const up = new THREE.Mesh(tGeo, toothMat);
    up.scale.setScalar(scale * (0.75 + width * 1.3));
    up.rotation.x = Math.PI;
    up.position.set(x, y + width * 0.14, z + 0.04);
    parent.add(up);
    const dn = new THREE.Mesh(tGeo, toothMat);
    dn.scale.setScalar(scale * (0.65 + width * 1.15));
    dn.position.set(x + (i % 2 === 0 ? 0.01 : -0.01), y - width * 0.14, z + 0.04);
    parent.add(dn);
  }
}

// Sculpted veined leathery demon/bat wing pair with multi-jointed bone arms & thumb claws
function buildDemonWingPair(
  boneColor: THREE.ColorRepresentation,
  baseHex: string,
  accentHex: string,
  scale: number,
  spreadY: number,
  zOffset = -0.18
): { group: THREE.Group; left: THREE.Group; right: THREE.Group } {
  const group = new THREE.Group();
  group.position.set(0, spreadY, zOffset);

  const wingGeo = cachedGeo(`hi_dwing_${scale.toFixed(2)}`, () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.32 * scale, 0.54 * scale, 0.88 * scale, 0.62 * scale, 1.24 * scale, 0.32 * scale);
    s.quadraticCurveTo(0.88 * scale, 0.08 * scale, 1.02 * scale, -0.34 * scale);
    s.quadraticCurveTo(0.72 * scale, -0.08 * scale, 0.58 * scale, -0.46 * scale);
    s.quadraticCurveTo(0.34 * scale, -0.14 * scale, 0.2 * scale, -0.4 * scale);
    s.quadraticCurveTo(0.08 * scale, -0.18 * scale, 0, -0.22 * scale);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.025 * scale,
      bevelEnabled: true,
      bevelSize: 0.01 * scale,
      bevelThickness: 0.01 * scale,
      bevelSegments: 2,
      curveSegments: 14,
    });
    g.computeVertexNormals();
    return g;
  });

  const strutGeo = cachedGeo(`hi_dw_bone_${scale.toFixed(2)}`, () =>
    new THREE.CylinderGeometry(0.018 * scale, 0.036 * scale, 0.96 * scale, 10)
  );
  const clawGeo = cachedGeo(`hi_dw_claw_${scale.toFixed(2)}`, () =>
    new THREE.ConeGeometry(0.038 * scale, 0.18 * scale, 10)
  );

  const boneMat = pbrMat(boneColor, { roughness: 0.34, metalness: 0.24, clearcoat: 0.35 });
  const memMat = pbrMat(0xffffff, {
    map: getWingMembraneTexture(baseHex, accentHex),
    roughness: 0.44,
    metalness: 0.06,
    clearcoat: 0.28,
    side: THREE.DoubleSide,
    emissive: accentHex,
    emissiveIntensity: 0.16,
  });

  const makeSide = (dir: number) => {
    const pivot = new THREE.Group();
    const mem = new THREE.Mesh(wingGeo, memMat);
    mem.scale.x = dir;
    mem.castShadow = true;
    pivot.add(mem);

    const arm = new THREE.Mesh(strutGeo, boneMat);
    arm.rotation.z = dir * -Math.PI * 0.34;
    arm.position.set(dir * 0.42 * scale, 0.28 * scale, 0.02);
    pivot.add(arm);

    const fingerA = new THREE.Mesh(strutGeo, boneMat);
    fingerA.scale.set(0.76, 0.88, 0.76);
    fingerA.rotation.z = dir * -Math.PI * 0.68;
    fingerA.position.set(dir * 0.66 * scale, -0.02 * scale, 0.02);
    pivot.add(fingerA);

    const fingerB = new THREE.Mesh(strutGeo, boneMat);
    fingerB.scale.set(0.62, 0.7, 0.62);
    fingerB.rotation.z = dir * -Math.PI * 0.86;
    fingerB.position.set(dir * 0.44 * scale, -0.15 * scale, 0.02);
    pivot.add(fingerB);

    const claw = new THREE.Mesh(clawGeo, pbrMat(0xefe2c2, { roughness: 0.28, clearcoat: 0.4 }));
    claw.position.set(dir * 0.84 * scale, 0.52 * scale, 0.02);
    claw.rotation.z = dir * -0.4;
    pivot.add(claw);

    pivot.position.set(dir * 0.14, 0, 0);
    return pivot;
  };

  const left = makeSide(-1);
  const right = makeSide(1);
  group.add(left, right);
  return { group, left, right };
}

// Lush 2-tier overlapping feathered wings (12 sculpted feathers per side for Fallen Seraph!)
function buildFeatheredWingPair(
  darkColor: THREE.ColorRepresentation,
  tipColor: THREE.ColorRepresentation,
  scale: number,
  spreadY: number,
  zOffset = -0.2
): { group: THREE.Group; left: THREE.Group; right: THREE.Group } {
  const group = new THREE.Group();
  group.position.set(0, spreadY, zOffset);

  const featherGeo = cachedGeo(`hi_sfeather_${scale.toFixed(2)}`, () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.18 * scale, 0.09 * scale, 0.66 * scale, 0.02 * scale);
    s.quadraticCurveTo(0.18 * scale, -0.1 * scale, 0, -0.045 * scale);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.024 * scale,
      bevelEnabled: true,
      bevelSize: 0.008 * scale,
      bevelThickness: 0.008 * scale,
      bevelSegments: 2,
      curveSegments: 8,
    });
    g.computeVertexNormals();
    return g;
  });

  const darkMat = pbrMat(darkColor, { roughness: 0.58, metalness: 0.16, clearcoat: 0.25, sheen: 0.35 });
  const tipMat = pbrMat(tipColor, {
    roughness: 0.36,
    metalness: 0.38,
    emissive: tipColor,
    emissiveIntensity: 0.26,
  });

  const makeSide = (dir: number) => {
    const pivot = new THREE.Group();
    // Primary long flight feathers
    for (let i = 0; i < 7; i++) {
      const f = new THREE.Mesh(featherGeo, i < 2 ? tipMat : darkMat);
      const lenScale = 1.24 - i * 0.09;
      f.scale.set(dir * lenScale, 1, 1);
      f.position.set(dir * (0.08 + i * 0.04) * scale, (0.3 - i * 0.1) * scale, -i * 0.014);
      f.rotation.z = dir * (0.46 - i * 0.17);
      f.castShadow = true;
      pivot.add(f);
    }
    // Secondary upper covert feathers
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(featherGeo, darkMat);
      f.scale.set(dir * (0.72 - i * 0.05), 0.9, 1);
      f.position.set(dir * (0.06 + i * 0.03) * scale, (0.24 - i * 0.08) * scale, 0.035);
      f.rotation.z = dir * (0.38 - i * 0.16);
      pivot.add(f);
    }
    pivot.position.set(dir * 0.16, 0, 0);
    return pivot;
  };

  const left = makeSide(-1);
  const right = makeSide(1);
  group.add(left, right);
  return { group, left, right };
}

function buildBeveledBlade(length: number, width: number, mat: THREE.Material, guardMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-width * 0.52, 0);
  s.lineTo(-width * 0.44, length * 0.72);
  s.lineTo(-width * 0.56, length * 0.78);
  s.lineTo(-width * 0.34, length * 0.85);
  s.lineTo(0, length);
  s.lineTo(width * 0.34, length * 0.85);
  s.lineTo(width * 0.56, length * 0.78);
  s.lineTo(width * 0.44, length * 0.72);
  s.lineTo(width * 0.52, 0);
  s.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(s, {
    depth: 0.044,
    bevelEnabled: true,
    bevelSize: 0.024,
    bevelThickness: 0.024,
    bevelSegments: 3,
  });
  bladeGeo.center();
  const blade = new THREE.Mesh(bladeGeo, mat);
  blade.position.y = length * 0.5;
  blade.castShadow = true;

  // Sculpted glowing fuller spine channel
  const fullerGeo = new THREE.BoxGeometry(width * 0.2, length * 0.68, 0.088);
  const fuller = new THREE.Mesh(fullerGeo, mat);
  fuller.position.y = length * 0.42;

  // Swept winged crossguard quillons
  const qShape = new THREE.Shape();
  qShape.moveTo(-width * 1.9, 0.06);
  qShape.quadraticCurveTo(-width * 0.9, -width * 0.45, 0, -width * 0.22);
  qShape.quadraticCurveTo(width * 0.9, -width * 0.45, width * 1.9, 0.06);
  qShape.quadraticCurveTo(width * 1.1, width * 0.28, 0, width * 0.24);
  qShape.quadraticCurveTo(-width * 1.1, width * 0.28, -width * 1.9, 0.06);
  qShape.closePath();
  const guardGeo = new THREE.ExtrudeGeometry(qShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 2,
  });
  guardGeo.center();
  const guard = new THREE.Mesh(guardGeo, guardMat);
  guard.castShadow = true;

  // Ribbed leather-wrapped hilt grip
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.22, width * 0.18, width * 1.6, 16), guardMat);
  grip.position.y = -width * 0.8;
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(width * 0.22, width * 0.04, 8, 16), guardMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -width * (0.35 + i * 0.3);
    g.add(ring);
  }

  // Faceted jewel pommel
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(width * 0.34, 0), mat);
  pommel.position.y = -width * 1.68;
  const pommelCollar = new THREE.Mesh(new THREE.TorusGeometry(width * 0.26, width * 0.06, 8, 16), guardMat);
  pommelCollar.rotation.x = Math.PI / 2;
  pommelCollar.position.y = -width * 1.48;

  g.add(blade, fuller, guard, grip, pommelCollar, pommel);
  return g;
}

export type EnemyLocomotion = 'biped' | 'skitter' | 'slither' | 'hover' | 'boss';

export interface EnemyModelRig {
  root: THREE.Group;
  body: THREE.Group;
  locomotion: EnemyLocomotion;
  leftWing?: THREE.Group;
  rightWing?: THREE.Group;
  leftLeg?: THREE.Group;
  rightLeg?: THREE.Group;
  leftArm?: THREE.Group;
  rightArm?: THREE.Group;
  head?: THREE.Group;
  cape?: THREE.Group;
  tail?: THREE.Group;
  tentacles?: THREE.Group[];
  gaitPhase?: number;
  floatHeight: number;
  baseScale: number;
  flashMaterials: THREE.MeshStandardMaterial[];
  hpColor: string;
}

export function createEnemyModel(
  arch: EnemyArchetype,
  isElite: boolean,
  isBoss: boolean,
  isRiftGuardian = false
): EnemyModelRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const darkHex = `#${new THREE.Color(darkenHex(arch.color, 0.34)).getHexString()}`;

  const bundle =
    arch.outfit === 'armor'
      ? getArmorBundle(arch.color, arch.accent)
      : arch.outfit === 'robe' || arch.outfit === 'cloak'
        ? getRobeBundle(arch.color, arch.accent)
        : arch.shape === 'golem'
          ? getRockBundle(arch.color, arch.accent)
          : arch.shape === 'imp' || arch.shape === 'beholder'
            ? getFleshBundle(arch.color, arch.accent)
            : getScaleBundle(arch.color, arch.accent);

  const isMetallic = arch.outfit === 'armor' || arch.shape === 'knight';
  const isScaled = arch.shape === 'drake' || arch.shape === 'beetle' || arch.shape === 'slime';
  const normKey = `norm_${arch.outfit ?? 'sc'}_${arch.shape}`;
  const normalMap = getNormalFromBump(
    normKey,
    bundle.bumpMap,
    isMetallic ? 2.8 : arch.shape === 'golem' ? 3.2 : 2.1
  );

  const mainMat = pbrMat(0xffffff, {
    map: bundle.map,
    normalMap,
    normalScale: isMetallic ? 0.95 : arch.shape === 'golem' ? 1.3 : 1.05,
    roughness: isMetallic ? 0.22 : arch.outfit === 'robe' ? 0.8 : 0.36,
    metalness: isMetallic ? 0.88 : isScaled ? 0.24 : 0.1,
    anisotropy: isMetallic ? 0.72 : 0,
    iridescence: isScaled ? 0.58 : 0,
    iridescenceIOR: 1.48,
    clearcoat: isMetallic ? 0.62 : isScaled ? 0.85 : 0.22,
    clearcoatRoughness: isScaled ? 0.12 : 0.2,
    envMapIntensity: isMetallic ? 1.6 : 1.25,
  });
  const darkMat = pbrMat(darkHex, {
    normalMap,
    normalScale: 0.78,
    roughness: isMetallic ? 0.28 : 0.74,
    metalness: isMetallic ? 0.82 : 0.16,
    anisotropy: isMetallic ? 0.65 : 0,
    envMapIntensity: isMetallic ? 1.5 : 1.15,
    side: THREE.DoubleSide,
  });
  const ironMat = pbrMat(0x262026, {
    roughness: 0.26,
    metalness: 0.94,
    anisotropy: 0.75,
    clearcoat: 0.45,
    envMapIntensity: 1.7,
  });
  const accentMat = pbrMat(arch.accent, {
    roughness: 0.08,
    metalness: 0.3,
    emissive: arch.accent,
    emissiveIntensity: 1.18,
    clearcoat: 1.0,
    envMapIntensity: 1.6,
  });
  const boneMat = pbrMat(0xe2d6bc, { roughness: 0.38, metalness: 0.06, clearcoat: 0.32, envMapIntensity: 1.15 });
  const bloodMat = pbrMat(0x780f1a, { roughness: 0.14, metalness: 0.08, clearcoat: 0.98, emissive: 0x45050c, emissiveIntensity: 0.42 });
  const goldMat = pbrMat(0xe3b14a, { roughness: 0.16, metalness: 0.96, anisotropy: 0.8, clearcoat: 0.55, envMapIntensity: 1.85 });
  flashMaterials.push(mainMat, darkMat);

  let locomotion: EnemyLocomotion = 'biped';
  let leftWing: THREE.Group | undefined;
  let rightWing: THREE.Group | undefined;
  let leftLeg: THREE.Group | undefined;
  let rightLeg: THREE.Group | undefined;
  let leftArm: THREE.Group | undefined;
  let rightArm: THREE.Group | undefined;
  let headGroup: THREE.Group | undefined;
  let cape: THREE.Group | undefined;
  let tail: THREE.Group | undefined;
  let tentacles: THREE.Group[] | undefined;
  let floatHeight = 0;

  if (isBoss && isRiftGuardian) {
    // Distinct Mid-Run Rift Guardian: obsidian-indigo void carapace, fractured amethyst crystal crown,
    // pulsing fissure vortex core, dual counter-rotating breach portal halo & orbiting crystal shards
    locomotion = 'boss';
    const riftShellMat = pbrMat(0x281845, {
      normalMap,
      normalScale: 1.1,
      roughness: 0.24,
      metalness: 0.72,
      iridescence: 0.65,
      iridescenceIOR: 1.52,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.65,
    });
    const riftTrimMat = pbrMat(0x4b2a7e, {
      roughness: 0.28,
      metalness: 0.85,
      anisotropy: 0.7,
      clearcoat: 0.55,
      envMapIntensity: 1.65,
    });
    const riftCoreMat = pbrMat(0xc084fc, {
      roughness: 0.08,
      metalness: 0.18,
      emissive: 0xa855f7,
      emissiveIntensity: 1.55,
      clearcoat: 1.0,
      envMapIntensity: 1.8,
    });
    const riftEdgeMat = pbrMat(0xf0abfc, {
      roughness: 0.1,
      metalness: 0.25,
      emissive: 0xe879f9,
      emissiveIntensity: 1.25,
      clearcoat: 1.0,
    });
    flashMaterials.length = 0;
    flashMaterials.push(riftShellMat, riftTrimMat);

    leftLeg = addArticulatedLeg(body, -1, 0.84, 0.3, riftShellMat, riftTrimMat, ironMat, 0.98);
    rightLeg = addArticulatedLeg(body, 1, 0.84, 0.3, riftShellMat, riftTrimMat, ironMat, 0.98);
    leftArm = addArticulatedArm(body, -1, 1.94, 0.62, riftShellMat, riftTrimMat, 1.08, 0.36);
    rightArm = addArticulatedArm(body, 1, 1.94, 0.62, riftShellMat, riftTrimMat, 1.08, 0.5);

    const torso = new THREE.Mesh(getSculptedTorsoGeo('boss', 1.66, 1.22), riftShellMat);
    torso.position.y = 0.84;
    torso.castShadow = true;
    body.add(torso);

    // Unstable violet rift-vortex chest cavity with crystal fissure ribs
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 1), riftCoreMat);
    core.scale.set(0.86, 1.48, 0.58);
    core.position.set(0, 1.68, 0.45);
    body.add(core);
    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 10, 28), riftEdgeMat);
    coreRing.position.set(0, 1.68, 0.42);
    body.add(coreRing);

    for (let r = 0; r < 3; r++) {
      for (const dir of [-1, 1]) {
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), r === 1 ? riftEdgeMat : riftTrimMat);
        shard.scale.set(0.65, 2.2, 0.55);
        shard.position.set(dir * (0.42 + r * 0.05), 1.44 + r * 0.24, 0.36);
        shard.rotation.z = dir * (0.55 + r * 0.14);
        body.add(shard);
      }
    }

    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.075, 10, 24), riftTrimMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 1.0;
    body.add(belt);
    const waistCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), riftCoreMat);
    waistCrystal.scale.set(0.85, 1.4, 0.65);
    waistCrystal.position.set(0, 1.0, 0.5);
    body.add(waistCrystal);

    // Asymmetric jagged crystal pauldrons
    for (const dir of [-1, 1]) {
      const pg = new THREE.Group();
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), riftShellMat);
      cap.scale.set(1.05, 0.72, 1.0);
      pg.add(cap);
      for (let s = 0; s < 3; s++) {
        const crystal = new THREE.Mesh(
          new THREE.ConeGeometry(0.085 - s * 0.014, 0.82 - s * 0.18, 5),
          s === 0 ? riftCoreMat : riftEdgeMat
        );
        crystal.position.set(dir * (0.14 + s * 0.16), 0.38 + (s === 0 ? 0.16 : 0), (s - 1) * 0.15);
        crystal.rotation.z = dir * -(0.28 + s * 0.3);
        pg.add(crystal);
      }
      pg.position.set(dir * 0.88, 2.08, 0);
      pg.rotation.z = dir * -0.28;
      body.add(pg);
    }

    // Masked amethyst Rift Sentinel helm with hovering fractured crystal crown
    headGroup = new THREE.Group();
    headGroup.position.set(0, 2.58, 0.1);
    const helm = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 2), riftShellMat);
    helm.scale.set(0.88, 1.18, 0.98);
    helm.castShadow = true;
    headGroup.add(helm);
    const visorBand = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.24), riftTrimMat);
    visorBand.position.set(0, 0.02, 0.32);
    headGroup.add(visorBand);
    addSinisterEyes(headGroup, '#f0abfc', 0x1a0b2e, 0.02, 0.42, 0.15, 0.11, 0.44);
    addCurvedHornPair(headGroup, 0x3b1f6e, 0.16, 0.32, 1.38, 0.44);
    // Floating fractured amethyst crown spikes
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const crownShard = new THREE.Mesh(
        new THREE.ConeGeometry(0.055, i % 2 === 0 ? 0.42 : 0.26, 4),
        i % 2 === 0 ? riftCoreMat : riftEdgeMat
      );
      crownShard.position.set(Math.cos(a) * 0.44, 0.56, Math.sin(a) * 0.44);
      crownShard.rotation.z = -Math.cos(a) * 0.25;
      crownShard.rotation.x = Math.sin(a) * 0.25;
      headGroup.add(crownShard);
    }
    body.add(headGroup);

    // Sleek crystalline void-wing fins (clearly sharper than Sovereign bat wings)
    const wings = buildDemonWingPair(0x160a2e, '#5b21b6', '#e879f9', 1.98, 1.88, -0.38);
    body.add(wings.group);
    leftWing = wings.left;
    rightWing = wings.right;

    cape = addTatteredCape(body, riftShellMat, 2.02, -0.4, 1.48, 2.05);

    // Jagged Void-Breach Halberd / Rift Glaive in right hand
    const glaiveMat = pbrMat(0xffffff, {
      map: getRunicBladeTexture('#e879f9'),
      roughness: 0.12,
      metalness: 0.88,
      anisotropy: 0.85,
      emissive: 0xa855f7,
      emissiveIntensity: 0.78,
      clearcoat: 0.92,
      envMapIntensity: 1.9,
    });
    const glaive = buildBeveledBlade(2.55, 0.26, glaiveMat, riftTrimMat);
    glaive.position.set(0.16, -0.58, 0.46);
    glaive.rotation.x = 1.08;
    glaive.rotation.z = -0.1;
    rightArm.add(glaive);

    // Off-hand orbiting breach focus crystal
    const focus = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), riftCoreMat);
    focus.scale.set(0.72, 1.55, 0.72);
    focus.position.set(-0.14, -0.58, 0.36);
    leftArm.add(focus);

    // Dual counter-rotating Void Breach Portal Halo behind shoulders
    const riftHalo = new THREE.Group();
    riftHalo.name = 'riftHalo';
    riftHalo.position.set(0, 2.55, -0.56);
    const outerPortal = new THREE.Mesh(
      new THREE.TorusGeometry(1.36, 0.048, 12, 48),
      riftCoreMat
    );
    const innerPortal = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.028, 10, 42),
      riftEdgeMat
    );
    innerPortal.name = 'riftInnerRing';
    innerPortal.rotation.x = 0.45;
    innerPortal.rotation.y = 0.35;
    const portalDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1.02, 32),
      new THREE.MeshBasicMaterial({
        color: 0x7c3aed,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    riftHalo.add(outerPortal, innerPortal, portalDisc);
    body.add(riftHalo);

    // Orbiting amethyst rift shards
    const riftShards = new THREE.Group();
    riftShards.name = 'riftShards';
    riftShards.position.set(0, 1.75, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const orbShard = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14, 0),
        i % 2 === 0 ? riftCoreMat : riftEdgeMat
      );
      orbShard.scale.set(0.62, 1.65, 0.62);
      orbShard.position.set(Math.cos(a) * 1.48, Math.sin(a * 2) * 0.28, Math.sin(a) * 1.48);
      orbShard.rotation.set(0.3, a, 0.45);
      riftShards.add(orbShard);
    }
    body.add(riftShards);

    // Violet breach ground sigils
    for (const [rIn, rOut, op, hex] of [
      [1.26, 1.48, 0.78, 0xa855f7],
      [1.72, 1.84, 0.46, 0xe879f9],
    ] as const) {
      const tGeo = new THREE.RingGeometry(rIn, rOut, 6);
      tGeo.rotateX(-Math.PI / 2);
      const tMesh = new THREE.Mesh(
        tGeo,
        new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: op,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      tMesh.position.y = 0.05;
      root.add(tMesh);
    }
  } else if (isBoss) {
    // Towering nightmarish Final Sovereign Boss: split hellfire ribcage armor, thorn crown, skull helm, veined bat wings & golden runeblade
    locomotion = 'boss';
    leftLeg = addArticulatedLeg(body, -1, 0.88, 0.34, darkMat, mainMat, ironMat, 1.06);
    rightLeg = addArticulatedLeg(body, 1, 0.88, 0.34, darkMat, mainMat, ironMat, 1.06);
    leftArm = addArticulatedArm(body, -1, 2.02, 0.68, darkMat, mainMat, 1.18, 0.42);
    rightArm = addArticulatedArm(body, 1, 2.02, 0.68, darkMat, mainMat, 1.18, 0.56);

    const torso = new THREE.Mesh(getSculptedTorsoGeo('boss', 1.76, 1.38), mainMat);
    torso.position.y = 0.86;
    torso.castShadow = true;
    body.add(torso);

    // Split hellfire cavity + exposed blackened/bone ribcage cage
    const furnace = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), accentMat);
    furnace.scale.set(0.95, 1.38, 0.55);
    furnace.position.set(0, 1.72, 0.48);
    body.add(furnace);
    addRibcage(body, boneMat, 2.02, 0.38, 0.44, 4);

    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.085, 12, 28), ironMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 1.02;
    body.add(belt);
    // Trophy skulls chained to waist belt
    for (const dir of [-1, 1]) {
      const tSkull = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), boneMat);
      tSkull.scale.set(0.88, 1.08, 0.94);
      tSkull.position.set(dir * 0.46, 0.96, 0.32);
      body.add(tSkull);
    }

    // Spiked obsidian pauldrons with curved bone tusk spikes & ember vents
    for (const dir of [-1, 1]) {
      const pg = new THREE.Group();
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.5, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.65), darkMat);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.055, 10, 26), ironMat);
      rim.rotation.x = Math.PI / 2;
      const vent = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), accentMat);
      vent.position.set(dir * 0.14, 0.24, 0.28);
      pg.add(dome, rim, vent);
      for (let s = 0; s < 3; s++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.085 - s * 0.015, 0.68 - s * 0.14, 8), s === 0 ? boneMat : ironMat);
        sp.position.set(dir * (0.1 + s * 0.18), 0.46 - s * 0.08, (s - 1) * 0.16);
        sp.rotation.z = dir * -(0.35 + s * 0.26);
        pg.add(sp);
      }
      pg.position.set(dir * 0.94, 2.14, 0);
      pg.rotation.z = dir * -0.36;
      dome.castShadow = true;
      body.add(pg);
    }

    // Dorsal spine ridge blades running down the back
    for (let s = 0; s < 5; s++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.46 - s * 0.04, 6), boneMat);
      sp.position.set(0, 2.2 - s * 0.24, -0.44);
      sp.rotation.x = -0.95;
      body.add(sp);
    }

    // Pivoted horned skull head + jagged iron crown of thorns + grinning fang maw
    headGroup = new THREE.Group();
    headGroup.position.set(0, 2.66, 0.12);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.46, 26, 22), darkMat);
    skull.scale.set(0.9, 1.12, 1.04);
    skull.castShadow = true;
    headGroup.add(skull);
    const visage = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 16), boneMat);
    visage.scale.set(0.88, 1.02, 0.78);
    visage.position.set(0, -0.04, 0.22);
    headGroup.add(visage);
    addJaggedMaw(headGroup, -0.22, 0.44, 0.26, boneMat, 7);
    addCurvedHornPair(headGroup, 0x1e0e12, 0.18, 0.34, 1.52, 0.48);
    addSinisterEyes(headGroup, arch.accent, ironMat.color.getHex(), 0.06, 0.46, 0.16, 0.115, 0.38);
    addIronCrown(headGroup, ironMat, 0.38, -0.02, 0.38, 7, 0.34);
    body.add(headGroup);

    const wings = buildDemonWingPair(0x1f0b14, arch.color, arch.accent, 2.22, 2.04, -0.42);
    body.add(wings.group);
    leftWing = wings.left;
    rightWing = wings.right;

    cape = addTatteredCape(body, darkMat, 2.1, -0.42, 1.68, 2.25);

    const bladeMat = pbrMat(0xffffff, {
      map: getRunicBladeTexture(arch.accent),
      roughness: 0.16,
      metalness: 0.92,
      anisotropy: 0.85,
      emissive: arch.accent,
      emissiveIntensity: 0.55,
      clearcoat: 0.85,
      envMapIntensity: 1.9,
    });
    const blade = buildBeveledBlade(2.72, 0.32, bladeMat, goldMat);
    blade.position.set(0.18, -0.6, 0.46);
    blade.rotation.x = 1.05;
    blade.rotation.z = -0.14;
    rightArm.add(blade);

    // Floating angled Sovereign arcane halo crown ring behind shoulders
    const haloGroup = new THREE.Group();
    haloGroup.name = 'sovereignHalo';
    haloGroup.position.set(0, 2.75, -0.58);
    haloGroup.rotation.x = 0.22;
    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.042, 12, 48),
      goldMat
    );
    const haloGlow = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.022, 10, 48),
      accentMat
    );
    haloGroup.add(haloRing, haloGlow);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const shard = new THREE.Mesh(
        new THREE.ConeGeometry(0.068, i % 2 === 0 ? 0.38 : 0.22, 6),
        i % 2 === 0 ? accentMat : goldMat
      );
      shard.position.set(Math.cos(a) * 1.24, Math.sin(a) * 1.24, 0);
      shard.rotation.z = a - Math.PI / 2;
      haloGroup.add(shard);
    }
    body.add(haloGroup);

    for (const [rIn, rOut, op] of [
      [1.42, 1.68, 0.82],
      [1.92, 2.08, 0.5],
    ]) {
      const tGeo = new THREE.RingGeometry(rIn, rOut, 48);
      tGeo.rotateX(-Math.PI / 2);
      const tMesh = new THREE.Mesh(
        tGeo,
        new THREE.MeshBasicMaterial({ color: arch.accent, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false })
      );
      tMesh.position.y = 0.05;
      root.add(tMesh);
    }
  } else {
    switch (arch.shape) {
      case 'slime': {
        // Abyssal tar/bile ooze horror with submerged pale skull & bone shards inside
        locomotion = 'slither';
        const domeGeo = cachedGeo('hi_slime', () =>
          displaceOrganic(new THREE.SphereGeometry(0.56, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.68), 0.068, 5.4, 2)
        );
        const domeMat = pbrMat(darkenHex(arch.color, 0.72), {
          map: getSlimeTexture(arch.color, arch.accent),
          roughness: 0.06,
          metalness: 0.08,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          transparent: true,
          opacity: 0.84,
        });
        flashMaterials.push(domeMat);
        const dome = new THREE.Mesh(domeGeo, domeMat);
        dome.scale.set(1.18, 0.9, 1.18);
        dome.position.y = 0.02;
        dome.castShadow = true;
        body.add(dome);
        // Submerged pale skull floating inside the ooze
        const innerSkull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), boneMat);
        innerSkull.scale.set(0.86, 1.04, 0.92);
        innerSkull.position.set(0, 0.3, 0.08);
        innerSkull.rotation.set(-0.2, 0.12, 0.14);
        body.add(innerSkull);
        addJaggedMaw(body, 0.16, 0.52, 0.22, boneMat, 6);
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), accentMat);
        core.position.set(0, 0.26, -0.14);
        body.add(core);
        for (let b = 0; b < 5; b++) {
          const a = (b / 5) * Math.PI * 2;
          const bub = new THREE.Mesh(new THREE.SphereGeometry(0.06 + (b % 2) * 0.035, 10, 8), b % 2 === 0 ? accentMat : boneMat);
          bub.position.set(Math.cos(a) * 0.34, 0.14 + (b % 3) * 0.14, Math.sin(a) * 0.32);
          if (b % 2 === 1) bub.scale.set(0.55, 1.6, 0.55);
          body.add(bub);
        }
        addSinisterEyes(body, 0xe8ff66, darkenHex(arch.color, 0.35), 0.34, 0.48, 0.18, 0.088, 0.34);
        break;
      }

      case 'imp': {
        locomotion = 'hover';
        floatHeight = 0.68;
        const torso = new THREE.Mesh(getSculptedTorsoGeo('imp', 0.8, 0.72), mainMat);
        torso.position.y = 0.28;
        torso.castShadow = true;
        body.add(torso);
        addRibcage(body, boneMat, 0.74, 0.12, 0.2, 3);
        // Dorsal spine ridges
        for (let s = 0; s < 3; s++) {
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.18, 5), boneMat);
          sp.position.set(0, 0.78 - s * 0.16, -0.22);
          sp.rotation.x = -1.0;
          body.add(sp);
        }
        leftArm = addArticulatedArm(body, -1, 0.82, 0.28, mainMat, darkMat, 0.56, 0.5);
        rightArm = addArticulatedArm(body, 1, 0.82, 0.28, mainMat, darkMat, 0.56, 0.5);
        leftLeg = addArticulatedLeg(body, -1, 0.36, 0.14, mainMat, darkMat, darkMat, 0.45);
        rightLeg = addArticulatedLeg(body, 1, 0.36, 0.14, mainMat, darkMat, darkMat, 0.45);

        headGroup = new THREE.Group();
        headGroup.position.set(0, 1.08, 0.08);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 20), mainMat);
        head.scale.set(0.96, 0.96, 1.12);
        head.castShadow = true;
        headGroup.add(head);
        addJaggedMaw(headGroup, -0.1, 0.25, 0.16, boneMat, 5);
        addCurvedHornPair(headGroup, 0x1c0b0e, 0.16, 0.15, 0.64, 0.26);
        addSinisterEyes(headGroup, arch.accent, darkenHex(arch.color, 0.35), 0.02, 0.26, 0.11, 0.066, 0.42);
        body.add(headGroup);

        tail = new THREE.Group();
        tail.position.set(0, 0.36, -0.22);
        const tailCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0.22, -0.22, -0.34),
          new THREE.Vector3(0.06, 0.18, -0.54),
        ]);
        const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 18, 0.032, 10, false), darkMat);
        tail.add(tailMesh);
        const spade = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 6), bloodMat);
        spade.position.set(0.06, 0.22, -0.54);
        tail.add(spade);
        body.add(tail);

        const wings = buildDemonWingPair(0x200a0e, arch.color, arch.accent, 0.88, 0.84, -0.18);
        body.add(wings.group);
        leftWing = wings.left;
        rightWing = wings.right;
        break;
      }

      case 'bat': {
        locomotion = 'hover';
        floatHeight = 0.98;
        const furBundle = getFurBundle(darkenHex(arch.color, 0.72) === 0 ? arch.color : `#${new THREE.Color(darkenHex(arch.color, 0.78)).getHexString()}`, arch.accent);
        const furMat = pbrMat(0xffffff, { map: furBundle.map, bumpMap: furBundle.bumpMap, bumpScale: 0.055, roughness: 0.78, sheen: 0.25 });
        flashMaterials.push(furMat);
        const torso = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 20), furMat);
        torso.scale.set(0.92, 1.0, 1.28);
        torso.position.y = 0.52;
        torso.castShadow = true;
        body.add(torso);
        const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.09, 12, 24), darkMat);
        ruff.position.set(0, 0.56, 0.18);
        body.add(ruff);
        // Tall pointed vampire bat ears
        for (const dir of [-1, 1]) {
          const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.34, 8), darkMat);
          ear.position.set(dir * 0.18, 0.78, 0.16);
          ear.rotation.z = dir * -0.32;
          ear.rotation.x = 0.2;
          body.add(ear);
        }
        addCurvedHornPair(body, 0x1a0912, 0.64, 0.1, 0.44, 0.18);
        addJaggedMaw(body, 0.44, 0.32, 0.14, boneMat, 4);
        addSinisterEyes(body, 0xff2244, 0x16060b, 0.57, 0.31, 0.11, 0.068, 0.38);
        const wings = buildDemonWingPair(0x180712, arch.color, arch.accent, 1.08, 0.56, -0.04);
        body.add(wings.group);
        leftWing = wings.left;
        rightWing = wings.right;
        break;
      }

      case 'beetle': {
        locomotion = 'skitter';
        const chBundle = getScaleBundle(arch.color, arch.accent);
        const chitinMat = pbrMat(0xffffff, {
          map: chBundle.map,
          bumpMap: chBundle.bumpMap,
          bumpScale: 0.062,
          roughness: 0.18,
          metalness: 0.54,
          clearcoat: 0.98,
          clearcoatRoughness: 0.1,
        });
        flashMaterials.push(chitinMat);
        const shell = new THREE.Mesh(new THREE.SphereGeometry(0.56, 28, 22), chitinMat);
        shell.scale.set(1.0, 0.74, 1.28);
        shell.position.y = 0.4;
        shell.castShadow = true;
        body.add(shell);
        const seam = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.92, 8, 14), accentMat);
        seam.rotation.x = Math.PI / 2;
        seam.position.set(0, 0.62, -0.04);
        body.add(seam);
        // Carapace dorsal spines
        for (let s = 0; s < 3; s++) {
          for (const dir of [-1, 1]) {
            const sp = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 6), ironMat);
            sp.position.set(dir * 0.26, 0.68 - s * 0.05, -0.26 + s * 0.26);
            sp.rotation.z = dir * -0.42;
            sp.rotation.x = -0.3;
            body.add(sp);
          }
        }
        // Hooked serrated mandibles
        addCurvedHornPair(body, 0x1e0908, 0.34, 0.2, 0.78, -0.45);
        addSinisterEyes(body, arch.accent, 0x120605, 0.38, 0.64, 0.18, 0.072, 0.32);

        leftLeg = new THREE.Group();
        rightLeg = new THREE.Group();
        body.add(leftLeg, rightLeg);
        for (const dir of [-1, 1]) {
          for (let l = 0; l < 3; l++) {
            const lg = new THREE.Group();
            const z = -0.28 + l * 0.28;
            const femur = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.36, 10), darkMat);
            femur.position.set(dir * 0.46, 0.34, z);
            femur.rotation.z = dir * 0.78;
            const tibia = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.034, 0.42, 10), ironMat);
            tibia.position.set(dir * 0.64, 0.16, z);
            tibia.rotation.z = dir * -0.45;
            lg.add(femur, tibia);
            // Tripod gait alternating grouping
            if ((dir < 0 && l % 2 === 0) || (dir > 0 && l % 2 === 1)) {
              leftLeg.add(lg);
            } else {
              rightLeg.add(lg);
            }
          }
        }
        break;
      }

      case 'wisp': {
        locomotion = 'hover';
        floatHeight = 0.68;
        const shroud = new THREE.Mesh(getSculptedRobeGeo('wisp', 1.18, 0.16, 0.5), mainMat);
        shroud.castShadow = true;
        body.add(shroud);
        addIronCrown(body, ironMat, 1.12, 0, 0.24, 6, 0.22);
        const skullFace = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), boneMat);
        skullFace.scale.set(0.84, 1.12, 0.78);
        skullFace.position.set(0, 0.84, 0.12);
        body.add(skullFace);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 14), accentMat);
        orb.position.set(0, 0.5, 0.16);
        body.add(orb);
        addSinisterEyes(body, 0xffffff, 0x0a040d, 0.87, 0.28, 0.095, 0.06, 0.34);
        tail = new THREE.Group();
        tail.position.set(0, 0.2, -0.14);
        const tCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0.08, -0.25, -0.22),
          new THREE.Vector3(-0.04, -0.5, -0.38),
        ]);
        tail.add(new THREE.Mesh(new THREE.TubeGeometry(tCurve, 12, 0.08, 8, false), mainMat));
        body.add(tail);
        break;
      }

      case 'cultist': {
        locomotion = 'biped';
        const robe = new THREE.Mesh(getSculptedRobeGeo('cult', 1.44, 0.2, 0.56), mainMat);
        robe.castShadow = true;
        body.add(robe);
        const mantle = new THREE.Mesh(getSculptedRobeGeo('cult_m', 0.38, 0.18, 0.5), darkMat);
        mantle.position.y = 1.06;
        body.add(mantle);
        // Spiked iron halo behind shoulders
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 8, 24), ironMat);
        halo.position.set(0, 1.56, -0.2);
        body.add(halo);
        for (let s = 0; s < 6; s++) {
          const a = (s / 6) * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.2, 6), ironMat);
          sp.position.set(Math.cos(a) * 0.52, 1.56 + Math.sin(a) * 0.52, -0.2);
          sp.rotation.z = a - Math.PI / 2;
          body.add(sp);
        }
        headGroup = new THREE.Group();
        headGroup.position.set(0, 1.52, 0);
        const hood = new THREE.Mesh(new THREE.SphereGeometry(0.32, 22, 18), darkMat);
        hood.scale.set(0.95, 1.2, 1.14);
        hood.castShadow = true;
        headGroup.add(hood);
        const mask = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 16), boneMat);
        mask.scale.set(0.84, 1.2, 0.68);
        mask.position.set(0, -0.1, 0.2);
        headGroup.add(mask);
        // Beaked plague/skull ridge
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 6), boneMat);
        beak.position.set(0, -0.16, 0.38);
        beak.rotation.x = Math.PI * 0.58;
        headGroup.add(beak);
        addSinisterEyes(headGroup, arch.accent, 0x0d0608, -0.06, 0.31, 0.075, 0.052, 0.38);
        body.add(headGroup);

        leftArm = addArticulatedArm(body, -1, 1.24, 0.3, mainMat, darkMat, 0.58, 0.36);
        rightArm = addArticulatedArm(body, 1, 1.24, 0.32, mainMat, darkMat, 0.62, 0.54);
        const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.72, 12), ironMat);
        staff.position.set(0.14, -0.38, 0.28);
        rightArm.add(staff);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 10, 24), ironMat);
        ring.position.set(0.14, 0.52, 0.28);
        rightArm.add(ring);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 14), accentMat);
        orb.position.set(0.14, 0.52, 0.28);
        rightArm.add(orb);
        cape = addTatteredCape(body, darkMat, 1.38, -0.26, 0.88, 1.18);
        break;
      }

      case 'mushroom': {
        locomotion = 'biped';
        leftLeg = addArticulatedLeg(body, -1, 0.34, 0.14, boneMat, darkMat, darkMat, 0.42);
        rightLeg = addArticulatedLeg(body, 1, 0.34, 0.14, boneMat, darkMat, darkMat, 0.42);
        const stalk = new THREE.Mesh(getSculptedTorsoGeo('shroom', 0.9, 0.68), boneMat);
        stalk.position.y = 0.08;
        stalk.castShadow = true;
        body.add(stalk);
        const capMat = pbrMat(arch.color, {
          map: getMushroomCapTexture(arch.color, arch.accent),
          bumpMap: bundle.bumpMap,
          bumpScale: 0.04,
          roughness: 0.38,
          clearcoat: 0.58,
        });
        flashMaterials.push(capMat);
        const cap = new THREE.Mesh(getMushroomBellGeo(), capMat);
        cap.position.y = 0.64;
        cap.castShadow = true;
        body.add(cap);
        // Weeping toxic spore warts
        for (let w = 0; w < 6; w++) {
          const a = (w / 6) * Math.PI * 2;
          const wart = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), accentMat);
          wart.position.set(Math.cos(a) * 0.46, 0.84 + (w % 2) * 0.14, Math.sin(a) * 0.46);
          body.add(wart);
        }
        addJaggedMaw(body, 0.34, 0.32, 0.24, boneMat, 7);
        addSinisterEyes(body, arch.accent, 0x241414, 0.54, 0.32, 0.13, 0.068, 0.36);
        break;
      }

      case 'spider': {
        locomotion = 'skitter';
        const spMat = pbrMat(arch.color, {
          map: getSpiderTexture(arch.color, arch.accent),
          bumpMap: bundle.bumpMap,
          bumpScale: 0.042,
          roughness: 0.16,
          metalness: 0.3,
          clearcoat: 0.98,
        });
        flashMaterials.push(spMat);
        const abd = new THREE.Mesh(new THREE.SphereGeometry(0.49, 28, 22), spMat);
        abd.scale.set(1.02, 0.88, 1.3);
        abd.position.set(0, 0.48, -0.34);
        abd.castShadow = true;
        body.add(abd);
        // Glowing crimson hourglass skull marking on abdomen
        const mark = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), bloodMat);
        mark.scale.set(0.9, 0.3, 1.4);
        mark.position.set(0, 0.88, -0.34);
        body.add(mark);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 18), darkMat);
        head.position.set(0, 0.42, 0.28);
        body.add(head);
        addCurvedHornPair(body, 0x1e090c, 0.3, 0.12, 0.48, -0.3);
        addFangs(body, 0.26, 0.56, 0.09, 1.15);
        addSinisterEyes(body, 0xff2244, 0x0b0509, 0.49, 0.52, 0.11, 0.056, 0.26);
        addSinisterEyes(body, arch.accent, 0x0b0509, 0.55, 0.48, 0.2, 0.038, 0.12);

        leftLeg = new THREE.Group();
        rightLeg = new THREE.Group();
        body.add(leftLeg, rightLeg);
        // 8 curved articulated 2-segment legs alternating between left/right scuttle groups
        for (const dir of [-1, 1]) {
          for (let l = 0; l < 4; l++) {
            const z = -0.24 + l * 0.22;
            const curve = new THREE.CatmullRomCurve3([
              new THREE.Vector3(dir * 0.18, 0.42, z),
              new THREE.Vector3(dir * 0.56, 0.74, z + (l - 1.5) * 0.08),
              new THREE.Vector3(dir * 0.88, 0.04, z + (l - 1.5) * 0.2),
            ]);
            const leg = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.036, 8, false), darkMat);
            leg.castShadow = true;
            if ((dir < 0 && l % 2 === 0) || (dir > 0 && l % 2 === 1)) {
              leftLeg.add(leg);
            } else {
              rightLeg.add(leg);
            }
          }
        }
        break;
      }

      case 'knight': {
        locomotion = 'biped';
        leftLeg = addArticulatedLeg(body, -1, 0.68, 0.2, darkMat, mainMat, ironMat, 0.78);
        rightLeg = addArticulatedLeg(body, 1, 0.68, 0.2, darkMat, mainMat, ironMat, 0.78);
        leftArm = addArticulatedArm(body, -1, 1.38, 0.4, darkMat, mainMat, 0.78, 0.42);
        rightArm = addArticulatedArm(body, 1, 1.38, 0.4, darkMat, mainMat, 0.78, 0.56);

        const torso = new THREE.Mesh(getSculptedTorsoGeo('knight', 1.16, 0.86), mainMat);
        torso.position.y = 0.64;
        torso.castShadow = true;
        body.add(torso);
        addRibcage(body, ironMat, 1.28, 0.22, 0.26, 3);
        const belt = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 10, 24), ironMat);
        belt.rotation.x = Math.PI / 2;
        belt.position.y = 0.74;
        body.add(belt);
        for (const dir of [-1, 1]) {
          const pld = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.65), mainMat);
          pld.position.set(dir * 0.48, 1.42, 0);
          pld.rotation.z = dir * -0.35;
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 8), boneMat);
          sp.position.set(dir * 0.56, 1.66, 0);
          sp.rotation.z = dir * -0.45;
          body.add(pld, sp);
        }
        cape = addTatteredCape(body, darkMat, 1.44, -0.3, 0.96, 1.28);
        headGroup = new THREE.Group();
        headGroup.position.set(0, 1.68, 0.02);
        const helm = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 18), ironMat);
        helm.scale.set(0.9, 1.12, 1.06);
        helm.castShadow = true;
        headGroup.add(helm);
        addCurvedHornPair(headGroup, boneMat.color.getHex(), 0.16, 0.22, 0.72, 0.34);
        addSinisterEyes(headGroup, arch.accent, goldMat.color.getHex(), 0.0, 0.28, 0.1, 0.058, 0.36);
        addJaggedMaw(headGroup, -0.14, 0.26, 0.14, ironMat, 5);
        body.add(headGroup);

        const sword = buildBeveledBlade(1.56, 0.18, accentMat, ironMat);
        sword.position.set(0.14, -0.42, 0.38);
        sword.rotation.x = 0.95;
        rightArm.add(sword);
        break;
      }

      case 'reaper': {
        locomotion = 'hover';
        floatHeight = 0.34;
        const cloak = new THREE.Mesh(getSculptedRobeGeo('reaper', 1.62, 0.22, 0.58), mainMat);
        cloak.castShadow = true;
        body.add(cloak);
        addRibcage(body, boneMat, 1.26, 0.16, 0.24, 4);
        headGroup = new THREE.Group();
        headGroup.position.set(0, 1.56, 0.02);
        const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.32, 22, 18), darkMat);
        headGroup.add(cowl);
        const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 22, 18), boneMat);
        skull.scale.set(0.84, 1.1, 0.9);
        skull.position.set(0, -0.02, 0.14);
        headGroup.add(skull);
        addJaggedMaw(headGroup, -0.16, 0.3, 0.14, boneMat, 5);
        addSinisterEyes(headGroup, arch.accent, 0x0a060c, 0.0, 0.31, 0.09, 0.058, 0.38);
        body.add(headGroup);
        cape = addTatteredCape(body, darkMat, 1.52, -0.26, 0.98, 1.44);

        leftArm = addArticulatedArm(body, -1, 1.32, 0.32, darkMat, boneMat, 0.54, 0.45);
        rightArm = addArticulatedArm(body, 1, 1.32, 0.32, darkMat, boneMat, 0.54, 0.58);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.12, 12), ironMat);
        pole.position.set(0.14, -0.34, 0.24);
        pole.rotation.z = -0.2;
        rightArm.add(pole);
        const blade = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.058, 10, 28, Math.PI * 0.9), bloodMat);
        blade.position.set(-0.14, 0.58, 0.24);
        blade.rotation.z = Math.PI * 0.35;
        blade.scale.set(1.14, 0.86, 0.35);
        rightArm.add(blade);
        break;
      }

      case 'seraph': {
        locomotion = 'hover';
        floatHeight = 0.86;
        const skirt = new THREE.Mesh(getSculptedRobeGeo('seraph', 1.24, 0.24, 0.54), mainMat);
        skirt.castShadow = true;
        body.add(skirt);
        const chest = new THREE.Mesh(getSculptedTorsoGeo('seraph', 0.88, 0.52), ironMat);
        chest.position.y = 0.92;
        body.add(chest);
        const heart = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), bloodMat);
        heart.position.set(0, 1.24, 0.26);
        body.add(heart);
        headGroup = new THREE.Group();
        headGroup.position.set(0, 1.56, 0);
        const mask = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 20), boneMat);
        mask.scale.set(0.86, 1.12, 0.94);
        headGroup.add(mask);
        addIronCrown(headGroup, ironMat, 0.26, -0.02, 0.28, 7, 0.24);
        addSinisterEyes(headGroup, bloodMat.color.getHex(), 0x160508, 0.02, 0.24, 0.09, 0.058, 0.34);
        body.add(headGroup);
        const wings = buildFeatheredWingPair(0x140d1f, 0xcc2244, 1.32, 1.22, -0.2);
        body.add(wings.group);
        leftWing = wings.left;
        rightWing = wings.right;
        cape = addTatteredCape(body, darkMat, 1.32, -0.24, 0.9, 1.3);
        break;
      }

      case 'beholder': {
        locomotion = 'hover';
        floatHeight = 0.94;
        const orbGeo = cachedGeo('hi_beh_orb', () => displaceOrganic(new THREE.SphereGeometry(0.62, 32, 26), 0.058, 4.4, 5));
        const orb = new THREE.Mesh(orbGeo, mainMat);
        orb.position.y = 0.68;
        orb.castShadow = true;
        body.add(orb);
        const eyeTex = getBeholderIrisTexture(arch.accent);
        const irisMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.33, 28, 22),
          pbrMat(0xffffff, { map: eyeTex, roughness: 0.05, clearcoat: 1.0, emissive: arch.accent, emissiveIntensity: 0.32 })
        );
        irisMesh.position.set(0, 0.72, 0.44);
        irisMesh.rotation.y = -Math.PI / 2;
        body.add(irisMesh);
        addJaggedMaw(body, 0.28, 0.56, 0.34, boneMat, 7);
        addIronCrown(body, ironMat, 1.3, 0, 0.32, 6, 0.22);
        tentacles = [];
        for (let t = 0; t < 6; t++) {
          const a = (t * Math.PI * 2) / 6;
          const stalkGrp = new THREE.Group();
          stalkGrp.position.set(Math.cos(a) * 0.4, 0.98, Math.sin(a) * 0.4);
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(Math.cos(a) * 0.28, 0.28, Math.sin(a) * 0.28),
            new THREE.Vector3(Math.cos(a) * 0.14, 0.56, Math.sin(a) * 0.14),
          ]);
          const stalk = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.048, 10, false), darkMat);
          const tipEye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), accentMat);
          tipEye.position.set(Math.cos(a) * 0.14, 0.56, Math.sin(a) * 0.14);
          stalkGrp.add(stalk, tipEye);
          body.add(stalkGrp);
          tentacles.push(stalkGrp);
        }
        break;
      }

      case 'drake': {
        locomotion = 'hover';
        floatHeight = 0.96;
        const torso = new THREE.Mesh(new THREE.SphereGeometry(0.42, 26, 20), mainMat);
        torso.scale.set(0.84, 0.78, 1.62);
        torso.position.y = 0.64;
        torso.castShadow = true;
        body.add(torso);
        // Dorsal spine crest
        for (let s = 0; s < 4; s++) {
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 6), boneMat);
          sp.position.set(0, 0.98 - s * 0.04, 0.28 - s * 0.28);
          sp.rotation.x = -0.45;
          body.add(sp);
        }
        const neckCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.72, 0.44),
          new THREE.Vector3(0, 0.96, 0.68),
          new THREE.Vector3(0, 0.9, 0.9),
        ]);
        body.add(new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 14, 0.2, 12, false), mainMat));
        // Glowing ember throat sac
        const sac = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), accentMat);
        sac.position.set(0, 0.78, 0.78);
        body.add(sac);
        headGroup = new THREE.Group();
        headGroup.position.set(0, 0.92, 0.96);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 18), mainMat);
        head.scale.set(0.92, 0.8, 1.48);
        headGroup.add(head);
        addJaggedMaw(headGroup, -0.14, 0.28, 0.16, boneMat, 6);
        addCurvedHornPair(headGroup, boneMat.color.getHex(), 0.14, 0.16, 0.78, 0.42);
        addSinisterEyes(headGroup, arch.accent, 0x1a0b08, 0.06, 0.14, 0.14, 0.062, 0.36);
        body.add(headGroup);

        tail = new THREE.Group();
        tail.position.set(0, 0.58, -0.58);
        const tailCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0.2, -0.22, -0.5),
          new THREE.Vector3(-0.08, 0.04, -0.9),
        ]);
        tail.add(new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 18, 0.085, 10, false), mainMat));
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 6), ironMat);
        tip.position.set(-0.08, 0.04, -0.96);
        tip.rotation.x = -Math.PI * 0.5;
        tail.add(tip);
        body.add(tail);

        const wings = buildDemonWingPair(0x200a08, arch.color, arch.accent, 1.48, 0.86, -0.04);
        body.add(wings.group);
        leftWing = wings.left;
        rightWing = wings.right;
        break;
      }

      default: {
        // Hulking iron-barred obsidian horror Golem with glowing furnace core & jagged shoulder monoliths
        locomotion = 'biped';
        leftLeg = addArticulatedLeg(body, -1, 0.72, 0.32, darkMat, mainMat, ironMat, 0.98);
        rightLeg = addArticulatedLeg(body, 1, 0.72, 0.32, darkMat, mainMat, ironMat, 0.98);
        const torsoGeo = cachedGeo('hi_golem_t', () => displaceOrganic(new THREE.SphereGeometry(0.68, 28, 22), 0.125, 3.4, 9));
        const torso = new THREE.Mesh(torsoGeo, mainMat);
        torso.scale.set(1.2, 1.06, 0.94);
        torso.position.y = 1.24;
        torso.castShadow = true;
        body.add(torso);
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), accentMat);
        core.position.set(0, 1.28, 0.54);
        body.add(core);
        addRibcage(body, ironMat, 1.5, 0.42, 0.3, 3);
        for (const dir of [-1, 1]) {
          const mono = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.68, 6), ironMat);
          mono.position.set(dir * 0.68, 1.88, -0.06);
          mono.rotation.z = dir * -0.45;
          body.add(mono);
        }
        headGroup = new THREE.Group();
        headGroup.position.set(0, 1.98, 0.1);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 22, 18), darkMat);
        head.scale.set(1.08, 0.9, 0.98);
        headGroup.add(head);
        addSinisterEyes(headGroup, arch.accent, 0x100e0e, 0.02, 0.32, 0.14, 0.078, 0.38);
        addJaggedMaw(headGroup, -0.14, 0.3, 0.18, ironMat, 5);
        body.add(headGroup);
        leftArm = addArticulatedArm(body, -1, 1.56, 0.76, darkMat, mainMat, 1.18, 0.46);
        rightArm = addArticulatedArm(body, 1, 1.56, 0.76, darkMat, mainMat, 1.18, 0.46);
        break;
      }
    }

    if (isElite) {
      const eliteRingGeo = new THREE.RingGeometry(0.72, 0.9, 40);
      eliteRingGeo.rotateX(-Math.PI / 2);
      const eliteRing = new THREE.Mesh(
        eliteRingGeo,
        new THREE.MeshBasicMaterial({ color: 0xffd966, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
      );
      eliteRing.position.y = 0.04;
      root.add(eliteRing);
    }
  }

  const baseScale = isBoss ? 1.52 : isElite ? 1.32 : Math.max(0.88, Math.min(1.42, arch.radius / 16));
  root.scale.setScalar(baseScale);

  return {
    root,
    body,
    locomotion,
    leftWing,
    rightWing,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head: headGroup,
    cape,
    tail,
    tentacles,
    gaitPhase: Math.random() * Math.PI * 2,
    floatHeight,
    baseScale,
    flashMaterials,
    hpColor: isBoss ? '#ffcb57' : isElite ? '#ffab40' : '#ff5252',
  };
}

// Sculpted organic trees with curved gnarled trunks, buttress roots, forked boughs & rich biome accents
export function createStylizedTree(variant: 'pine' | 'oak', foliageHex: string, trunkHex = 0x4b3220, accentHex = '#ffd978'): THREE.Group {
  const g = new THREE.Group();
  const trunkHexStr = `#${new THREE.Color(trunkHex).getHexString()}`;
  const lightHexStr = `#${new THREE.Color(lightenHex(foliageHex, 0.26)).getHexString()}`;
  const deepHexStr = `#${new THREE.Color(darkenHex(foliageHex, 0.68)).getHexString()}`;
  const barkB = getBarkBundle(trunkHexStr);
  const leafDeepB = getFoliageBundle(deepHexStr, foliageHex);
  const leafDarkB = getFoliageBundle(foliageHex, lightHexStr);
  const leafLightB = getFoliageBundle(lightHexStr, '#ffffff');
  const stB = getStoneBundle('#6a726d', '#3e613c');

  const trunkMat = pbrMat(0xffffff, { map: barkB.map, bumpMap: barkB.bumpMap, bumpScale: 0.095, roughness: 0.94, metalness: 0.0 });
  const leafDeep = pbrMat(0xffffff, { map: leafDeepB.map, bumpMap: leafDeepB.bumpMap, bumpScale: 0.065, roughness: 0.85, metalness: 0.0 });
  const leafDark = pbrMat(0xffffff, { map: leafDarkB.map, bumpMap: leafDarkB.bumpMap, bumpScale: 0.06, roughness: 0.79, metalness: 0.0 });
  const leafLight = pbrMat(0xffffff, { map: leafLightB.map, bumpMap: leafLightB.bumpMap, bumpScale: 0.055, roughness: 0.74, metalness: 0.0 });
  const pebbleMat = pbrMat(0xffffff, { map: stB.map, bumpMap: stB.bumpMap, bumpScale: 0.05, roughness: 0.92, metalness: 0.02 });
  const blossomMat = pbrMat(accentHex, { roughness: 0.35, emissive: accentHex, emissiveIntensity: 0.38 });

  // Slightly curved gnarled organic trunk (LatheGeometry with natural waist taper & subtle swell at base)
  const trunkGeo = cachedGeo(`hi_tree_trunk_${variant}`, () => {
    const pts =
      variant === 'pine'
        ? [
            new THREE.Vector2(0.62, 0),
            new THREE.Vector2(0.46, 0.45),
            new THREE.Vector2(0.36, 1.35),
            new THREE.Vector2(0.28, 2.8),
            new THREE.Vector2(0.18, 4.4),
            new THREE.Vector2(0.08, 6.2),
            new THREE.Vector2(0.02, 6.9),
          ]
        : [
            new THREE.Vector2(0.7, 0),
            new THREE.Vector2(0.5, 0.45),
            new THREE.Vector2(0.38, 1.25),
            new THREE.Vector2(0.34, 2.1),
            new THREE.Vector2(0.3, 2.95),
            new THREE.Vector2(0.2, 3.65),
          ];
    return displaceOrganic(new THREE.LatheGeometry(pts, 20), 0.045, 2.4, variant === 'pine' ? 11 : 17);
  });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // 6 twisting sculpted buttress roots splayed into the turf
  for (let r = 0; r < 6; r++) {
    const a = (r / 6) * Math.PI * 2 + (r % 2) * 0.16;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.24, 0.85, Math.sin(a) * 0.24),
      new THREE.Vector3(Math.cos(a) * 0.56, 0.34, Math.sin(a) * 0.56),
      new THREE.Vector3(Math.cos(a) * 0.96, -0.02, Math.sin(a) * 0.96),
    ]);
    const rootGeo = cachedGeo(`hi_tree_root_${r}`, () => new THREE.TubeGeometry(rootCurve, 12, 0.115 + (r % 2) * 0.025, 10, false));
    const rootM = new THREE.Mesh(rootGeo, trunkMat);
    rootM.castShadow = true;
    rootM.receiveShadow = true;
    g.add(rootM);
  }

  // Ground woodland dressing: mossy stones + tiny glowing mushrooms/ferns nestled between roots
  for (let i = 0; i < 3; i++) {
    const a = i * 2.15 + 0.5;
    const rad = 0.72 + (i % 2) * 0.24;
    const peb = new THREE.Mesh(cachedGeo('hi_tr_peb', () => displaceOrganic(new THREE.SphereGeometry(0.2, 12, 10), 0.04, 4.0, 2)), pebbleMat);
    peb.scale.set(1.2, 0.58, 0.95);
    peb.position.set(Math.cos(a) * rad, 0.08, Math.sin(a) * rad);
    peb.receiveShadow = true;
    g.add(peb);
  }
  for (let i = 0; i < 2; i++) {
    const a = i * 2.7 + 1.2;
    const stalk = new THREE.Mesh(cachedGeo('hi_tr_ms', () => new THREE.CylinderGeometry(0.025, 0.036, 0.16, 8)), pebbleMat);
    const cap = new THREE.Mesh(cachedGeo('hi_tr_mc', () => new THREE.SphereGeometry(0.09, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6)), blossomMat);
    stalk.position.set(Math.cos(a) * 0.66, 0.08, Math.sin(a) * 0.66);
    cap.position.set(Math.cos(a) * 0.66, 0.16, Math.sin(a) * 0.66);
    g.add(stalk, cap);
  }

  if (variant === 'pine') {
    // 5 scalloped multi-tiered conifer skirts with subtle alternating dark/mid/lit layering
    const tiers = [
      { y: 2.15, r: 2.38, h: 2.15, mat: leafDeep },
      { y: 3.35, r: 2.02, h: 2.05, mat: leafDark },
      { y: 4.5, r: 1.62, h: 1.9, mat: leafDark },
      { y: 5.55, r: 1.2, h: 1.72, mat: leafLight },
      { y: 6.48, r: 0.78, h: 1.48, mat: leafLight },
    ];
    tiers.forEach((t, i) => {
      const coneGeo = cachedGeo(`hi_pine_v2_${i}`, () => {
        const geo = new THREE.ConeGeometry(t.r, t.h, 28, 4);
        const pos = geo.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k < pos.count; k++) {
          const x = pos.getX(k);
          const y = pos.getY(k);
          const z = pos.getZ(k);
          const rDist = Math.hypot(x, z);
          if (rDist > 0.08) {
            const ang = Math.atan2(z, x);
            const scallop = Math.sin(ang * 7 + i * 1.3) * 0.16 + Math.cos(ang * 13 + i) * 0.06;
            const droop = -(rDist / t.r) * 0.22;
            const s = 1 + scallop * (rDist / t.r);
            pos.setXYZ(k, x * s, y + droop, z * s);
          }
        }
        geo.computeVertexNormals();
        return geo;
      });
      const cone = new THREE.Mesh(coneGeo, t.mat);
      cone.position.y = t.y;
      cone.rotation.y = i * 0.58;
      cone.castShadow = true;
      cone.receiveShadow = true;
      g.add(cone);
    });
    // Crown tip finial bough
    const spire = new THREE.Mesh(cachedGeo('hi_pine_spire', () => new THREE.ConeGeometry(0.32, 0.92, 14)), leafLight);
    spire.position.y = 7.25;
    spire.castShadow = true;
    g.add(spire);
  } else {
    // 3 real forked twisting oak boughs reaching into a lush 7-puff crown
    const boughTargets = [
      new THREE.Vector3(1.18, 3.15, 0.52),
      new THREE.Vector3(-1.08, 3.28, -0.48),
      new THREE.Vector3(-0.22, 3.72, 1.04),
    ];
    boughTargets.forEach((end, i) => {
      const mid = new THREE.Vector3(end.x * 0.52, 2.75 + i * 0.12, end.z * 0.52);
      const bGeo = cachedGeo(`hi_oak_bough_${i}`, () =>
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 2.25, 0), mid, end]), 12, 0.13, 10, false)
      );
      const bough = new THREE.Mesh(bGeo, trunkMat);
      bough.castShadow = true;
      g.add(bough);
    });

    const puffs = [
      { x: 0, y: 3.45, z: 0, r: 1.92, mat: leafDeep },
      { x: 1.24, y: 3.22, z: 0.58, r: 1.32, mat: leafDark },
      { x: -1.18, y: 3.32, z: -0.48, r: 1.4, mat: leafDark },
      { x: -0.26, y: 3.85, z: 1.12, r: 1.18, mat: leafDark },
      { x: 0.45, y: 4.1, z: -0.95, r: 1.14, mat: leafLight },
      { x: 0.08, y: 4.82, z: 0.14, r: 1.38, mat: leafLight },
      { x: -0.68, y: 4.32, z: 0.42, r: 1.02, mat: leafLight },
    ];
    puffs.forEach((p, i) => {
      const pGeo = cachedGeo(`hi_oak_v2_${i}`, () => displaceOrganic(new THREE.SphereGeometry(p.r, 26, 20), 0.2, 2.6, i + 4));
      const m = new THREE.Mesh(pGeo, p.mat);
      m.scale.set(1.08, 0.84, 1.04);
      m.position.set(p.x, p.y, p.z);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    });

    // Subtle glowing biome blossoms / lantern-buds hanging softly under the canopy
    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * Math.PI * 2 + 0.4;
      const bud = new THREE.Mesh(cachedGeo('hi_oak_bud', () => new THREE.SphereGeometry(0.11, 10, 8)), blossomMat);
      bud.position.set(Math.cos(a) * 1.48, 2.72 + (b % 2) * 0.24, Math.sin(a) * 1.38);
      g.add(bud);
    }
  }
  return g;
}

export function createLandmark3D(kind: 'shrine' | 'lantern' | 'crystal' | 'rock', accentHex: string): THREE.Group {
  const g = new THREE.Group();
  const stB = getStoneBundle('#747b75', '#3c6139');
  const darkStB = getStoneBundle('#4f5654', '#2e4c2e');
  const stoneMat = pbrMat(0xffffff, { map: stB.map, bumpMap: stB.bumpMap, bumpScale: 0.08, roughness: 0.88, metalness: 0.04 });
  const darkStoneMat = pbrMat(0xffffff, { map: darkStB.map, bumpMap: darkStB.bumpMap, bumpScale: 0.085, roughness: 0.92, metalness: 0.05 });
  const ironMat = pbrMat(0x282d32, { roughness: 0.32, metalness: 0.88, clearcoat: 0.28 });
  const goldMat = pbrMat(0xe8be58, { roughness: 0.18, metalness: 0.95, clearcoat: 0.48, emissive: 0x5c3c08, emissiveIntensity: 0.12 });
  const mossB = getFoliageBundle('#3d6e35', '#6aa148');
  const mossMat = pbrMat(0xffffff, { map: mossB.map, bumpMap: mossB.bumpMap, bumpScale: 0.06, roughness: 0.9, metalness: 0.0 });
  const glowMat = pbrMat(accentHex, {
    roughness: 0.06,
    metalness: 0.14,
    clearcoat: 1.0,
    emissive: accentHex,
    emissiveIntensity: 1.4,
    transparent: true,
    opacity: 0.94,
  });

  if (kind === 'shrine') {
    // 3-tier octagonal stepped dais with gold inlay rings
    const step1 = new THREE.Mesh(cachedGeo('hi_shr_s1_v2', () => new THREE.CylinderGeometry(1.62, 1.78, 0.22, 8)), darkStoneMat);
    step1.position.y = 0.11;
    step1.receiveShadow = true;
    const step1Trim = new THREE.Mesh(cachedGeo('hi_shr_t1', () => new THREE.TorusGeometry(1.63, 0.032, 8, 32)), goldMat);
    step1Trim.rotation.x = Math.PI / 2;
    step1Trim.position.y = 0.22;

    const step2 = new THREE.Mesh(cachedGeo('hi_shr_s2_v2', () => new THREE.CylinderGeometry(1.22, 1.38, 0.24, 8)), stoneMat);
    step2.position.y = 0.34;
    step2.castShadow = true;
    step2.receiveShadow = true;

    const step3 = new THREE.Mesh(cachedGeo('hi_shr_s3_v2', () => new THREE.CylinderGeometry(0.84, 0.98, 0.2, 8)), darkStoneMat);
    step3.position.y = 0.54;
    step3.castShadow = true;

    // 4 carved corner pedestal bollards holding miniature glowing flame braziers
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const px = Math.cos(a) * 1.32;
      const pz = Math.sin(a) * 1.32;
      const post = new THREE.Mesh(cachedGeo('hi_shr_post', () => new THREE.CylinderGeometry(0.11, 0.16, 0.72, 8)), stoneMat);
      post.position.set(px, 0.58, pz);
      post.castShadow = true;
      const bowl = new THREE.Mesh(cachedGeo('hi_shr_bowl', () => new THREE.CylinderGeometry(0.17, 0.09, 0.12, 12)), goldMat);
      bowl.position.set(px, 0.98, pz);
      const orb = new THREE.Mesh(cachedGeo('hi_shr_forb', () => new THREE.SphereGeometry(0.095, 14, 12)), glowMat);
      orb.position.set(px, 1.12, pz);
      g.add(post, bowl, orb);
    }

    // Fluted sculpted Lathe obelisk pedestal with waist ring & flared capital
    const obeliskGeo = cachedGeo('hi_shr_obel_v2', () => {
      const pts = [
        new THREE.Vector2(0.56, 0),
        new THREE.Vector2(0.52, 0.18),
        new THREE.Vector2(0.36, 0.34),
        new THREE.Vector2(0.28, 0.95),
        new THREE.Vector2(0.35, 1.28),
        new THREE.Vector2(0.42, 1.56),
        new THREE.Vector2(0.58, 1.72),
        new THREE.Vector2(0.44, 1.84),
        new THREE.Vector2(0.0, 1.86),
      ];
      return new THREE.LatheGeometry(pts, 16);
    });
    const pillar = new THREE.Mesh(obeliskGeo, stoneMat);
    pillar.position.y = 0.64;
    pillar.castShadow = true;
    pillar.receiveShadow = true;

    const waistBand = new THREE.Mesh(cachedGeo('hi_shr_wb', () => new THREE.TorusGeometry(0.32, 0.036, 10, 28)), goldMat);
    waistBand.rotation.x = Math.PI / 2;
    waistBand.position.y = 1.62;
    const runeCollar = new THREE.Mesh(cachedGeo('hi_shr_rc', () => new THREE.TorusGeometry(0.44, 0.028, 10, 32)), glowMat);
    runeCollar.rotation.x = Math.PI / 2;
    runeCollar.position.y = 2.18;
    const capRing = new THREE.Mesh(cachedGeo('hi_shr_cap_v2', () => new THREE.TorusGeometry(0.56, 0.048, 12, 32)), goldMat);
    capRing.rotation.x = Math.PI / 2;
    capRing.position.y = 2.42;

    // Floating faceted diamond crystal with golden equatorial bezel
    const gemGrp = new THREE.Group();
    gemGrp.position.y = 3.25;
    const gem = new THREE.Mesh(cachedGeo('hi_shr_gem_v2', () => new THREE.OctahedronGeometry(0.46, 0)), glowMat);
    gem.scale.set(0.84, 1.42, 0.84);
    const gemCore = new THREE.Mesh(
      cachedGeo('hi_shr_gcore', () => new THREE.OctahedronGeometry(0.22, 0)),
      pbrMat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1.8, roughness: 0.05 })
    );
    gemCore.scale.set(0.8, 1.35, 0.8);
    const bezel = new THREE.Mesh(cachedGeo('hi_shr_bez', () => new THREE.TorusGeometry(0.42, 0.026, 8, 24)), goldMat);
    bezel.rotation.x = Math.PI / 2;
    gemGrp.add(gem, gemCore, bezel);

    // Dual counter-rotating ornate astrolabe gold rings with cardinal jewel studs
    const ringA = new THREE.Group();
    ringA.position.y = 3.25;
    const torusA = new THREE.Mesh(cachedGeo('hi_shr_ora', () => new THREE.TorusGeometry(0.76, 0.032, 10, 40)), goldMat);
    ringA.rotation.x = Math.PI * 0.36;
    ringA.add(torusA);
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * Math.PI * 2;
      const stud = new THREE.Mesh(cachedGeo('hi_shr_stud', () => new THREE.SphereGeometry(0.06, 10, 8)), glowMat);
      stud.position.set(Math.cos(a) * 0.76, Math.sin(a) * 0.76, 0);
      ringA.add(stud);
    }

    const ringB = new THREE.Group();
    ringB.position.y = 3.25;
    const torusB = new THREE.Mesh(cachedGeo('hi_shr_orb_v2', () => new THREE.TorusGeometry(0.96, 0.022, 10, 44)), goldMat);
    ringB.rotation.y = Math.PI * 0.25;
    ringB.rotation.x = -Math.PI * 0.28;
    ringB.add(torusB);

    // Intricate glowing arcane rune floor decal + soft vertical shimmer shaft
    const runeGeo = cachedGeo('hi_shr_rune_v2', () => {
      const pl = new THREE.PlaneGeometry(4.4, 4.4);
      pl.rotateX(-Math.PI / 2);
      return pl;
    });
    const rune = new THREE.Mesh(
      runeGeo,
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture(),
        color: accentHex,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    rune.position.y = 0.05;

    const beam = new THREE.Mesh(
      cachedGeo('hi_shr_beam', () => new THREE.CylinderGeometry(0.18, 0.54, 4.8, 20, 1, true)),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    beam.position.y = 2.6;

    g.add(step1, step1Trim, step2, step3, pillar, waistBand, runeCollar, capRing, gemGrp, ringA, ringB, rune, beam);
    g.userData.spinGem = gemGrp;
    g.userData.spinRingA = ringA;
    g.userData.spinRingB = ringB;
    g.userData.spinRune = rune;
  } else if (kind === 'lantern') {
    const plinth = new THREE.Mesh(cachedGeo('hi_lan_p_v2', () => new THREE.CylinderGeometry(0.26, 0.4, 0.44, 8)), stoneMat);
    plinth.position.y = 0.22;
    plinth.castShadow = true;
    const collar = new THREE.Mesh(cachedGeo('hi_lan_col', () => new THREE.TorusGeometry(0.24, 0.04, 8, 20)), ironMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.44;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.4, 0),
      new THREE.Vector3(0, 2.38, 0),
      new THREE.Vector3(0.22, 2.94, 0),
      new THREE.Vector3(0.68, 2.86, 0),
      new THREE.Vector3(0.76, 2.68, 0),
    ]);
    const pole = new THREE.Mesh(cachedGeo('hi_lan_arch_v2', () => new THREE.TubeGeometry(curve, 26, 0.068, 12, false)), ironMat);
    pole.castShadow = true;

    // Ornate wrought-iron scroll bracket beneath arm
    const scrollCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, 2.1, 0),
      new THREE.Vector3(0.32, 2.32, 0),
      new THREE.Vector3(0.4, 2.66, 0),
      new THREE.Vector3(0.26, 2.74, 0),
    ]);
    const scroll = new THREE.Mesh(cachedGeo('hi_lan_scr', () => new THREE.TubeGeometry(scrollCurve, 16, 0.032, 8, false)), goldMat);

    // 6-sided pagoda lantern cage (roof, spire, ribs, bottom finial)
    const lx = 0.76;
    const roof = new THREE.Mesh(cachedGeo('hi_lan_roof_v2', () => new THREE.ConeGeometry(0.34, 0.26, 6)), ironMat);
    roof.position.set(lx, 2.52, 0);
    const roofRim = new THREE.Mesh(cachedGeo('hi_lan_rrim', () => new THREE.TorusGeometry(0.26, 0.025, 8, 18)), goldMat);
    roofRim.rotation.x = Math.PI / 2;
    roofRim.position.set(lx, 2.4, 0);
    const spire = new THREE.Mesh(cachedGeo('hi_lan_sp', () => new THREE.ConeGeometry(0.055, 0.16, 8)), goldMat);
    spire.position.set(lx, 2.68, 0);
    const botCup = new THREE.Mesh(cachedGeo('hi_lan_bc', () => new THREE.CylinderGeometry(0.2, 0.08, 0.14, 6)), ironMat);
    botCup.position.set(lx, 1.98, 0);
    for (let r = 0; r < 6; r++) {
      const a = (r / 6) * Math.PI * 2;
      const rib = new THREE.Mesh(cachedGeo('hi_lan_rib', () => new THREE.CylinderGeometry(0.015, 0.015, 0.42, 6)), ironMat);
      rib.position.set(lx + Math.cos(a) * 0.21, 2.2, Math.sin(a) * 0.21);
      g.add(rib);
    }

    // Double-layered warm amber flame core + outer glowing glass
    const coreFlame = new THREE.Mesh(
      cachedGeo('hi_lan_core', () => new THREE.SphereGeometry(0.11, 14, 12)),
      pbrMat(0xfff8d6, { emissive: 0xffc84a, emissiveIntensity: 2.2, roughness: 0.05 })
    );
    coreFlame.position.set(lx, 2.21, 0);
    const glass = new THREE.Mesh(
      cachedGeo('hi_lan_glass', () => new THREE.CylinderGeometry(0.19, 0.17, 0.36, 6)),
      pbrMat(0xffd07a, { emissive: 0xff9224, emissiveIntensity: 0.9, transparent: true, opacity: 0.42, roughness: 0.1 })
    );
    glass.position.set(lx, 2.21, 0);

    // Subtle warm light pool on the turf below the lantern
    const poolGeo = cachedGeo('hi_lan_pool', () => {
      const c = new THREE.CircleGeometry(1.15, 24);
      c.rotateX(-Math.PI / 2);
      return c;
    });
    const pool = new THREE.Mesh(
      poolGeo,
      new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    pool.position.set(lx, 0.04, 0);

    g.add(plinth, collar, pole, scroll, roof, roofRim, spire, botCup, coreFlame, glass, pool);
  } else if (kind === 'crystal') {
    // Craggy mossy base mound + rubble wedges
    const baseGeo = cachedGeo('hi_cry_base_v2', () => displaceOrganic(new THREE.SphereGeometry(0.76, 26, 18), 0.16, 3.6, 2));
    const base = new THREE.Mesh(baseGeo, darkStoneMat);
    base.scale.set(1.26, 0.46, 1.15);
    base.position.y = 0.16;
    base.receiveShadow = true;
    g.add(base);
    const mossCap = new THREE.Mesh(cachedGeo('hi_cry_moss', () => displaceOrganic(new THREE.SphereGeometry(0.56, 18, 12), 0.09, 4.2, 5)), mossMat);
    mossCap.scale.set(1.2, 0.25, 1.1);
    mossCap.position.set(0.08, 0.36, -0.05);
    g.add(mossCap);

    // Custom sharp-pointed hexagonal quartz crystal spire geometry
    const makeCrystalGeo = (h: number, r: number) => {
      const pts = [
        new THREE.Vector2(0.0, 0),
        new THREE.Vector2(r * 0.85, 0),
        new THREE.Vector2(r * 1.06, h * 0.28),
        new THREE.Vector2(r * 0.92, h * 0.72),
        new THREE.Vector2(0.0, h),
      ];
      return new THREE.LatheGeometry(pts, 6);
    };
    const deepGlowMat = pbrMat(darkenHex(accentHex, 0.65), {
      roughness: 0.08,
      metalness: 0.2,
      clearcoat: 1.0,
      emissive: accentHex,
      emissiveIntensity: 0.95,
      transparent: true,
      opacity: 0.92,
    });

    const shards = [
      { h: 2.25, r: 0.28, x: 0, z: 0, rx: 0.04, rz: -0.05, mat: glowMat },
      { h: 1.62, r: 0.23, x: 0.34, z: 0.18, rx: 0.24, rz: -0.34, mat: deepGlowMat },
      { h: 1.48, r: 0.21, x: -0.32, z: 0.22, rx: 0.26, rz: 0.36, mat: glowMat },
      { h: 1.38, r: 0.2, x: 0.16, z: -0.34, rx: -0.38, rz: -0.18, mat: deepGlowMat },
      { h: 1.12, r: 0.17, x: -0.28, z: -0.28, rx: -0.34, rz: 0.32, mat: glowMat },
      { h: 0.86, r: 0.14, x: 0.48, z: -0.14, rx: -0.18, rz: -0.58, mat: glowMat },
      { h: 0.76, r: 0.13, x: -0.46, z: 0.04, rx: 0.12, rz: 0.62, mat: deepGlowMat },
    ];
    shards.forEach((sh, i) => {
      const m = new THREE.Mesh(cachedGeo(`hi_cry_sh_v2_${i}`, () => makeCrystalGeo(sh.h, sh.r)), sh.mat);
      m.position.set(sh.x, 0.12, sh.z);
      m.rotation.set(sh.rx, i * 0.7, sh.rz);
      m.castShadow = true;
      g.add(m);
    });

    // Soft glowing rune pool beneath cluster
    const aura = new THREE.Mesh(
      cachedGeo('hi_cry_aura', () => {
        const p = new THREE.PlaneGeometry(2.6, 2.6);
        p.rotateX(-Math.PI / 2);
        return p;
      }),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture(),
        color: accentHex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    aura.position.y = 0.05;
    g.add(aura);
  } else {
    // Layered multi-boulder sculpted formation with velvety moss caps, grass tufts & tiny fungi
    const mainGeo = cachedGeo('hi_rock_a_v2', () => displaceOrganic(new THREE.SphereGeometry(1.04, 28, 22), 0.24, 2.7, 4));
    const main = new THREE.Mesh(mainGeo, stoneMat);
    main.scale.set(1.36, 0.72, 1.14);
    main.position.y = 0.36;
    main.castShadow = true;
    main.receiveShadow = true;

    const ridgeGeo = cachedGeo('hi_rock_r_v2', () => displaceOrganic(new THREE.SphereGeometry(0.68, 24, 18), 0.18, 3.1, 9));
    const ridge = new THREE.Mesh(ridgeGeo, darkStoneMat);
    ridge.scale.set(0.92, 1.18, 0.88);
    ridge.position.set(-0.46, 0.56, -0.26);
    ridge.rotation.z = 0.26;
    ridge.castShadow = true;
    ridge.receiveShadow = true;

    const subGeo = cachedGeo('hi_rock_b_v2', () => displaceOrganic(new THREE.SphereGeometry(0.54, 22, 16), 0.14, 3.5, 7));
    const sub = new THREE.Mesh(subGeo, stoneMat);
    sub.scale.set(1.16, 0.64, 1.02);
    sub.position.set(0.96, 0.22, 0.46);
    sub.castShadow = true;
    sub.receiveShadow = true;

    const pebble = new THREE.Mesh(cachedGeo('hi_rock_c_v2', () => displaceOrganic(new THREE.SphereGeometry(0.28, 14, 12), 0.07, 4.0, 12)), darkStoneMat);
    pebble.scale.set(1.2, 0.6, 0.9);
    pebble.position.set(0.58, 0.12, -0.78);

    // Sculpted emerald moss caps draped across upper stone shoulders
    const mossA = new THREE.Mesh(cachedGeo('hi_rk_moss_a', () => displaceOrganic(new THREE.SphereGeometry(0.72, 18, 12), 0.08, 3.6, 3)), mossMat);
    mossA.scale.set(1.22, 0.22, 0.96);
    mossA.position.set(0.18, 0.82, 0.08);
    mossA.rotation.set(0.08, 0.3, -0.14);

    const mossB = new THREE.Mesh(cachedGeo('hi_rk_moss_b', () => displaceOrganic(new THREE.SphereGeometry(0.46, 16, 12), 0.06, 4.0, 8)), mossMat);
    mossB.scale.set(0.92, 0.26, 0.84);
    mossB.position.set(-0.46, 1.14, -0.22);
    mossB.rotation.z = 0.22;

    // Tiny grass blade tufts tucked along stone base
    for (let t = 0; t < 4; t++) {
      const a = t * 1.6 + 0.3;
      const blade = new THREE.Mesh(cachedGeo('hi_rk_grs', () => new THREE.ConeGeometry(0.08, 0.42, 6)), mossMat);
      blade.position.set(Math.cos(a) * 1.1, 0.18, Math.sin(a) * 0.92);
      blade.rotation.z = Math.cos(a) * -0.24;
      blade.rotation.x = Math.sin(a) * 0.24;
      g.add(blade);
    }

    // Subtle glowing crevice mushroom pair
    for (let m = 0; m < 2; m++) {
      const mx = 0.62 + m * 0.16;
      const mz = 0.64 - m * 0.1;
      const st = new THREE.Mesh(cachedGeo('hi_rk_mst', () => new THREE.CylinderGeometry(0.025, 0.036, 0.18, 8)), stoneMat);
      const cp = new THREE.Mesh(
        cachedGeo('hi_rk_mcp', () => new THREE.SphereGeometry(0.095 - m * 0.02, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)),
        pbrMat(accentHex, { emissive: accentHex, emissiveIntensity: 0.55, roughness: 0.35 })
      );
      st.position.set(mx, 0.09, mz);
      cp.position.set(mx, 0.18, mz);
      g.add(st, cp);
    }

    g.add(main, ridge, sub, pebble, mossA, mossB);
  }
  return g;
}

export function createPickup3D(
  kind: 'xp' | 'gold' | 'berry' | 'magnet' | 'chest' | 'crystal' | 'stone' | 'gem' | 'gear',
  color: string
): THREE.Group {
  const g = new THREE.Group();
  const goldMat = pbrMat(0xf5c852, { roughness: 0.16, metalness: 0.94, clearcoat: 0.48, emissive: 0x8a5808, emissiveIntensity: 0.25 });

  if (kind === 'xp') {
    const mat = pbrMat(color, { roughness: 0.08, metalness: 0.2, clearcoat: 1.0, emissive: color, emissiveIntensity: 1.15 });
    const crystal = new THREE.Mesh(cachedGeo('hi_pk_xp', () => new THREE.OctahedronGeometry(0.24, 0)), mat);
    crystal.scale.set(0.8, 1.48, 0.8);
    const halo = new THREE.Mesh(cachedGeo('hi_pk_xp_r', () => new THREE.TorusGeometry(0.32, 0.022, 10, 28)), goldMat);
    halo.rotation.x = Math.PI * 0.4;
    g.add(crystal, halo);
  } else if (kind === 'gold') {
    const faceMat = pbrMat(0xffffff, { map: getCoinTexture(), roughness: 0.16, metalness: 0.92, clearcoat: 0.48 });
    const coin = new THREE.Mesh(cachedGeo('hi_pk_gold', () => new THREE.CylinderGeometry(0.23, 0.23, 0.075, 28)), [goldMat, faceMat, faceMat]);
    coin.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(cachedGeo('hi_pk_gold_r', () => new THREE.TorusGeometry(0.23, 0.022, 10, 28)), goldMat);
    g.add(coin, rim);
  } else if (kind === 'berry') {
    const berryMat = pbrMat(0xff4769, { roughness: 0.1, clearcoat: 1.0, emissive: 0xc91e3e, emissiveIntensity: 0.65 });
    const orb = new THREE.Mesh(cachedGeo('hi_pk_berry', () => new THREE.SphereGeometry(0.25, 24, 18)), berryMat);
    const leafMat = pbrMat(0x4ade80, { roughness: 0.4, clearcoat: 0.35 });
    for (const dir of [-1, 1]) {
      const leaf = new THREE.Mesh(cachedGeo('hi_pk_leaf', () => new THREE.SphereGeometry(0.11, 16, 12)), leafMat);
      leaf.scale.set(1.5, 0.36, 0.72);
      leaf.position.set(dir * 0.1, 0.24, 0);
      leaf.rotation.z = dir * -0.45;
      g.add(leaf);
    }
    const stem = new THREE.Mesh(cachedGeo('hi_pk_stem', () => new THREE.CylinderGeometry(0.02, 0.025, 0.14, 10)), goldMat);
    stem.position.y = 0.28;
    g.add(orb, stem);
  } else if (kind === 'magnet') {
    const steel = pbrMat(0xcbd5e1, { roughness: 0.2, metalness: 0.92, clearcoat: 0.45 });
    const arc = new THREE.Mesh(cachedGeo('hi_pk_mag', () => new THREE.TorusGeometry(0.24, 0.068, 16, 32, Math.PI)), steel);
    const tipR = new THREE.Mesh(cachedGeo('hi_pk_mtip', () => new THREE.CylinderGeometry(0.072, 0.072, 0.14, 16)), pbrMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 0.6 }));
    tipR.position.set(0.24, -0.06, 0);
    const tipB = new THREE.Mesh(cachedGeo('hi_pk_mtip', () => new THREE.CylinderGeometry(0.072, 0.072, 0.14, 16)), pbrMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 0.75 }));
    tipB.position.set(-0.24, -0.06, 0);
    const spark = new THREE.Mesh(cachedGeo('hi_pk_mspark', () => new THREE.SphereGeometry(0.065, 14, 12)), pbrMat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 1.9 }));
    spark.position.set(0, -0.06, 0);
    g.add(arc, tipR, tipB, spark);
  } else if (kind === 'crystal') {
    const cMat = pbrMat(color, {
      roughness: 0.06,
      metalness: 0.35,
      clearcoat: 1.0,
      emissive: color,
      emissiveIntensity: 1.45,
      iridescence: 0.7,
    });
    const spire = new THREE.Mesh(cachedGeo('hi_pk_cry', () => new THREE.OctahedronGeometry(0.32, 0)), cMat);
    spire.scale.set(0.68, 1.55, 0.68);
    const subA = new THREE.Mesh(cachedGeo('hi_pk_cry_s', () => new THREE.OctahedronGeometry(0.16, 0)), cMat);
    subA.position.set(0.2, -0.14, 0.06);
    subA.rotation.z = -0.5;
    subA.scale.set(0.7, 1.4, 0.7);
    const subB = new THREE.Mesh(cachedGeo('hi_pk_cry_s', () => new THREE.OctahedronGeometry(0.16, 0)), cMat);
    subB.position.set(-0.18, -0.16, -0.08);
    subB.rotation.z = 0.55;
    subB.scale.set(0.65, 1.25, 0.65);
    const ring = new THREE.Mesh(
      cachedGeo('hi_pk_cry_r', () => new THREE.TorusGeometry(0.42, 0.02, 10, 32)),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.72 })
    );
    ring.rotation.x = Math.PI * 0.42;
    g.add(spire, subA, subB, ring);
  } else if (kind === 'stone') {
    const stB = getStoneBundle();
    const rockMat = pbrMat(0x283330, { map: stB.map, bumpMap: stB.bumpMap, bumpScale: 0.06, roughness: 0.62, metalness: 0.18 });
    const runeMat = pbrMat(color, { roughness: 0.1, emissive: color, emissiveIntensity: 1.55, clearcoat: 0.9 });
    const core = new THREE.Mesh(cachedGeo('hi_pk_st_c', () => new THREE.DodecahedronGeometry(0.32, 0)), rockMat);
    core.scale.set(0.95, 1.18, 0.85);
    const collar = new THREE.Mesh(cachedGeo('hi_pk_st_r', () => new THREE.TorusGeometry(0.36, 0.032, 10, 6)), runeMat);
    collar.rotation.x = Math.PI / 2;
    const eye = new THREE.Mesh(cachedGeo('hi_pk_st_e', () => new THREE.OctahedronGeometry(0.14, 0)), runeMat);
    eye.position.set(0, 0.04, 0.25);
    eye.scale.set(0.75, 1.25, 0.55);
    const beam = new THREE.Mesh(
      cachedGeo('hi_pk_st_b', () => new THREE.CylinderGeometry(0.06, 0.2, 3.2, 14, 1, true)),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    beam.position.y = 1.4;
    g.add(core, collar, eye, beam);
  } else if (kind === 'gem') {
    const gemMat = pbrMat(color, {
      roughness: 0.04,
      metalness: 0.3,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      emissive: color,
      emissiveIntensity: 1.4,
      iridescence: 0.85,
    });
    // Crown + pavilion faceted cut gem inside forged gold bezel
    const crown = new THREE.Mesh(cachedGeo('hi_pk_gm_cr', () => new THREE.CylinderGeometry(0.18, 0.36, 0.2, 8)), gemMat);
    crown.position.y = 0.12;
    const pav = new THREE.Mesh(cachedGeo('hi_pk_gm_pv', () => new THREE.ConeGeometry(0.36, 0.42, 8)), gemMat);
    pav.rotation.x = Math.PI;
    pav.position.y = -0.19;
    const bezel = new THREE.Mesh(cachedGeo('hi_pk_gm_bz', () => new THREE.TorusGeometry(0.38, 0.036, 12, 24)), goldMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.y = 0.02;
    const orbit = new THREE.Mesh(
      cachedGeo('hi_pk_gm_ob', () => new THREE.TorusGeometry(0.54, 0.018, 8, 32)),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 })
    );
    orbit.rotation.set(Math.PI * 0.35, 0.4, 0);
    const beam = new THREE.Mesh(
      cachedGeo('hi_pk_gm_bm', () => new THREE.CylinderGeometry(0.08, 0.28, 5.2, 16, 1, true)),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    beam.position.y = 2.4;
    g.add(crown, pav, bezel, orbit, beam);
  } else if (kind === 'gear') {
    const relicMat = pbrMat(color, {
      roughness: 0.12,
      metalness: 0.72,
      clearcoat: 1.0,
      emissive: color,
      emissiveIntensity: 1.15,
    });
    const blade = new THREE.Mesh(cachedGeo('hi_pk_gr_bl', () => new THREE.OctahedronGeometry(0.38, 0)), relicMat);
    blade.scale.set(0.62, 1.38, 0.35);
    blade.position.y = 0.92;
    const ring = new THREE.Mesh(cachedGeo('hi_pk_gr_rg', () => new THREE.TorusGeometry(0.52, 0.038, 12, 32)), goldMat);
    ring.position.y = 0.92;
    ring.rotation.x = Math.PI * 0.12;
    const beamInner = new THREE.Mesh(
      cachedGeo('hi_pk_gr_bi', () => new THREE.CylinderGeometry(0.11, 0.28, 7.6, 18, 1, true)),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    beamInner.position.y = 3.8;
    const beamOuter = new THREE.Mesh(
      cachedGeo('hi_pk_gr_bo', () => new THREE.CylinderGeometry(0.24, 0.62, 7.6, 18, 1, true)),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    beamOuter.position.y = 3.8;
    const runeGeo = cachedGeo('hi_pk_gr_dn', () => {
      const p = new THREE.RingGeometry(0.55, 0.9, 32);
      p.rotateX(-Math.PI / 2);
      return p;
    });
    const rune = new THREE.Mesh(
      runeGeo,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    rune.position.y = 0.05;
    g.userData.spinRune = rune;
    g.userData.spinCore = blade;
    g.userData.spinRing = ring;
    g.add(blade, ring, beamInner, beamOuter, rune);
  } else {
    // Ornate riveted treasure chest with wood-grain bump map, hinges, glowing treasure seam, spilled coins & rune pedestal
    const woodB = getWoodBundle('#6d3b1c');
    const wood = pbrMat(0xffffff, { map: woodB.map, bumpMap: woodB.bumpMap, bumpScale: 0.055, roughness: 0.56, metalness: 0.08 });
    const ruby = pbrMat(0xff4769, { roughness: 0.06, clearcoat: 1.0, emissive: 0xff2450, emissiveIntensity: 1.65 });
    const emerald = pbrMat(0x4ade80, { roughness: 0.08, clearcoat: 1.0, emissive: 0x18c460, emissiveIntensity: 1.15 });
    const seamGlow = pbrMat(0xffe885, { emissive: 0xffb830, emissiveIntensity: 1.75, roughness: 0.1 });

    // Grounded gold base plinth molding
    const plinth = new THREE.Mesh(cachedGeo('hi_ch_plinth', () => new THREE.BoxGeometry(1.16, 0.09, 0.82)), goldMat);
    plinth.position.y = 0.045;
    plinth.castShadow = true;

    const box = new THREE.Mesh(cachedGeo('hi_ch_box_v2', () => new THREE.BoxGeometry(1.08, 0.54, 0.74)), wood);
    box.position.y = 0.34;
    box.castShadow = true;
    box.receiveShadow = true;

    // Glowing gold light peeking from inside chest seam!
    const seam = new THREE.Mesh(cachedGeo('hi_ch_seam', () => new THREE.BoxGeometry(1.04, 0.045, 0.71)), seamGlow);
    seam.position.y = 0.61;

    const lid = new THREE.Mesh(cachedGeo('hi_ch_lid_v2', () => new THREE.CylinderGeometry(0.37, 0.37, 1.1, 28, 1, false, 0, Math.PI)), wood);
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 0.62;
    lid.castShadow = true;
    g.add(plinth, box, seam, lid);

    // 3 arched forged-gold ribs + individual brass rivet studs
    for (const bx of [-0.44, 0, 0.44]) {
      const bandBox = new THREE.Mesh(cachedGeo('hi_band_b_v2', () => new THREE.BoxGeometry(0.115, 0.58, 0.78)), goldMat);
      bandBox.position.set(bx, 0.34, 0);
      const bandLid = new THREE.Mesh(cachedGeo('hi_band_l_v2', () => new THREE.TorusGeometry(0.38, 0.046, 10, 28, Math.PI)), goldMat);
      bandLid.rotation.y = Math.PI / 2;
      bandLid.position.set(bx, 0.62, 0);
      g.add(bandBox, bandLid);

      // Front & rear brass rivets along the ribs
      for (const zDir of [-1, 1]) {
        for (const ry of [0.22, 0.48]) {
          const rivet = new THREE.Mesh(cachedGeo('hi_ch_riv', () => new THREE.SphereGeometry(0.028, 8, 6)), goldMat);
          rivet.position.set(bx, ry, zDir * 0.4);
          g.add(rivet);
        }
      }
      // Arch top rivets
      for (const ra of [0.45, Math.PI * 0.5, Math.PI - 0.45]) {
        const rivet = new THREE.Mesh(cachedGeo('hi_ch_riv', () => new THREE.SphereGeometry(0.026, 8, 6)), goldMat);
        rivet.position.set(bx, 0.62 + Math.sin(ra) * 0.415, Math.cos(ra) * 0.415);
        g.add(rivet);
      }
    }

    // Rear hinge plates so chest looks exquisite from behind!
    for (const hx of [-0.26, 0.26]) {
      const hinge = new THREE.Mesh(cachedGeo('hi_ch_hng', () => new THREE.BoxGeometry(0.16, 0.14, 0.08)), goldMat);
      hinge.position.set(hx, 0.61, -0.39);
      g.add(hinge);
    }

    // Ornate crested lock shield plate with glowing ruby heart gem & emerald flanks
    const lockPlate = new THREE.Mesh(cachedGeo('hi_ch_lock_v2', () => new THREE.BoxGeometry(0.28, 0.28, 0.09)), goldMat);
    lockPlate.position.set(0, 0.52, 0.4);
    const lockTop = new THREE.Mesh(cachedGeo('hi_ch_ltop', () => new THREE.ConeGeometry(0.14, 0.12, 4)), goldMat);
    lockTop.rotation.y = Math.PI / 4;
    lockTop.position.set(0, 0.72, 0.4);
    const jewel = new THREE.Mesh(cachedGeo('hi_ch_gem_v2', () => new THREE.OctahedronGeometry(0.095, 0)), ruby);
    jewel.position.set(0, 0.52, 0.46);
    g.add(lockPlate, lockTop, jewel);
    for (const ex of [-0.2, 0.2]) {
      const eGem = new THREE.Mesh(cachedGeo('hi_ch_egem', () => new THREE.OctahedronGeometry(0.048, 0)), emerald);
      eGem.position.set(ex, 0.54, 0.42);
      g.add(eGem);
    }

    // Wrought gold side lion-ring handles
    for (const dir of [-1, 1]) {
      const mount = new THREE.Mesh(cachedGeo('hi_ch_hm', () => new THREE.CylinderGeometry(0.065, 0.08, 0.06, 10)), goldMat);
      mount.rotation.z = Math.PI / 2;
      mount.position.set(dir * 0.56, 0.4, 0);
      const handle = new THREE.Mesh(cachedGeo('hi_ch_hdl_v2', () => new THREE.TorusGeometry(0.115, 0.026, 10, 22)), goldMat);
      handle.rotation.y = Math.PI / 2;
      handle.position.set(dir * 0.59, 0.34, 0);
      g.add(mount, handle);
    }

    // Spilled loot coins & mini gems gleaming around base!
    const coinOffsets: [number, number, number][] = [
      [-0.58, 0.03, 0.46],
      [-0.4, 0.03, 0.58],
      [0.48, 0.03, 0.52],
      [0.64, 0.03, 0.36],
      [0.24, 0.03, 0.6],
      [-0.66, 0.03, 0.22],
    ];
    coinOffsets.forEach(([cx, cy, cz], i) => {
      const cn = new THREE.Mesh(cachedGeo('hi_ch_scoin', () => new THREE.CylinderGeometry(0.085, 0.085, 0.03, 14)), goldMat);
      cn.position.set(cx, cy, cz);
      cn.rotation.set(i % 2 === 0 ? 0.1 : 0.22, i * 0.8, 0.08);
      g.add(cn);
    });
    const spillGem = new THREE.Mesh(cachedGeo('hi_ch_sgm', () => new THREE.OctahedronGeometry(0.075, 0)), emerald);
    spillGem.position.set(-0.22, 0.06, 0.6);
    g.add(spillGem);

    // Double-layered golden sky beacon shaft
    const innerBeam = new THREE.Mesh(
      cachedGeo('hi_ch_ibeam', () => new THREE.CylinderGeometry(0.14, 0.36, 8.6, 20, 1, true)),
      new THREE.MeshBasicMaterial({
        color: 0xfff0b0,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    innerBeam.position.y = 4.3;
    const outerBeam = new THREE.Mesh(
      cachedGeo('hi_ch_obeam', () => new THREE.CylinderGeometry(0.32, 0.82, 8.6, 20, 1, true)),
      new THREE.MeshBasicMaterial({
        color: 0xffc84a,
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    outerBeam.position.y = 4.3;

    // Intricate rotating golden rune floor decal
    const runeGeo = cachedGeo('hi_ch_rune_v2', () => {
      const p = new THREE.PlaneGeometry(2.6, 2.6);
      p.rotateX(-Math.PI / 2);
      return p;
    });
    const rune = new THREE.Mesh(
      runeGeo,
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture(),
        color: 0xffd966,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    rune.position.y = 0.04;
    g.add(innerBeam, outerBeam, rune);
    g.userData.spinRune = rune;
  }
  return g;
}
