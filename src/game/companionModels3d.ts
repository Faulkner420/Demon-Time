import * as THREE from 'three';
import { ELEMENT_META } from './data';
import { getButterflyWingTexture, getFurBundle, getScaleBundle } from './textures3d';
import type { CreatureDefinition } from './types';

export type CompanionLocomotion = 'quadruped' | 'bird' | 'flutter' | 'hop' | 'swim' | 'crawler' | 'spirit';

export interface CompanionModelRig {
  root: THREE.Group;
  body: THREE.Group;
  locomotion: CompanionLocomotion;
  head?: THREE.Group;
  tail?: THREE.Group;
  leftWing?: THREE.Group;
  rightWing?: THREE.Group;
  frontLeftLeg?: THREE.Group;
  frontRightLeg?: THREE.Group;
  midLeftLeg?: THREE.Group;
  midRightLeg?: THREE.Group;
  backLeftLeg?: THREE.Group;
  backRightLeg?: THREE.Group;
  orbitRingA?: THREE.Object3D;
  orbitRingB?: THREE.Object3D;
  wispGroup?: THREE.Group;
  auraRing?: THREE.Mesh;
  auraMat?: THREE.MeshBasicMaterial;
  emissiveMats?: THREE.MeshStandardMaterial[];
  baseEmissiveIntensities?: number[];
  lastX?: number;
  lastZ?: number;
  gaitPhase?: number;
}

const petGeoCache = new Map<string, THREE.BufferGeometry>();

function cachedGeo<T extends THREE.BufferGeometry>(key: string, create: () => T): T {
  const existing = petGeoCache.get(key);
  if (existing) return existing as T;
  const g = create();
  petGeoCache.set(key, g);
  return g;
}

function displaceOrganic(geo: THREE.BufferGeometry, amp: number, freq = 3.2, seed = 1): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * freq + seed * 1.4) * Math.cos(y * freq * 1.1 - seed * 0.8) * Math.sin(z * freq * 0.95 + seed) +
      0.4 * Math.cos(x * freq * 2.0 - z * freq * 1.6 + seed);
    const len = Math.hypot(x, y, z) || 1;
    const d = amp * n;
    pos.setXYZ(i, x + (x / len) * d, y + (y / len) * d, z + (z / len) * d);
  }
  geo.computeVertexNormals();
  return geo;
}

// Multi-layered lifelike glossy animal eye (eyelid rim, dark sclera depth, detailed iris, pupil & wet corneal catchlight)
function addLifelikeEyePair(
  parent: THREE.Group,
  irisHex: THREE.ColorRepresentation,
  y: number,
  z: number,
  spread = 0.125,
  size = 0.056,
  tilt = 0.08
) {
  const sphGeo = cachedGeo('pet_eye_sph', () => new THREE.SphereGeometry(1, 16, 12));
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x16110e, roughness: 0.42 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf6f1e8, roughness: 0.28 });
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: irisHex,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x090708 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  for (const dir of [-1, 1]) {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(dir * spread, y, z);
    eyeGrp.rotation.y = dir * 0.26;
    eyeGrp.rotation.z = dir * -tilt;

    const rim = new THREE.Mesh(sphGeo, lidMat);
    rim.scale.set(size * 1.12, size * 1.04, size * 0.72);
    eyeGrp.add(rim);

    const sclera = new THREE.Mesh(sphGeo, whiteMat);
    sclera.scale.set(size * 0.96, size * 0.88, size * 0.65);
    sclera.position.z = size * 0.12;
    eyeGrp.add(sclera);

    const iris = new THREE.Mesh(sphGeo, irisMat);
    iris.scale.set(size * 0.72, size * 0.72, size * 0.56);
    iris.position.z = size * 0.28;
    eyeGrp.add(iris);

    const pupil = new THREE.Mesh(sphGeo, pupilMat);
    pupil.scale.set(size * 0.42, size * 0.44, size * 0.36);
    pupil.position.z = size * 0.49;
    eyeGrp.add(pupil);

    const glintMain = new THREE.Mesh(sphGeo, glintMat);
    glintMain.scale.setScalar(size * 0.2);
    glintMain.position.set(-size * 0.22, size * 0.24, size * 0.72);
    eyeGrp.add(glintMain);

    const glintSub = new THREE.Mesh(sphGeo, glintMat);
    glintSub.scale.setScalar(size * 0.09);
    glintSub.position.set(size * 0.2, -size * 0.16, size * 0.72);
    eyeGrp.add(glintSub);

    parent.add(eyeGrp);
  }
}

// Sculpted glossy dark wet animal nose with tiny nostrils
function addWetNose(parent: THREE.Group, y: number, z: number, scale = 1) {
  const noseMat = new THREE.MeshPhysicalMaterial({ color: 0x1a1412, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.08 });
  const nose = new THREE.Mesh(cachedGeo('pet_nose', () => new THREE.SphereGeometry(0.055, 14, 12)), noseMat);
  nose.scale.set(1.25 * scale, 0.82 * scale, 0.9 * scale);
  nose.position.set(0, y, z);
  parent.add(nose);
}

// Delicate curved whisker arcs
function addWhiskers(parent: THREE.Group, y: number, z: number, spread = 0.09, len = 0.18) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xf4ecdd, transparent: true, opacity: 0.65 });
  for (const dir of [-1, 1]) {
    for (let w = -1; w <= 1; w++) {
      const geo = cachedGeo(`pet_wh_${w}`, () => new THREE.CylinderGeometry(0.004, 0.002, 1, 4));
      const m = new THREE.Mesh(geo, mat);
      m.scale.set(1, len, 1);
      m.position.set(dir * (spread + len * 0.38), y + w * 0.018, z - 0.01);
      m.rotation.z = Math.PI / 2 + dir * w * 0.16;
      m.rotation.y = dir * -0.22;
      parent.add(m);
    }
  }
}

// Articulated realistic animal leg pivot (hip/shoulder -> tapered upper -> knee/ankle -> rounded paw with toe pads)
function makePetLeg(
  x: number,
  y: number,
  z: number,
  len: number,
  radius: number,
  mat: THREE.Material,
  pawMat: THREE.Material
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);

  const upper = new THREE.Mesh(cachedGeo('pet_leg_u', () => new THREE.CapsuleGeometry(1, 1, 6, 12)), mat);
  upper.scale.set(radius, len * 0.44, radius * 1.08);
  upper.position.set(0, -len * 0.42, 0);
  upper.castShadow = true;
  pivot.add(upper);

  const lower = new THREE.Mesh(cachedGeo('pet_leg_l', () => new THREE.CylinderGeometry(1, 0.85, 1, 12)), pawMat);
  lower.scale.set(radius * 0.86, len * 0.46, radius * 0.86);
  lower.position.set(0, -len * 0.72, -radius * 0.08);
  lower.castShadow = true;
  pivot.add(lower);

  const paw = new THREE.Mesh(cachedGeo('pet_paw', () => new THREE.SphereGeometry(1, 12, 10)), pawMat);
  paw.scale.set(radius * 1.04, radius * 0.62, radius * 1.38);
  paw.position.set(0, -len * 0.94, radius * 0.42);
  paw.castShadow = true;
  pivot.add(paw);

  return pivot;
}

// Sculpted multi-feather sweeping bird/spirit wing OR stained-glass rounded butterfly/moth wing
function buildPetWings(
  primaryHex: string,
  accentHex: string,
  scale: number,
  y: number,
  z: number,
  rounded: boolean,
  emissiveBoost = 0.2
): { group: THREE.Group; left: THREE.Group; right: THREE.Group } {
  const group = new THREE.Group();
  group.position.set(0, y, z);

  if (rounded) {
    const tex = getButterflyWingTexture(primaryHex, accentHex);
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      color: 0xffffff,
      emissive: accentHex,
      emissiveIntensity: emissiveBoost,
      roughness: 0.3,
      metalness: 0.08,
      clearcoat: 0.62,
      side: THREE.DoubleSide,
    });
    const wingGeo = cachedGeo(`pet_bwing_${scale.toFixed(2)}`, () => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.bezierCurveTo(0.26 * scale, 0.54 * scale, 0.92 * scale, 0.62 * scale, 0.9 * scale, 0.12 * scale);
      s.bezierCurveTo(0.84 * scale, -0.08 * scale, 0.56 * scale, -0.1 * scale, 0.4 * scale, -0.14 * scale);
      s.bezierCurveTo(0.78 * scale, -0.22 * scale, 0.68 * scale, -0.64 * scale, 0.28 * scale, -0.52 * scale);
      s.quadraticCurveTo(0.08 * scale, -0.38 * scale, 0, -0.1 * scale);
      return new THREE.ExtrudeGeometry(s, { depth: 0.018 * scale, bevelEnabled: true, bevelSize: 0.006 * scale, bevelThickness: 0.006 * scale, bevelSegments: 1, curveSegments: 12 });
    });
    const makeSide = (dir: number) => {
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(wingGeo, mat);
      mesh.scale.x = dir;
      mesh.rotation.y = dir * -0.12;
      mesh.castShadow = true;
      pivot.add(mesh);
      pivot.position.set(dir * 0.1, 0, 0);
      return pivot;
    };
    const left = makeSide(-1);
    const right = makeSide(1);
    group.add(left, right);
    return { group, left, right };
  }

  // Realistic 2-tier overlapping feathered bird wings!
  const fb = getFurBundle(primaryHex, accentHex);
  const wingMat = new THREE.MeshPhysicalMaterial({
    map: fb.map,
    bumpMap: fb.bumpMap,
    bumpScale: 0.035,
    roughness: 0.62,
    sheen: 0.48,
    sheenRoughness: 0.55,
  });
  const tipMat = new THREE.MeshPhysicalMaterial({
    color: accentHex,
    roughness: 0.42,
    metalness: 0.14,
    sheen: 0.4,
    emissive: accentHex,
    emissiveIntensity: emissiveBoost * 0.6,
  });
  const featherGeo = cachedGeo(`pet_fth_${scale.toFixed(2)}`, () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.16 * scale, 0.08 * scale, 0.58 * scale, 0.01 * scale);
    s.quadraticCurveTo(0.16 * scale, -0.09 * scale, 0, -0.04 * scale);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.018 * scale, bevelEnabled: true, bevelSize: 0.005 * scale, bevelThickness: 0.005 * scale, bevelSegments: 1, curveSegments: 8 });
  });

  const makeSide = (dir: number) => {
    const pivot = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(featherGeo, i < 2 ? tipMat : wingMat);
      f.scale.set(dir * (1.16 - i * 0.09), 1, 1);
      f.position.set(dir * (0.04 + i * 0.03) * scale, (0.22 - i * 0.085) * scale, -i * 0.012);
      f.rotation.z = dir * (0.42 - i * 0.16);
      f.castShadow = true;
      pivot.add(f);
    }
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(featherGeo, wingMat);
      f.scale.set(dir * (0.68 - i * 0.05), 0.9, 1);
      f.position.set(dir * (0.03 + i * 0.025) * scale, (0.17 - i * 0.07) * scale, 0.028);
      f.rotation.z = dir * (0.34 - i * 0.15);
      pivot.add(f);
    }
    pivot.position.set(dir * 0.14, 0, 0);
    return pivot;
  };
  const left = makeSide(-1);
  const right = makeSide(1);
  group.add(left, right);
  return { group, left, right };
}

// Layered bird tail fan (replaces flat BoxGeometry!)
function buildTailFan(mat: THREE.Material, accentMat: THREE.Material, len = 0.44, count = 5): THREE.Group {
  const g = new THREE.Group();
  const geo = cachedGeo('pet_tail_f', () => {
    const s = new THREE.Shape();
    s.moveTo(-0.04, 0);
    s.quadraticCurveTo(-0.055, -0.5, 0, -1);
    s.quadraticCurveTo(0.055, -0.5, 0.04, 0);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false });
  });
  for (let i = 0; i < count; i++) {
    const t = i - (count - 1) / 2;
    const f = new THREE.Mesh(geo, Math.abs(t) <= 0.5 ? accentMat : mat);
    f.scale.set(1.1, len * (1 - Math.abs(t) * 0.08), 1);
    f.rotation.x = Math.PI * 0.54;
    f.rotation.z = t * 0.2;
    f.castShadow = true;
    g.add(f);
  }
  return g;
}

// Ornate braided gold collar with hanging faceted elemental crystal medallion
function addOrnateCollar(
  parent: THREE.Group,
  radius: number,
  y: number,
  z: number,
  goldMat: THREE.Material,
  jewelMat: THREE.Material,
  tiltX = 0.28
) {
  const collar = new THREE.Group();
  collar.position.set(0, y, z);
  collar.rotation.x = tiltX;
  const band = new THREE.Mesh(
    cachedGeo(`pet_col_${radius.toFixed(2)}`, () => new THREE.TorusGeometry(radius, 0.022, 10, 24)),
    goldMat
  );
  band.rotation.x = Math.PI / 2;
  collar.add(band);

  const clasp = new THREE.Mesh(
    cachedGeo('pet_col_clasp', () => new THREE.OctahedronGeometry(0.052, 0)),
    jewelMat
  );
  clasp.position.set(0, -0.055, radius + 0.025);
  clasp.scale.set(0.85, 1.25, 0.65);
  collar.add(clasp);

  for (const dir of [-1, 1]) {
    const rivet = new THREE.Mesh(
      cachedGeo('pet_col_riv', () => new THREE.SphereGeometry(0.022, 8, 8)),
      goldMat
    );
    rivet.position.set(dir * radius * 0.72, 0, radius * 0.7);
    collar.add(rivet);
  }
  parent.add(collar);
}

// Sculpted curved raptor talons tucked beneath avian torsos
function addTalonPair(parent: THREE.Group, spread: number, y: number, z: number, goldMat: THREE.Material) {
  const clawGeo = cachedGeo('pet_talon_c', () => new THREE.ConeGeometry(0.024, 0.14, 7));
  for (const dir of [-1, 1]) {
    const foot = new THREE.Group();
    foot.position.set(dir * spread, y, z);
    const leg = new THREE.Mesh(
      cachedGeo('pet_talon_l', () => new THREE.CylinderGeometry(0.028, 0.022, 0.16, 8)),
      goldMat
    );
    leg.position.y = -0.04;
    foot.add(leg);
    for (let t = -1; t <= 1; t++) {
      const toe = new THREE.Mesh(clawGeo, goldMat);
      toe.position.set(t * 0.032, -0.12, 0.06);
      toe.rotation.x = Math.PI * 0.52;
      toe.rotation.z = -t * 0.28;
      foot.add(toe);
    }
    parent.add(foot);
  }
}

export function createCompanionModel(def: CreatureDefinition, shiny: boolean): CompanionModelRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const primary = shiny ? def.shinyBodyColor : def.bodyColor;
  const accent = shiny ? def.shinyAccentColor : def.accentColor;
  const elemHex = ELEMENT_META[def.element].color;

  const furBundle = getFurBundle(primary, accent);
  const scaleBundle = getScaleBundle(primary, accent);

  const furMat = new THREE.MeshPhysicalMaterial({
    map: furBundle.map,
    bumpMap: furBundle.bumpMap,
    bumpScale: 0.068,
    roughness: 0.72,
    metalness: 0.03,
    sheen: 0.78,
    sheenRoughness: 0.48,
    envMapIntensity: 1.25,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: accent,
    roughness: 0.3,
    metalness: 0.18,
    emissive: accent,
    emissiveIntensity: shiny ? 0.5 : 0.14,
    clearcoat: 0.45,
    envMapIntensity: 1.4,
  });
  const darkMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e1816,
    roughness: 0.48,
    metalness: 0.1,
    sheen: 0.32,
  });
  const creamMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4ead6,
    bumpMap: furBundle.bumpMap,
    bumpScale: 0.036,
    roughness: 0.72,
    sheen: 0.65,
    envMapIntensity: 1.22,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2c95c,
    roughness: 0.15,
    metalness: 0.96,
    anisotropy: 0.78,
    clearcoat: 0.55,
    envMapIntensity: 1.85,
  });
  const scaleMat = new THREE.MeshPhysicalMaterial({
    map: scaleBundle.map,
    bumpMap: scaleBundle.bumpMap,
    bumpScale: 0.068,
    roughness: 0.2,
    metalness: 0.38,
    clearcoat: 0.95,
    clearcoatRoughness: 0.12,
    iridescence: shiny ? 0.42 : 0.18,
    envMapIntensity: 1.58,
  });
  const pinkMat = new THREE.MeshPhysicalMaterial({
    color: 0xeda0ac,
    roughness: 0.42,
    clearcoat: 0.25,
  });
  const runeGlowMat = new THREE.MeshPhysicalMaterial({
    color: elemHex,
    emissive: elemHex,
    emissiveIntensity: shiny ? 1.38 : 0.88,
    roughness: 0.1,
    metalness: 0.22,
    clearcoat: 1.0,
    envMapIntensity: 1.65,
  });
  const saddleClothMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(primary).multiplyScalar(0.72),
    roughness: 0.68,
    sheen: 0.9,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color(accent),
    envMapIntensity: 1.22,
  });
  const emissiveMats: THREE.MeshStandardMaterial[] = [accentMat, runeGlowMat];

  let locomotion: CompanionLocomotion = 'quadruped';
  let head: THREE.Group | undefined;
  let tail: THREE.Group | undefined;
  let leftWing: THREE.Group | undefined;
  let rightWing: THREE.Group | undefined;
  let frontLeftLeg: THREE.Group | undefined;
  let frontRightLeg: THREE.Group | undefined;
  let midLeftLeg: THREE.Group | undefined;
  let midRightLeg: THREE.Group | undefined;
  let backLeftLeg: THREE.Group | undefined;
  let backRightLeg: THREE.Group | undefined;
  let orbitRingA: THREE.Object3D | undefined;
  let orbitRingB: THREE.Object3D | undefined;

  switch (def.shape) {
    case 'capy': {
      locomotion = 'quadruped';
      // Realistic sturdy barrel-bodied Moss Capybara with soft fur sheen, round snout, ears & yuzu fruit!
      const torsoGeo = cachedGeo('capy_torso_v2', () => displaceOrganic(new THREE.SphereGeometry(0.4, 28, 22), 0.022, 3.2, 2));
      const torso = new THREE.Mesh(torsoGeo, furMat);
      torso.scale.set(0.92, 0.8, 1.38);
      torso.position.set(0, 0.38, -0.05);
      torso.castShadow = true;
      body.add(torso);

      const rump = new THREE.Mesh(cachedGeo('capy_rump', () => new THREE.SphereGeometry(0.32, 20, 16)), furMat);
      rump.scale.set(0.98, 0.92, 1.0);
      rump.position.set(0, 0.4, -0.34);
      body.add(rump);

      head = new THREE.Group();
      head.position.set(0, 0.56, 0.38);
      const skull = new THREE.Mesh(cachedGeo('capy_skull', () => new THREE.SphereGeometry(0.24, 24, 18)), furMat);
      skull.scale.set(0.92, 0.88, 1.18);
      skull.castShadow = true;
      const muzzle = new THREE.Mesh(cachedGeo('capy_muz', () => new THREE.SphereGeometry(0.18, 20, 16)), darkMat);
      muzzle.scale.set(0.96, 0.78, 1.15);
      muzzle.position.set(0, -0.05, 0.2);
      head.add(skull, muzzle);
      addLifelikeEyePair(head, shiny ? '#ffe066' : accent, 0.08, 0.16, 0.155, 0.052, 0.04);
      addWetNose(head, 0.01, 0.38, 1.1);
      addWhiskers(head, -0.06, 0.32, 0.08, 0.14);

      for (const dir of [-1, 1]) {
        const ear = new THREE.Mesh(cachedGeo('capy_ear', () => new THREE.SphereGeometry(0.078, 14, 12)), furMat);
        ear.scale.set(0.75, 1.0, 0.55);
        ear.position.set(dir * 0.17, 0.2, -0.06);
        const inner = new THREE.Mesh(cachedGeo('capy_iear', () => new THREE.SphereGeometry(0.045, 10, 8)), pinkMat);
        inner.position.set(dir * 0.17, 0.2, -0.03);
        head.add(ear, inner);
      }
      // Glossy sculpted golden yuzu citrus + curved leaf perched on crown
      const yuzu = new THREE.Mesh(
        cachedGeo('capy_yuzu', () => new THREE.SphereGeometry(0.105, 18, 14)),
        new THREE.MeshPhysicalMaterial({ color: 0xffa824, roughness: 0.34, clearcoat: 0.65 })
      );
      yuzu.scale.set(1.04, 0.9, 1.04);
      yuzu.position.set(0, 0.29, 0.0);
      const leaf = new THREE.Mesh(cachedGeo('capy_leaf', () => new THREE.SphereGeometry(0.07, 12, 8)), accentMat);
      leaf.scale.set(1.65, 0.24, 0.72);
      leaf.position.set(0.06, 0.39, 0.02);
      leaf.rotation.z = 0.4;
      head.add(yuzu, leaf);
      // Twin delicate blossom buds beside the yuzu fruit
      for (const dir of [-1, 1]) {
        const bud = new THREE.Mesh(cachedGeo('capy_bud', () => new THREE.SphereGeometry(0.036, 10, 8)), creamMat);
        bud.position.set(dir * 0.1, 0.25, 0.04);
        head.add(bud);
      }
      body.add(head);

      // Woven sage saddle wrap + gold trim + side rune scroll satchel
      const wrap = new THREE.Mesh(
        cachedGeo('capy_wrap', () => new THREE.CylinderGeometry(0.39, 0.41, 0.42, 20, 1, false, -0.1, Math.PI + 0.2)),
        saddleClothMat
      );
      wrap.rotation.z = Math.PI / 2;
      wrap.position.set(0, 0.43, -0.05);
      wrap.castShadow = true;
      body.add(wrap);
      const wrapTrim = new THREE.Mesh(
        cachedGeo('capy_wtrim', () => new THREE.TorusGeometry(0.395, 0.018, 8, 24, Math.PI)),
        goldMat
      );
      wrapTrim.position.set(0, 0.43, 0.16);
      body.add(wrapTrim);
      for (const dir of [-1, 1]) {
        const pouch = new THREE.Mesh(cachedGeo('capy_pouch', () => new THREE.BoxGeometry(0.11, 0.14, 0.18)), darkMat);
        pouch.position.set(dir * 0.36, 0.44, -0.12);
        pouch.rotation.z = dir * -0.22;
        const pGem = new THREE.Mesh(cachedGeo('capy_pgem', () => new THREE.OctahedronGeometry(0.04, 0)), runeGlowMat);
        pGem.position.set(dir * 0.42, 0.45, -0.12);
        body.add(pouch, pGem);
      }
      addOrnateCollar(body, 0.25, 0.5, 0.28, goldMat, runeGlowMat, 0.38);

      tail = new THREE.Group();
      tail.position.set(0, 0.38, -0.58);
      const puff = new THREE.Mesh(cachedGeo('capy_puff', () => new THREE.SphereGeometry(0.072, 10, 8)), creamMat);
      tail.add(puff);
      body.add(tail);

      frontLeftLeg = makePetLeg(-0.2, 0.28, 0.24, 0.28, 0.082, furMat, darkMat);
      frontRightLeg = makePetLeg(0.2, 0.28, 0.24, 0.28, 0.082, furMat, darkMat);
      backLeftLeg = makePetLeg(-0.22, 0.28, -0.28, 0.28, 0.09, furMat, darkMat);
      backRightLeg = makePetLeg(0.22, 0.28, -0.28, 0.28, 0.09, furMat, darkMat);
      body.add(frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg);
      break;
    }

    case 'toucan': {
      locomotion = 'bird';
      const torso = new THREE.Mesh(cachedGeo('toucan_torso', () => new THREE.SphereGeometry(0.32, 24, 18)), furMat);
      torso.scale.set(0.84, 1.15, 0.98);
      torso.position.set(0, 0.58, 0);
      torso.castShadow = true;
      const throat = new THREE.Mesh(cachedGeo('toucan_th', () => new THREE.SphereGeometry(0.25, 18, 16)), creamMat);
      throat.scale.set(0.86, 1.05, 0.72);
      throat.position.set(0, 0.62, 0.17);
      body.add(torso, throat);

      head = new THREE.Group();
      head.position.set(0, 0.94, 0.1);
      const skull = new THREE.Mesh(cachedGeo('toucan_hd', () => new THREE.SphereGeometry(0.23, 22, 18)), furMat);
      head.add(skull);
      addLifelikeEyePair(head, accent, 0.04, 0.16, 0.145, 0.056, 0.02);
      // Curved multi-tone glossy toucan beak (Lathe-like sculpted curve!)
      const beakCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.02, 0.16),
        new THREE.Vector3(0, 0.0, 0.42),
        new THREE.Vector3(0, -0.06, 0.66),
      ]);
      const beakGeo = cachedGeo('toucan_beak_v2', () => {
        const g = new THREE.TubeGeometry(beakCurve, 14, 0.105, 12, false);
        const pos = g.attributes.position as THREE.BufferAttribute;
        const pts = beakCurve.getPoints(14);
        for (let i = 0; i < pos.count; i++) {
          const ring = Math.min(14, Math.floor(i / 13));
          const t = ring / 14;
          const c = pts[ring];
          pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * (1 - t * 0.7) * 0.78, c.y + (pos.getY(i) - c.y) * (1 - t * 0.62), c.z + (pos.getZ(i) - c.z) * (1 - t * 0.6));
        }
        g.computeVertexNormals();
        return g;
      });
      const beak = new THREE.Mesh(beakGeo, new THREE.MeshPhysicalMaterial({ color: accent, roughness: 0.2, clearcoat: 0.95 }));
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 10), darkMat);
      tip.rotation.x = Math.PI * 0.62;
      tip.position.set(0, -0.08, 0.7);
      // Ornate gold brow circlet & crest plume
      const browRing = new THREE.Mesh(cachedGeo('tcn_brow', () => new THREE.TorusGeometry(0.16, 0.016, 8, 22, Math.PI)), goldMat);
      browRing.position.set(0, 0.11, 0.08);
      browRing.rotation.x = -0.35;
      const browGem = new THREE.Mesh(cachedGeo('tcn_gem', () => new THREE.OctahedronGeometry(0.044, 0)), runeGlowMat);
      browGem.position.set(0, 0.21, 0.17);
      head.add(beak, tip, browRing, browGem);
      body.add(head);

      addOrnateCollar(body, 0.2, 0.82, 0.08, goldMat, runeGlowMat, 0.2);
      addTalonPair(body, 0.11, 0.34, 0.04, goldMat);

      tail = buildTailFan(furMat, accentMat, 0.46, 5);
      tail.position.set(0, 0.42, -0.26);
      body.add(tail);

      const wings = buildPetWings(primary, accent, 0.84, 0.68, -0.08, false, 0.18);
      body.add(wings.group);
      leftWing = wings.left;
      rightWing = wings.right;
      break;
    }

    case 'frog': {
      locomotion = 'hop';
      const skinMat = new THREE.MeshPhysicalMaterial({
        color: primary,
        bumpMap: scaleBundle.bumpMap,
        bumpScale: 0.018,
        roughness: 0.16,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
      });
      const belly = new THREE.Mesh(cachedGeo('frg_bel', () => new THREE.SphereGeometry(0.32, 22, 16)), accentMat);
      belly.scale.set(1.04, 0.72, 1.06);
      belly.position.set(0, 0.26, 0.06);
      const back = new THREE.Mesh(cachedGeo('frg_bck', () => displaceOrganic(new THREE.SphereGeometry(0.34, 24, 18), 0.025, 3.8, 4)), skinMat);
      back.scale.set(1.1, 0.78, 1.12);
      back.position.set(0, 0.34, -0.04);
      back.castShadow = true;
      body.add(belly, back);

      head = new THREE.Group();
      head.position.set(0, 0.38, 0.22);
      const sac = new THREE.Mesh(cachedGeo('frg_sac', () => new THREE.SphereGeometry(0.2, 16, 12)), creamMat);
      sac.scale.set(1.1, 0.68, 0.85);
      sac.position.set(0, -0.08, 0.08);
      head.add(sac);
      for (const dir of [-1, 1]) {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 14), skinMat);
        dome.position.set(dir * 0.2, 0.18, 0.02);
        const iris = new THREE.Mesh(new THREE.SphereGeometry(0.098, 16, 12), accentMat);
        iris.position.set(dir * 0.22, 0.2, 0.11);
        const slit = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), darkMat);
        slit.scale.set(1.2, 0.56, 0.6);
        slit.position.set(dir * 0.22, 0.2, 0.18);
        const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        glint.position.set(dir * 0.19, 0.23, 0.21);
        head.add(dome, iris, slit, glint);
      }
      body.add(head);

      // Glowing dorsal ember/spore crest ridge crystals along spine
      for (let r = 0; r < 4; r++) {
        const cr = new THREE.Mesh(cachedGeo('frg_cr', () => new THREE.OctahedronGeometry(0.06 - 0.008 * 1, 0)), runeGlowMat);
        const s = 1 - r * 0.14;
        cr.scale.set(0.75 * s, 1.4 * s, 0.9 * s);
        cr.position.set(0, 0.54 - r * 0.025, 0.08 - r * 0.14);
        body.add(cr);
      }
      // Sculpted lotus-petal collar ruff
      for (let p = 0; p < 6; p++) {
        const pa = (p / 6) * Math.PI * 2;
        const petal = new THREE.Mesh(cachedGeo('frg_pet', () => new THREE.SphereGeometry(0.085, 10, 8)), accentMat);
        petal.scale.set(0.7, 0.25, 1.35);
        petal.position.set(Math.sin(pa) * 0.26, 0.34, 0.1 + Math.cos(pa) * 0.2);
        petal.rotation.y = pa;
        petal.rotation.x = 0.35;
        body.add(petal);
      }

      frontLeftLeg = makePetLeg(-0.24, 0.24, 0.2, 0.24, 0.06, skinMat, accentMat);
      frontRightLeg = makePetLeg(0.24, 0.24, 0.2, 0.24, 0.06, skinMat, accentMat);
      backLeftLeg = makePetLeg(-0.32, 0.26, -0.18, 0.26, 0.095, skinMat, accentMat);
      backRightLeg = makePetLeg(0.32, 0.26, -0.18, 0.26, 0.095, skinMat, accentMat);
      backLeftLeg.rotation.x = -0.35;
      backRightLeg.rotation.x = -0.35;
      body.add(frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg);
      break;
    }

    case 'morpho':
    case 'moth': {
      locomotion = 'flutter';
      const isMoth = def.shape === 'moth';
      const abdomen = new THREE.Mesh(cachedGeo('bug_abd', () => new THREE.CapsuleGeometry(0.11, 0.34, 8, 14)), furMat);
      abdomen.position.set(0, 0.58, -0.06);
      abdomen.rotation.x = -0.22;
      abdomen.castShadow = true;
      body.add(abdomen);
      const thorax = new THREE.Mesh(cachedGeo('bug_thx', () => new THREE.SphereGeometry(0.16, 18, 14)), isMoth ? creamMat : furMat);
      thorax.position.set(0, 0.78, 0.02);
      body.add(thorax);
      if (isMoth) {
        const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.085, 12, 22), creamMat);
        ruff.rotation.x = Math.PI / 2;
        ruff.position.set(0, 0.88, 0.02);
        body.add(ruff);
      }

      head = new THREE.Group();
      head.position.set(0, 0.96, 0.08);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), furMat);
      head.add(skull);
      addLifelikeEyePair(head, accent, 0.02, 0.11, 0.1, 0.056, 0);
      for (const dir of [-1, 1]) {
        const antCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(dir * 0.06, 0.12, 0.04),
          new THREE.Vector3(dir * 0.16, 0.28, 0.1),
          new THREE.Vector3(dir * 0.24, 0.38, 0.14),
        ]);
        const ant = new THREE.Mesh(new THREE.TubeGeometry(antCurve, 10, isMoth ? 0.024 : 0.012, 6, false), goldMat);
        const club = new THREE.Mesh(new THREE.SphereGeometry(isMoth ? 0.036 : 0.022, 8, 6), accentMat);
        club.position.set(dir * 0.24, 0.38, 0.14);
        head.add(ant, club);
      }
      // Glowing chest lantern crystal & delicate folded insect leg struts
      const chestGem = new THREE.Mesh(cachedGeo('bug_gem', () => new THREE.OctahedronGeometry(0.068, 0)), runeGlowMat);
      chestGem.position.set(0, 0.78, 0.17);
      body.add(chestGem);
      const crest = new THREE.Mesh(cachedGeo('bug_crest', () => new THREE.TorusGeometry(0.11, 0.015, 8, 18, Math.PI)), goldMat);
      crest.position.set(0, 0.11, 0.06);
      head.add(crest);
      body.add(head);

      const wings = buildPetWings(primary, accent, isMoth ? 1.04 : 0.96, 0.74, -0.08, true, isMoth ? 0.45 : 0.36);
      // Shimmering rune gems mounted near wingtips
      for (const dir of [-1, 1]) {
        const wGem = new THREE.Mesh(cachedGeo('bug_wgem', () => new THREE.OctahedronGeometry(0.048, 0)), runeGlowMat);
        wGem.position.set(dir * (isMoth ? 0.76 : 0.7), 0.18, 0.03);
        (dir < 0 ? wings.left : wings.right).add(wGem);
      }
      body.add(wings.group);
      leftWing = wings.left;
      rightWing = wings.right;
      break;
    }

    case 'armadillo': {
      locomotion = 'quadruped';
      // Realistic overlapping armored steel bands with gold edge trim, ringed tail & clawed legs!
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.66), scaleMat);
      shell.scale.set(0.96, 0.98, 1.28);
      shell.position.set(0, 0.26, -0.02);
      shell.castShadow = true;
      body.add(shell);
      for (let b = -2; b <= 2; b++) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.42 - Math.abs(b) * 0.045, 0.028, 10, 26, Math.PI), goldMat);
        band.position.set(0, 0.26, b * 0.14);
        body.add(band);
      }
      // Glowing elemental spine studs & shoulder pauldrons
      for (let s = -1; s <= 1; s++) {
        const stud = new THREE.Mesh(cachedGeo('arm_stud', () => new THREE.ConeGeometry(0.048, 0.13, 6)), runeGlowMat);
        stud.position.set(0, 0.68 - Math.abs(s) * 0.05, s * 0.22);
        body.add(stud);
      }
      for (const dir of [-1, 1]) {
        const pauldron = new THREE.Mesh(cachedGeo('arm_pau', () => new THREE.SphereGeometry(0.14, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), goldMat);
        pauldron.position.set(dir * 0.3, 0.32, 0.22);
        pauldron.rotation.z = dir * -0.55;
        body.add(pauldron);
      }

      head = new THREE.Group();
      head.position.set(0, 0.32, 0.46);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 14), furMat);
      const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.18, 6, 10), furMat);
      snout.rotation.x = Math.PI * 0.5;
      snout.position.set(0, -0.04, 0.18);
      const browPlate = new THREE.Mesh(cachedGeo('arm_brow', () => new THREE.ConeGeometry(0.09, 0.18, 6)), goldMat);
      browPlate.position.set(0, 0.16, 0.06);
      browPlate.rotation.x = 0.52;
      head.add(skull, snout, browPlate);
      addLifelikeEyePair(head, accent, 0.05, 0.14, 0.12, 0.044, 0.05);
      addWetNose(head, -0.04, 0.3, 0.72);
      for (const dir of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), furMat);
        ear.scale.set(0.6, 1.15, 0.45);
        ear.position.set(dir * 0.13, 0.16, -0.04);
        head.add(ear);
      }
      body.add(head);

      tail = new THREE.Group();
      tail.position.set(0, 0.2, -0.48);
      const tMesh = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 10), scaleMat);
      tMesh.rotation.x = -Math.PI * 0.56;
      tMesh.position.set(0, -0.02, -0.2);
      const tMace = new THREE.Mesh(cachedGeo('arm_mace', () => new THREE.DodecahedronGeometry(0.11, 0)), goldMat);
      tMace.position.set(0, -0.04, -0.42);
      tail.add(tMesh, tMace);
      body.add(tail);

      frontLeftLeg = makePetLeg(-0.22, 0.22, 0.22, 0.22, 0.072, furMat, goldMat);
      frontRightLeg = makePetLeg(0.22, 0.22, 0.22, 0.22, 0.072, furMat, goldMat);
      backLeftLeg = makePetLeg(-0.24, 0.22, -0.24, 0.22, 0.076, furMat, goldMat);
      backRightLeg = makePetLeg(0.24, 0.22, -0.24, 0.22, 0.076, furMat, goldMat);
      body.add(frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg);
      break;
    }

    case 'axolotl': {
      locomotion = 'swim';
      const skinMat = new THREE.MeshPhysicalMaterial({ color: primary, roughness: 0.22, clearcoat: 0.88, clearcoatRoughness: 0.14 });
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.56, 10, 18), skinMat);
      torso.rotation.x = Math.PI / 2;
      torso.position.set(0, 0.42, -0.06);
      torso.castShadow = true;
      body.add(torso);

      head = new THREE.Group();
      head.position.set(0, 0.48, 0.36);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 18), skinMat);
      skull.scale.set(1.12, 0.82, 0.96);
      head.add(skull);
      addLifelikeEyePair(head, accent, 0.05, 0.18, 0.165, 0.052, 0.0);
      // 6 curved two-tone feathered gill fronds!
      for (const dir of [-1, 1]) {
        for (let gi = 0; gi < 3; gi++) {
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(dir * 0.22, 0.06 - gi * 0.065, -0.04),
            new THREE.Vector3(dir * 0.4, 0.12 - gi * 0.075, -0.08),
            new THREE.Vector3(dir * 0.48, 0.08 - gi * 0.085, -0.14),
          ]);
          const gill = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.03, 8, false), accentMat);
          head.add(gill);
        }
      }
      body.add(head);

      // Dorsal glowing ribbon fin along spine & crystalline water collar
      const dorsalShape = new THREE.Shape();
      dorsalShape.moveTo(-0.34, 0);
      dorsalShape.quadraticCurveTo(0, 0.26, 0.34, 0.04);
      dorsalShape.closePath();
      const dorsalGeo = new THREE.ExtrudeGeometry(dorsalShape, { depth: 0.026, bevelEnabled: false });
      dorsalGeo.rotateY(Math.PI / 2);
      const dorsalFin = new THREE.Mesh(dorsalGeo, runeGlowMat);
      dorsalFin.position.set(-0.013, 0.58, -0.06);
      body.add(dorsalFin);
      addOrnateCollar(body, 0.24, 0.48, 0.22, goldMat, runeGlowMat, 0.6);

      // Flowing sculpted finned salamander tail with pearl drop jewels
      tail = new THREE.Group();
      tail.position.set(0, 0.42, -0.44);
      const finShape = new THREE.Shape();
      finShape.moveTo(0, 0.14);
      finShape.quadraticCurveTo(-0.36, 0.24, -0.78, 0.0);
      finShape.quadraticCurveTo(-0.36, -0.22, 0, -0.14);
      finShape.closePath();
      const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
      finGeo.rotateY(Math.PI / 2);
      const finMesh = new THREE.Mesh(finGeo, new THREE.MeshPhysicalMaterial({ color: accent, transparent: true, opacity: 0.85, roughness: 0.2, clearcoat: 0.9 }));
      for (const side of [-1, 1]) {
        const pearl = new THREE.Mesh(cachedGeo('axo_pearl', () => new THREE.SphereGeometry(0.052, 12, 10)), runeGlowMat);
        pearl.position.set(side * 0.22, 0.12, -0.42);
        tail.add(pearl);
      }
      tail.add(finMesh);
      body.add(tail);

      frontLeftLeg = makePetLeg(-0.22, 0.34, 0.14, 0.2, 0.055, skinMat, accentMat);
      frontRightLeg = makePetLeg(0.22, 0.34, 0.14, 0.2, 0.055, skinMat, accentMat);
      backLeftLeg = makePetLeg(-0.22, 0.34, -0.24, 0.2, 0.055, skinMat, accentMat);
      backRightLeg = makePetLeg(0.22, 0.34, -0.24, 0.2, 0.055, skinMat, accentMat);
      body.add(frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg);
      break;
    }

    case 'jaguar':
    case 'fox': {
      locomotion = 'quadruped';
      const isFox = def.shape === 'fox';
      // Athletic sculpted feline/vulpine body with shoulders, haunches & silky fur coat
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.56, 10, 18), furMat);
      torso.rotation.x = Math.PI / 2;
      torso.position.set(0, 0.44, -0.02);
      torso.castShadow = true;
      const chest = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), isFox ? creamMat : furMat);
      chest.position.set(0, 0.46, 0.24);
      body.add(torso, chest);

      if (isFox) {
        const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.09, 12, 22), creamMat);
        ruff.rotation.x = Math.PI / 2;
        ruff.position.set(0, 0.58, 0.26);
        body.add(ruff);
      }

      head = new THREE.Group();
      head.position.set(0, 0.72, 0.34);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 18), furMat);
      skull.scale.set(0.98, 0.92, 1.06);
      skull.castShadow = true;
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), isFox ? creamMat : furMat);
      snout.scale.set(0.92, 0.76, 1.32);
      snout.position.set(0, -0.06, 0.22);
      head.add(skull, snout);
      addLifelikeEyePair(head, isFox ? accent : elemHex, 0.05, 0.18, 0.13, 0.052, 0.08);
      addWetNose(head, -0.04, 0.35, 0.85);
      addWhiskers(head, -0.07, 0.28, 0.08, 0.16);
      for (const dir of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(isFox ? 0.1 : 0.086, isFox ? 0.3 : 0.2, 10), furMat);
        ear.position.set(dir * 0.16, 0.24, -0.02);
        ear.rotation.z = dir * -0.24;
        const inner = new THREE.Mesh(new THREE.ConeGeometry(isFox ? 0.06 : 0.05, isFox ? 0.2 : 0.14, 8), isFox ? creamMat : pinkMat);
        inner.position.set(dir * 0.16, 0.23, 0.02);
        inner.rotation.z = dir * -0.24;
        head.add(ear, inner);
      }
      body.add(head);

      // Ornate chest harness with glowing elemental sigil gem & dorsal lightning/frost spines
      addOrnateCollar(body, 0.26, 0.54, 0.22, goldMat, runeGlowMat, 0.52);
      for (let s = 0; s < 3; s++) {
        const crest = new THREE.Mesh(cachedGeo('cat_cr', () => new THREE.ConeGeometry(0.045, 0.16, 6)), runeGlowMat);
        crest.position.set(0, 0.68 - s * 0.03, 0.06 - s * 0.16);
        crest.rotation.x = -0.52;
        body.add(crest);
      }

      // Expressive articulated plumed tail (twin kitsune tails for fox!)
      tail = new THREE.Group();
      tail.position.set(0, 0.44, -0.34);
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0.2, -0.28),
        new THREE.Vector3(0, 0.44, -0.14),
      ]);
      const tailGeo = new THREE.TubeGeometry(tailCurve, 14, isFox ? 0.11 : 0.058, 10, false);
      if (isFox) {
        for (const dir of [-1, 1]) {
          const tBranch = new THREE.Group();
          tBranch.rotation.y = dir * 0.28;
          tBranch.rotation.z = dir * -0.16;
          const tMesh = new THREE.Mesh(tailGeo, furMat);
          tMesh.castShadow = true;
          const tTip = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 12), runeGlowMat);
          tTip.position.set(0, 0.44, -0.14);
          tBranch.add(tMesh, tTip);
          tail.add(tBranch);
        }
      } else {
        const tailMesh = new THREE.Mesh(tailGeo, furMat);
        tailMesh.castShadow = true;
        const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), runeGlowMat);
        tailTip.position.set(0, 0.44, -0.14);
        tail.add(tailMesh, tailTip);
      }
      body.add(tail);

      frontLeftLeg = makePetLeg(-0.17, 0.38, 0.24, 0.38, 0.066, furMat, isFox ? darkMat : furMat);
      frontRightLeg = makePetLeg(0.17, 0.38, 0.24, 0.38, 0.066, furMat, isFox ? darkMat : furMat);
      backLeftLeg = makePetLeg(-0.18, 0.38, -0.24, 0.38, 0.074, furMat, isFox ? darkMat : furMat);
      backRightLeg = makePetLeg(0.18, 0.38, -0.24, 0.38, 0.074, furMat, isFox ? darkMat : furMat);
      for (const leg of [frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg]) {
        const cuff = new THREE.Mesh(cachedGeo('cat_cuff', () => new THREE.TorusGeometry(0.064, 0.014, 8, 16)), goldMat);
        cuff.rotation.x = Math.PI / 2;
        cuff.position.y = -0.24;
        leg.add(cuff);
      }
      body.add(frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg);
      break;
    }

    case 'owl':
    case 'macaw': {
      locomotion = 'bird';
      const isOwl = def.shape === 'owl';
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 18), furMat);
      torso.scale.set(isOwl ? 1.06 : 0.88, 1.15, 0.98);
      torso.position.set(0, 0.6, 0);
      torso.castShadow = true;
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), creamMat);
      belly.scale.set(0.9, 1.02, 0.66);
      belly.position.set(0, 0.56, 0.16);
      body.add(torso, belly);

      head = new THREE.Group();
      head.position.set(0, 0.96, 0.08);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(isOwl ? 0.27 : 0.22, 24, 18), furMat);
      head.add(skull);
      if (isOwl) {
        for (const dir of [-1, 1]) {
          const disc = new THREE.Mesh(new THREE.CircleGeometry(0.13, 18), creamMat);
          disc.position.set(dir * 0.11, 0.02, 0.22);
          const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 8), accentMat);
          tuft.position.set(dir * 0.22, 0.24, 0.04);
          tuft.rotation.z = dir * -0.42;
          head.add(disc, tuft);
        }
      } else {
        for (let c = 0; c < 4; c++) {
          const plume = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.26, 8), accentMat);
          plume.position.set(0, 0.26 - c * 0.02, 0.02 - c * 0.07);
          plume.rotation.x = -0.25 - c * 0.35;
          head.add(plume);
        }
      }
      addLifelikeEyePair(head, accent, 0.04, 0.2, isOwl ? 0.125 : 0.13, isOwl ? 0.062 : 0.048, 0);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.22, 10), goldMat);
      beak.rotation.x = Math.PI * 0.62;
      beak.position.set(0, -0.04, isOwl ? 0.29 : 0.27);
      // Gold brow tiara + central glowing jewel
      const tiara = new THREE.Mesh(cachedGeo('brd_tiara', () => new THREE.TorusGeometry(0.18, 0.017, 8, 22, Math.PI)), goldMat);
      tiara.position.set(0, 0.13, 0.12);
      tiara.rotation.x = -0.32;
      const tGem = new THREE.Mesh(cachedGeo('brd_tgem', () => new THREE.OctahedronGeometry(0.052, 0)), runeGlowMat);
      tGem.position.set(0, 0.22, 0.2);
      head.add(beak, tiara, tGem);
      body.add(head);

      addOrnateCollar(body, 0.22, 0.82, 0.07, goldMat, runeGlowMat, 0.24);
      addTalonPair(body, 0.12, 0.34, 0.04, goldMat);

      tail = buildTailFan(furMat, accentMat, isOwl ? 0.38 : 0.68, 5);
      tail.position.set(0, 0.42, -0.24);
      body.add(tail);

      const wings = buildPetWings(primary, accent, isOwl ? 0.92 : 0.98, 0.68, -0.1, false, 0.2);
      body.add(wings.group);
      leftWing = wings.left;
      rightWing = wings.right;
      break;
    }

    case 'beetle': {
      locomotion = 'crawler';
      // Complete sculpted iridescent scarab with ornate elytra runes, bifurcated horn, mandibles & 6 articulated legs!
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.38, 26, 20), scaleMat);
      shell.scale.set(0.96, 0.78, 1.28);
      shell.position.set(0, 0.38, -0.06);
      shell.castShadow = true;
      body.add(shell);
      const seam = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.68, 6, 12), runeGlowMat);
      seam.rotation.x = Math.PI / 2;
      seam.position.set(0, 0.56, -0.08);
      body.add(seam);
      for (const dir of [-1, 1]) {
        const elyRune = new THREE.Mesh(cachedGeo('btl_rune', () => new THREE.TorusGeometry(0.11, 0.015, 8, 16)), goldMat);
        elyRune.position.set(dir * 0.19, 0.52, -0.1);
        elyRune.rotation.x = Math.PI / 2;
        elyRune.rotation.y = dir * 0.32;
        body.add(elyRune);
      }

      head = new THREE.Group();
      head.position.set(0, 0.38, 0.42);
      const shield = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), scaleMat);
      shield.scale.set(1.06, 0.76, 0.92);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.46, 10), goldMat);
      horn.rotation.x = 0.68;
      horn.position.set(0, 0.21, 0.16);
      const hornOrb = new THREE.Mesh(cachedGeo('btl_orb', () => new THREE.OctahedronGeometry(0.062, 0)), runeGlowMat);
      hornOrb.position.set(0, 0.16, 0.26);
      head.add(shield, horn, hornOrb);
      for (const dir of [-1, 1]) {
        const mandible = new THREE.Mesh(cachedGeo('btl_mand', () => new THREE.ConeGeometry(0.028, 0.16, 6)), goldMat);
        mandible.position.set(dir * 0.12, -0.05, 0.2);
        mandible.rotation.x = Math.PI * 0.48;
        mandible.rotation.z = dir * 0.35;
        head.add(mandible);
      }
      addLifelikeEyePair(head, accent, 0.04, 0.14, 0.125, 0.042, 0.04);
      body.add(head);

      // True 6-legged scarab anatomy!
      frontLeftLeg = makePetLeg(-0.34, 0.26, 0.2, 0.24, 0.045, darkMat, goldMat);
      frontRightLeg = makePetLeg(0.34, 0.26, 0.2, 0.24, 0.045, darkMat, goldMat);
      midLeftLeg = makePetLeg(-0.38, 0.25, -0.02, 0.24, 0.045, darkMat, goldMat);
      midRightLeg = makePetLeg(0.38, 0.25, -0.02, 0.24, 0.045, darkMat, goldMat);
      backLeftLeg = makePetLeg(-0.34, 0.26, -0.24, 0.24, 0.045, darkMat, goldMat);
      backRightLeg = makePetLeg(0.34, 0.26, -0.24, 0.24, 0.045, darkMat, goldMat);
      body.add(frontLeftLeg, frontRightLeg, midLeftLeg, midRightLeg, backLeftLeg, backRightLeg);

      const wings = buildPetWings(primary, accent, 0.72, 0.54, -0.1, true, 0.4);
      body.add(wings.group);
      leftWing = wings.left;
      rightWing = wings.right;
      break;
    }

    case 'tapir': {
      locomotion = 'quadruped';
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 20), furMat);
      torso.scale.set(0.94, 0.88, 1.38);
      torso.position.set(0, 0.44, -0.04);
      torso.castShadow = true;
      const saddle = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.39, 0.46, 20, 1, false, 0, Math.PI), creamMat);
      saddle.rotation.z = Math.PI / 2;
      saddle.position.set(0, 0.5, -0.04);
      body.add(torso, saddle);

      head = new THREE.Group();
      head.position.set(0, 0.56, 0.44);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), furMat);
      skull.scale.set(0.92, 0.88, 1.15);
      // Curved authentic tapir proboscis snout
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.01, 0.16),
        new THREE.Vector3(0, -0.08, 0.34),
        new THREE.Vector3(0, -0.18, 0.38),
      ]);
      const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 12, 0.085, 10, false), darkMat);
      head.add(skull, trunk);
      addLifelikeEyePair(head, accent, 0.06, 0.16, 0.15, 0.046, 0.02);
      for (const dir of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), furMat);
        ear.position.set(dir * 0.16, 0.2, -0.06);
        const rim = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), creamMat);
        rim.position.set(dir * 0.16, 0.22, -0.03);
        head.add(ear, rim);
      }
      // Ritual gold-tasseled blanket trim & glowing brow vine wreath
      const blankTrim = new THREE.Mesh(cachedGeo('tap_trim', () => new THREE.TorusGeometry(0.39, 0.018, 8, 22, Math.PI)), goldMat);
      blankTrim.position.set(0, 0.5, 0.19);
      body.add(blankTrim);
      for (const dir of [-1, 1]) {
        for (let t = -1; t <= 1; t += 2) {
          const tassel = new THREE.Mesh(cachedGeo('tap_tas', () => new THREE.ConeGeometry(0.036, 0.12, 6)), goldMat);
          tassel.position.set(dir * 0.37, 0.34, -0.04 + t * 0.14);
          tassel.rotation.x = Math.PI;
          body.add(tassel);
        }
      }
      const vineGem = new THREE.Mesh(cachedGeo('tap_gem', () => new THREE.OctahedronGeometry(0.056, 0)), runeGlowMat);
      vineGem.position.set(0, 0.22, 0.12);
      head.add(vineGem);
      addOrnateCollar(body, 0.26, 0.52, 0.3, goldMat, runeGlowMat, 0.44);
      body.add(head);

      frontLeftLeg = makePetLeg(-0.22, 0.32, 0.26, 0.32, 0.082, furMat, darkMat);
      frontRightLeg = makePetLeg(0.22, 0.32, 0.26, 0.32, 0.082, furMat, darkMat);
      backLeftLeg = makePetLeg(-0.24, 0.32, -0.28, 0.32, 0.088, furMat, darkMat);
      backRightLeg = makePetLeg(0.24, 0.32, -0.28, 0.32, 0.088, furMat, darkMat);
      body.add(frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg);
      break;
    }

    case 'sloth': {
      locomotion = 'quadruped';
      // Cozy mossy Spore Sloth with dark face-mask, long shaggy limbs & living dome mushroom hat!
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 18), furMat);
      torso.scale.set(1.0, 1.04, 0.96);
      torso.position.set(0, 0.44, 0);
      torso.castShadow = true;
      body.add(torso);

      head = new THREE.Group();
      head.position.set(0, 0.84, 0.14);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.25, 22, 18), creamMat);
      head.add(skull);
      for (const dir of [-1, 1]) {
        const mask = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), darkMat);
        mask.scale.set(1.2, 0.85, 0.5);
        mask.position.set(dir * 0.12, 0.03, 0.18);
        head.add(mask);
      }
      addLifelikeEyePair(head, accent, 0.03, 0.2, 0.115, 0.044, -0.05);
      addWetNose(head, -0.04, 0.24, 0.78);
      // Curved living dome mushroom cap hat with glowing spots & tiny satellite toadstools
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), accentMat);
      cap.scale.set(1.08, 0.72, 1.08);
      cap.position.set(0, 0.16, 0);
      head.add(cap);
      for (let sp = 0; sp < 5; sp++) {
        const sa = (sp / 5) * Math.PI * 2 + 0.3;
        const spot = new THREE.Mesh(cachedGeo('slt_spot', () => new THREE.SphereGeometry(0.048, 8, 8)), runeGlowMat);
        spot.position.set(Math.sin(sa) * 0.22, 0.28 + (sp % 2) * 0.04, Math.cos(sa) * 0.22);
        spot.scale.set(1.2, 0.48, 1.2);
        head.add(spot);
      }
      // Hanging spore lantern orb on torso side
      const lantern = new THREE.Mesh(cachedGeo('slt_lant', () => new THREE.OctahedronGeometry(0.068, 0)), runeGlowMat);
      lantern.position.set(0.36, 0.42, 0.16);
      body.add(lantern);
      addOrnateCollar(body, 0.25, 0.66, 0.08, goldMat, runeGlowMat, 0.16);
      body.add(head);

      frontLeftLeg = makePetLeg(-0.26, 0.46, 0.16, 0.36, 0.075, furMat, creamMat);
      frontRightLeg = makePetLeg(0.26, 0.46, 0.16, 0.36, 0.075, furMat, creamMat);
      backLeftLeg = makePetLeg(-0.24, 0.32, -0.18, 0.3, 0.072, furMat, creamMat);
      backRightLeg = makePetLeg(0.24, 0.32, -0.18, 0.3, 0.072, furMat, creamMat);
      body.add(frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg);
      break;
    }

    case 'spirit':
    default: {
      locomotion = 'spirit';
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 26, 22),
        new THREE.MeshPhysicalMaterial({
          color: primary,
          emissive: primary,
          emissiveIntensity: 0.58,
          roughness: 0.14,
          clearcoat: 1.0,
        })
      );
      core.position.set(0, 0.74, 0);
      core.castShadow = true;
      body.add(core);
      addLifelikeEyePair(body, accent, 0.76, 0.28, 0.115, 0.058, 0.02);

      // Flowing celestial ribbon tail
      tail = new THREE.Group();
      tail.position.set(0, 0.56, -0.1);
      const tCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -0.22, -0.28),
        new THREE.Vector3(0, -0.16, -0.62),
      ]);
      const tMesh = new THREE.Mesh(new THREE.TubeGeometry(tCurve, 14, 0.095, 10, false), accentMat);
      tail.add(tMesh);
      body.add(tail);

      // Sacred astrolabe rings with 4 mounted faceted crystal satellites & celestial tiara
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.026, 12, 36), goldMat);
      ringA.position.set(0, 0.74, 0);
      ringA.rotation.x = Math.PI * 0.38;
      for (let i = 0; i < 4; i++) {
        const na = (i / 4) * Math.PI * 2;
        const node = new THREE.Mesh(cachedGeo('spr_node', () => new THREE.OctahedronGeometry(0.056, 0)), runeGlowMat);
        node.position.set(Math.cos(na) * 0.48, Math.sin(na) * 0.48, 0);
        ringA.add(node);
      }
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.022, 10, 36), accentMat);
      ringB.position.set(0, 0.74, 0);
      ringB.rotation.y = Math.PI * 0.35;
      const crown = new THREE.Mesh(cachedGeo('spr_crn', () => new THREE.TorusGeometry(0.18, 0.018, 8, 22)), goldMat);
      crown.rotation.x = Math.PI / 2 - 0.12;
      crown.position.set(0, 1.12, 0);
      body.add(ringA, ringB, crown);
      orbitRingA = ringA;
      orbitRingB = ringB;

      const wings = buildPetWings(primary, accent, 0.84, 0.74, -0.16, true, 0.58);
      body.add(wings.group);
      leftWing = wings.left;
      rightWing = wings.right;
      break;
    }
  }

  // Universal Elemental Companion Aura Ring & Orbiting Crystal Satellites (scaled by Rarity tier!)
  const auraGeo = cachedGeo('pet_aura_ring', () => {
    const g = new THREE.RingGeometry(0.52, 0.62, 36);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const auraMat = new THREE.MeshBasicMaterial({
    color: shiny ? 0xffe47a : elemHex,
    transparent: true,
    opacity: shiny ? 0.48 : 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(auraGeo, auraMat);
  auraRing.position.y = 0.035;
  root.add(auraRing);

  const wispGroup = new THREE.Group();
  wispGroup.position.set(0, 0.68, 0);
  const satCount =
    def.rarity === 'Ancestral' || def.rarity === 'Astral' || def.rarity === 'Boreal' || def.rarity === 'Solar' || def.rarity === 'Nebular'
      ? 4
      : def.rarity === 'Epic' || def.rarity === 'Rare'
        ? 3
        : 2;
  const satGeo = cachedGeo('pet_sat_shard', () => new THREE.OctahedronGeometry(0.064, 0));
  for (let i = 0; i < satCount; i++) {
    const sa = (i / satCount) * Math.PI * 2;
    const shard = new THREE.Mesh(satGeo, i % 2 === 0 ? runeGlowMat : goldMat);
    shard.scale.set(0.75, 1.45, 0.75);
    shard.position.set(Math.cos(sa) * 0.76, Math.sin(sa * 2) * 0.14, Math.sin(sa) * 0.76);
    wispGroup.add(shard);
  }
  root.add(wispGroup);

  if (shiny) {
    const haloGeo = new THREE.RingGeometry(0.42, 0.5, 36);
    haloGeo.rotateX(-Math.PI / 2);
    const halo = new THREE.Mesh(
      haloGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffe47a,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    halo.position.y = 0.05;
    root.add(halo);

    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), goldMat);
    star.position.set(0, 1.48, 0);
    body.add(star);
  }

  return {
    root,
    body,
    locomotion,
    head,
    tail,
    leftWing,
    rightWing,
    frontLeftLeg,
    frontRightLeg,
    midLeftLeg,
    midRightLeg,
    backLeftLeg,
    backRightLeg,
    orbitRingA,
    orbitRingB,
    wispGroup,
    auraRing,
    auraMat,
    emissiveMats,
    baseEmissiveIntensities: emissiveMats.map((m) => m.emissiveIntensity),
    gaitPhase: Math.random() * Math.PI * 2,
  };
}
