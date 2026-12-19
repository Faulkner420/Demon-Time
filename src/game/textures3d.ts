import * as THREE from 'three';

const texCache = new Map<string, THREE.CanvasTexture>();

export interface PbrTexBundle {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap?: THREE.CanvasTexture;
}

const normalCache = new Map<string, THREE.CanvasTexture>();

export function getNormalFromBump(
  key: string,
  bumpTex: THREE.CanvasTexture,
  strength = 2.4
): THREE.CanvasTexture {
  const existing = normalCache.get(key);
  if (existing) return existing;
  const srcCanvas = bumpTex.image as HTMLCanvasElement;
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const srcCtx = srcCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // 3x3 Sobel gradient for crisp beveled micro-relief normals
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);

  const nTex = new THREE.CanvasTexture(outCanvas);
  nTex.colorSpace = THREE.NoColorSpace;
  nTex.wrapS = THREE.RepeatWrapping;
  nTex.wrapT = THREE.RepeatWrapping;
  nTex.anisotropy = 16;
  nTex.needsUpdate = true;
  normalCache.set(key, nTex);
  return nTex;
}

function makeTex(
  key: string,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  opts: { isSRGB?: boolean; repeatX?: number; repeatY?: number } = {}
): THREE.CanvasTexture {
  const existing = texCache.get(key);
  if (existing) return existing;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = opts.isSRGB === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (opts.repeatX || opts.repeatY) {
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}

function hexToRgba(hex: string, alpha: number): string {
  const c = new THREE.Color(hex);
  return `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${alpha})`;
}

// Deterministic pseudo-random for rich repeatable organic noise
function hash2(i: number, j: number): number {
  const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// High-res 512px overlapping raised reptile/drake/beetle scales + matching height bump map
export function getScaleBundle(baseHex: string, accentHex: string): PbrTexBundle {
  const map = makeTex(`scale_hi_${baseHex}_${accentHex}`, 512, (ctx, s) => {
    const dark = new THREE.Color(baseHex).multiplyScalar(0.38).getHexString();
    ctx.fillStyle = `#${dark}`;
    ctx.fillRect(0, 0, s, s);
    const rows = 12;
    const cols = 12;
    const rw = s / cols;
    const rh = s / rows;
    for (let r = -1; r <= rows + 1; r++) {
      for (let c = -1; c <= cols + 1; c++) {
        const cx = (c + (r % 2 === 0 ? 0 : 0.5)) * rw;
        const cy = r * rh;
        const g = ctx.createRadialGradient(cx - rw * 0.1, cy - rh * 0.25, 2, cx, cy, rw * 0.72);
        g.addColorStop(0, hexToRgba(accentHex, 0.34));
        g.addColorStop(0.32, baseHex);
        g.addColorStop(0.84, `#${dark}`);
        g.addColorStop(1, 'rgba(0,0,0,0.85)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rw * 0.54, rh * 0.62, 0, 0, Math.PI * 1.05);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.52)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Specular rim ridge
        ctx.strokeStyle = hexToRgba(accentHex, 0.24);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy - rh * 0.08, rw * 0.36, Math.PI * 0.2, Math.PI * 0.8);
        ctx.stroke();
      }
    }
  });

  const bumpMap = makeTex(
    'scale_bump_hi',
    512,
    (ctx, s) => {
      ctx.fillStyle = '#181818';
      ctx.fillRect(0, 0, s, s);
      const rows = 12;
      const cols = 12;
      const rw = s / cols;
      const rh = s / rows;
      for (let r = -1; r <= rows + 1; r++) {
        for (let c = -1; c <= cols + 1; c++) {
          const cx = (c + (r % 2 === 0 ? 0 : 0.5)) * rw;
          const cy = r * rh;
          const g = ctx.createRadialGradient(cx, cy - rh * 0.18, 2, cx, cy, rw * 0.66);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.65, '#999999');
          g.addColorStop(1, '#101010');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rw * 0.54, rh * 0.62, 0, 0, Math.PI * 1.05);
          ctx.fill();
        }
      }
    },
    { isSRGB: false }
  );

  return { map, bumpMap };
}

export function getScaleTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
  return getScaleBundle(baseHex, accentHex).map;
}

// Organic leathery / muscular monster skin with mottling, creases, veins & micro-pores
export function getFleshBundle(baseHex: string, accentHex: string): PbrTexBundle {
  const map = makeTex(`flesh_hi_${baseHex}_${accentHex}`, 512, (ctx, s) => {
    const base = new THREE.Color(baseHex);
    const dark = base.clone().multiplyScalar(0.5);
    const light = base.clone().lerp(new THREE.Color(accentHex), 0.25);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);

    // Organic mottled pigment patches
    for (let i = 0; i < 110; i++) {
      const x = hash2(i, 1) * s;
      const y = hash2(i, 2) * s;
      const r = 18 + hash2(i, 3) * 48;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, i % 3 === 0 ? hexToRgba(`#${light.getHexString()}`, 0.24) : hexToRgba(`#${dark.getHexString()}`, 0.28));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle dark anatomical veins / sinew ridges
    ctx.lineCap = 'round';
    for (let i = 0; i < 24; i++) {
      let vx = hash2(i, 7) * s;
      let vy = hash2(i, 9) * s;
      ctx.strokeStyle = i % 4 === 0 ? hexToRgba(accentHex, 0.22) : 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 1.8 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      for (let st = 0; st < 5; st++) {
        vx += (hash2(i + st, 11) - 0.5) * 65;
        vy += (hash2(i + st, 13) - 0.5) * 65;
        ctx.lineTo(vx, vy);
      }
      ctx.stroke();
    }

    // Fine skin pores & grit
    for (let i = 0; i < 420; i++) {
      const px = hash2(i, 21) * s;
      const py = hash2(i, 22) * s;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(px, py, 2.5, 2.5);
    }
  });

  const bumpMap = makeTex(
    'flesh_bump_hi',
    512,
    (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 160; i++) {
        const x = hash2(i, 5) * s;
        const y = hash2(i, 6) * s;
        const r = 10 + hash2(i, 8) * 32;
        const g = ctx.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(0, i % 2 === 0 ? '#bcbcbc' : '#4a4a4a');
        g.addColorStop(1, 'rgba(128,128,128,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 24; i++) {
        let vx = hash2(i, 7) * s;
        let vy = hash2(i, 9) * s;
        ctx.strokeStyle = '#d4d4d4';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        for (let st = 0; st < 5; st++) {
          vx += (hash2(i + st, 11) - 0.5) * 65;
          vy += (hash2(i + st, 13) - 0.5) * 65;
          ctx.lineTo(vx, vy);
        }
        ctx.stroke();
      }
    },
    { isSRGB: false }
  );

  return { map, bumpMap };
}

// Rich veined translucent-look bat/demon wing membrane
export function getWingMembraneTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
  return makeTex(`wingmem_${baseHex}_${accentHex}`, 512, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, '#160a10');
    g.addColorStop(0.35, baseHex);
    g.addColorStop(0.75, hexToRgba(accentHex, 0.85));
    g.addColorStop(1, '#1c0b12');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    // Subtle organic membrane stretch creases & warm subsurface glow
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 1.1;
      ctx.strokeStyle = i % 3 === 0 ? hexToRgba(accentHex, 0.28) : 'rgba(0,0,0,0.42)';
      ctx.lineWidth = 3 + (i % 3) * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(s * 0.45 * Math.cos(a), s * 0.55 * Math.sin(a), s * Math.cos(a * 0.9), s * Math.sin(a * 1.1));
      ctx.stroke();
    }
    // Mottled worn edges
    for (let i = 0; i < 120; i++) {
      const px = hash2(i, 31) * s;
      const py = hash2(i, 32) * s;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.16)' : hexToRgba(accentHex, 0.12);
      ctx.beginPath();
      ctx.arc(px, py, 4 + hash2(i, 33) * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// High-res 512px hammered dark forged plate armor + bump map
export function getArmorBundle(baseHex: string, accentHex: string): PbrTexBundle {
  const map = makeTex(`armor_hi_${baseHex}_${accentHex}`, 512, (ctx, s) => {
    const base = new THREE.Color(baseHex);
    const dark = base.clone().multiplyScalar(0.45);
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, `#${base.clone().lerp(new THREE.Color('#ffffff'), 0.15).getHexString()}`);
    g.addColorStop(0.5, baseHex);
    g.addColorStop(1, `#${dark.getHexString()}`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    // Hammered metal pitting
    for (let i = 0; i < 140; i++) {
      const x = hash2(i, 41) * s;
      const y = hash2(i, 42) * s;
      const r = 6 + hash2(i, 43) * 18;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.1)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine battle scratches
    for (let i = 0; i < 85; i++) {
      const x = hash2(i, 44) * s;
      const y = hash2(i, 45) * s;
      const len = 18 + hash2(i, 46) * 58;
      const ang = hash2(i, 47) * Math.PI;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
    // Beveled plate seam & filigree trim
    ctx.strokeStyle = 'rgba(0,0,0,0.62)';
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, s - 36, s - 36);
    ctx.strokeStyle = hexToRgba(accentHex, 0.36);
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, s - 56, s - 56);
    // Corner forged rivets
    for (const [rx, ry] of [
      [46, 46],
      [s - 46, 46],
      [46, s - 46],
      [s - 46, s - 46],
      [s / 2, 46],
      [s / 2, s - 46],
    ]) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.beginPath();
      ctx.arc(rx + 2, ry + 2, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.beginPath();
      ctx.arc(rx - 1, ry - 1, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const bumpMap = makeTex(
    'armor_bump_hi',
    512,
    (ctx, s) => {
      ctx.fillStyle = '#909090';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 140; i++) {
        const x = hash2(i, 41) * s;
        const y = hash2(i, 42) * s;
        const r = 6 + hash2(i, 43) * 18;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(180,180,180,0.35)' : 'rgba(95,95,95,0.35)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#181818';
      ctx.lineWidth = 10;
      ctx.strokeRect(18, 18, s - 36, s - 36);
      ctx.strokeStyle = '#e8e8e8';
      ctx.lineWidth = 4;
      ctx.strokeRect(28, 28, s - 56, s - 56);
    },
    { isSRGB: false }
  );

  return { map, bumpMap };
}

export function getArmorTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
  return getArmorBundle(baseHex, accentHex).map;
}

// High-res woven velvet/linen robe with raised gold/arcane embroidery + bump map
export function getRobeBundle(baseHex: string, trimHex: string): PbrTexBundle {
  const map = makeTex(`robe_hi_${baseHex}_${trimHex}`, 512, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);

    // Fine cross-woven fabric texture
    for (let i = 0; i < s; i += 6) {
      ctx.fillStyle = i % 12 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(0, i, s, 2);
      ctx.fillRect(i, 0, 2, s);
    }
    // Deep organic draped vertical folds
    for (let x = 0; x < s; x += 36) {
      const fg = ctx.createLinearGradient(x, 0, x + 36, 0);
      fg.addColorStop(0, 'rgba(0,0,0,0.42)');
      fg.addColorStop(0.45, 'rgba(255,255,255,0.08)');
      fg.addColorStop(1, 'rgba(0,0,0,0.42)');
      ctx.fillStyle = fg;
      ctx.fillRect(x, 0, 36, s);
    }
    // Ornate glowing/gold trim border at bottom hem
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, s - 46, s, 9);
    ctx.fillRect(0, s - 22, s, 5);
    ctx.strokeStyle = trimHex;
    ctx.lineWidth = 4;
    for (let x = 0; x < s; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x + 12, s - 56);
      ctx.lineTo(x + 32, s - 96);
      ctx.lineTo(x + 52, s - 56);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 32, s - 68, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const bumpMap = makeTex(
    'robe_bump_hi',
    512,
    (ctx, s) => {
      ctx.fillStyle = '#707070';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 36) {
        const fg = ctx.createLinearGradient(x, 0, x + 36, 0);
        fg.addColorStop(0, '#282828');
        fg.addColorStop(0.5, '#b8b8b8');
        fg.addColorStop(1, '#282828');
        ctx.fillStyle = fg;
        ctx.fillRect(x, 0, 36, s);
      }
      ctx.fillStyle = '#f4f4f4';
      ctx.fillRect(0, s - 46, s, 9);
      ctx.fillRect(0, s - 22, s, 5);
    },
    { isSRGB: false }
  );

  return { map, bumpMap };
}

export function getRobeTexture(baseHex: string, trimHex: string): THREE.CanvasTexture {
  return getRobeBundle(baseHex, trimHex).map;
}

// Cracked volcanic obsidian / runic granite bundle (Golem & boulders)
export function getRockBundle(baseHex: string, glowHex: string): PbrTexBundle {
  const map = makeTex(`rock_hi_${baseHex}_${glowHex}`, 512, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 220; i++) {
      const x = hash2(i, 61) * s;
      const y = hash2(i, 62) * s;
      const r = 8 + hash2(i, 63) * 28;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glowing magma/rune fissure veins
    for (let i = 0; i < 12; i++) {
      let x = hash2(i, 65) * s;
      let y = hash2(i, 66) * s;
      ctx.strokeStyle = i % 2 === 0 ? hexToRgba(glowHex, 0.72) : 'rgba(0,0,0,0.72)';
      ctx.lineWidth = i % 2 === 0 ? 5 : 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (hash2(i + k, 68) - 0.5) * 90;
        y += (hash2(i + k, 69) - 0.5) * 90;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });

  const bumpMap = makeTex(
    'rock_bump_hi',
    512,
    (ctx, s) => {
      ctx.fillStyle = '#909090';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 240; i++) {
        const x = hash2(i, 61) * s;
        const y = hash2(i, 62) * s;
        const r = 8 + hash2(i, 63) * 26;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(220,220,220,0.25)' : 'rgba(55,55,55,0.32)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 12; i++) {
        let x = hash2(i, 65) * s;
        let y = hash2(i, 66) * s;
        ctx.strokeStyle = '#121212';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 5; k++) {
          x += (hash2(i + k, 68) - 0.5) * 90;
          y += (hash2(i + k, 69) - 0.5) * 90;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },
    { isSRGB: false }
  );

  return { map, bumpMap };
}

// High-res soft painterly fur / feather strokes + matching bump map
export function getFurBundle(baseHex: string, accentHex: string): PbrTexBundle {
  const map = makeTex(`fur_hi_${baseHex}_${accentHex}`, 512, (ctx, s) => {
    const base = new THREE.Color(baseHex);
    const light = base.clone().lerp(new THREE.Color('#ffffff'), 0.24);
    const dark = base.clone().multiplyScalar(0.56);
    const bg = ctx.createLinearGradient(0, 0, 0, s);
    bg.addColorStop(0, `#${light.getHexString()}`);
    bg.addColorStop(0.55, baseHex);
    bg.addColorStop(1, `#${dark.getHexString()}`);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    for (let i = 0; i < 650; i++) {
      const x = hash2(i, 71) * s;
      const y = hash2(i, 72) * s;
      const len = 18 + hash2(i, 73) * 32;
      ctx.strokeStyle =
        i % 3 === 0 ? 'rgba(255,255,255,0.14)' : i % 7 === 0 ? hexToRgba(accentHex, 0.16) : 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2 + (i % 2);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.sin(i) * 8, y + len * 0.5, x + Math.cos(i) * 6, y + len);
      ctx.stroke();
    }
  });

  const bumpMap = makeTex(
    'fur_bump_hi',
    512,
    (ctx, s) => {
      ctx.fillStyle = '#686868';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 650; i++) {
        const x = hash2(i, 71) * s;
        const y = hash2(i, 72) * s;
        const len = 18 + hash2(i, 73) * 32;
        ctx.strokeStyle = i % 2 === 0 ? '#dadada' : '#353535';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(i) * 6, y + len);
        ctx.stroke();
      }
    },
    { isSRGB: false }
  );

  return { map, bumpMap };
}

export function getFurTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
  return getFurBundle(baseHex, accentHex).map;
}

export function getSlimeTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
  return makeTex(`slime_hi_${baseHex}_${accentHex}`, 512, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, accentHex);
    g.addColorStop(0.32, baseHex);
    g.addColorStop(1, '#081a11');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 48; i++) {
      const bx = hash2(i, 81) * s;
      const by = hash2(i, 82) * s;
      const br = 8 + hash2(i, 83) * 26;
      const bg = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, 2, bx, by, br);
      bg.addColorStop(0, 'rgba(255,255,255,0.45)');
      bg.addColorStop(0.65, hexToRgba(accentHex, 0.25));
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function getMushroomCapTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
  return makeTex(`shroom_hi_${baseHex}_${accentHex}`, 512, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, baseHex);
    g.addColorStop(0.75, `#${new THREE.Color(baseHex).multiplyScalar(0.55).getHexString()}`);
    g.addColorStop(1, '#1a0a1f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 12) {
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, s * 0.56);
      ctx.lineTo(x, s);
      ctx.stroke();
    }
    for (let i = 0; i < 28; i++) {
      const px = hash2(i, 91) * (s - 40) + 20;
      const py = hash2(i, 92) * (s * 0.68) + 16;
      const r = 10 + hash2(i, 93) * 24;
      const sg = ctx.createRadialGradient(px, py, 2, px, py, r);
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.45, accentHex);
      sg.addColorStop(1, hexToRgba(accentHex, 0));
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function getSpiderTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
  return makeTex(`spider_hi_${baseHex}_${accentHex}`, 512, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      const y = (i * 19) % s;
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y);
      ctx.stroke();
    }
    const cx = s * 0.5;
    const cy = s * 0.44;
    ctx.fillStyle = accentHex;
    ctx.shadowColor = accentHex;
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.moveTo(cx - 48, cy - 68);
    ctx.lineTo(cx + 48, cy - 68);
    ctx.lineTo(cx + 12, cy);
    ctx.lineTo(cx + 56, cy + 68);
    ctx.lineTo(cx - 56, cy + 68);
    ctx.lineTo(cx - 12, cy);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
  });
}

export function getBeholderIrisTexture(accentHex: string): THREE.CanvasTexture {
  return makeTex(`beh_iris_hi_${accentHex}`, 512, (ctx, s) => {
    const cx = s / 2;
    const cy = s / 2;
    ctx.fillStyle = '#efe2cd';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      ctx.strokeStyle = 'rgba(165, 28, 34, 0.58)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * s * 0.49, cy + Math.sin(a) * s * 0.49);
      ctx.quadraticCurveTo(
        cx + Math.cos(a + 0.14) * s * 0.34,
        cy + Math.sin(a + 0.14) * s * 0.34,
        cx + Math.cos(a) * s * 0.23,
        cy + Math.sin(a) * s * 0.23
      );
      ctx.stroke();
    }
    const ig = ctx.createRadialGradient(cx, cy, s * 0.05, cx, cy, s * 0.35);
    ig.addColorStop(0, '#fff5bd');
    ig.addColorStop(0.45, accentHex);
    ig.addColorStop(0.84, '#69121a');
    ig.addColorStop(1, '#18050a');
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.34, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * s * 0.13, cy + Math.sin(a) * s * 0.13);
      ctx.lineTo(cx + Math.cos(a) * s * 0.32, cy + Math.sin(a) * s * 0.32);
      ctx.stroke();
    }
    ctx.fillStyle = '#080205';
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 0.068, s * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.beginPath();
    ctx.ellipse(cx - s * 0.11, cy - s * 0.11, s * 0.068, s * 0.048, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + s * 0.1, cy + s * 0.1, s * 0.03, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function getPetFaceTexture(key: string, bodyHex: string, irisHex: string): THREE.CanvasTexture {
  return makeTex(`pet_face_hi_${key}_${bodyHex}_${irisHex}`, 512, (ctx, s) => {
    const bg = new THREE.Color(bodyHex);
    ctx.fillStyle = `#${bg.getHexString()}`;
    ctx.fillRect(0, 0, s, s);
    for (const dir of [-1, 1]) {
      const bx = s * 0.5 + dir * s * 0.12;
      const by = s * 0.56;
      const bl = ctx.createRadialGradient(bx, by, 2, bx, by, s * 0.065);
      bl.addColorStop(0, 'rgba(240, 118, 128, 0.38)');
      bl.addColorStop(1, 'rgba(240,118,128,0)');
      ctx.fillStyle = bl;
      ctx.beginPath();
      ctx.ellipse(bx, by, s * 0.06, s * 0.036, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const iris = new THREE.Color(irisHex);
    const irisDark = iris.clone().multiplyScalar(0.32);
    for (const dir of [-1, 1]) {
      const ex = s * 0.5 + dir * s * 0.088;
      const ey = s * 0.47;
      const r = s * 0.056;
      ctx.fillStyle = '#fff9f2';
      ctx.beginPath();
      ctx.ellipse(ex, ey, r * 0.92, r, 0, 0, Math.PI * 2);
      ctx.fill();
      const ig = ctx.createLinearGradient(ex, ey - r, ex, ey + r);
      ig.addColorStop(0, '#120a14');
      ig.addColorStop(0.32, `#${irisDark.getHexString()}`);
      ig.addColorStop(0.8, irisHex);
      ig.addColorStop(1, '#fff6cc');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.ellipse(ex, ey + r * 0.05, r * 0.72, r * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#120912';
      ctx.beginPath();
      ctx.arc(ex, ey + r * 0.04, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.beginPath();
      ctx.ellipse(ex - r * 0.25, ey - r * 0.26, r * 0.24, r * 0.2, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + r * 0.25, ey + r * 0.28, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1a121c';
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, ey + r * 0.05, r * 0.98, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(40, 22, 20, 0.72)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(s * 0.5 - 12, s * 0.61, 12, 0, Math.PI * 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 0.5 + 12, s * 0.61, 12, Math.PI * 0.15, Math.PI);
    ctx.stroke();
  });
}

export function getButterflyWingTexture(primaryHex: string, accentHex: string): THREE.CanvasTexture {
  return makeTex(`bfly_hi_${primaryHex}_${accentHex}`, 512, (ctx, s) => {
    const g = ctx.createRadialGradient(s * 0.25, s * 0.5, 16, s * 0.45, s * 0.5, s * 0.72);
    g.addColorStop(0, accentHex);
    g.addColorStop(0.55, primaryHex);
    g.addColorStop(0.88, '#141021');
    g.addColorStop(1, '#090710');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(12, 8, 22, 0.8)';
    ctx.lineWidth = 7;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.5);
      ctx.quadraticCurveTo(s * 0.45, s * (0.14 + i * 0.14), s * 0.96, s * (0.08 + i * 0.17));
      ctx.stroke();
    }
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(s * 0.62, s * 0.34, s * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath();
    ctx.arc(s * 0.62, s * 0.34, s * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(s * 0.88, s * (0.15 + i * 0.14), 10, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function getStoneBundle(baseHex = '#6e7570', mossHex = '#3c5e3a'): PbrTexBundle {
  const map = makeTex(`stone_hi_${baseHex}_${mossHex}`, 512, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 360; i++) {
      const x = hash2(i, 101) * s;
      const y = hash2(i, 102) * s;
      const r = 6 + hash2(i, 103) * 26;
      ctx.fillStyle =
        i % 5 === 0 ? hexToRgba(mossHex, 0.28) : i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.38)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.5);
    ctx.lineTo(s, s * 0.5);
    ctx.moveTo(s * 0.5, 0);
    ctx.lineTo(s * 0.5, s * 0.5);
    ctx.moveTo(s * 0.25, s * 0.5);
    ctx.lineTo(s * 0.25, s);
    ctx.stroke();
  });

  const bumpMap = makeTex(
    'stone_bump_hi',
    512,
    (ctx, s) => {
      ctx.fillStyle = '#888888';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 360; i++) {
        const x = hash2(i, 101) * s;
        const y = hash2(i, 102) * s;
        const r = 6 + hash2(i, 103) * 24;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(215,215,215,0.28)' : 'rgba(55,55,55,0.32)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#1a1a1a';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.5);
      ctx.lineTo(s, s * 0.5);
      ctx.moveTo(s * 0.5, 0);
      ctx.lineTo(s * 0.5, s * 0.5);
      ctx.stroke();
    },
    { isSRGB: false }
  );

  return { map, bumpMap };
}

export function getStoneTexture(baseHex = '#6e7570', mossHex = '#3c5e3a'): THREE.CanvasTexture {
  return getStoneBundle(baseHex, mossHex).map;
}

export function getBarkBundle(trunkHex: string): PbrTexBundle {
  const map = makeTex(`bark_hi_${trunkHex}`, 512, (ctx, s) => {
    ctx.fillStyle = trunkHex;
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 14) {
      ctx.fillStyle = x % 28 === 0 ? 'rgba(0,0,0,0.34)' : 'rgba(255,220,180,0.1)';
      ctx.fillRect(x, 0, 7, s);
    }
    for (let i = 0; i < 80; i++) {
      const x = hash2(i, 111) * s;
      const y = hash2(i, 112) * s;
      ctx.strokeStyle = 'rgba(0,0,0,0.42)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 12, y + 48, x - 4, y + 96);
      ctx.stroke();
    }
  });
  const bumpMap = makeTex(
    'bark_bump_hi',
    512,
    (ctx, s) => {
      ctx.fillStyle = '#707070';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 14) {
        ctx.fillStyle = x % 28 === 0 ? '#242424' : '#cccccc';
        ctx.fillRect(x, 0, 7, s);
      }
    },
    { isSRGB: false }
  );
  return { map, bumpMap };
}

export function getBarkTexture(trunkHex: string): THREE.CanvasTexture {
  return getBarkBundle(trunkHex).map;
}

export function getFoliageBundle(baseHex: string, highlightHex: string): PbrTexBundle {
  const map = makeTex(`foliage_hi_${baseHex}_${highlightHex}`, 512, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 240; i++) {
      const x = hash2(i, 121) * s;
      const y = hash2(i, 122) * s;
      const r = 14 + hash2(i, 123) * 26;
      ctx.fillStyle =
        i % 3 === 0 ? hexToRgba(highlightHex, 0.48) : i % 2 === 0 ? 'rgba(0,0,0,0.2)' : hexToRgba(baseHex, 0.75);
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.25, r * 0.68, hash2(i, 124) * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const bumpMap = makeTex(
    'foliage_bump_hi',
    512,
    (ctx, s) => {
      ctx.fillStyle = '#555555';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 240; i++) {
        const x = hash2(i, 121) * s;
        const y = hash2(i, 122) * s;
        const r = 14 + hash2(i, 123) * 26;
        ctx.fillStyle = i % 2 === 0 ? '#dfdfdf' : '#404040';
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.15, r * 0.65, hash2(i, 124) * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { isSRGB: false }
  );
  return { map, bumpMap };
}

export function getFoliageTexture(baseHex: string, highlightHex: string): THREE.CanvasTexture {
  return getFoliageBundle(baseHex, highlightHex).map;
}

export function getWoodBundle(baseHex = '#6b3a1c'): PbrTexBundle {
  const map = makeTex(`wood_hi_${baseHex}`, 512, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 64) {
      ctx.fillStyle = y % 128 === 0 ? 'rgba(255,210,160,0.1)' : 'rgba(0,0,0,0.14)';
      ctx.fillRect(0, y, s, 60);
      // Warm plank top bevel highlight & deep shadow groove
      ctx.fillStyle = 'rgba(255,220,175,0.16)';
      ctx.fillRect(0, y, s, 3);
      ctx.fillStyle = 'rgba(10,4,0,0.58)';
      ctx.fillRect(0, y + 60, s, 4);
      // Subtle iron plank nails near ends
      for (const nx of [28, s - 28]) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.beginPath();
        ctx.arc(nx + 1, y + 32 + 1, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8b6f4e';
        ctx.beginPath();
        ctx.arc(nx, y + 32, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let i = 0; i < 160; i++) {
      const y = (i * 15) % s;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,200,145,0.08)' : 'rgba(30, 12, 4, 0.24)';
      ctx.lineWidth = 2.5 + (i % 2);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(s * 0.3, y + Math.sin(i) * 14, s * 0.7, y - Math.cos(i) * 14, s, y);
      ctx.stroke();
    }
  });

  const bumpMap = makeTex(
    'wood_bump_hi',
    512,
    (ctx, s) => {
      ctx.fillStyle = '#929292';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 64) {
        ctx.fillStyle = '#b4b4b4';
        ctx.fillRect(0, y, s, 5);
        ctx.fillStyle = '#181818';
        ctx.fillRect(0, y + 59, s, 5);
        for (const nx of [28, s - 28]) {
          ctx.fillStyle = '#f0f0f0';
          ctx.beginPath();
          ctx.arc(nx, y + 32, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (let i = 0; i < 160; i++) {
        const y = (i * 15) % s;
        ctx.strokeStyle = i % 2 === 0 ? '#606060' : '#b8b8b8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(s * 0.3, y + Math.sin(i) * 14, s * 0.7, y - Math.cos(i) * 14, s, y);
        ctx.stroke();
      }
    },
    { isSRGB: false }
  );

  return { map, bumpMap };
}

export function getWoodTexture(baseHex = '#6b3a1c'): THREE.CanvasTexture {
  return getWoodBundle(baseHex).map;
}

export function getCoinTexture(): THREE.CanvasTexture {
  return makeTex('gold_coin_face_hi', 512, (ctx, s) => {
    const cx = s / 2;
    const cy = s / 2;
    const g = ctx.createRadialGradient(cx - 48, cy - 56, 24, cx, cy, s * 0.5);
    g.addColorStop(0, '#fff4b5');
    g.addColorStop(0.55, '#e8b644');
    g.addColorStop(1, '#945f10');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#734609';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff0a3';
    ctx.strokeStyle = '#85530d';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 96);
    ctx.lineTo(cx + 76, cy);
    ctx.lineTo(cx, cy + 96);
    ctx.lineTo(cx - 76, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b07418';
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
  });
}

// Brushed forged damascus blade texture with glowing etched fuller runes
export function getRunicBladeTexture(accentHex: string): THREE.CanvasTexture {
  return makeTex(`runic_blade_${accentHex}`, 512, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, 0);
    g.addColorStop(0, '#cfd8e3');
    g.addColorStop(0.24, '#3a424d');
    g.addColorStop(0.5, '#191d24');
    g.addColorStop(0.76, '#3a424d');
    g.addColorStop(1, '#cfd8e3');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    // Damascus layered ripples
    ctx.lineWidth = 2;
    for (let i = 0; i < 42; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      const baseX = (i / 42) * s;
      for (let y = 0; y <= s; y += 24) {
        const wave = Math.sin(y * 0.03 + i * 0.7) * 14;
        if (y === 0) ctx.moveTo(baseX + wave, y);
        else ctx.lineTo(baseX + wave, y);
      }
      ctx.stroke();
    }

    // Glowing arcane fuller channel down center
    const fg = ctx.createLinearGradient(s * 0.42, 0, s * 0.58, 0);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(0.5, hexToRgba(accentHex, 0.92));
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(s * 0.42, s * 0.08, s * 0.16, s * 0.84);

    // Etched glowing geometric runes
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    for (let r = 0; r < 6; r++) {
      const cy = s * (0.18 + r * 0.12);
      ctx.beginPath();
      ctx.moveTo(s * 0.5, cy - 16);
      ctx.lineTo(s * 0.525, cy);
      ctx.lineTo(s * 0.5, cy + 16);
      ctx.lineTo(s * 0.475, cy);
      ctx.closePath();
      ctx.stroke();
    }
  });
}

// Generic UUID-keyed tangent-space normal map derived from any procedural bump map
export function getNormalForBump(
  bumpTex: THREE.Texture,
  strength = 2.6
): THREE.CanvasTexture | undefined {
  if (!(bumpTex instanceof THREE.CanvasTexture)) return undefined;
  return getNormalFromBump(`uuid_${bumpTex.uuid}_${strength.toFixed(1)}`, bumpTex, strength);
}

// High-res seamless tileable terrain soil/moss/pebble/flagstone micro-detail normal map
export function getTerrainDetailNormalMap(): THREE.CanvasTexture {
  const heightBump = makeTex(
    'terrain_detail_bump_512',
    512,
    (ctx, s) => {
      ctx.fillStyle = '#7e7e7e';
      ctx.fillRect(0, 0, s, s);

      // Large rolling turf & soil undulations (wrapped seamlessly)
      for (let i = 0; i < 140; i++) {
        const x = hash2(i, 71) * s;
        const y = hash2(i, 73) * s;
        const r = 20 + hash2(i, 79) * 52;
        const v = i % 2 === 0 ? 178 : 74;
        for (const ox of [-s, 0, s]) {
          for (const oy of [-s, 0, s]) {
            if (x + ox + r < 0 || x + ox - r > s || y + oy + r < 0 || y + oy - r > s) continue;
            const g = ctx.createRadialGradient(x + ox, y + oy, 1, x + ox, y + oy, r);
            g.addColorStop(0, `rgba(${v},${v},${v},0.32)`);
            g.addColorStop(1, 'rgba(126,126,126,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Pebbles, tufts & grit micro-relief
      for (let i = 0; i < 950; i++) {
        const x = hash2(i, 83) * s;
        const y = hash2(i, 89) * s;
        const r = 2 + hash2(i, 97) * 7;
        const v = i % 3 === 0 ? 225 : i % 3 === 1 ? 185 : 58;
        ctx.fillStyle = `rgba(${v},${v},${v},0.42)`;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.72, hash2(i, 101) * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fine hairline fissures & root ridges
      ctx.lineCap = 'round';
      for (let i = 0; i < 42; i++) {
        let vx = hash2(i, 107) * s;
        let vy = hash2(i, 109) * s;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(32,32,32,0.45)' : 'rgba(205,205,205,0.28)';
        ctx.lineWidth = 1.6 + (i % 3) * 0.8;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        for (let st = 0; st < 5; st++) {
          vx += (hash2(i + st, 113) - 0.5) * 44;
          vy += (hash2(i + st, 127) - 0.5) * 44;
          ctx.lineTo(vx, vy);
        }
        ctx.stroke();
      }
    },
    { isSRGB: false }
  );

  const nTex = getNormalFromBump('terrain_detail_normal_512', heightBump, 2.35);
  nTex.repeat.set(22, 22);
  return nTex;
}

// High-res seamless terrain roughness variation (damp moss/stone sheen vs dry soil grit)
export function getTerrainRoughnessMap(): THREE.CanvasTexture {
  return makeTex(
    'terrain_roughness_512',
    512,
    (ctx, s) => {
      ctx.fillStyle = '#d4d4d4'; // base matte ~0.83
      ctx.fillRect(0, 0, s, s);

      for (let i = 0; i < 160; i++) {
        const x = hash2(i, 131) * s;
        const y = hash2(i, 137) * s;
        const r = 18 + hash2(i, 139) * 58;
        const isDamp = i % 3 === 0;
        const v = isDamp ? 142 : 238; // damp stone/moss ~0.56 vs dry earth ~0.93
        for (const ox of [-s, 0, s]) {
          for (const oy of [-s, 0, s]) {
            if (x + ox + r < 0 || x + ox - r > s || y + oy + r < 0 || y + oy - r > s) continue;
            const g = ctx.createRadialGradient(x + ox, y + oy, 2, x + ox, y + oy, r);
            g.addColorStop(0, `rgba(${v},${v},${v},0.48)`);
            g.addColorStop(1, 'rgba(212,212,212,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    },
    { isSRGB: false, repeatX: 22, repeatY: 22 }
  );
}
