import * as THREE from 'three';
import { ELEMENT_META, RARITY_META } from './data';
import type { HeroVisualMods } from './gearSystem';
import type { ElementType, GearRarity, HeroDefinition, HeroId } from './types';

// Shared texture cache so procedural 512px maps are built once per hero style
const texCache = new Map<string, THREE.CanvasTexture>();

function makeTexture(key: string, size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void, isSRGB = true): THREE.CanvasTexture {
  const existing = texCache.get(key);
  if (existing) return existing;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}

interface HeroPalette {
  hairBase: string;
  hairHighlight: string;
  hairShadow: string;
  eyeIrisTop: string;
  eyeIrisBot: string;
  skinBase: string;
  skinShadow: string;
  clothMain: string;
  clothDark: string;
  mantleTop: string;
  mantleEdge: string;
  trimGold: string;
  liningAccent: string;
  leatherDark: string;
  leatherBoot: string;
  flowerColor: string;
  blouseColor: string;
}

const HERO_PALETTES: Record<HeroId, HeroPalette> = {
  duelist: {
    // Warm honey-peach skin matching the character reference under daylight
    hairBase: '#1b2038',
    hairHighlight: '#4e5d8f',
    hairShadow: '#0d101f',
    eyeIrisTop: '#821822',
    eyeIrisBot: '#e8434a',
    skinBase: '#e8b391',
    skinShadow: '#be8362',
    clothMain: '#232028',
    clothDark: '#121016',
    mantleTop: '#26222c',
    mantleEdge: '#433e4c',
    trimGold: '#dfb152',
    liningAccent: '#9c242b',
    leatherDark: '#3d2a20',
    leatherBoot: '#4d3627',
    flowerColor: '#d92828',
    blouseColor: '#ece0cc',
  },
  guardian: {
    // Rich sunlit bronze-tan skin
    hairBase: '#4d3422',
    hairHighlight: '#8c6642',
    hairShadow: '#26180f',
    eyeIrisTop: '#2a5c3a',
    eyeIrisBot: '#6bd988',
    skinBase: '#c68a5e',
    skinShadow: '#965d38',
    clothMain: '#1f4f3b',
    clothDark: '#112c20',
    mantleTop: '#1d3c2e',
    mantleEdge: '#3e6e58',
    trimGold: '#e5b850',
    liningAccent: '#8c2828',
    leatherDark: '#382518',
    leatherBoot: '#4f3522',
    flowerColor: '#e8a835',
    blouseColor: '#e8dfc9',
  },
  arcanist: {
    // Warm golden olive skin
    hairBase: '#202b54',
    hairHighlight: '#5872b8',
    hairShadow: '#0f142b',
    eyeIrisTop: '#9c3a14',
    eyeIrisBot: '#ff9642',
    skinBase: '#d9a176',
    skinShadow: '#a9704b',
    clothMain: '#202f5c',
    clothDark: '#111833',
    mantleTop: '#1d2442',
    mantleEdge: '#3d4c7d',
    trimGold: '#ecc05a',
    liningAccent: '#b8322e',
    leatherDark: '#332421',
    leatherBoot: '#45302a',
    flowerColor: '#ff5233',
    blouseColor: '#ebe5f0',
  },
  scout: {
    // Warm cinnamon caramel skin
    hairBase: '#4a2e23',
    hairHighlight: '#916044',
    hairShadow: '#24140e',
    eyeIrisTop: '#5c6b1c',
    eyeIrisBot: '#c9e048',
    skinBase: '#b87b52',
    skinShadow: '#875130',
    clothMain: '#314a30',
    clothDark: '#192919',
    mantleTop: '#2c3d29',
    mantleEdge: '#566e4e',
    trimGold: '#d6a451',
    liningAccent: '#8c3b20',
    leatherDark: '#3f2818',
    leatherBoot: '#593b25',
    flowerColor: '#e86f2c',
    blouseColor: '#ebe3ce',
  },
  weaver: {
    // Luminous warm peach-ivory skin
    hairBase: '#183847',
    hairHighlight: '#4f8fa3',
    hairShadow: '#0c1f29',
    eyeIrisTop: '#14697d',
    eyeIrisBot: '#69f0f7',
    skinBase: '#edc0a2',
    skinShadow: '#c78f71',
    clothMain: '#194d52',
    clothDark: '#0e2b2e',
    mantleTop: '#183d45',
    mantleEdge: '#438491',
    trimGold: '#ebd698',
    liningAccent: '#2c7c8c',
    leatherDark: '#383033',
    leatherBoot: '#4a4042',
    flowerColor: '#f5b8c8',
    blouseColor: '#f2f7f7',
  },
};

// Detailed anime/JRPG painted face texture with glossy irises, catchlights, lashes & rosy blush
function getFaceTexture(heroId: HeroId, p: HeroPalette): THREE.CanvasTexture {
  return makeTexture(`hero_face_${heroId}`, 512, (ctx, s) => {
    // Soft porcelain skin gradient
    const bg = ctx.createLinearGradient(0, 0, 0, s);
    bg.addColorStop(0, p.skinShadow);
    bg.addColorStop(0.24, p.skinBase);
    bg.addColorStop(0.76, p.skinBase);
    bg.addColorStop(1, p.skinShadow);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    // Subtle soft blush under eyes (centered on UV front = x=0.5 => s/2)
    for (const dir of [-1, 1]) {
      const bx = s * 0.5 + dir * s * 0.088;
      const by = s * 0.56;
      const blush = ctx.createRadialGradient(bx, by, 2, bx, by, s * 0.055);
      blush.addColorStop(0, 'rgba(235, 118, 112, 0.42)');
      blush.addColorStop(1, 'rgba(235, 118, 112, 0)');
      ctx.fillStyle = blush;
      ctx.beginPath();
      ctx.ellipse(bx, by, s * 0.055, s * 0.032, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Two expressive glossy eyes
    for (const dir of [-1, 1]) {
      const ex = s * 0.5 + dir * s * 0.072;
      const ey = s * 0.485;
      const rw = s * 0.052;
      const rh = s * 0.062;

      // Upper shadow crease
      ctx.strokeStyle = 'rgba(130, 82, 68, 0.48)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ex, ey - rh * 0.12, rw * 1.02, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      // Sclera (soft warm white)
      ctx.fillStyle = '#fcf8f5';
      ctx.beginPath();
      ctx.ellipse(ex, ey, rw, rh * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iris vertical gradient
      const ig = ctx.createLinearGradient(ex, ey - rh * 0.8, ex, ey + rh * 0.8);
      ig.addColorStop(0, '#1a0b12');
      ig.addColorStop(0.28, p.eyeIrisTop);
      ig.addColorStop(0.75, p.eyeIrisBot);
      ig.addColorStop(1, '#fff0c8');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.ellipse(ex, ey + rh * 0.04, rw * 0.68, rh * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pupil
      ctx.fillStyle = '#12080d';
      ctx.beginPath();
      ctx.ellipse(ex, ey + rh * 0.03, rw * 0.28, rh * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glossy catchlights (big upper-left + tiny lower-right)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.beginPath();
      ctx.ellipse(ex - rw * 0.26, ey - rh * 0.26, rw * 0.2, rh * 0.17, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + rw * 0.24, ey + rh * 0.28, rw * 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Thick crisp upper eyelash line + outer wing flick
      ctx.strokeStyle = '#17111a';
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - rw * 1.05 * dir, ey - rh * 0.18);
      ctx.quadraticCurveTo(ex, ey - rh * 1.08, ex + rw * 1.16 * dir, ey - rh * 0.05);
      ctx.stroke();

      // Subtle lower lash arc
      ctx.strokeStyle = 'rgba(38, 22, 26, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ex, ey + rh * 0.08, rw * 0.86, Math.PI * 0.2, Math.PI * 0.8);
      ctx.stroke();

      // Sculpted eyebrow
      ctx.strokeStyle = p.hairBase;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(ex - rw * 0.95 * dir, ey - rh * 1.38);
      ctx.quadraticCurveTo(ex, ey - rh * 1.56, ex + rw * 1.0 * dir, ey - rh * 1.16);
      ctx.stroke();
    }

    // Soft nose tip highlight & tiny nostril shade
    ctx.fillStyle = 'rgba(255, 250, 246, 0.58)';
    ctx.beginPath();
    ctx.ellipse(s * 0.5, s * 0.58, s * 0.008, s * 0.012, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(175, 118, 98, 0.45)';
    ctx.beginPath();
    ctx.ellipse(s * 0.5, s * 0.602, s * 0.011, s * 0.004, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft smiling RPG lips
    ctx.strokeStyle = '#ba6b66';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s * 0.468, s * 0.648);
    ctx.quadraticCurveTo(s * 0.5, s * 0.664, s * 0.532, s * 0.648);
    ctx.stroke();

    ctx.fillStyle = 'rgba(232, 130, 128, 0.32)';
    ctx.beginPath();
    ctx.ellipse(s * 0.5, s * 0.658, s * 0.024, s * 0.01, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

// Glossy anisotropic hair strand texture with bright halo band (exact look of frame 00:00–00:05!)
function getHairTexture(heroId: HeroId, p: HeroPalette): THREE.CanvasTexture {
  return makeTexture(`hero_hair_${heroId}`, 512, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, p.hairShadow);
    grad.addColorStop(0.28, p.hairBase);
    grad.addColorStop(0.45, p.hairHighlight);
    grad.addColorStop(0.55, p.hairBase);
    grad.addColorStop(0.85, p.hairShadow);
    grad.addColorStop(1, p.hairShadow);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    // Fine vertical silk strands
    for (let i = 0; i < 160; i++) {
      const x = (i / 160) * s;
      const bright = Math.sin(i * 1.7) * 0.5 + 0.5;
      ctx.strokeStyle = bright > 0.6 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.16)';
      ctx.lineWidth = 1.6 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + Math.sin(i) * 4, s);
      ctx.stroke();
    }

    // Crisp anime halo specular band across the crown
    const band = ctx.createLinearGradient(0, s * 0.37, 0, s * 0.49);
    band.addColorStop(0, 'rgba(255,255,255,0)');
    band.addColorStop(0.5, 'rgba(205,220,255,0.34)');
    band.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, s * 0.37, s, s * 0.12);
  });
}

// Embroidered bodice/skirt fabric texture with gold filigree scrollwork & triple-moon emblem
function getClothTexture(heroId: HeroId, p: HeroPalette): THREE.CanvasTexture {
  return makeTexture(`hero_cloth_${heroId}`, 512, (ctx, s) => {
    ctx.fillStyle = p.clothMain;
    ctx.fillRect(0, 0, s, s);

    // Fine woven cloth grain
    for (let y = 0; y < s; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, y, s, 3);
    }
    // Pleat shading bands
    for (let x = 0; x < s; x += 32) {
      const pg = ctx.createLinearGradient(x, 0, x + 32, 0);
      pg.addColorStop(0, 'rgba(0,0,0,0.32)');
      pg.addColorStop(0.45, 'rgba(255,255,255,0.06)');
      pg.addColorStop(1, 'rgba(0,0,0,0.32)');
      ctx.fillStyle = pg;
      ctx.fillRect(x, 0, 32, s);
    }
    // Gold filigree border stripe along bottom hem
    ctx.fillStyle = p.trimGold;
    ctx.fillRect(0, s - 30, s, 5);
    ctx.fillRect(0, s - 14, s, 3);
    for (let x = 0; x < s; x += 48) {
      ctx.strokeStyle = p.trimGold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x + 24, s - 46, 12, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = p.trimGold;
      ctx.beginPath();
      ctx.arc(x + 24, s - 46, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Triple-moon/filigree accent band near chest/waist
    ctx.strokeStyle = p.trimGold;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s * 0.5, s * 0.25, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 0.5 - 40, s * 0.25, 16, Math.PI * 0.4, Math.PI * 1.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 0.5 + 40, s * 0.25, 16, -Math.PI * 0.6, Math.PI * 0.6);
    ctx.stroke();
  });
}

// Rich layered raven/owl feather silhouette shape
function createFeatherGeo(len = 0.34, width = 0.14): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(width * 0.9, -len * 0.32, width * 0.62, -len * 0.72);
  s.quadraticCurveTo(width * 0.22, -len * 0.95, 0, -len);
  s.quadraticCurveTo(-width * 0.22, -len * 0.95, -width * 0.62, -len * 0.72);
  s.quadraticCurveTo(-width * 0.9, -len * 0.32, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.025,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    bevelSegments: 1,
    curveSegments: 6,
  });
  g.computeVertexNormals();
  return g;
}

// Ornate crescent moon clasp geometry
function createCrescentGeo(radius = 0.075): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, radius, 0.55, Math.PI * 2 - 0.55, false);
  s.absarc(radius * 0.32, 0, radius * 0.76, Math.PI * 2 - 0.85, 0.85, true);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.022,
    bevelEnabled: true,
    bevelSize: 0.006,
    bevelThickness: 0.006,
    bevelSegments: 2,
  });
  g.center();
  return g;
}

// Tapered glossy curved hair strand geometry
function createHairLockGeo(length: number, width: number, curve = 0.08): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-width * 0.5, 0);
  s.quadraticCurveTo(-width * 0.6, -length * 0.55, 0, -length);
  s.quadraticCurveTo(width * 0.6, -length * 0.55, width * 0.5, 0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.055,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.022,
    bevelSegments: 2,
    curveSegments: 6,
  });
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.min(1, Math.max(0, -y / length));
    pos.setZ(i, pos.getZ(i) + Math.sin(t * Math.PI) * curve);
  }
  g.computeVertexNormals();
  return g;
}

// Shared detailed weapon builders with exact 3D muzzle tip anchors
function buildDetailedWeapon(
  hero: HeroDefinition,
  goldMat: THREE.MeshPhysicalMaterial,
  steelMat: THREE.MeshPhysicalMaterial,
  darkIronMat: THREE.MeshStandardMaterial,
  crystalMat: THREE.MeshPhysicalMaterial,
  visualMods?: HeroVisualMods
): {
  right: THREE.Group;
  left: THREE.Group;
  rightMuzzle: THREE.Object3D;
  leftMuzzle: THREE.Object3D;
  weaponAuraMaterials: THREE.MeshBasicMaterial[];
  shieldAuraMaterials: THREE.MeshBasicMaterial[];
  shieldPlateMaterials: THREE.MeshStandardMaterial[];
  overchargeOrbitGroups: THREE.Group[];
  rarityColor: THREE.Color;
  gemColor: THREE.Color;
  rarityTierLevel: number;
} {
  const right = new THREE.Group();
  const left = new THREE.Group();
  const rightMuzzle = new THREE.Object3D();
  const leftMuzzle = new THREE.Object3D();
  const weaponAuraMaterials: THREE.MeshBasicMaterial[] = [];
  const shieldAuraMaterials: THREE.MeshBasicMaterial[] = [];
  const shieldPlateMaterials: THREE.MeshStandardMaterial[] = [];
  const overchargeOrbitGroups: THREE.Group[] = [];

  const wRarity = visualMods?.weaponRarity;
  const sRarity = visualMods?.shieldRarity ?? wRarity;
  const rarityTierLevel =
    wRarity === 'Ancestral' ? 4 : wRarity === 'Epic' ? 3 : wRarity === 'Rare' ? 2 : wRarity === 'Uncommon' ? 1 : 0;
  const shieldTierLevel =
    sRarity === 'Ancestral' ? 4 : sRarity === 'Epic' ? 3 : sRarity === 'Rare' ? 2 : sRarity === 'Uncommon' ? 1 : 0;

  const baseRarityHex = wRarity && wRarity !== 'Common' ? RARITY_META[wRarity].color : ELEMENT_META[hero.primaryElement].color;
  const shieldRarityHex = sRarity && sRarity !== 'Common' ? RARITY_META[sRarity].color : baseRarityHex;
  const rarityColor = new THREE.Color(baseRarityHex);
  const gemHex = visualMods?.gemColor ?? baseRarityHex;
  const gemColor = new THREE.Color(gemHex);
  const socketColors =
    visualMods?.weaponGemColors && visualMods.weaponGemColors.length > 0
      ? visualMods.weaponGemColors
      : visualMods?.gemColor
        ? [visualMods.gemColor]
        : [];
  const gemScaleBoost = 1 + Math.max(0, (visualMods?.gemTier ?? 1) - 1) * 0.08;

  const makeAuraMat = (hex: string, baseOpacity: number, isShield = false) => {
    const mat = new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity: baseOpacity,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    if (isShield) shieldAuraMaterials.push(mat);
    else weaponAuraMaterials.push(mat);
    return mat;
  };

  const makeSocketGemMat = (hex: string) =>
    new THREE.MeshPhysicalMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 1.55,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
    });

  const makeOrbitShards = (radius: number, yPos: number, hex: string) => {
    const grp = new THREE.Group();
    grp.position.y = yPos;
    const shardMat = makeAuraMat(hex, 0);
    const ringGeo = new THREE.TorusGeometry(radius, 0.012, 8, 28);
    ringGeo.rotateX(Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, shardMat);
    grp.add(ring);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), shardMat);
      shard.position.set(Math.cos(a) * radius, Math.sin(a * 2) * 0.04, Math.sin(a) * radius);
      grp.add(shard);
    }
    grp.visible = false;
    overchargeOrbitGroups.push(grp);
    return grp;
  };

  const makeGothicMace = () => {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.05, 10), darkIronMat);
    shaft.position.y = 0.36;
    shaft.castShadow = true;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.28, 10), new THREE.MeshStandardMaterial({ color: 0x3b2418, roughness: 0.8 }));
    grip.position.y = -0.02;
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), goldMat);
    pommel.position.y = -0.18;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.012, 8, 14), goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.14;

    // Rarity-tinted flanged steel head blades + glowing energy aura shell
    const headAura = new THREE.Mesh(
      new THREE.CylinderGeometry(0.175, 0.165, 0.34, 8),
      makeAuraMat(gemHex, rarityTierLevel > 0 ? 0.12 + rarityTierLevel * 0.04 : 0.05)
    );
    headAura.position.y = 0.86;
    g.add(headAura);

    for (let f = 0; f < 4; f++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.19, 0.036), rarityTierLevel > 0 ? steelMat : darkIronMat);
      fin.position.y = 0.84;
      fin.rotation.y = (f * Math.PI) / 4;
      fin.castShadow = true;
      g.add(fin);
    }
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.21, 6), steelMat);
    finial.position.y = 1.03;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.068 * gemScaleBoost, 0), crystalMat);
    gem.position.y = 0.84;

    // Individual socketed gem nodes encircling the mace crown
    socketColors.slice(0, 3).forEach((sHex, idx) => {
      const ang = (idx / Math.max(1, socketColors.length)) * Math.PI * 2;
      const sGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.042 * gemScaleBoost, 0),
        makeSocketGemMat(sHex)
      );
      sGem.position.set(Math.cos(ang) * 0.145, 0.84, Math.sin(ang) * 0.145);
      g.add(sGem);
    });

    g.add(shaft, grip, pommel, collar, finial, gem, makeOrbitShards(0.26, 0.86, gemHex));
    return g;
  };

  if (hero.weaponType === 'blade') {
    const wR = makeGothicMace();
    wR.rotation.x = Math.PI * 0.44;
    wR.position.set(0.04, 0.02, 0.12);
    rightMuzzle.position.set(0, 1.04, 0);
    wR.add(rightMuzzle);
    right.add(wR);

    const wL = makeGothicMace();
    wL.rotation.x = Math.PI * 0.36;
    wL.position.set(-0.04, 0.02, 0.12);
    leftMuzzle.position.set(0, 1.04, 0);
    wL.add(leftMuzzle);
    left.add(wL);
  } else if (hero.weaponType === 'shield') {
    // Rarity-sheened rune broadsword with additive blade aura & socketed gem inlays
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.115, 1.14, 0.036), steelMat);
    blade.position.y = 0.56;
    blade.castShadow = true;
    const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.18, 4), steelMat);
    bladeTip.rotation.y = Math.PI / 4;
    bladeTip.scale.set(1.18, 1, 0.42);
    bladeTip.position.y = 1.2;

    const bladeAura = new THREE.Mesh(
      new THREE.BoxGeometry(0.155, 1.22, 0.068),
      makeAuraMat(gemHex, rarityTierLevel > 0 ? 0.13 + rarityTierLevel * 0.045 : 0.05)
    );
    bladeAura.position.y = 0.62;

    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.84, 0.05), crystalMat);
    fuller.position.y = 0.49;

    // Socketed gem crystals embedded along the sword fuller
    socketColors.slice(0, 3).forEach((sHex, idx) => {
      const sGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.046 * gemScaleBoost, 0),
        makeSocketGemMat(sHex)
      );
      sGem.position.set(0, 0.28 + idx * 0.27, 0.032);
      right.add(sGem);
    });

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.095), goldMat);
    guard.position.y = 0.02;
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10), new THREE.MeshStandardMaterial({ color: 0x3b2418, roughness: 0.78 }));
    hilt.position.y = -0.1;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), goldMat);
    pommel.position.y = -0.24;
    rightMuzzle.position.set(0, 1.18, 0.04);
    right.add(blade, bladeTip, bladeAura, fuller, guard, hilt, pommel, makeOrbitShards(0.22, 0.62, gemHex), rightMuzzle);
    right.rotation.x = 0.35;

    // Ornate kite shield infused with armor/weapon rarity sheen, socket gems & energy barrier aura
    const shieldShape = new THREE.Shape();
    shieldShape.moveTo(0, 0.38);
    shieldShape.lineTo(0.28, 0.26);
    shieldShape.lineTo(0.24, -0.14);
    shieldShape.lineTo(0, -0.4);
    shieldShape.lineTo(-0.24, -0.14);
    shieldShape.lineTo(-0.28, 0.26);
    shieldShape.closePath();
    const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
    shieldGeo.center();

    const shieldRimMat = new THREE.MeshPhysicalMaterial({
      color: sRarity && sRarity !== 'Common' ? new THREE.Color(shieldRarityHex).lerp(new THREE.Color(0xf6d27a), 0.35) : goldMat.color,
      roughness: shieldTierLevel >= 3 ? 0.14 : 0.22,
      metalness: 0.94,
      clearcoat: shieldTierLevel >= 2 ? 0.7 : 0.35,
      emissive: sRarity && sRarity !== 'Common' ? new THREE.Color(shieldRarityHex) : new THREE.Color(0x000000),
      emissiveIntensity: shieldTierLevel * 0.12,
    });
    shieldPlateMaterials.push(shieldRimMat);

    const shieldMesh = new THREE.Mesh(shieldGeo, shieldRimMat);
    const shieldInnerMat = new THREE.MeshStandardMaterial({
      color: sRarity && sRarity !== 'Common' ? new THREE.Color(hero.cloakColor).lerp(new THREE.Color(shieldRarityHex), 0.28) : hero.cloakColor,
      roughness: 0.34,
      metalness: 0.45,
      emissive: sRarity && sRarity !== 'Common' ? new THREE.Color(shieldRarityHex) : new THREE.Color(0x000000),
      emissiveIntensity: shieldTierLevel * 0.08,
    });
    shieldPlateMaterials.push(shieldInnerMat);

    const shieldInner = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.145, 0.092, 6), shieldInnerMat);
    shieldInner.rotation.x = Math.PI / 2;
    shieldInner.position.z = 0.02;

    const shieldAuraMesh = new THREE.Mesh(
      shieldGeo,
      makeAuraMat(gemHex, shieldTierLevel > 0 ? 0.12 + shieldTierLevel * 0.04 : 0.05, true)
    );
    shieldAuraMesh.scale.set(1.16, 1.14, 1.25);
    shieldAuraMesh.position.z = 0.025;

    const shieldRuneRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.014, 8, 28),
      makeAuraMat(shieldRarityHex, shieldTierLevel > 0 ? 0.24 + shieldTierLevel * 0.08 : 0.08, true)
    );
    shieldRuneRing.position.z = 0.085;

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.095 * gemScaleBoost, 0), crystalMat);
    gem.position.z = 0.085;

    // Socketed corner gems around the shield crest
    socketColors.slice(0, 3).forEach((sHex, idx) => {
      const ang = -Math.PI * 0.5 + (idx - (socketColors.length - 1) / 2) * 0.95;
      const sGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.036 * gemScaleBoost, 0),
        makeSocketGemMat(sHex)
      );
      sGem.position.set(Math.cos(ang) * 0.19, Math.sin(ang) * 0.19 + 0.03, 0.085);
      left.add(sGem);
    });

    const shieldOrbit = makeOrbitShards(0.36, 0, gemHex);
    shieldOrbit.rotation.x = Math.PI / 2;
    shieldOrbit.position.set(0, 0, 0.09);

    leftMuzzle.position.set(0, 0, 0.24);
    left.add(shieldMesh, shieldInner, shieldAuraMesh, shieldRuneRing, gem, shieldOrbit, leftMuzzle);
    left.position.set(-0.08, 0.04, 0.14);
    left.rotation.y = 0.45;
  } else if (hero.weaponType === 'staff') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 1.85, 10), darkIronMat);
    shaft.position.y = 0.38;
    shaft.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.032, 10, 24), goldMat);
    ring.position.y = 1.38;
    const ringAura = new THREE.Mesh(
      new THREE.TorusGeometry(0.255, 0.022, 8, 28),
      makeAuraMat(gemHex, rarityTierLevel > 0 ? 0.18 + rarityTierLevel * 0.06 : 0.08)
    );
    ringAura.position.y = 1.38;
    const crescent = new THREE.Mesh(createCrescentGeo(0.22), rarityTierLevel > 0 ? steelMat : goldMat);
    crescent.position.y = 1.38;
    crescent.rotation.z = Math.PI * 0.5;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.135 * gemScaleBoost, 1), crystalMat);
    orb.position.y = 1.38;
    const orbAura = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 14, 12),
      makeAuraMat(gemHex, rarityTierLevel > 0 ? 0.16 + rarityTierLevel * 0.05 : 0.06)
    );
    orbAura.position.y = 1.38;

    socketColors.slice(0, 3).forEach((sHex, idx) => {
      const ang = (idx / Math.max(1, socketColors.length)) * Math.PI * 2;
      const sGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.044 * gemScaleBoost, 0), makeSocketGemMat(sHex));
      sGem.position.set(Math.cos(ang) * 0.24, 1.38 + Math.sin(ang) * 0.24, 0.05);
      right.add(sGem);
    });

    rightMuzzle.position.set(0, 1.38, 0.16);
    leftMuzzle.position.set(0, 0, 0.22);
    right.add(shaft, ring, ringAura, crescent, orb, orbAura, makeOrbitShards(0.32, 1.38, gemHex), rightMuzzle);
    left.add(leftMuzzle);
  } else if (hero.weaponType === 'bow') {
    const bow = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.036, 10, 24, Math.PI * 1.15),
      rarityTierLevel >= 2
        ? steelMat
        : new THREE.MeshStandardMaterial({ color: 0x6b4122, roughness: 0.52, metalness: 0.15 })
    );
    bow.rotation.z = -Math.PI * 0.58;
    bow.rotation.y = Math.PI * 0.5;
    bow.position.set(0.02, 0.12, 0.18);
    const bowAura = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.058, 8, 24, Math.PI * 1.15),
      makeAuraMat(gemHex, rarityTierLevel > 0 ? 0.14 + rarityTierLevel * 0.04 : 0.05)
    );
    bowAura.rotation.copy(bow.rotation);
    bowAura.position.copy(bow.position);
    const bowString = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 1.06, 6),
      makeAuraMat(gemHex, 0.65)
    );
    bowString.position.set(0.02, 0.12, 0.04);
    const tipA = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 8), goldMat);
    tipA.position.set(0.02, 0.66, 0.04);
    const tipB = tipA.clone();
    tipB.position.set(0.02, -0.42, 0.04);
    tipB.rotation.x = Math.PI;
    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.92, 6), steelMat);
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0.02, 0.12, 0.34);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.048 * gemScaleBoost, 0.18, 5), crystalMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0.02, 0.12, 0.84);

    socketColors.slice(0, 3).forEach((sHex, idx) => {
      const sGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.036 * gemScaleBoost, 0), makeSocketGemMat(sHex));
      sGem.position.set(0.02, -0.14 + idx * 0.26, 0.54 - Math.abs(idx - 1) * 0.14);
      left.add(sGem);
    });

    leftMuzzle.position.set(0.02, 0.12, 0.92);
    rightMuzzle.position.set(0, 0.02, 0.24);
    left.add(bow, bowAura, bowString, tipA, tipB, arrow, tip, makeOrbitShards(0.24, 0.12, gemHex), leftMuzzle);
    right.add(rightMuzzle);
  } else {
    // Lotus Weaver lantern staff with rarity halo & gem-infused petals
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 1.55, 10), rarityTierLevel > 0 ? steelMat : goldMat);
    shaft.position.y = 0.28;
    const lantern = new THREE.Mesh(new THREE.DodecahedronGeometry(0.165 * gemScaleBoost, 1), crystalMat);
    lantern.position.y = 1.12;
    const lanternAura = new THREE.Mesh(
      new THREE.SphereGeometry(0.245, 14, 12),
      makeAuraMat(gemHex, rarityTierLevel > 0 ? 0.18 + rarityTierLevel * 0.05 : 0.07)
    );
    lanternAura.position.y = 1.12;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 8), goldMat);
    cap.position.y = 1.28;

    socketColors.slice(0, 3).forEach((sHex, idx) => {
      const ang = (idx / Math.max(1, socketColors.length)) * Math.PI * 2;
      const sGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.044 * gemScaleBoost, 0), makeSocketGemMat(sHex));
      sGem.position.set(Math.cos(ang) * 0.22, 1.12, Math.sin(ang) * 0.22);
      right.add(sGem);
    });

    rightMuzzle.position.set(0, 1.12, 0.18);
    leftMuzzle.position.set(0, 0, 0.22);
    right.add(shaft, lantern, lanternAura, cap, makeOrbitShards(0.32, 1.12, gemHex), rightMuzzle);
    left.add(leftMuzzle);
  }

  return {
    right,
    left,
    rightMuzzle,
    leftMuzzle,
    weaponAuraMaterials,
    shieldAuraMaterials,
    shieldPlateMaterials,
    overchargeOrbitGroups,
    rarityColor,
    gemColor,
    rarityTierLevel,
  };
}

export interface DetailedHeroRig {
  root: THREE.Group;
  body: THREE.Group;
  headGroup: THREE.Group;
  hairBackGroup: THREE.Group;
  sideLocksGroup: THREE.Group;
  mantleGroup: THREE.Group;
  skirtGroup: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  rightMuzzle: THREE.Object3D;
  leftMuzzle: THREE.Object3D;
  selectionRing: THREE.Mesh;
  forgeAura: THREE.Mesh;
  materials: THREE.MeshStandardMaterial[];
  crystalMaterials: THREE.MeshPhysicalMaterial[];
  weaponBladeMaterials: THREE.MeshPhysicalMaterial[];
  weaponAuraMaterials: THREE.MeshBasicMaterial[];
  shieldAuraMaterials: THREE.MeshBasicMaterial[];
  shieldPlateMaterials: THREE.MeshStandardMaterial[];
  overchargeOrbitGroups: THREE.Group[];
  rarityColor: THREE.Color;
  gemColor: THREE.Color;
  rarityTierLevel: number;
  setHeroVisual: (
    hero: HeroDefinition,
    forgeLevel: number,
    forgeElement: ElementType,
    visualMods?: HeroVisualMods
  ) => void;
}

const _tmpAuraCol = new THREE.Color();
const _rageColA = new THREE.Color('#ff5722');
const _rageColB = new THREE.Color('#ffe066');
const _ocColA = new THREE.Color('#38bdf8');
const _ocColB = new THREE.Color('#fef08a');

export function applyHeroAuraState(
  rig: DetailedHeroRig,
  time: number,
  attackEnv: number,
  overchargeActive: boolean,
  hordeRageActive: boolean
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * (hordeRageActive ? 14 : overchargeActive ? 10 : 3.6));
  const tierBoost = rig.rarityTierLevel * 0.055;

  // Compute dynamic tint blending rarity/gem base with Overcharge (cyan-gold) or Horde Rage (flame-amber)
  if (hordeRageActive) {
    _tmpAuraCol.copy(_rageColA).lerp(_rageColB, pulse * 0.65);
  } else if (overchargeActive) {
    _tmpAuraCol.copy(_ocColA).lerp(_ocColB, pulse * 0.55);
  } else {
    _tmpAuraCol.copy(rig.gemColor);
  }

  // Weapon crystal core intensity
  const crystalGlow =
    0.72 +
    tierBoost * 2.2 +
    attackEnv * 2.1 +
    (hordeRageActive ? 1.55 + pulse * 0.65 : overchargeActive ? 1.15 + pulse * 0.5 : pulse * 0.25);
  for (let i = 0; i < rig.crystalMaterials.length; i++) {
    const cm = rig.crystalMaterials[i];
    cm.emissiveIntensity = crystalGlow;
    if (hordeRageActive || overchargeActive) {
      cm.emissive.copy(_tmpAuraCol);
    } else {
      cm.emissive.copy(rig.gemColor);
    }
  }

  // Weapon blade sheen & emissive edge glow
  for (let i = 0; i < rig.weaponBladeMaterials.length; i++) {
    const bm = rig.weaponBladeMaterials[i];
    if (hordeRageActive) {
      bm.emissive.copy(_tmpAuraCol);
      bm.emissiveIntensity = 0.42 + pulse * 0.34 + attackEnv * 0.45;
    } else if (overchargeActive) {
      bm.emissive.copy(_tmpAuraCol);
      bm.emissiveIntensity = 0.32 + pulse * 0.28 + attackEnv * 0.35;
    } else {
      bm.emissive.copy(rig.rarityColor);
      bm.emissiveIntensity = rig.rarityTierLevel * 0.08 + attackEnv * 0.3 + pulse * (rig.rarityTierLevel * 0.03);
    }
  }

  // Additive blade / staff / bow aura shell
  const wAuraOp = hordeRageActive
    ? 0.42 + pulse * 0.24 + attackEnv * 0.25
    : overchargeActive
      ? 0.34 + pulse * 0.2 + attackEnv * 0.22
      : rig.rarityTierLevel > 0
        ? 0.12 + tierBoost + attackEnv * 0.28 + pulse * 0.06
        : 0.04 + attackEnv * 0.26;
  for (let i = 0; i < rig.weaponAuraMaterials.length; i++) {
    const am = rig.weaponAuraMaterials[i];
    am.color.copy(_tmpAuraCol);
    am.opacity = Math.min(0.88, wAuraOp);
  }

  // Shield energy barrier & runic rim
  const sAuraOp = hordeRageActive
    ? 0.45 + pulse * 0.25 + attackEnv * 0.22
    : overchargeActive
      ? 0.36 + pulse * 0.22 + attackEnv * 0.2
      : rig.rarityTierLevel > 0
        ? 0.14 + tierBoost + attackEnv * 0.24 + pulse * 0.06
        : 0.05 + attackEnv * 0.22;
  for (let i = 0; i < rig.shieldAuraMaterials.length; i++) {
    const sm = rig.shieldAuraMaterials[i];
    sm.color.copy(_tmpAuraCol);
    sm.opacity = Math.min(0.88, sAuraOp);
  }

  for (let i = 0; i < rig.shieldPlateMaterials.length; i++) {
    const sp = rig.shieldPlateMaterials[i];
    if (hordeRageActive || overchargeActive) {
      sp.emissive.copy(_tmpAuraCol);
      sp.emissiveIntensity = (hordeRageActive ? 0.34 : 0.26) + pulse * 0.2;
    } else if (rig.rarityTierLevel > 0) {
      sp.emissive.copy(rig.rarityColor);
      sp.emissiveIntensity = 0.08 + rig.rarityTierLevel * 0.06 + pulse * 0.04;
    }
  }

  // Orbiting Overcharge / Horde Rage shards directly on blades & shield
  const showOrbits = hordeRageActive || overchargeActive || rig.rarityTierLevel >= 4;
  for (let i = 0; i < rig.overchargeOrbitGroups.length; i++) {
    const grp = rig.overchargeOrbitGroups[i];
    grp.visible = showOrbits;
    if (showOrbits) {
      grp.rotation.y = time * (hordeRageActive ? 5.8 : overchargeActive ? 4.2 : 1.6);
      grp.rotation.z = Math.sin(time * 2.4 + i) * 0.18;
      const sc = hordeRageActive ? 1.15 + pulse * 0.14 : overchargeActive ? 1.05 + pulse * 0.1 : 0.92;
      grp.scale.setScalar(sc);
    }
  }
}

const RARITY_STEEL_TINT: Record<GearRarity, number> = {
  Common: 0xd8e1e8,
  Uncommon: 0x8de8b8,
  Rare: 0x7acbff,
  Epic: 0xc99cff,
  Ancestral: 0xffe27a,
};

export function createDetailedHeroModel(
  initialHero: HeroDefinition,
  initialMods?: HeroVisualMods
): DetailedHeroRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Crisp classic ground ring directly beneath hero boots
  const ringGeo = new THREE.RingGeometry(0.66, 0.82, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: initialHero.cloakTrim,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const selectionRing = new THREE.Mesh(ringGeo, ringMat);
  selectionRing.position.y = 0.04;
  root.add(selectionRing);

  // Forge rune aura
  const auraGeo = new THREE.RingGeometry(0.92, 1.18, 36);
  auraGeo.rotateX(-Math.PI / 2);
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xffd966,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const forgeAura = new THREE.Mesh(auraGeo, auraMat);
  forgeAura.position.y = 0.05;
  root.add(forgeAura);

  // Reusable sub-groups that get rebuilt cleanly only when hero class changes
  const headGroup = new THREE.Group();
  const hairBackGroup = new THREE.Group();
  const sideLocksGroup = new THREE.Group();
  const mantleGroup = new THREE.Group();
  const skirtGroup = new THREE.Group();
  const leftLegPivot = new THREE.Group();
  const rightLegPivot = new THREE.Group();
  const leftArmPivot = new THREE.Group();
  const rightArmPivot = new THREE.Group();
  const materials: THREE.MeshStandardMaterial[] = [];
  const crystalMaterials: THREE.MeshPhysicalMaterial[] = [];
  const weaponBladeMaterials: THREE.MeshPhysicalMaterial[] = [];
  const weaponAuraMaterials: THREE.MeshBasicMaterial[] = [];
  const shieldAuraMaterials: THREE.MeshBasicMaterial[] = [];
  const shieldPlateMaterials: THREE.MeshStandardMaterial[] = [];
  const overchargeOrbitGroups: THREE.Group[] = [];
  let rarityColorRef = new THREE.Color(ELEMENT_META[initialHero.primaryElement].color);
  let gemColorRef = new THREE.Color(initialMods?.gemColor ?? ELEMENT_META[initialHero.primaryElement].color);
  let rarityTierLevelRef = 0;
  let rightMuzzleRef: THREE.Object3D = rightArmPivot;
  let leftMuzzleRef: THREE.Object3D = leftArmPivot;

  body.add(headGroup, mantleGroup, skirtGroup, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot);

  const buildCharacter = (hero: HeroDefinition, visualMods?: HeroVisualMods) => {
    // Clear previous hero sub-meshes
    [headGroup, hairBackGroup, sideLocksGroup, mantleGroup, skirtGroup, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot].forEach((g) => {
      while (g.children.length > 0) g.remove(g.children[0]);
    });
    headGroup.add(hairBackGroup, sideLocksGroup);
    // Also clear static torso meshes directly inside body
    for (let i = body.children.length - 1; i >= 0; i--) {
      const ch = body.children[i];
      if (![headGroup, mantleGroup, skirtGroup, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot].includes(ch as THREE.Group)) {
        body.remove(ch);
      }
    }
    materials.length = 0;
    crystalMaterials.length = 0;
    weaponBladeMaterials.length = 0;
    weaponAuraMaterials.length = 0;
    shieldAuraMaterials.length = 0;
    shieldPlateMaterials.length = 0;
    overchargeOrbitGroups.length = 0;

    const p = HERO_PALETTES[hero.id] ?? HERO_PALETTES.duelist;
    const faceTex = getFaceTexture(hero.id, p);
    const hairTex = getHairTexture(hero.id, p);
    const clothTex = getClothTexture(hero.id, p);
    const elemColor = ELEMENT_META[hero.primaryElement].color;

    // High-rendering smooth PBR materials (zero flat shading!)
    const skinMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.62,
      metalness: 0.0,
      flatShading: false,
    });
    const skinPlainMat = new THREE.MeshStandardMaterial({
      color: p.skinBase,
      roughness: 0.62,
      metalness: 0.0,
    });
    const hairMat = new THREE.MeshPhysicalMaterial({
      map: hairTex,
      roughness: 0.24,
      metalness: 0.1,
      clearcoat: 0.78,
      clearcoatRoughness: 0.18,
      anisotropy: 0.7,
      envMapIntensity: 1.45,
    });
    const clothMat = new THREE.MeshPhysicalMaterial({
      map: clothTex,
      roughness: 0.78,
      metalness: 0.06,
      sheen: 0.65,
      sheenRoughness: 0.52,
      sheenColor: new THREE.Color(p.trimGold).lerp(new THREE.Color(0xffffff), 0.35),
      side: THREE.DoubleSide,
      envMapIntensity: 1.15,
    });
    const blouseMat = new THREE.MeshPhysicalMaterial({
      color: p.blouseColor,
      roughness: 0.74,
      metalness: 0.02,
      sheen: 0.55,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color(0xffffff),
    });
    const mantleDarkMat = new THREE.MeshPhysicalMaterial({
      color: p.mantleTop,
      roughness: 0.64,
      metalness: 0.12,
      sheen: 0.7,
      sheenRoughness: 0.48,
      sheenColor: new THREE.Color(p.mantleEdge),
      envMapIntensity: 1.22,
    });
    const mantleEdgeMat = new THREE.MeshPhysicalMaterial({
      color: p.mantleEdge,
      roughness: 0.58,
      metalness: 0.16,
      sheen: 0.75,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color(p.trimGold).lerp(new THREE.Color(p.mantleEdge), 0.55),
      envMapIntensity: 1.25,
    });
    const liningMat = new THREE.MeshPhysicalMaterial({
      color: p.liningAccent,
      roughness: 0.62,
      metalness: 0.1,
      sheen: 0.85,
      sheenRoughness: 0.4,
      sheenColor: new THREE.Color(0xffd2b8),
      side: THREE.DoubleSide,
    });
    const leatherMat = new THREE.MeshPhysicalMaterial({
      color: p.leatherBoot,
      roughness: 0.4,
      metalness: 0.14,
      clearcoat: 0.32,
      clearcoatRoughness: 0.38,
      envMapIntensity: 1.2,
    });
    const darkLeatherMat = new THREE.MeshPhysicalMaterial({
      color: p.leatherDark,
      roughness: 0.44,
      metalness: 0.12,
      clearcoat: 0.25,
      clearcoatRoughness: 0.42,
    });
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: p.trimGold,
      roughness: 0.18,
      metalness: 0.95,
      anisotropy: 0.8,
      clearcoat: 0.48,
      envMapIntensity: 1.75,
    });
    const rarityKey = visualMods?.weaponRarity;
    const steelTint = rarityKey ? RARITY_STEEL_TINT[rarityKey] : 0xd8e1e8;
    const steelMat = new THREE.MeshPhysicalMaterial({
      color: steelTint,
      roughness: rarityKey === 'Ancestral' || rarityKey === 'Epic' ? 0.12 : 0.17,
      metalness: 0.95,
      anisotropy: 0.72,
      clearcoat: rarityKey === 'Ancestral' ? 0.9 : 0.48,
      envMapIntensity: 1.85,
      emissive: rarityKey && rarityKey !== 'Common' ? new THREE.Color(RARITY_META[rarityKey].color) : new THREE.Color(0x000000),
      emissiveIntensity: rarityKey === 'Ancestral' ? 0.32 : rarityKey === 'Epic' ? 0.22 : rarityKey === 'Rare' ? 0.14 : rarityKey === 'Uncommon' ? 0.08 : 0,
    });
    const darkIronMat = new THREE.MeshPhysicalMaterial({
      color: 0x2b2d36,
      roughness: 0.3,
      metalness: 0.82,
      clearcoat: 0.28,
      envMapIntensity: 1.4,
    });
    const activeCrystalHex = visualMods?.gemColor ?? elemColor;
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: activeCrystalHex,
      emissive: activeCrystalHex,
      emissiveIntensity: visualMods?.gemColor ? 1.45 : 1.1,
      roughness: 0.1,
      metalness: 0.18,
      clearcoat: 1.0,
    });
    const flowerMat = new THREE.MeshStandardMaterial({
      color: p.flowerColor,
      roughness: 0.62,
      metalness: 0.04,
      emissive: p.flowerColor,
      emissiveIntensity: 0.14,
    });

    materials.push(clothMat, mantleDarkMat, mantleEdgeMat, leatherMat, goldMat);

    // ===== 1. LEGS, ORNATE KNEE GUARDS & CHUNKY BUCKLED BOOTS =====
    const buildLeg = (pivot: THREE.Group, dir: number) => {
      pivot.position.set(dir * 0.18, 0.78, 0);

      // Tapered thigh/stocking
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.092, 0.42, 16), new THREE.MeshStandardMaterial({ color: p.clothDark, roughness: 0.85 }));
      thigh.position.y = -0.18;
      thigh.castShadow = true;
      pivot.add(thigh);

      // Pointed ornate diamond gold knee guard!
      const kneeShape = new THREE.Shape();
      kneeShape.moveTo(0, 0.13);
      kneeShape.lineTo(0.095, 0.02);
      kneeShape.lineTo(0, -0.1);
      kneeShape.lineTo(-0.095, 0.02);
      kneeShape.closePath();
      const kneeGeo = new THREE.ExtrudeGeometry(kneeShape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
      kneeGeo.center();
      const kneePlate = new THREE.Mesh(kneeGeo, goldMat);
      kneePlate.position.set(0, -0.34, 0.092);
      kneePlate.rotation.x = -0.12;
      pivot.add(kneePlate);

      // Boot flared leather cuff
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.12, 18), darkLeatherMat);
      cuff.position.y = -0.44;
      pivot.add(cuff);
      const cuffRim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.014, 8, 20), goldMat);
      cuffRim.rotation.x = Math.PI / 2;
      cuffRim.position.y = -0.39;
      pivot.add(cuffRim);

      // Boot shaft
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.134, 0.34, 18), leatherMat);
      shaft.position.y = -0.58;
      shaft.castShadow = true;
      pivot.add(shaft);

      // Stacked leather buckle straps (2 ankle/shin straps with brass buckles!)
      for (const sy of [-0.52, -0.64]) {
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.018, 8, 20), darkLeatherMat);
        strap.rotation.x = Math.PI / 2;
        strap.position.y = sy;
        pivot.add(strap);
        const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.032), goldMat);
        buckle.position.set(0, sy, 0.14);
        pivot.add(buckle);
      }

      // Chunky sole + leather heel + gleaming rounded BRUSHED-GOLD TOE CAP!
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.42), new THREE.MeshStandardMaterial({ color: 0x1a1412, roughness: 0.9 }));
      sole.position.set(0, -0.75, 0.075);
      sole.castShadow = true;
      pivot.add(sole);

      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 12), leatherMat);
      foot.scale.set(0.95, 0.72, 1.35);
      foot.position.set(0, -0.68, 0.04);
      foot.castShadow = true;
      pivot.add(foot);

      const goldToe = new THREE.Mesh(new THREE.SphereGeometry(0.128, 18, 14), goldMat);
      goldToe.scale.set(0.96, 0.68, 1.0);
      goldToe.position.set(0, -0.675, 0.155);
      goldToe.castShadow = true;
      pivot.add(goldToe);
    };
    buildLeg(leftLegPivot, -1);
    buildLeg(rightLegPivot, 1);

    // ===== 2. MULTI-TIERED PLEATED SKIRT + CRIMSON SWALLOWTAIL COAT FLAPS =====
    skirtGroup.position.set(0, 1.0, 0);
    const tierConfigs = [
      { y: -0.06, rTop: 0.25, rBot: 0.42, h: 0.22 },
      { y: -0.18, rTop: 0.34, rBot: 0.54, h: 0.22 },
      { y: -0.29, rTop: 0.42, rBot: 0.62, h: 0.22 },
    ];
    for (const tc of tierConfigs) {
      const tier = new THREE.Mesh(new THREE.CylinderGeometry(tc.rTop, tc.rBot, tc.h, 28, 1, true), clothMat);
      tier.position.y = tc.y;
      tier.castShadow = true;
      skirtGroup.add(tier);
      const hem = new THREE.Mesh(new THREE.TorusGeometry(tc.rBot, 0.012, 6, 32), goldMat);
      hem.rotation.x = Math.PI / 2;
      hem.position.y = tc.y - tc.h * 0.48;
      skirtGroup.add(hem);
    }

    // Crimson-lined pointed side swallowtail flaps (visible in front & back of the video!)
    const flapShape = new THREE.Shape();
    flapShape.moveTo(0, 0);
    flapShape.quadraticCurveTo(0.26, -0.22, 0.16, -0.58);
    flapShape.quadraticCurveTo(0.02, -0.36, -0.06, -0.26);
    flapShape.closePath();
    const flapGeo = new THREE.ExtrudeGeometry(flapShape, { depth: 0.018, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1 });
    for (const dir of [-1, 1]) {
      const outer = new THREE.Mesh(flapGeo, liningMat);
      outer.position.set(dir * 0.36, -0.02, -0.05);
      outer.rotation.y = dir === 1 ? -Math.PI * 0.42 : Math.PI * 0.42;
      outer.rotation.z = dir * -0.24;
      skirtGroup.add(outer);
    }

    // ===== 3. TAILORED EMBROIDERED CORSET, BELT, POUCH & ROSE =====
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.46, 22), clothMat);
    torso.position.y = 1.16;
    torso.castShadow = true;
    body.add(torso);

    const upperChest = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.24, 0.22, 20), blouseMat);
    upperChest.position.y = 1.38;
    body.add(upperChest);

    // Waist leather belt + gleaming gold square buckle
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.232, 0.036, 10, 24), darkLeatherMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.99;
    body.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.045), goldMat);
    buckle.position.set(0, 0.99, 0.245);
    body.add(buckle);

    // Hip leather pouch + crimson belt rose!
    const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), leatherMat);
    pouch.scale.set(0.85, 1.05, 0.8);
    pouch.position.set(0.27, 0.86, 0.14);
    body.add(pouch);

    const waistRose = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 1), flowerMat);
    waistRose.position.set(0.15, 0.95, 0.26);
    body.add(waistRose);

    // Sculpted center embroidered tabard banner hanging gracefully down front of skirt
    const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.44, 0.022), liningMat);
    tabard.position.set(0, -0.22, 0.31);
    tabard.rotation.x = -0.14;
    tabard.castShadow = true;
    skirtGroup.add(tabard);
    const tabardTrim = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.032, 0.028), goldMat);
    tabardTrim.position.set(0, -0.43, 0.34);
    tabardTrim.rotation.x = -0.14;
    skirtGroup.add(tabardTrim);
    const tabardGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), crystalMat);
    tabardGem.position.set(0, -0.34, 0.345);
    skirtGroup.add(tabardGem);

    // Glowing alchemical belt potion vial on left hip
    const vialGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xff5a6e,
      emissive: hero.primaryElement === 'water' || hero.primaryElement === 'ice' || hero.primaryElement === 'thunder' ? 0x38bdf8 : 0xe11d48,
      emissiveIntensity: 0.55,
      roughness: 0.08,
      metalness: 0.08,
      transparent: true,
      opacity: 0.88,
      clearcoat: 1.0,
    });
    const vial = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), vialGlassMat);
    vial.position.set(-0.27, 0.87, 0.13);
    body.add(vial);
    const vialCork = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.045, 8), goldMat);
    vialCork.position.set(-0.27, 0.94, 0.13);
    body.add(vialCork);

    // Armored beveled chest cuirass ribs + filigree collar gorget (modern MMORPG layering)
    const gorget = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 10, 24), goldMat);
    gorget.rotation.x = Math.PI / 2;
    gorget.position.y = 1.44;
    body.add(gorget);
    const chestPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.255, 0.215, 0.22, 18, 1, false, -0.9, 1.8),
      hero.id === 'guardian' || hero.id === 'duelist' ? steelMat : darkIronMat
    );
    chestPlate.position.set(0, 1.24, 0.035);
    chestPlate.castShadow = true;
    body.add(chestPlate);
    const chestBrooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), crystalMat);
    chestBrooch.position.set(0, 1.32, 0.285);
    body.add(chestBrooch);

    // Class-unique layered MMORPG shoulder pauldrons & back gear silhouettes!
    const buildPauldron = (dir: number, useSteel: boolean, ornateWing = false) => {
      const pGrp = new THREE.Group();
      pGrp.position.set(dir * 0.36, -0.06, 0);
      pGrp.rotation.z = dir * -0.34;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.165, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        useSteel ? steelMat : darkIronMat
      );
      dome.scale.set(1.06, 0.85, 1.12);
      dome.castShadow = true;
      pGrp.add(dome);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 20), goldMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.005;
      pGrp.add(rim);
      const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), goldMat);
      stud.position.set(dir * 0.06, 0.12, 0.11);
      pGrp.add(stud);
      if (ornateWing) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 6), goldMat);
        wing.position.set(dir * 0.13, 0.16, -0.02);
        wing.rotation.z = dir * -0.7;
        pGrp.add(wing);
      }
      mantleGroup.add(pGrp);
    };

    if (hero.id === 'guardian') {
      buildPauldron(-1, true, true);
      buildPauldron(1, true, true);
      // Heroic royal knight back cape
      const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 0.92, 16, 1, true, Math.PI * 0.72, Math.PI * 0.56), liningMat);
      cape.position.set(0, -0.45, -0.2);
      cape.rotation.x = 0.14;
      cape.castShadow = true;
      mantleGroup.add(cape);
    } else if (hero.id === 'arcanist') {
      buildPauldron(-1, false, false);
      buildPauldron(1, false, false);
      // Floating shoulder rune crystals + hip grimoire tome
      for (const dir of [-1, 1]) {
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), crystalMat);
        orb.position.set(dir * 0.46, 0.12, -0.04);
        mantleGroup.add(orb);
      }
      const tome = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.06), liningMat);
      tome.position.set(-0.32, 0.9, -0.06);
      tome.rotation.z = 0.22;
      body.add(tome);
      const tomeClasp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.072), goldMat);
      tomeClasp.position.set(-0.28, 0.9, -0.06);
      tomeClasp.rotation.z = 0.22;
      body.add(tomeClasp);
    } else if (hero.id === 'scout') {
      buildPauldron(-1, false, false);
      // Angled ranger leather quiver with feathered arrows!
      const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.56, 12), darkLeatherMat);
      quiver.position.set(-0.14, -0.18, -0.34);
      quiver.rotation.z = -0.42;
      quiver.rotation.x = 0.14;
      quiver.castShadow = true;
      mantleGroup.add(quiver);
      const qRim = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.015, 8, 14), goldMat);
      qRim.position.set(-0.26, 0.06, -0.31);
      qRim.rotation.x = Math.PI / 2;
      qRim.rotation.y = 0.42;
      mantleGroup.add(qRim);
      for (let a = 0; a < 3; a++) {
        const fletch = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.12, 5), liningMat);
        fletch.position.set(-0.29 + a * 0.045, 0.15 + (a % 2) * 0.03, -0.31 - a * 0.02);
        fletch.rotation.z = -0.42;
        mantleGroup.add(fletch);
      }
    } else if (hero.id === 'weaver') {
      // Draped twin silk sash ribbons with jade pearl tips
      for (const dir of [-1, 1]) {
        const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.68, 0.016), liningMat);
        ribbon.position.set(dir * 0.24, -0.34, -0.28);
        ribbon.rotation.z = dir * -0.16;
        ribbon.rotation.x = 0.18;
        mantleGroup.add(ribbon);
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), crystalMat);
        bead.position.set(dir * 0.3, -0.68, -0.34);
        mantleGroup.add(bead);
      }
    } else {
      // Duelist asymmetric gilded fencing pauldron + trailing crimson sash
      buildPauldron(1, true, true);
      const sash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.64, 0.022), liningMat);
      sash.position.set(-0.22, -0.28, -0.26);
      sash.rotation.z = 0.28;
      sash.rotation.x = 0.22;
      skirtGroup.add(sash);
    }

    // ===== 4. LUSH LAYERED FEATHER SHOULDER MANTLE (FRONT + BACK!) =====
    mantleGroup.position.set(0, 1.43, 0);
    const featherGeoSmall = createFeatherGeo(0.32, 0.13);
    const featherGeoLong = createFeatherGeo(0.46, 0.16);
    const featherGeoBack = createFeatherGeo(0.58, 0.18);

    // Collar base ring
    const collarBase = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 10, 24), mantleDarkMat);
    collarBase.rotation.x = Math.PI / 2;
    collarBase.position.y = 0.02;
    mantleGroup.add(collarBase);

    // Front + shoulder fanned feather rings (2 overlapping tiers)
    const tier1Count = 14;
    for (let i = 0; i < tier1Count; i++) {
      const a = (i / tier1Count) * Math.PI * 2;
      const f = new THREE.Mesh(featherGeoSmall, i % 2 === 0 ? mantleDarkMat : mantleEdgeMat);
      f.position.set(Math.sin(a) * 0.21, 0.02, Math.cos(a) * 0.2);
      f.rotation.order = 'YXZ';
      f.rotation.y = a;
      f.rotation.x = -0.68;
      f.castShadow = true;
      mantleGroup.add(f);
    }

    const tier2Count = 16;
    for (let i = 0; i < tier2Count; i++) {
      const a = (i / tier2Count) * Math.PI * 2 + 0.18;
      const isBack = Math.cos(a) < -0.15;
      const f = new THREE.Mesh(isBack ? featherGeoBack : featherGeoLong, i % 2 === 0 ? mantleEdgeMat : mantleDarkMat);
      f.position.set(Math.sin(a) * 0.28, -0.09, Math.cos(a) * 0.25);
      f.rotation.order = 'YXZ';
      f.rotation.y = a;
      f.rotation.x = isBack ? -0.34 : -0.56;
      f.castShadow = true;
      mantleGroup.add(f);
    }

    // Extra cascading back plumage (matches frame 00:05 back view!)
    for (let row = 0; row < 2; row++) {
      const count = row === 0 ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * 0.24;
        const f = new THREE.Mesh(featherGeoBack, (i + row) % 2 === 0 ? mantleDarkMat : mantleEdgeMat);
        f.position.set(spread * 0.72, -0.26 - row * 0.2, -0.27 - row * 0.05);
        f.rotation.order = 'YXZ';
        f.rotation.y = Math.PI + spread * 0.5;
        f.rotation.x = -0.18;
        f.castShadow = true;
        mantleGroup.add(f);
      }
    }

    // Gleaming Gold Crescent Moon clasps (FRONT & BACK!)
    const frontMoon = new THREE.Mesh(createCrescentGeo(0.08), goldMat);
    frontMoon.position.set(0, -0.09, 0.34);
    frontMoon.rotation.z = Math.PI * 0.5;
    mantleGroup.add(frontMoon);

    const backMoon = new THREE.Mesh(createCrescentGeo(0.085), goldMat);
    backMoon.position.set(0, -0.14, -0.34);
    backMoon.rotation.y = Math.PI;
    backMoon.rotation.z = -Math.PI * 0.5;
    mantleGroup.add(backMoon);

    // ===== 5. ARMS, PUFF SLEEVES, LACED GAUNTLETS & DETAILED WEAPONS =====
    crystalMaterials.push(crystalMat);
    weaponBladeMaterials.push(steelMat);
    const weapons = buildDetailedWeapon(hero, goldMat, steelMat, darkIronMat, crystalMat, visualMods);
    weaponAuraMaterials.push(...weapons.weaponAuraMaterials);
    shieldAuraMaterials.push(...weapons.shieldAuraMaterials);
    shieldPlateMaterials.push(...weapons.shieldPlateMaterials);
    overchargeOrbitGroups.push(...weapons.overchargeOrbitGroups);
    rarityColorRef = weapons.rarityColor;
    gemColorRef = weapons.gemColor;
    rarityTierLevelRef = weapons.rarityTierLevel;
    rightMuzzleRef = weapons.rightMuzzle;
    leftMuzzleRef = weapons.leftMuzzle;
    const buildArm = (pivot: THREE.Group, dir: number, weapon: THREE.Group) => {
      pivot.position.set(dir * 0.31, 1.32, 0.02);

      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), blouseMat);
      puff.scale.set(0.95, 1.15, 0.95);
      puff.position.set(dir * 0.05, -0.1, 0);
      pivot.add(puff);

      const upperBand = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.014, 8, 16), goldMat);
      upperBand.rotation.x = Math.PI / 2;
      upperBand.position.set(dir * 0.06, -0.2, 0);
      pivot.add(upperBand);

      const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.086, 0.28, 14), leatherMat);
      bracer.position.set(dir * 0.09, -0.33, 0.05);
      bracer.rotation.x = -0.38;
      bracer.castShadow = true;
      pivot.add(bracer);

      const goldCuff = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.012, 8, 16), goldMat);
      goldCuff.position.set(dir * 0.09, -0.23, 0.01);
      goldCuff.rotation.x = Math.PI / 2 - 0.38;
      pivot.add(goldCuff);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), skinPlainMat);
      hand.position.set(dir * 0.1, -0.45, 0.12);
      pivot.add(hand);

      weapon.position.set(dir * 0.1, -0.46, 0.15);
      pivot.add(weapon);
    };
    buildArm(leftArmPivot, -1, weapons.left);
    buildArm(rightArmPivot, 1, weapons.right);

    // ===== 6. SCULPTED HEAD, ANIME/RPG PAINTED FACE, GLOSSY BOB HAIR & ORNAMENT =====
    headGroup.position.set(0, 1.5, 0);

    // Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.18, 16), skinPlainMat);
    neck.position.y = 0.02;
    headGroup.add(neck);

    // Smooth high-segment sculpted head with painted eyes/blush/lips UV mapped front!
    const headGeo = new THREE.SphereGeometry(0.39, 32, 26);
    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headMesh.scale.set(1.02, 0.96, 0.96);
    headMesh.position.set(0, 0.38, 0);
    // Rotate sphere so UV u=0.5 (painted face center) faces directly +Z!
    headMesh.rotation.y = -Math.PI / 2;
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    // Subtle sculpted ears peeking beside hair locks
    for (const dir of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), skinPlainMat);
      ear.scale.set(0.55, 1.0, 0.72);
      ear.position.set(dir * 0.37, 0.36, 0.0);
      headGroup.add(ear);
    }

    // Glossy layered hair cap dome
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.422, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    hairCap.scale.set(1.04, 1.0, 1.02);
    hairCap.position.set(0, 0.42, -0.02);
    hairCap.rotation.x = -0.18;
    hairCap.castShadow = true;
    headGroup.add(hairCap);

    // Sculpted back & side bob locks in articulated pivot groups for dynamic hair physics!
    hairBackGroup.position.set(0, 0.48, -0.14);
    const lockBackGeo = createHairLockGeo(0.56, 0.24, 0.09);
    const backLocks = 11;
    for (let i = 0; i < backLocks; i++) {
      const a = Math.PI * 0.42 + (i / (backLocks - 1)) * Math.PI * 1.16;
      const lock = new THREE.Mesh(lockBackGeo, hairMat);
      lock.position.set(Math.sin(a) * 0.38, -0.02, Math.cos(a) * 0.36 + 0.14);
      lock.rotation.order = 'YXZ';
      lock.rotation.y = a;
      lock.rotation.x = 0.06;
      lock.castShadow = true;
      hairBackGroup.add(lock);
    }

    // Layered forehead bangs framing the big expressive eyes
    const bangGeo = createHairLockGeo(0.28, 0.13, 0.05);
    for (let i = -3; i <= 3; i++) {
      const bang = new THREE.Mesh(bangGeo, hairMat);
      bang.position.set(i * 0.078, 0.68 - Math.abs(i) * 0.02, 0.35 - Math.abs(i) * 0.026);
      bang.rotation.z = -i * 0.06;
      bang.rotation.x = 0.22;
      headGroup.add(bang);
    }

    // Longer tapered cheek-framing side locks (gentle breeze & movement sway)
    sideLocksGroup.position.set(0, 0.5, 0.12);
    const sideLockGeo = createHairLockGeo(0.54, 0.15, 0.06);
    for (const dir of [-1, 1]) {
      const sl = new THREE.Mesh(sideLockGeo, hairMat);
      sl.position.set(dir * 0.35, -0.02, 0.04);
      sl.rotation.y = dir * 0.9;
      sl.rotation.z = dir * -0.1;
      sl.castShadow = true;
      sideLocksGroup.add(sl);
    }

    // Signature Flower + Golden Wheat / Leaf Hair Ornament (left temple like frame 00:00!)
    const ornGroup = new THREE.Group();
    ornGroup.position.set(0.32, 0.66, 0.18);
    ornGroup.rotation.z = -0.35;
    ornGroup.rotation.y = 0.45;
    // 5-petal blossom
    for (let pt = 0; pt < 5; pt++) {
      const pa = (pt / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), flowerMat);
      petal.scale.set(1.0, 0.45, 0.72);
      petal.position.set(Math.cos(pa) * 0.072, Math.sin(pa) * 0.072, 0);
      petal.rotation.z = pa;
      ornGroup.add(petal);
    }
    const centerBead = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), goldMat);
    centerBead.position.z = 0.02;
    ornGroup.add(centerBead);

    // Golden wheat / feather sprigs fanning out above the flower
    for (let w = 0; w < 3; w++) {
      const sprig = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.34, 6), goldMat);
      sprig.position.set(-0.08 + w * 0.07, 0.18, -0.02);
      sprig.rotation.z = 0.45 - w * 0.32;
      ornGroup.add(sprig);
    }
    headGroup.add(ornGroup);

    // Hero class bonus silhouette detail (Guardian golden laurel crest, Arcanist floating rune halo, Weaver pearl tiara)
    if (hero.id === 'arcanist') {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.018, 8, 32), crystalMat);
      halo.position.set(0, 0.56, -0.25);
      halo.rotation.x = 0.3;
      headGroup.add(halo);
    } else if (hero.id === 'guardian') {
      const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.022, 8, 28, Math.PI * 1.3), goldMat);
      circlet.position.set(0, 0.62, 0.02);
      circlet.rotation.x = Math.PI / 2 - 0.12;
      circlet.rotation.z = -Math.PI * 0.15;
      headGroup.add(circlet);
    }
  };

  buildCharacter(initialHero, initialMods);

  const setHeroVisual = (
    hero: HeroDefinition,
    forgeLevel: number,
    forgeElement: ElementType,
    visualMods?: HeroVisualMods
  ) => {
    ringMat.color.set(visualMods?.gemColor ?? hero.cloakTrim);
    buildCharacter(hero, visualMods);
    if (forgeLevel > 0) {
      auraMat.color.set(visualMods?.gemColor ?? ELEMENT_META[forgeElement].color);
      auraMat.opacity = Math.min(0.68, 0.22 + forgeLevel * 0.045);
    } else if (visualMods?.weaponRarity && visualMods.weaponRarity !== 'Common') {
      auraMat.color.set(RARITY_META[visualMods.weaponRarity].color);
      auraMat.opacity = visualMods.weaponRarity === 'Ancestral' ? 0.42 : visualMods.weaponRarity === 'Epic' ? 0.3 : 0.18;
    } else {
      auraMat.opacity = 0;
    }
  };

  return {
    root,
    body,
    headGroup,
    hairBackGroup,
    sideLocksGroup,
    mantleGroup,
    skirtGroup,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    get rightMuzzle() {
      return rightMuzzleRef;
    },
    get leftMuzzle() {
      return leftMuzzleRef;
    },
    selectionRing,
    forgeAura,
    materials,
    crystalMaterials,
    weaponBladeMaterials,
    weaponAuraMaterials,
    shieldAuraMaterials,
    shieldPlateMaterials,
    overchargeOrbitGroups,
    get rarityColor() {
      return rarityColorRef;
    },
    get gemColor() {
      return gemColorRef;
    },
    get rarityTierLevel() {
      return rarityTierLevelRef;
    },
    setHeroVisual,
  };
}
