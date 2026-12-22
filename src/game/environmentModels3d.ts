import * as THREE from 'three';
import { getBarkBundle, getFoliageBundle, getNormalForBump, getStoneBundle, getWoodBundle } from './textures3d';

export type RuinKind =
  | 'cottage'
  | 'watchtower'
  | 'chapel'
  | 'well'
  | 'keep'
  | 'windmill'
  | 'crypt'
  | 'smith';

export type TerrainDetailKind =
  | 'log'
  | 'stump'
  | 'fence'
  | 'wood_fence_long'
  | 'iron_fence'
  | 'stone_wall'
  | 'stone_pillar_row'
  | 'boulder_cluster'
  | 'cliff_arch'
  | 'gravestone_cluster'
  | 'wagon'
  | 'crate_barrel_stack'
  | 'brazier'
  | 'signpost'
  | 'shrub_cluster'
  | 'grass'
  | 'mound';

const envGeoCache = new Map<string, THREE.BufferGeometry>();

function cachedGeo<T extends THREE.BufferGeometry>(key: string, create: () => T): T {
  const existing = envGeoCache.get(key);
  if (existing) return existing as T;
  const created = create();
  envGeoCache.set(key, created);
  return created;
}

function displaceOrganic(geo: THREE.BufferGeometry, amp: number, freq = 2.8, seed = 1): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * freq + seed * 1.3) * Math.cos(y * freq * 1.1 - seed * 0.9) * Math.sin(z * freq * 0.95 + seed) +
      0.45 * Math.cos(x * freq * 2.1 - z * freq * 1.6 + seed);
    const len = Math.hypot(x, y, z) || 1;
    const d = amp * n;
    pos.setXYZ(i, x + (x / len) * d, y + (y / len) * d, z + (z / len) * d);
  }
  geo.computeVertexNormals();
  return geo;
}

function pbr(
  color: THREE.ColorRepresentation,
  opts: {
    map?: THREE.Texture;
    bumpMap?: THREE.Texture;
    bumpScale?: number;
    roughness?: number;
    metalness?: number;
    emissive?: THREE.ColorRepresentation;
    emissiveIntensity?: number;
    side?: THREE.Side;
    transparent?: boolean;
    opacity?: number;
  } = {}
): THREE.MeshStandardMaterial {
  const normalMap = opts.bumpMap ? getNormalForBump(opts.bumpMap, 2.8) : undefined;
  return new THREE.MeshStandardMaterial({
    color,
    ...(opts.map ? { map: opts.map } : {}),
    ...(normalMap ? { normalMap } : {}),
    normalScale: new THREE.Vector2(normalMap ? 1.32 : 1, normalMap ? 1.32 : 1),
    roughness: opts.roughness ?? 0.78,
    metalness: opts.metalness ?? 0.06,
    envMapIntensity: opts.metalness && opts.metalness > 0.3 ? 1.65 : 1.18,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side ?? THREE.FrontSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
}

// Helper: scattered fallen brick/stone rubble pile resting solidly on ground
function addRubblePile(
  parent: THREE.Group,
  mat: THREE.Material,
  darkMat: THREE.Material,
  cx: number,
  cz: number,
  count: number,
  spread: number,
  seed: number
) {
  const blkGeo = cachedGeo('ruin_rubble_blk', () =>
    displaceOrganic(new THREE.BoxGeometry(0.42, 0.24, 0.28, 2, 1, 2), 0.045, 5.2, 3)
  );
  for (let i = 0; i < count; i++) {
    const a = (i * 2.399 + seed) % (Math.PI * 2);
    const r = (0.25 + ((i * 37.3 + seed * 11) % 100) / 100) * spread;
    const m = new THREE.Mesh(blkGeo, i % 3 === 0 ? darkMat : mat);
    const sc = 0.62 + ((i * 19.7) % 62) / 100;
    m.scale.set(sc, sc * (0.75 + (i % 3) * 0.2), sc * 0.9);
    m.position.set(cx + Math.cos(a) * r, 0.08 * sc, cz + Math.sin(a) * r);
    m.rotation.set(((i * 1.1) % 0.7) - 0.35, a * 1.3, ((i * 0.7) % 0.6) - 0.3);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
  }
}

// Helper: draped organic moss cushion sitting atop ruined walls / roofs / rocks
function addMossPatch(
  parent: THREE.Group,
  mossMat: THREE.Material,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  rotZ = 0
) {
  const geo = cachedGeo('ruin_moss_cap', () =>
    displaceOrganic(new THREE.SphereGeometry(0.5, 14, 10), 0.075, 4.1, 6)
  );
  const m = new THREE.Mesh(geo, mossMat);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  m.rotation.z = rotZ;
  m.receiveShadow = true;
  parent.add(m);
}

// Helper: boarded-up dark window frame nailed with crooked planks
function addBoardedWindow(
  parent: THREE.Group,
  darkMat: THREE.Material,
  woodMat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rotY = 0
) {
  const wg = new THREE.Group();
  wg.position.set(x, y, z);
  wg.rotation.y = rotY;
  const opening = new THREE.Mesh(cachedGeo('ruin_win_void', () => new THREE.BoxGeometry(0.86, 0.92, 0.14)), darkMat);
  wg.add(opening);
  const sill = new THREE.Mesh(cachedGeo('ruin_win_sill', () => new THREE.BoxGeometry(1.06, 0.1, 0.28)), woodMat);
  sill.position.set(0, -0.48, 0.06);
  wg.add(sill);
  const plankGeo = cachedGeo('ruin_win_plk', () => new THREE.BoxGeometry(1.04, 0.14, 0.05));
  const angles = [0.22, -0.18, 0.08];
  const yOffs = [0.22, -0.02, -0.26];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(plankGeo, woodMat);
    p.position.set(0, yOffs[i], 0.09);
    p.rotation.z = angles[i];
    p.castShadow = true;
    wg.add(p);
  }
  parent.add(wg);
}

// Helper: iron-hooped wooden barrel
function addBarrel(parent: THREE.Group, woodMat: THREE.Material, ironMat: THREE.Material, x: number, y: number, z: number, tilt = 0) {
  const bg = new THREE.Group();
  bg.position.set(x, y, z);
  bg.rotation.z = tilt;
  const body = new THREE.Mesh(cachedGeo('prop_barrel_body', () => new THREE.CylinderGeometry(0.28, 0.3, 0.78, 12)), woodMat);
  body.position.y = 0.39;
  body.castShadow = true;
  body.receiveShadow = true;
  bg.add(body);
  const hoopGeo = cachedGeo('prop_barrel_hoop', () => new THREE.TorusGeometry(0.295, 0.022, 6, 14));
  for (const hy of [0.16, 0.62]) {
    const hoop = new THREE.Mesh(hoopGeo, ironMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    bg.add(hoop);
  }
  parent.add(bg);
}

// Helper: iron-strapped wooden supply crate
function addCrate(parent: THREE.Group, woodMat: THREE.Material, darkWoodMat: THREE.Material, x: number, y: number, z: number, sc = 1, rotY = 0) {
  const cg = new THREE.Group();
  cg.position.set(x, y, z);
  cg.rotation.y = rotY;
  cg.scale.setScalar(sc);
  const box = new THREE.Mesh(cachedGeo('prop_crate_box', () => new THREE.BoxGeometry(0.72, 0.68, 0.72)), woodMat);
  box.position.y = 0.34;
  box.castShadow = true;
  box.receiveShadow = true;
  cg.add(box);
  const frameGeo = cachedGeo('prop_crate_trim', () => new THREE.BoxGeometry(0.76, 0.08, 0.76));
  for (const fy of [0.06, 0.62]) {
    const f = new THREE.Mesh(frameGeo, darkWoodMat);
    f.position.y = fy;
    cg.add(f);
  }
  const brace = new THREE.Mesh(cachedGeo('prop_crate_diag', () => new THREE.BoxGeometry(0.08, 0.85, 0.77)), darkWoodMat);
  brace.position.y = 0.34;
  brace.rotation.z = 0.78;
  cg.add(brace);
  parent.add(cg);
}

export function createRuinedBuilding3D(kind: RuinKind, foliageHex: string, accentHex: string): THREE.Group {
  const g = new THREE.Group();

  const stoneB = getStoneBundle('#6a6c66', '#3d5636');
  const darkStoneB = getStoneBundle('#474945', '#2a3d27');
  const slateB = getStoneBundle('#383d46', '#283630');
  const woodB = getWoodBundle('#4d3929');
  const darkWoodB = getWoodBundle('#32251a');
  const mossB = getFoliageBundle(foliageHex, '#638c45');

  const stoneMat = pbr(0xffffff, { map: stoneB.map, bumpMap: stoneB.bumpMap, bumpScale: 0.09, roughness: 0.92 });
  const darkStoneMat = pbr(0xffffff, { map: darkStoneB.map, bumpMap: darkStoneB.bumpMap, bumpScale: 0.095, roughness: 0.95 });
  const slateMat = pbr(0xffffff, { map: slateB.map, bumpMap: slateB.bumpMap, bumpScale: 0.08, roughness: 0.85 });
  const woodMat = pbr(0xffffff, { map: woodB.map, bumpMap: woodB.bumpMap, bumpScale: 0.08, roughness: 0.88 });
  const darkWoodMat = pbr(0xffffff, { map: darkWoodB.map, bumpMap: darkWoodB.bumpMap, bumpScale: 0.085, roughness: 0.92 });
  const mossMat = pbr(0xffffff, { map: mossB.map, bumpMap: mossB.bumpMap, bumpScale: 0.06, roughness: 0.92 });
  const voidMat = new THREE.MeshBasicMaterial({ color: 0x090708 });
  const ironMat = pbr(0x28272a, { roughness: 0.42, metalness: 0.86 });
  const plasterMat = pbr(0x9b927f, { bumpMap: stoneB.bumpMap, bumpScale: 0.04, roughness: 0.94 });
  const thatchMat = pbr(0x615538, { bumpMap: woodB.bumpMap, bumpScale: 0.1, roughness: 0.96, side: THREE.DoubleSide });

  if (kind === 'cottage') {
    const found = new THREE.Mesh(cachedGeo('cot_found', () => new THREE.BoxGeometry(4.9, 1.35, 3.85)), darkStoneMat);
    found.position.y = -0.18;
    found.castShadow = true;
    found.receiveShadow = true;
    g.add(found);

    const wallBack = new THREE.Mesh(cachedGeo('cot_wb', () => new THREE.BoxGeometry(4.5, 2.55, 0.36)), stoneMat);
    wallBack.position.set(0, 1.48, -1.62);
    wallBack.castShadow = true;
    wallBack.receiveShadow = true;
    const wallLeft = new THREE.Mesh(cachedGeo('cot_wl', () => new THREE.BoxGeometry(0.36, 2.55, 3.45)), stoneMat);
    wallLeft.position.set(-2.08, 1.48, 0);
    wallLeft.castShadow = true;
    wallLeft.receiveShadow = true;
    const wallRightLow = new THREE.Mesh(cachedGeo('cot_wrl', () => new THREE.BoxGeometry(0.36, 1.25, 3.35)), stoneMat);
    wallRightLow.position.set(2.08, 0.82, -0.05);
    wallRightLow.castShadow = true;
    const wallRightStub = new THREE.Mesh(cachedGeo('cot_wrs', () => new THREE.BoxGeometry(0.36, 1.15, 1.25)), darkStoneMat);
    wallRightStub.position.set(2.08, 1.92, -1.05);
    wallRightStub.rotation.x = 0.08;
    wallRightStub.castShadow = true;
    g.add(wallBack, wallLeft, wallRightLow, wallRightStub);

    const frontL = new THREE.Mesh(cachedGeo('cot_fl', () => new THREE.BoxGeometry(1.75, 2.55, 0.36)), stoneMat);
    frontL.position.set(-1.38, 1.48, 1.62);
    frontL.castShadow = true;
    const frontR = new THREE.Mesh(cachedGeo('cot_fr', () => new THREE.BoxGeometry(1.45, 1.85, 0.36)), stoneMat);
    frontR.position.set(1.52, 1.12, 1.62);
    frontR.castShadow = true;
    const lintel = new THREE.Mesh(cachedGeo('cot_lint', () => new THREE.BoxGeometry(1.42, 0.24, 0.44)), darkWoodMat);
    lintel.position.set(0.18, 2.38, 1.62);
    lintel.rotation.z = -0.06;
    const doorVoid = new THREE.Mesh(cachedGeo('cot_dvoid', () => new THREE.BoxGeometry(1.18, 2.02, 0.14)), voidMat);
    doorVoid.position.set(0.18, 1.28, 1.5);
    g.add(frontL, frontR, lintel, doorVoid);

    const door = new THREE.Mesh(cachedGeo('cot_door', () => new THREE.BoxGeometry(0.95, 1.92, 0.1)), woodMat);
    door.position.set(-0.18, 1.24, 1.92);
    door.rotation.y = 0.92;
    door.rotation.z = 0.05;
    door.castShadow = true;
    g.add(door);

    addBoardedWindow(g, voidMat, darkWoodMat, -1.42, 1.55, 1.82, 0);
    addBoardedWindow(g, voidMat, darkWoodMat, -2.28, 1.52, 0.15, -Math.PI / 2);
    addBoardedWindow(g, voidMat, darkWoodMat, 0.05, 1.65, -1.82, Math.PI);

    const postGeo = cachedGeo('cot_post', () => new THREE.BoxGeometry(0.24, 2.85, 0.24));
    for (const [px, pz, rz] of [
      [-2.12, 1.66, 0.04],
      [-2.12, -1.66, -0.03],
      [2.12, -1.66, 0.05],
    ]) {
      const p = new THREE.Mesh(postGeo, darkWoodMat);
      p.position.set(px, 1.56, pz);
      p.rotation.z = rz;
      p.castShadow = true;
      g.add(p);
    }

    const roofBack = new THREE.Mesh(cachedGeo('cot_roof_b', () => new THREE.BoxGeometry(5.1, 0.18, 2.55)), thatchMat);
    roofBack.position.set(-0.12, 3.24, -0.92);
    roofBack.rotation.x = 0.56;
    roofBack.rotation.z = -0.05;
    roofBack.castShadow = true;
    roofBack.receiveShadow = true;
    const roofFront = new THREE.Mesh(cachedGeo('cot_roof_f', () => new THREE.BoxGeometry(2.95, 0.18, 2.38)), thatchMat);
    roofFront.position.set(-1.12, 3.12, 0.94);
    roofFront.rotation.x = -0.62;
    roofFront.rotation.z = 0.09;
    roofFront.castShadow = true;
    roofFront.receiveShadow = true;
    g.add(roofBack, roofFront);

    const rafterGeo = cachedGeo('cot_raft', () => new THREE.BoxGeometry(0.12, 0.14, 2.45));
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(rafterGeo, darkWoodMat);
      r.position.set(0.55 + i * 0.52, 3.12 - i * 0.1, 0.88);
      r.rotation.x = -0.58 - (i % 2) * 0.12;
      r.rotation.y = (i - 1.5) * 0.08;
      r.castShadow = true;
      g.add(r);
    }

    const chimBase = new THREE.Mesh(cachedGeo('cot_chim1', () => new THREE.BoxGeometry(0.95, 3.25, 0.95)), darkStoneMat);
    chimBase.position.set(-2.55, 1.85, -0.75);
    chimBase.rotation.z = 0.04;
    chimBase.castShadow = true;
    const chimTop = new THREE.Mesh(cachedGeo('cot_chim2', () => new THREE.BoxGeometry(0.76, 1.35, 0.76)), stoneMat);
    chimTop.position.set(-2.64, 3.85, -0.75);
    chimTop.rotation.z = 0.09;
    chimTop.rotation.x = -0.05;
    chimTop.castShadow = true;
    g.add(chimBase, chimTop);

    // Extra side barrels & crate for lived-in medieval hamlet storytelling
    addBarrel(g, woodMat, ironMat, -1.65, 0.45, 2.35, 0.04);
    addCrate(g, woodMat, darkWoodMat, -0.95, 0.45, 2.28, 0.78, 0.25);

    addMossPatch(g, mossMat, -1.25, 3.55, -0.52, 1.8, 0.35, 1.15, -0.08);
    addMossPatch(g, mossMat, 0.95, 3.32, -1.12, 1.35, 0.32, 0.95, 0.06);
    addMossPatch(g, mossMat, 2.08, 1.52, 0.55, 0.75, 0.35, 1.25);
    addMossPatch(g, mossMat, -2.08, 0.42, 1.75, 1.1, 0.4, 0.75);
    addRubblePile(g, stoneMat, darkStoneMat, 2.45, 0.75, 8, 1.35, 2.1);
    addRubblePile(g, stoneMat, darkStoneMat, 1.25, 2.25, 5, 0.9, 5.4);
  } else if (kind === 'watchtower') {
    const base = new THREE.Mesh(cachedGeo('wt_base', () => new THREE.CylinderGeometry(1.95, 2.28, 1.8, 8)), darkStoneMat);
    base.position.y = 0.25;
    base.castShadow = true;
    base.receiveShadow = true;
    const upperBase = new THREE.Mesh(cachedGeo('wt_ubase', () => new THREE.CylinderGeometry(1.62, 1.88, 1.55, 8)), stoneMat);
    upperBase.position.y = 1.65;
    upperBase.rotation.z = 0.035;
    upperBase.castShadow = true;
    upperBase.receiveShadow = true;
    const archVoid = new THREE.Mesh(cachedGeo('wt_door', () => new THREE.BoxGeometry(0.96, 1.48, 0.45)), voidMat);
    archVoid.position.set(0, 0.95, 1.8);
    g.add(base, upperBase, archVoid);

    const stiltGeo = cachedGeo('wt_stilt', () => new THREE.CylinderGeometry(0.11, 0.14, 3.65, 8));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const st = new THREE.Mesh(stiltGeo, darkWoodMat);
      st.position.set(Math.cos(a) * 1.18, 3.65, Math.sin(a) * 1.18);
      st.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.06;
      st.rotation.x = i < 2 ? 0.04 : -0.05;
      st.castShadow = true;
      g.add(st);
    }

    const deck = new THREE.Mesh(cachedGeo('wt_deck', () => new THREE.BoxGeometry(3.25, 0.22, 3.25)), woodMat);
    deck.position.set(0.08, 4.78, -0.05);
    deck.rotation.z = -0.08;
    deck.rotation.x = 0.05;
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    const picketGeo = cachedGeo('wt_pick', () => new THREE.BoxGeometry(0.1, 0.88, 0.1));
    for (let p = 0; p < 10; p++) {
      if (p === 2 || p === 7) continue;
      const side = p < 5 ? -1 : 1;
      const off = ((p % 5) - 2) * 0.68;
      const pk = new THREE.Mesh(picketGeo, darkWoodMat);
      pk.position.set(off, 5.24 - side * 0.08, side * 1.48);
      pk.rotation.z = ((p % 3) - 1) * 0.22;
      pk.castShadow = true;
      g.add(pk);
    }
    const rail = new THREE.Mesh(cachedGeo('wt_rail', () => new THREE.BoxGeometry(2.65, 0.1, 0.12)), woodMat);
    rail.position.set(-0.18, 5.56, 1.48);
    rail.rotation.z = -0.14;
    g.add(rail);

    const bannerGeo = cachedGeo('wt_ban', () => {
      const s = new THREE.Shape();
      s.moveTo(-0.34, 0);
      s.lineTo(0.34, 0);
      s.lineTo(0.3, -1.35);
      s.lineTo(0.06, -0.96);
      s.lineTo(-0.18, -1.52);
      s.lineTo(-0.34, -0.9);
      s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false });
    });
    const banner = new THREE.Mesh(bannerGeo, pbr(accentHex, { roughness: 0.9, side: THREE.DoubleSide }));
    banner.position.set(-0.95, 4.82, 1.65);
    banner.rotation.x = 0.12;
    banner.castShadow = true;
    g.add(banner);

    for (let b = 0; b < 5; b++) {
      const a = (b / 6) * Math.PI * 2;
      const merl = new THREE.Mesh(cachedGeo('wt_merl', () => new THREE.BoxGeometry(0.62, 0.56, 0.38)), stoneMat);
      merl.position.set(Math.cos(a) * 1.62, 2.52, Math.sin(a) * 1.62);
      merl.rotation.y = -a + Math.PI / 2;
      merl.rotation.z = (b % 2) * 0.12;
      merl.castShadow = true;
      g.add(merl);
    }
    addCrate(g, woodMat, darkWoodMat, -1.65, 0.25, 1.55, 0.85, 0.4);
    addMossPatch(g, mossMat, -1.2, 2.48, 0.85, 1.15, 0.32, 0.95);
    addMossPatch(g, mossMat, 0.65, 4.92, -0.75, 1.25, 0.24, 1.1, -0.08);
    addRubblePile(g, stoneMat, darkStoneMat, 1.85, 1.45, 7, 1.25, 3.7);
  } else if (kind === 'chapel') {
    const slab = new THREE.Mesh(cachedGeo('chp_slab', () => new THREE.BoxGeometry(5.2, 1.1, 4.2)), darkStoneMat);
    slab.position.y = -0.22;
    slab.receiveShadow = true;
    g.add(slab);

    const archGeo = cachedGeo('chp_arch', () => {
      const s = new THREE.Shape();
      s.moveTo(-2.15, 0);
      s.lineTo(-2.15, 4.25);
      s.lineTo(-1.35, 4.65);
      s.lineTo(-0.45, 5.25);
      s.lineTo(0.32, 4.78);
      s.lineTo(1.25, 4.35);
      s.lineTo(2.15, 3.35);
      s.lineTo(2.15, 0);
      s.lineTo(1.25, 0);
      s.lineTo(1.25, 2.75);
      s.quadraticCurveTo(1.05, 3.95, 0, 4.35);
      s.quadraticCurveTo(-1.05, 3.95, -1.25, 2.75);
      s.lineTo(-1.25, 0);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.62, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
      geo.translate(0, 0, -0.31);
      return geo;
    });
    const arch = new THREE.Mesh(archGeo, stoneMat);
    arch.position.set(0, 0.25, -1.25);
    arch.castShadow = true;
    arch.receiveShadow = true;
    g.add(arch);

    const colTall = new THREE.Mesh(cachedGeo('chp_colt', () => new THREE.CylinderGeometry(0.34, 0.42, 3.15, 10)), stoneMat);
    colTall.position.set(-2.02, 1.85, 1.15);
    colTall.rotation.z = -0.05;
    colTall.castShadow = true;
    const colCap = new THREE.Mesh(cachedGeo('chp_cap', () => new THREE.BoxGeometry(0.95, 0.26, 0.95)), darkStoneMat);
    colCap.position.set(-2.1, 3.45, 1.15);
    colCap.rotation.z = -0.08;
    colCap.castShadow = true;
    const colStub = new THREE.Mesh(cachedGeo('chp_cols', () => new THREE.CylinderGeometry(0.36, 0.42, 1.48, 10)), stoneMat);
    colStub.position.set(2.02, 1.0, 1.15);
    colStub.rotation.x = 0.08;
    colStub.castShadow = true;
    g.add(colTall, colCap, colStub);

    const altar = new THREE.Mesh(cachedGeo('chp_alt', () => new THREE.BoxGeometry(1.55, 0.88, 0.82)), darkStoneMat);
    altar.position.set(0, 0.68, -0.2);
    altar.castShadow = true;
    const ember = new THREE.Mesh(
      cachedGeo('chp_emb', () => new THREE.SphereGeometry(0.14, 12, 10)),
      pbr(accentHex, { emissive: accentHex, emissiveIntensity: 1.6, roughness: 0.2 })
    );
    ember.position.set(0, 1.24, -0.2);
    g.add(altar, ember);

    const fallen = new THREE.Mesh(cachedGeo('chp_fall', () => new THREE.CylinderGeometry(0.32, 0.34, 2.25, 10)), stoneMat);
    fallen.rotation.z = Math.PI / 2;
    fallen.rotation.y = 0.48;
    fallen.position.set(1.15, 0.48, 1.85);
    fallen.castShadow = true;
    g.add(fallen);

    addMossPatch(g, mossMat, -0.85, 4.95, -1.25, 1.55, 0.38, 0.85, 0.24);
    addMossPatch(g, mossMat, 1.55, 3.62, -1.25, 1.1, 0.32, 0.78, -0.26);
    addMossPatch(g, mossMat, -1.9, 0.42, 0.25, 1.1, 0.36, 1.1);
    addRubblePile(g, stoneMat, darkStoneMat, 2.25, 0.35, 9, 1.45, 7.2);
  } else if (kind === 'keep') {
    // Crumbling Gothic Stone Gatehouse / Guardhouse with twin turrets & iron portcullis!
    const found = new THREE.Mesh(cachedGeo('kp_found', () => new THREE.BoxGeometry(6.8, 1.5, 4.2)), darkStoneMat);
    found.position.y = -0.28;
    found.receiveShadow = true;
    g.add(found);

    // Twin square corner bastions
    const towerGeo = cachedGeo('kp_tow', () => new THREE.BoxGeometry(2.05, 4.4, 2.55));
    const towL = new THREE.Mesh(towerGeo, stoneMat);
    towL.position.set(-2.3, 2.3, 0);
    towL.castShadow = true;
    towL.receiveShadow = true;
    const towR = new THREE.Mesh(towerGeo, stoneMat);
    towR.position.set(2.3, 2.15, 0);
    towR.scale.y = 0.86;
    towR.castShadow = true;
    towR.receiveShadow = true;
    g.add(towL, towR);

    // Central gatebridge over hollow dark archway
    const bridge = new THREE.Mesh(cachedGeo('kp_br', () => new THREE.BoxGeometry(2.8, 1.85, 1.95)), darkStoneMat);
    bridge.position.set(0, 3.15, 0);
    bridge.castShadow = true;
    bridge.receiveShadow = true;
    const gateVoid = new THREE.Mesh(cachedGeo('kp_void', () => new THREE.BoxGeometry(2.2, 2.28, 1.55)), voidMat);
    gateVoid.position.set(0, 1.25, 0);
    g.add(bridge, gateVoid);

    // Raised rusted iron portcullis gate bars
    const barGeo = cachedGeo('kp_bar', () => new THREE.CylinderGeometry(0.04, 0.04, 1.55, 6));
    for (let i = -3; i <= 3; i++) {
      const bar = new THREE.Mesh(barGeo, ironMat);
      bar.position.set(i * 0.3, 1.65, 0.65);
      bar.castShadow = true;
      g.add(bar);
    }
    for (const cy of [1.2, 1.95]) {
      const cross = new THREE.Mesh(cachedGeo('kp_cross', () => new THREE.BoxGeometry(2.15, 0.08, 0.08)), ironMat);
      cross.position.set(0, cy, 0.65);
      g.add(cross);
    }

    // Broken battlement crenels along left turret & bridge
    const crenGeo = cachedGeo('kp_cren', () => new THREE.BoxGeometry(0.55, 0.62, 0.42));
    for (const [cx, cy, cz] of [
      [-2.95, 4.78, 1.0],
      [-1.7, 4.78, 1.0],
      [-2.95, 4.78, -1.0],
      [-0.65, 4.35, 0.78],
      [0.65, 4.35, 0.78],
      [1.7, 4.15, 1.0],
    ]) {
      const c = new THREE.Mesh(crenGeo, stoneMat);
      c.position.set(cx, cy, cz);
      c.castShadow = true;
      g.add(c);
    }

    // Hanging weathered house banner beside gate
    const ban = new THREE.Mesh(
      cachedGeo('kp_ban', () => new THREE.BoxGeometry(0.62, 1.65, 0.04)),
      pbr(accentHex, { roughness: 0.9, side: THREE.DoubleSide })
    );
    ban.position.set(-2.3, 2.75, 1.32);
    ban.rotation.x = 0.04;
    ban.castShadow = true;
    g.add(ban);

    addMossPatch(g, mossMat, -2.2, 4.55, -0.35, 1.4, 0.3, 1.1);
    addMossPatch(g, mossMat, 2.35, 4.05, 0.25, 1.35, 0.32, 1.2);
    addRubblePile(g, stoneMat, darkStoneMat, 3.1, 1.8, 9, 1.4, 8.2);
    addRubblePile(g, stoneMat, darkStoneMat, -1.65, 2.05, 5, 0.95, 1.7);
  } else if (kind === 'windmill') {
    // Abandoned Gothic Windmill with slowly creaking crooked sails!
    const base = new THREE.Mesh(cachedGeo('wm_base', () => new THREE.CylinderGeometry(2.05, 2.55, 2.8, 12)), stoneMat);
    base.position.y = 0.75;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const upper = new THREE.Mesh(cachedGeo('wm_up', () => new THREE.CylinderGeometry(1.45, 2.0, 3.4, 12)), plasterMat);
    upper.position.y = 3.55;
    upper.castShadow = true;
    upper.receiveShadow = true;
    g.add(upper);

    // Timber cross-beams wrapping upper plaster tower
    const beltGeo = cachedGeo('wm_belt', () => new THREE.TorusGeometry(1.75, 0.1, 6, 12));
    const belt = new THREE.Mesh(beltGeo, darkWoodMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 2.95;
    g.add(belt);

    const roof = new THREE.Mesh(cachedGeo('wm_roof', () => new THREE.ConeGeometry(1.92, 2.25, 12)), slateMat);
    roof.position.y = 6.15;
    roof.castShadow = true;
    g.add(roof);

    const door = new THREE.Mesh(cachedGeo('wm_door', () => new THREE.BoxGeometry(0.95, 1.65, 0.35)), darkWoodMat);
    door.position.set(0, 0.95, 2.22);
    g.add(door);
    addBoardedWindow(g, voidMat, darkWoodMat, 0, 3.9, 1.72, 0);

    // Rotating sail hub mounted cleanly on upper facade
    const hub = new THREE.Group();
    hub.position.set(0, 4.95, 1.78);
    const axle = new THREE.Mesh(cachedGeo('wm_axle', () => new THREE.CylinderGeometry(0.2, 0.22, 0.65, 10)), ironMat);
    axle.rotation.x = Math.PI / 2;
    hub.add(axle);

    const sparGeo = cachedGeo('wm_spar', () => new THREE.BoxGeometry(0.14, 3.65, 0.12));
    const sailGeo = cachedGeo('wm_sail', () => new THREE.BoxGeometry(0.68, 2.65, 0.03));
    const sailMat = pbr(0xa89674, { roughness: 0.95, side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2 + 0.22;
      const spar = new THREE.Mesh(sparGeo, darkWoodMat);
      spar.position.y = 1.65;
      spar.castShadow = true;
      arm.add(spar);
      // One tattered/broken vane gives great abandoned silhouette!
      const sailLen = i === 2 ? 0.55 : 1.0;
      const cloth = new THREE.Mesh(sailGeo, sailMat);
      cloth.scale.y = sailLen;
      cloth.position.set(0.36, 1.95 * sailLen + 0.45, 0.04);
      cloth.rotation.y = 0.14;
      cloth.castShadow = true;
      arm.add(cloth);
      hub.add(arm);
    }
    g.add(hub);
    g.userData.spinSails = hub;

    addBarrel(g, woodMat, ironMat, 1.8, 0.15, 1.95);
    addBarrel(g, woodMat, ironMat, 2.35, 0.15, 1.62, 0.08);
    addMossPatch(g, mossMat, -1.35, 1.75, 1.15, 1.25, 0.35, 0.9);
    addRubblePile(g, stoneMat, darkStoneMat, -1.9, 1.85, 6, 1.1, 4.4);
  } else if (kind === 'crypt') {
    // Mossy Gothic Mausoleum / Stone Crypt with glowing barred entrance & urn finials
    const plinth = new THREE.Mesh(cachedGeo('cr_plinth', () => new THREE.BoxGeometry(5.1, 1.15, 4.35)), darkStoneMat);
    plinth.position.y = -0.18;
    plinth.receiveShadow = true;
    const step = new THREE.Mesh(cachedGeo('cr_step', () => new THREE.BoxGeometry(3.2, 0.28, 0.9)), stoneMat);
    step.position.set(0, 0.32, 2.18);
    g.add(plinth, step);

    const hall = new THREE.Mesh(cachedGeo('cr_hall', () => new THREE.BoxGeometry(4.35, 2.65, 3.6)), stoneMat);
    hall.position.set(0, 1.55, -0.15);
    hall.castShadow = true;
    hall.receiveShadow = true;
    g.add(hall);

    // Pitched stone slab gable roof
    const gableGeo = cachedGeo('cr_gable', () => {
      const s = new THREE.Shape();
      s.moveTo(-2.45, 0);
      s.lineTo(0, 1.48);
      s.lineTo(2.45, 0);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 4.1, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
      geo.translate(0, 0, -2.05);
      return geo;
    });
    const gable = new THREE.Mesh(gableGeo, darkStoneMat);
    gable.position.set(0, 2.84, -0.12);
    gable.castShadow = true;
    gable.receiveShadow = true;
    g.add(gable);

    // Flanking fluted front pillars + wrought-iron barred tomb doorway
    const colGeo = cachedGeo('cr_col', () => new THREE.CylinderGeometry(0.24, 0.28, 2.55, 10));
    for (const dx of [-1.22, 1.22]) {
      const c = new THREE.Mesh(colGeo, stoneMat);
      c.position.set(dx, 1.52, 1.72);
      c.castShadow = true;
      g.add(c);
    }
    const doorVoid = new THREE.Mesh(cachedGeo('cr_void', () => new THREE.BoxGeometry(1.55, 2.15, 0.25)), voidMat);
    doorVoid.position.set(0, 1.32, 1.62);
    g.add(doorVoid);
    const barGeo = cachedGeo('cr_bar', () => new THREE.CylinderGeometry(0.032, 0.032, 2.12, 6));
    for (let b = -2; b <= 2; b++) {
      const bar = new THREE.Mesh(barGeo, ironMat);
      bar.position.set(b * 0.28, 1.32, 1.76);
      g.add(bar);
    }
    // Faint eerie interior accent glow
    const tombGlow = new THREE.Mesh(
      cachedGeo('cr_glow', () => new THREE.SphereGeometry(0.22, 10, 8)),
      pbr(accentHex, { emissive: accentHex, emissiveIntensity: 2.0, roughness: 0.2 })
    );
    tombGlow.position.set(0, 1.05, 1.38);
    g.add(tombGlow);

    // Roof stone cross finial
    const crossV = new THREE.Mesh(cachedGeo('cr_cv', () => new THREE.BoxGeometry(0.18, 1.05, 0.16)), stoneMat);
    crossV.position.set(0, 4.72, 1.82);
    crossV.rotation.z = 0.1;
    const crossH = new THREE.Mesh(cachedGeo('cr_ch', () => new THREE.BoxGeometry(0.68, 0.16, 0.16)), stoneMat);
    crossH.position.set(0, 4.88, 1.82);
    crossH.rotation.z = 0.1;
    g.add(crossV, crossH);

    addMossPatch(g, mossMat, -1.3, 3.45, 0.55, 1.45, 0.32, 1.4, 0.45);
    addMossPatch(g, mossMat, 1.25, 3.25, -0.85, 1.25, 0.3, 1.2, -0.45);
    addRubblePile(g, stoneMat, darkStoneMat, -2.55, 1.4, 6, 1.1, 3.3);
  } else if (kind === 'smith') {
    // Abandoned Blacksmith Forge Shelter with glowing hearth furnace, anvil & barrels
    const floor = new THREE.Mesh(cachedGeo('sm_fl', () => new THREE.BoxGeometry(5.2, 1.0, 3.9)), darkStoneMat);
    floor.position.y = -0.2;
    floor.receiveShadow = true;
    g.add(floor);

    // 4 heavy timber corner posts holding sagging open-air slate roof
    const postGeo = cachedGeo('sm_post', () => new THREE.BoxGeometry(0.26, 2.7, 0.26));
    for (const [px, pz, rz] of [
      [-2.25, 1.55, 0.04],
      [2.25, 1.55, -0.05],
      [-2.25, -1.55, -0.03],
      [2.25, -1.55, 0.04],
    ]) {
      const p = new THREE.Mesh(postGeo, darkWoodMat);
      p.position.set(px, 1.48, pz);
      p.rotation.z = rz;
      p.castShadow = true;
      g.add(p);
    }

    const roof = new THREE.Mesh(cachedGeo('sm_roof', () => new THREE.BoxGeometry(5.55, 0.2, 4.4)), slateMat);
    roof.position.set(0, 3.05, 0);
    roof.rotation.x = 0.24;
    roof.rotation.z = -0.05;
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);

    // Stone forge hearth furnace with smoldering coal bed
    const hearth = new THREE.Mesh(cachedGeo('sm_hrth', () => new THREE.BoxGeometry(1.65, 1.6, 1.35)), stoneMat);
    hearth.position.set(-1.35, 1.05, -0.65);
    hearth.castShadow = true;
    const hood = new THREE.Mesh(cachedGeo('sm_hood', () => new THREE.ConeGeometry(1.05, 1.9, 4)), darkStoneMat);
    hood.position.set(-1.35, 2.85, -0.65);
    hood.rotation.y = Math.PI / 4;
    hood.castShadow = true;
    const coals = new THREE.Mesh(
      cachedGeo('sm_coal', () => new THREE.SphereGeometry(0.42, 12, 10)),
      pbr(0xff5a18, { emissive: 0xff4c08, emissiveIntensity: 2.2, roughness: 0.4 })
    );
    coals.scale.set(1.25, 0.35, 0.85);
    coals.position.set(-1.35, 1.88, -0.55);
    g.add(hearth, hood, coals);
    g.userData.flickerFlame = coals;

    // Iron anvil resting on stump block
    const stump = new THREE.Mesh(cachedGeo('sm_stmp', () => new THREE.CylinderGeometry(0.32, 0.36, 0.65, 10)), woodMat);
    stump.position.set(0.85, 0.55, 0.25);
    stump.castShadow = true;
    const anvil = new THREE.Mesh(cachedGeo('sm_anv', () => new THREE.BoxGeometry(0.76, 0.34, 0.34)), ironMat);
    anvil.position.set(0.85, 1.02, 0.25);
    anvil.castShadow = true;
    g.add(stump, anvil);

    addBarrel(g, woodMat, ironMat, 2.0, 0.26, -0.9);
    addCrate(g, woodMat, darkWoodMat, 1.85, 0.26, 0.95, 0.82, -0.2);
    addMossPatch(g, mossMat, 1.15, 3.22, -0.75, 1.6, 0.26, 1.25);
  } else {
    // Collapsed old mossy village well
    const curb = new THREE.Mesh(cachedGeo('well_curb', () => new THREE.CylinderGeometry(1.12, 1.22, 1.28, 12, 1, true)), stoneMat);
    curb.position.y = 0.35;
    curb.material = pbr(0xffffff, { map: stoneB.map, bumpMap: stoneB.bumpMap, bumpScale: 0.09, roughness: 0.92, side: THREE.DoubleSide });
    curb.castShadow = true;
    curb.receiveShadow = true;
    const rim = new THREE.Mesh(cachedGeo('well_rim', () => new THREE.TorusGeometry(1.08, 0.16, 8, 16)), darkStoneMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.96;
    const waterVoid = new THREE.Mesh(cachedGeo('well_wat', () => new THREE.CircleGeometry(0.95, 16)), voidMat);
    waterVoid.rotation.x = -Math.PI / 2;
    waterVoid.position.y = 0.56;
    g.add(curb, rim, waterVoid);

    for (const [dx, rz] of [
      [-1.08, 0.08],
      [1.08, -0.06],
    ]) {
      const post = new THREE.Mesh(cachedGeo('well_post', () => new THREE.CylinderGeometry(0.085, 0.1, 2.05, 8)), darkWoodMat);
      post.position.set(dx, 1.82, 0);
      post.rotation.z = rz;
      post.castShadow = true;
      g.add(post);
    }
    const winch = new THREE.Mesh(cachedGeo('well_win', () => new THREE.CylinderGeometry(0.055, 0.055, 2.28, 8)), ironMat);
    winch.rotation.z = Math.PI / 2 + 0.06;
    winch.position.set(0, 2.15, 0);
    g.add(winch);

    const roofA = new THREE.Mesh(cachedGeo('well_ra', () => new THREE.BoxGeometry(2.65, 0.12, 1.28)), thatchMat);
    roofA.position.set(0, 2.95, -0.45);
    roofA.rotation.x = 0.52;
    roofA.rotation.z = -0.07;
    roofA.castShadow = true;
    const roofB = new THREE.Mesh(cachedGeo('well_rb', () => new THREE.BoxGeometry(2.05, 0.12, 1.15)), thatchMat);
    roofB.position.set(-0.22, 2.86, 0.44);
    roofB.rotation.x = -0.58;
    roofB.rotation.z = 0.11;
    roofB.castShadow = true;
    g.add(roofA, roofB);

    addMossPatch(g, mossMat, -0.45, 3.16, -0.35, 1.35, 0.28, 0.85, -0.08);
    addMossPatch(g, mossMat, 0.88, 0.96, 0.58, 0.55, 0.22, 0.48);
    addRubblePile(g, stoneMat, darkStoneMat, 1.35, 0.85, 4, 0.65, 1.9);
  }

  return g;
}

export function createTerrainDetail3D(
  kind: TerrainDetailKind,
  foliageHex: string,
  trunkHex: number,
  accentHex: string
): THREE.Group {
  const g = new THREE.Group();
  const trunkStr = `#${new THREE.Color(trunkHex).getHexString()}`;
  const barkB = getBarkBundle(trunkStr);
  const mossB = getFoliageBundle(foliageHex, '#6aa148');
  const woodB = getWoodBundle('#59422e');
  const stoneB = getStoneBundle('#666a65', '#3d5837');
  const darkStoneB = getStoneBundle('#444743', '#2a3d27');

  const barkMat = pbr(0xffffff, { map: barkB.map, bumpMap: barkB.bumpMap, bumpScale: 0.085, roughness: 0.92 });
  const woodMat = pbr(0xffffff, { map: woodB.map, bumpMap: woodB.bumpMap, bumpScale: 0.075, roughness: 0.9 });
  const darkWoodMat = pbr(0x3a2b1f, { bumpMap: woodB.bumpMap, bumpScale: 0.08, roughness: 0.94 });
  const mossMat = pbr(0xffffff, { map: mossB.map, bumpMap: mossB.bumpMap, bumpScale: 0.06, roughness: 0.88 });
  const stoneMat = pbr(0xffffff, { map: stoneB.map, bumpMap: stoneB.bumpMap, bumpScale: 0.085, roughness: 0.92 });
  const darkStoneMat = pbr(0xffffff, { map: darkStoneB.map, bumpMap: darkStoneB.bumpMap, bumpScale: 0.09, roughness: 0.95 });
  const ironMat = pbr(0x27262a, { roughness: 0.42, metalness: 0.85 });

  if (kind === 'stone_wall') {
    // Crumbling dressed-stone medieval wall with buttress piers, broken cap stones & moss
    const base = new THREE.Mesh(cachedGeo('sw_base', () => new THREE.BoxGeometry(5.6, 0.9, 0.85)), darkStoneMat);
    base.position.y = -0.1;
    base.receiveShadow = true;
    const body = new THREE.Mesh(cachedGeo('sw_body', () => new THREE.BoxGeometry(5.15, 1.32, 0.62)), stoneMat);
    body.position.y = 0.82;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(base, body);

    const pierGeo = cachedGeo('sw_pier', () => new THREE.BoxGeometry(0.86, 2.05, 0.94));
    const capGeo = cachedGeo('sw_cap', () => new THREE.ConeGeometry(0.68, 0.42, 4));
    for (const px of [-2.55, 2.55]) {
      const pier = new THREE.Mesh(pierGeo, darkStoneMat);
      pier.position.set(px, 0.95, 0);
      pier.castShadow = true;
      pier.receiveShadow = true;
      const cap = new THREE.Mesh(capGeo, stoneMat);
      cap.position.set(px, 2.18, 0);
      cap.rotation.y = Math.PI / 4;
      cap.castShadow = true;
      g.add(pier, cap);
    }

    // Uneven notched top stones simulating age & collapse
    const notchGeo = cachedGeo('sw_notch', () => new THREE.BoxGeometry(0.75, 0.36, 0.66));
    for (const [nx, rot] of [
      [-1.55, 0.04],
      [-0.25, -0.06],
      [1.25, 0.08],
    ]) {
      const nt = new THREE.Mesh(notchGeo, stoneMat);
      nt.position.set(nx, 1.56, 0);
      nt.rotation.z = rot;
      nt.castShadow = true;
      g.add(nt);
    }
    addMossPatch(g, mossMat, -0.95, 1.55, 0.14, 1.45, 0.25, 0.68);
    addMossPatch(g, mossMat, 1.75, 1.48, -0.1, 1.15, 0.22, 0.65);
    addRubblePile(g, stoneMat, darkStoneMat, 0.45, 0.72, 5, 1.1, 2.4);
  } else if (kind === 'stone_pillar_row') {
    // Ancient ruined colonnade archway stub
    const curb = new THREE.Mesh(cachedGeo('spr_curb', () => new THREE.BoxGeometry(4.8, 0.68, 1.1)), darkStoneMat);
    curb.position.y = -0.04;
    curb.receiveShadow = true;
    g.add(curb);
    const heights = [3.15, 1.85, 3.05];
    const xs = [-1.85, 0, 1.85];
    for (let i = 0; i < 3; i++) {
      const col = new THREE.Mesh(cachedGeo('spr_col', () => new THREE.CylinderGeometry(0.28, 0.34, 1, 10)), stoneMat);
      col.scale.y = heights[i];
      col.position.set(xs[i], heights[i] / 2 + 0.24, 0);
      col.rotation.z = (i - 1) * 0.03;
      col.castShadow = true;
      col.receiveShadow = true;
      g.add(col);
    }
    const lintel = new THREE.Mesh(cachedGeo('spr_lint', () => new THREE.BoxGeometry(2.35, 0.46, 0.72)), darkStoneMat);
    lintel.position.set(-1.1, 3.45, 0);
    lintel.rotation.z = -0.07;
    lintel.castShadow = true;
    g.add(lintel);
    addMossPatch(g, mossMat, -1.25, 3.74, 0, 1.45, 0.24, 0.68);
    addRubblePile(g, stoneMat, darkStoneMat, 0.3, 0.85, 6, 1.0, 4.9);
  } else if (kind === 'iron_fence') {
    // Gothic wrought-iron cemetery fence over mossy dwarf stone wall
    const wall = new THREE.Mesh(cachedGeo('if_wall', () => new THREE.BoxGeometry(4.8, 0.78, 0.46)), stoneMat);
    wall.position.y = 0.25;
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);
    const pierGeo = cachedGeo('if_pier', () => new THREE.BoxGeometry(0.62, 1.85, 0.62));
    for (const px of [-2.25, 2.25]) {
      const p = new THREE.Mesh(pierGeo, darkStoneMat);
      p.position.set(px, 0.82, 0);
      p.castShadow = true;
      const cap = new THREE.Mesh(cachedGeo('if_cap', () => new THREE.BoxGeometry(0.76, 0.18, 0.76)), stoneMat);
      cap.position.set(px, 1.8, 0);
      g.add(p, cap);
    }
    const spearGeo = cachedGeo('if_spear', () => new THREE.CylinderGeometry(0.032, 0.038, 1.42, 6));
    const tipGeo = cachedGeo('if_tip', () => new THREE.ConeGeometry(0.065, 0.22, 4));
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.36;
      const tilt = i === 1 ? 0.18 : i === -2 ? -0.14 : 0;
      const bar = new THREE.Mesh(spearGeo, ironMat);
      bar.position.set(x, 1.25, 0);
      bar.rotation.z = tilt;
      bar.castShadow = true;
      const tip = new THREE.Mesh(tipGeo, ironMat);
      tip.position.set(x - Math.sin(tilt) * 0.74, 2.02, 0);
      tip.rotation.z = tilt;
      g.add(bar, tip);
    }
    const hBar = new THREE.Mesh(cachedGeo('if_hbar', () => new THREE.BoxGeometry(4.2, 0.06, 0.06)), ironMat);
    hBar.position.set(0, 1.62, 0);
    g.add(hBar);
    addMossPatch(g, mossMat, -1.1, 0.68, 0.18, 1.0, 0.18, 0.45);
  } else if (kind === 'wood_fence_long') {
    // Extended weathered split-rail ranch/hamlet timber fence
    const postGeo = cachedGeo('wfl_post', () => new THREE.BoxGeometry(0.16, 1.45, 0.16));
    for (const [px, hSc, rz] of [
      [-2.35, 1.08, 0.04],
      [-0.8, 0.96, -0.07],
      [0.8, 1.02, 0.09],
      [2.35, 0.94, -0.06],
    ]) {
      const p = new THREE.Mesh(postGeo, darkWoodMat);
      p.scale.y = hSc;
      p.position.set(px, 0.56 * hSc, 0);
      p.rotation.z = rz;
      p.castShadow = true;
      g.add(p);
    }
    const rLong = cachedGeo('wfl_rail', () => new THREE.BoxGeometry(4.9, 0.11, 0.08));
    const top = new THREE.Mesh(rLong, woodMat);
    top.position.set(0, 0.96, 0.09);
    top.rotation.z = -0.025;
    top.castShadow = true;
    const mid = new THREE.Mesh(rLong, woodMat);
    mid.position.set(0, 0.52, 0.09);
    mid.rotation.z = 0.02;
    mid.castShadow = true;
    g.add(top, mid);
    addMossPatch(g, mossMat, -1.6, 0.14, 0.18, 0.85, 0.2, 0.45);
  } else if (kind === 'boulder_cluster') {
    // Layered realistic dark-granite boulder outcrop with moss caps & scree rocks
    const rockGeoA = cachedGeo('bc_rock_a', () => displaceOrganic(new THREE.SphereGeometry(1.0, 22, 16), 0.24, 2.7, 4));
    const rockGeoB = cachedGeo('bc_rock_b', () => displaceOrganic(new THREE.SphereGeometry(0.8, 18, 14), 0.2, 3.2, 9));
    const r1 = new THREE.Mesh(rockGeoA, stoneMat);
    r1.scale.set(1.35, 1.05, 1.15);
    r1.position.set(-0.35, 0.48, 0);
    r1.castShadow = true;
    r1.receiveShadow = true;
    const r2 = new THREE.Mesh(rockGeoB, darkStoneMat);
    r2.scale.set(1.1, 1.35, 0.95);
    r2.position.set(0.85, 0.42, -0.35);
    r2.rotation.y = 1.2;
    r2.castShadow = true;
    r2.receiveShadow = true;
    const r3 = new THREE.Mesh(rockGeoB, stoneMat);
    r3.scale.set(0.95, 0.65, 0.9);
    r3.position.set(0.35, 0.2, 0.78);
    r3.castShadow = true;
    g.add(r1, r2, r3);
    addMossPatch(g, mossMat, -0.45, 1.28, -0.05, 1.45, 0.28, 1.1);
    addMossPatch(g, mossMat, 0.85, 1.24, -0.35, 0.95, 0.22, 0.85);
    addRubblePile(g, stoneMat, darkStoneMat, 0.1, 0.35, 6, 1.75, 5.1);
  } else if (kind === 'cliff_arch') {
    // Dramatic jagged slate rock spire formation rising cleanly out of hills
    const cragGeo = cachedGeo('ca_crag', () => displaceOrganic(new THREE.ConeGeometry(1.4, 3.8, 14, 4), 0.24, 2.2, 13));
    const main = new THREE.Mesh(cragGeo, darkStoneMat);
    main.position.set(0, 1.35, 0);
    main.scale.set(1.25, 1.0, 0.88);
    main.rotation.z = -0.14;
    main.castShadow = true;
    main.receiveShadow = true;
    const flank = new THREE.Mesh(cragGeo, stoneMat);
    flank.position.set(1.45, 0.78, 0.25);
    flank.scale.set(0.82, 0.68, 0.72);
    flank.rotation.z = 0.22;
    flank.castShadow = true;
    g.add(main, flank);
    addMossPatch(g, mossMat, 0.9, 1.15, 0.3, 1.25, 0.25, 0.95);
    addRubblePile(g, stoneMat, darkStoneMat, -0.5, 0.85, 7, 1.85, 6.2);
  } else if (kind === 'gravestone_cluster') {
    // Weathered tilted gothic headstones & cross marker
    const archStone = cachedGeo('gs_arch', () => {
      const s = new THREE.Shape();
      s.moveTo(-0.34, 0);
      s.lineTo(-0.34, 0.82);
      s.absarc(0, 0.82, 0.34, Math.PI, 0, true);
      s.lineTo(0.34, 0);
      s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
    });
    const specs: [number, number, number, number, number][] = [
      [-0.78, -0.25, 0.15, 0.09, 1.0],
      [0.25, 0.35, -0.35, -0.14, 0.82],
      [0.95, -0.45, 0.45, 0.06, 1.15],
    ];
    for (const [gx, gz, ry, rz, sc] of specs) {
      const hs = new THREE.Mesh(archStone, sc > 1.05 ? darkStoneMat : stoneMat);
      hs.position.set(gx, -0.05, gz);
      hs.rotation.set(0, ry, rz);
      hs.scale.setScalar(sc);
      hs.castShadow = true;
      hs.receiveShadow = true;
      g.add(hs);
    }
    const cv = new THREE.Mesh(cachedGeo('gs_cv', () => new THREE.BoxGeometry(0.14, 1.25, 0.12)), darkStoneMat);
    cv.position.set(-0.22, 0.56, -0.82);
    cv.rotation.z = -0.12;
    cv.castShadow = true;
    const ch = new THREE.Mesh(cachedGeo('gs_ch', () => new THREE.BoxGeometry(0.62, 0.14, 0.12)), darkStoneMat);
    ch.position.set(-0.28, 0.88, -0.82);
    ch.rotation.z = -0.12;
    g.add(cv, ch);
    addMossPatch(g, mossMat, -0.78, 0.06, -0.15, 0.55, 0.14, 0.45);
  } else if (kind === 'wagon') {
    // Broken abandoned wooden supply cart with iron-rimmed spoked wheels & spilled cargo
    const bed = new THREE.Mesh(cachedGeo('wg_bed', () => new THREE.BoxGeometry(2.65, 0.16, 1.55)), woodMat);
    bed.position.set(0, 0.62, 0);
    bed.rotation.z = -0.11;
    bed.castShadow = true;
    bed.receiveShadow = true;
    g.add(bed);
    const sideGeo = cachedGeo('wg_side', () => new THREE.BoxGeometry(2.65, 0.55, 0.1));
    for (const sz of [-0.74, 0.74]) {
      const side = new THREE.Mesh(sideGeo, darkWoodMat);
      side.position.set(0, 0.92, sz);
      side.rotation.z = -0.11;
      side.castShadow = true;
      g.add(side);
    }
    const wheelRimGeo = cachedGeo('wg_rim', () => new THREE.TorusGeometry(0.56, 0.065, 8, 16));
    const spokeGeo = cachedGeo('wg_spk', () => new THREE.BoxGeometry(0.055, 1.06, 0.055));
    const makeWheel = () => {
      const wg = new THREE.Group();
      wg.add(new THREE.Mesh(wheelRimGeo, ironMat));
      for (let i = 0; i < 4; i++) {
        const sp = new THREE.Mesh(spokeGeo, woodMat);
        sp.rotation.z = (i * Math.PI) / 4;
        wg.add(sp);
      }
      return wg;
    };
    const wIntact = makeWheel();
    wIntact.position.set(0.35, 0.58, 0.88);
    const wIntact2 = makeWheel();
    wIntact2.position.set(0.35, 0.58, -0.88);
    // One wheel snapped off resting flat beside the tilted axle!
    const wBroken = makeWheel();
    wBroken.rotation.x = Math.PI / 2 - 0.12;
    wBroken.position.set(-1.35, 0.08, 1.15);
    g.add(wIntact, wIntact2, wBroken);

    addBarrel(g, woodMat, ironMat, -0.45, 0.78, -0.15, 0.2);
    addCrate(g, woodMat, darkWoodMat, 0.55, 0.72, 0.12, 0.78, 0.32);
    addBarrel(g, woodMat, ironMat, -1.75, 0.22, -0.45, 1.38);
  } else if (kind === 'crate_barrel_stack') {
    addCrate(g, woodMat, darkWoodMat, -0.48, 0, -0.12, 1.0, 0.2);
    addCrate(g, woodMat, darkWoodMat, -0.35, 0.68, -0.18, 0.76, -0.42);
    addBarrel(g, woodMat, ironMat, 0.42, 0, -0.15);
    addBarrel(g, woodMat, ironMat, 0.22, 0, 0.52, 0.05);
    addCrate(g, woodMat, darkWoodMat, 0.92, 0, 0.45, 0.72, 0.65);
  } else if (kind === 'brazier') {
    // Iron war brazier / street beacon with flickering warm glowing coals!
    const base = new THREE.Mesh(cachedGeo('brz_base', () => new THREE.CylinderGeometry(0.45, 0.62, 0.55, 8)), darkStoneMat);
    base.position.y = 0.24;
    base.castShadow = true;
    const stem = new THREE.Mesh(cachedGeo('brz_stem', () => new THREE.CylinderGeometry(0.14, 0.18, 1.15, 8)), ironMat);
    stem.position.y = 0.95;
    stem.castShadow = true;
    const bowl = new THREE.Mesh(cachedGeo('brz_bowl', () => new THREE.CylinderGeometry(0.55, 0.26, 0.48, 8)), ironMat);
    bowl.position.y = 1.62;
    bowl.castShadow = true;
    const coals = new THREE.Mesh(
      cachedGeo('brz_coal', () => new THREE.SphereGeometry(0.38, 12, 10)),
      pbr(0xff8428, { emissive: 0xff5a0a, emissiveIntensity: 2.5, roughness: 0.25 })
    );
    coals.scale.set(1.05, 0.52, 1.05);
    coals.position.y = 1.88;
    const flame = new THREE.Mesh(
      cachedGeo('brz_flm', () => new THREE.ConeGeometry(0.32, 0.85, 8)),
      new THREE.MeshBasicMaterial({
        color: 0xffcf5c,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    flame.position.y = 2.28;
    g.add(base, stem, bowl, coals, flame);
    g.userData.flickerFlame = flame;
  } else if (kind === 'signpost') {
    const post = new THREE.Mesh(cachedGeo('sp_post', () => new THREE.CylinderGeometry(0.08, 0.11, 2.75, 8)), darkWoodMat);
    post.position.y = 1.32;
    post.rotation.z = 0.05;
    post.castShadow = true;
    g.add(post);
    const boardGeo = cachedGeo('sp_brd', () => new THREE.BoxGeometry(1.18, 0.24, 0.06));
    const b1 = new THREE.Mesh(boardGeo, woodMat);
    b1.position.set(0.42, 2.22, 0);
    b1.rotation.z = 0.08;
    b1.castShadow = true;
    const b2 = new THREE.Mesh(boardGeo, woodMat);
    b2.position.set(-0.35, 1.86, 0.08);
    b2.rotation.y = 0.85;
    b2.rotation.z = -0.06;
    b2.castShadow = true;
    const arm = new THREE.Mesh(cachedGeo('sp_arm', () => new THREE.BoxGeometry(0.58, 0.07, 0.07)), ironMat);
    arm.position.set(0.26, 2.58, 0);
    const lantern = new THREE.Mesh(
      cachedGeo('sp_lan', () => new THREE.BoxGeometry(0.22, 0.3, 0.22)),
      pbr(accentHex, { emissive: accentHex, emissiveIntensity: 1.75, roughness: 0.2 })
    );
    lantern.position.set(0.48, 2.34, 0);
    g.add(b1, b2, arm, lantern);
  } else if (kind === 'shrub_cluster') {
    const puffGeo = cachedGeo('sh_puff', () => displaceOrganic(new THREE.SphereGeometry(0.62, 16, 12), 0.14, 3.8, 12));
    for (const [x, y, z, sx, sy] of [
      [0, 0.36, 0, 1.25, 0.9],
      [0.62, 0.26, 0.24, 0.88, 0.72],
      [-0.58, 0.28, -0.22, 0.92, 0.78],
      [0.12, 0.24, -0.58, 0.84, 0.68],
    ]) {
      const m = new THREE.Mesh(puffGeo, mossMat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sx * 0.92);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
    const budMat = pbr(accentHex, { emissive: accentHex, emissiveIntensity: 0.45, roughness: 0.42 });
    for (let i = 0; i < 4; i++) {
      const a = i * 1.55 + 0.3;
      const b = new THREE.Mesh(cachedGeo('sh_bud', () => new THREE.SphereGeometry(0.075, 8, 6)), budMat);
      b.position.set(Math.cos(a) * 0.65, 0.56 + (i % 2) * 0.15, Math.sin(a) * 0.55);
      g.add(b);
    }
  } else if (kind === 'log') {
    const log = new THREE.Mesh(cachedGeo('td_log', () => new THREE.CylinderGeometry(0.32, 0.38, 3.45, 12)), barkMat);
    log.rotation.z = Math.PI / 2 - 0.05;
    log.position.y = 0.22;
    log.castShadow = true;
    log.receiveShadow = true;
    const stub = new THREE.Mesh(cachedGeo('td_log_st', () => new THREE.CylinderGeometry(0.11, 0.14, 0.85, 8)), barkMat);
    stub.position.set(0.55, 0.45, 0.22);
    stub.rotation.set(0.65, 0, -0.4);
    g.add(log, stub);
    addMossPatch(g, mossMat, -0.35, 0.52, 0, 1.85, 0.22, 0.58);
  } else if (kind === 'stump') {
    const st = new THREE.Mesh(cachedGeo('td_stump', () => new THREE.CylinderGeometry(0.38, 0.58, 0.96, 12)), barkMat);
    st.position.y = 0.28;
    st.castShadow = true;
    st.receiveShadow = true;
    const cap = new THREE.Mesh(cachedGeo('td_st_cap', () => new THREE.CircleGeometry(0.37, 12)), pbr(0x8c6d4d, { roughness: 0.86 }));
    cap.rotation.x = -Math.PI / 2;
    cap.position.y = 0.765;
    g.add(st, cap);
    addMossPatch(g, mossMat, 0.34, 0.18, 0.22, 0.55, 0.24, 0.5);
  } else if (kind === 'fence') {
    const postGeo = cachedGeo('td_fpost', () => new THREE.BoxGeometry(0.14, 1.28, 0.14));
    for (const [x, hSc, rz] of [
      [-1.4, 1.0, 0.08],
      [0, 0.82, -0.14],
      [1.4, 1.04, 0.06],
    ]) {
      const p = new THREE.Mesh(postGeo, woodMat);
      p.scale.y = hSc;
      p.position.set(x, 0.48 * hSc, 0);
      p.rotation.z = rz;
      p.castShadow = true;
      g.add(p);
    }
    const rA = new THREE.Mesh(cachedGeo('td_frail', () => new THREE.BoxGeometry(2.95, 0.1, 0.08)), woodMat);
    rA.position.set(0, 0.76, 0.08);
    rA.rotation.z = -0.05;
    rA.castShadow = true;
    const rB = new THREE.Mesh(cachedGeo('td_frail2', () => new THREE.BoxGeometry(1.65, 0.1, 0.08)), woodMat);
    rB.position.set(-0.62, 0.36, 0.08);
    rB.rotation.z = -0.18;
    rB.castShadow = true;
    g.add(rA, rB);
  } else if (kind === 'grass') {
    const bladeGeo = cachedGeo('td_blade', () => new THREE.ConeGeometry(0.085, 0.62, 5));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const r = 0.18 + (i % 3) * 0.18;
      const bl = new THREE.Mesh(bladeGeo, mossMat);
      bl.position.set(Math.cos(a) * r, 0.24, Math.sin(a) * r);
      bl.scale.y = 0.75 + (i % 3) * 0.28;
      bl.rotation.set(Math.sin(a) * 0.28, a, -Math.cos(a) * 0.28);
      g.add(bl);
    }
    const budMat = pbr(accentHex, { emissive: accentHex, emissiveIntensity: 0.42, roughness: 0.45 });
    for (let b = 0; b < 3; b++) {
      const a = b * 2.1 + 0.5;
      const bud = new THREE.Mesh(cachedGeo('td_bud', () => new THREE.SphereGeometry(0.065, 8, 6)), budMat);
      bud.position.set(Math.cos(a) * 0.32, 0.42 + (b % 2) * 0.12, Math.sin(a) * 0.32);
      g.add(bud);
    }
  } else {
    const ledge = new THREE.Mesh(
      cachedGeo('td_ledge', () => displaceOrganic(new THREE.SphereGeometry(1.65, 22, 16), 0.28, 2.2, 11)),
      stoneMat
    );
    ledge.scale.set(1.65, 0.62, 1.18);
    ledge.position.y = 0.28;
    ledge.castShadow = true;
    ledge.receiveShadow = true;
    g.add(ledge);
    addMossPatch(g, mossMat, -0.25, 1.05, 0.05, 2.1, 0.26, 1.35);
    addMossPatch(g, mossMat, 1.25, 0.85, -0.25, 1.15, 0.24, 0.9);
  }

  return g;
}
