import * as THREE from 'three';
import type { RenderProjectileState } from './world3d';

let glowSpriteTex: THREE.CanvasTexture | null = null;
let ringVfxTex: THREE.CanvasTexture | null = null;
let sigilVfxTex: THREE.CanvasTexture | null = null;
let sparkTex: THREE.CanvasTexture | null = null;

// Soft luminous radial glow sprite texture (turns square point pixels into glowing orbs)
export function getGlowSpriteTexture(): THREE.CanvasTexture {
  if (glowSpriteTex) return glowSpriteTex;
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.34)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  glowSpriteTex = tex;
  return tex;
}

// High-res 512px ornate glowing shockwave rune ring texture
export function getRuneRingTexture(): THREE.CanvasTexture {
  if (ringVfxTex) return ringVfxTex;
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s / 2;
  const cy = s / 2;

  // Soft multi-band radial halo
  const outer = ctx.createRadialGradient(cx, cy, s * 0.28, cx, cy, s * 0.49);
  outer.addColorStop(0, 'rgba(255,255,255,0)');
  outer.addColorStop(0.45, 'rgba(255,255,255,0.08)');
  outer.addColorStop(0.76, 'rgba(255,255,255,0.22)');
  outer.addColorStop(0.86, 'rgba(255,255,255,0.98)');
  outer.addColorStop(0.92, 'rgba(255,255,255,0.42)');
  outer.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, s, s);

  // Crisp double geometric ring
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.435, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.68)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.37, 0, Math.PI * 2);
  ctx.stroke();

  // Intricate rune glyphs & compass ticks between rings
  ctx.lineCap = 'round';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    ctx.strokeStyle = isMajor ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.62)';
    ctx.lineWidth = isMajor ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * s * (isMajor ? 0.32 : 0.372), cy + Math.sin(a) * s * (isMajor ? 0.32 : 0.372));
    ctx.lineTo(cx + Math.cos(a) * s * (isMajor ? 0.455 : 0.43), cy + Math.sin(a) * s * (isMajor ? 0.455 : 0.43));
    ctx.stroke();

    // Small glowing rune glyph dots on odd ticks
    if (i % 2 === 1) {
      const rx = cx + Math.cos(a) * s * 0.402;
      const ry = cy + Math.sin(a) * s * 0.402;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(a + Math.PI / 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.78)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5, 6);
      ctx.lineTo(0, -6);
      ctx.lineTo(5, 6);
      if (i % 4 === 1) {
        ctx.moveTo(-4, 1);
        ctx.lineTo(4, 1);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  ringVfxTex = tex;
  return tex;
}

// High-res 512px arcane star / occult sigil circle for inner rotating AoE decals
export function getArcaneSigilTexture(): THREE.CanvasTexture {
  if (sigilVfxTex) return sigilVfxTex;
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s / 2;
  const cy = s / 2;

  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.34, 0, Math.PI * 2);
  ctx.stroke();

  // Interlocking dual squares (8-point star seal)
  for (let rot = 0; rot < 2; rot++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot * (Math.PI / 4));
    const r = s * 0.24;
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Radiant center starburst lines
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * s * 0.08, cy + Math.sin(a) * s * 0.08);
    ctx.lineTo(cx + Math.cos(a) * s * 0.34, cy + Math.sin(a) * s * 0.34);
    ctx.stroke();
  }

  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, s * 0.32);
  grad.addColorStop(0, 'rgba(255,255,255,0.55)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.32, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  sigilVfxTex = tex;
  return tex;
}

export function getSparkTexture(): THREE.CanvasTexture {
  if (sparkTex) return sparkTex;
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,245,210,0.9)');
  g.addColorStop(1, 'rgba(255,200,100,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sparkTex = tex;
  return tex;
}

// Reusable compact GLSL noise snippet (fast, crisp, zero N64 banding!)
const GLSL_NOISE = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = m * p * 2.03;
    a *= 0.5;
  }
  return v;
}
`;

export interface ProjectileVfxRig {
  root: THREE.Group;
  core: THREE.Mesh;
  halo: THREE.Mesh;
  tail: THREE.Mesh;
  waveArc: THREE.Mesh;
  waveEdge: THREE.Mesh;
  kind: RenderProjectileState['kind'] | null;
}

const sharedCoreGeo = new THREE.SphereGeometry(0.18, 16, 12);
const sharedHaloGeo = new THREE.SphereGeometry(0.32, 16, 12);
const sharedTailGeo = new THREE.ConeGeometry(0.22, 1.45, 14, 1, true);
sharedTailGeo.rotateZ(Math.PI / 2); // Tip points -X, wide base at +X
sharedTailGeo.translate(-0.75, 0, 0);

const sharedWaveGeo = new THREE.RingGeometry(0.45, 1.0, 48, 1, -1.05, 2.1);
sharedWaveGeo.rotateX(-Math.PI / 2);
const sharedWaveEdgeGeo = new THREE.RingGeometry(0.84, 1.03, 48, 1, -1.0, 2.0);
sharedWaveEdgeGeo.rotateX(-Math.PI / 2);

// Custom shader for energy wave arcs (smooth crescent plasma gradient, zero hard cutoff!)
function createWaveArcMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0x3ea8e8) },
      uHotColor: { value: new THREE.Color(0xffffff) },
      uTime: { value: 0 },
      uOpacity: { value: 0.72 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uHotColor;
      uniform float uTime;
      uniform float uOpacity;
      varying vec3 vPos;
      ${GLSL_NOISE}
      void main() {
        float r = length(vPos.xz);
        float ang = atan(vPos.z, vPos.x);
        float arcMask = 1.0 - smoothstep(0.42, 1.0, abs(ang));
        float radial = smoothstep(0.44, 0.92, r) * (1.0 - smoothstep(0.96, 1.04, r));
        float n = fbm(vec2(ang * 5.0, r * 6.0 - uTime * 7.0));
        float leading = smoothstep(0.76, 0.96, r);
        vec3 col = mix(uColor, uHotColor, leading * 0.8 + n * 0.25);
        float alpha = radial * arcMask * (0.55 + n * 0.7) * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * (1.1 + leading * 0.8), alpha);
      }
    `,
  });
}

export function createProjectileVfx(): ProjectileVfxRig {
  const root = new THREE.Group();

  const core = new THREE.Mesh(
    sharedCoreGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const halo = new THREE.Mesh(
    sharedHaloGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffaa33,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const tail = new THREE.Mesh(
    sharedTailGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(0xffaa33) },
        uOpacity: { value: 0.55 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        ${GLSL_NOISE}
        void main() {
          float fade = pow(vUv.y, 1.6);
          float streak = fbm(vec2(vUv.x * 8.0, vUv.y * 5.0 - uTime * 9.0));
          vec3 col = mix(uColor, vec3(1.0, 0.98, 0.9), pow(vUv.y, 3.0) * 0.75);
          float a = fade * (0.45 + streak * 0.85) * uOpacity;
          gl_FragColor = vec4(col * 1.25, a);
        }
      `,
    })
  );

  const waveArc = new THREE.Mesh(sharedWaveGeo, createWaveArcMaterial());

  const waveEdge = new THREE.Mesh(
    sharedWaveEdgeGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );

  root.add(halo, tail, core, waveArc, waveEdge);
  return { root, core, halo, tail, waveArc, waveEdge, kind: null };
}

export function updateProjectileVfx(rig: ProjectileVfxRig, p: RenderProjectileState, scaleFactor: number, time: number) {
  const col = p.color;
  (rig.halo.material as THREE.MeshBasicMaterial).color.set(col);
  const tailMat = rig.tail.material as THREE.ShaderMaterial;
  tailMat.uniforms.uColor.value.set(col);
  tailMat.uniforms.uTime.value = time;

  const waveMat = rig.waveArc.material as THREE.ShaderMaterial;
  waveMat.uniforms.uColor.value.set(col);
  waveMat.uniforms.uTime.value = time;

  const isWave = p.kind === 'wave';
  const isLinear = p.kind === 'arrow' || p.kind === 'lance' || p.classStyle === 'bow';
  const isPetal = p.kind === 'petal' || p.classStyle === 'lotus';
  const isSpark = p.kind === 'spark' || p.classStyle === 'blade';
  const isShieldRune = p.classStyle === 'shield' && !isWave;

  rig.waveArc.visible = isWave;
  rig.waveEdge.visible = isWave;
  rig.core.visible = !isWave;
  rig.halo.visible = !isWave;
  rig.tail.visible = !isWave;

  const lifeRatio = Math.max(0.25, Math.min(1, p.life / Math.max(0.05, p.maxLife)));

  if (isWave) {
    const r = Math.max(1.4, p.radius * scaleFactor * 2.25);
    rig.waveArc.scale.setScalar(r);
    rig.waveEdge.scale.setScalar(r);
    waveMat.uniforms.uOpacity.value = 0.85 * lifeRatio;
    (rig.waveEdge.material as THREE.MeshBasicMaterial).opacity = 0.55 * lifeRatio;
    if (p.classStyle === 'lotus') {
      waveMat.uniforms.uColor.value.set('#4de6ff');
      waveMat.uniforms.uHotColor.value.set('#fff3c4');
    } else {
      waveMat.uniforms.uHotColor.value.set('#ffffff');
    }
  } else if (isShieldRune) {
    const s = Math.max(1.0, p.radius * scaleFactor * 3.5);
    rig.core.scale.set(1.35 * s, 0.48 * s, 1.35 * s);
    rig.halo.scale.set(1.65 * s, 0.62 * s, 1.65 * s);
    rig.tail.scale.set(1.0 * s, 0.72 * s, 0.72 * s);
    rig.core.rotation.y = time * 11;
    (rig.halo.material as THREE.MeshBasicMaterial).color.set('#f5c956');
    tailMat.uniforms.uColor.value.set('#48e08a');
    tailMat.uniforms.uOpacity.value = 0.62 * lifeRatio;
  } else if (isLinear) {
    const s = Math.max(0.95, p.radius * scaleFactor * 2.85);
    rig.core.scale.set(3.4 * s, 0.32 * s, 0.32 * s);
    rig.halo.scale.set(3.1 * s, 0.62 * s, 0.62 * s);
    rig.tail.scale.set(2.3 * s, 0.42 * s, 0.42 * s);
    rig.core.rotation.y = 0;
    tailMat.uniforms.uOpacity.value = 0.78 * lifeRatio;
  } else if (isPetal) {
    const s = Math.max(0.9, p.radius * scaleFactor * 3.3);
    const pulse = 1 + Math.sin(time * 18) * 0.16;
    rig.core.scale.set(1.55 * s * pulse, 0.3 * s, 1.05 * s * pulse);
    rig.halo.scale.set(1.72 * s * pulse, 0.48 * s, 1.35 * s * pulse);
    rig.tail.scale.set(1.05 * s, 0.38 * s, 0.38 * s);
    rig.core.rotation.y = time * 10;
    (rig.halo.material as THREE.MeshBasicMaterial).color.set('#5cf2ff');
    tailMat.uniforms.uOpacity.value = 0.56 * lifeRatio;
  } else if (isSpark) {
    const s = Math.max(0.95, p.radius * scaleFactor * 3.4);
    const flicker = 0.82 + Math.sin(time * 52 + p.x) * 0.18;
    rig.core.scale.set(1.9 * s * flicker, 0.62 * s * flicker, 0.62 * s * flicker);
    rig.halo.scale.set(2.2 * s * flicker, 1.05 * s * flicker, 1.05 * s * flicker);
    rig.tail.scale.set(1.75 * s, 0.52 * s, 0.52 * s);
    rig.core.rotation.y = 0;
    (rig.halo.material as THREE.MeshBasicMaterial).color.set('#c484ff');
    tailMat.uniforms.uColor.value.set('#ffe766');
    tailMat.uniforms.uOpacity.value = 0.84 * lifeRatio;
  } else {
    const s = Math.max(1.0, p.radius * scaleFactor * 3.65);
    const pulse = 0.92 + Math.sin(time * 24 + p.x * 0.05) * 0.16;
    rig.core.scale.setScalar(s * pulse * 1.08);
    rig.halo.scale.setScalar(s * 1.56 * pulse);
    rig.tail.scale.set(1.9 * s, 1.02 * s, 1.02 * s);
    rig.core.rotation.y = 0;
    tailMat.uniforms.uOpacity.value = 0.72 * lifeRatio;
  }

  rig.root.rotation.y = -p.angle;
}

export interface ClassMuzzleVfxRig {
  root: THREE.Group;
  core: THREE.Mesh;
  ring: THREE.Mesh;
  rayA: THREE.Mesh;
  rayB: THREE.Mesh;
  lotusGroup: THREE.Group;
  sparkGroup: THREE.Group;
  light: THREE.PointLight;
}

export function createClassMuzzleVfx(): ClassMuzzleVfxRig {
  const root = new THREE.Group();

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const ring = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture(),
      color: 0xffd86b,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const rayGeo = new THREE.ConeGeometry(0.09, 1.15, 8);
  rayGeo.rotateX(Math.PI / 2);
  rayGeo.translate(0, 0, 0.55);
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const rayA = new THREE.Mesh(rayGeo, rayMat);
  const rayB = new THREE.Mesh(rayGeo, rayMat.clone());
  rayB.rotation.z = Math.PI / 2;

  const lotusGroup = new THREE.Group();
  const petalGeo = new THREE.SphereGeometry(0.18, 10, 8);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Mesh(
      petalGeo,
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x62f5ff : 0xfff1a8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    p.scale.set(1.55, 0.25, 0.72);
    p.position.set(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.08);
    p.rotation.z = a;
    lotusGroup.add(p);
  }

  const sparkGroup = new THREE.Group();
  const spGeo = new THREE.BoxGeometry(0.055, 1.35, 0.055);
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(
      spGeo,
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffe866 : 0xc07dff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    sp.rotation.z = (i * Math.PI) / 4 + 0.2;
    sparkGroup.add(sp);
  }

  const light = new THREE.PointLight(0xffd86b, 0, 7.5);
  root.add(core, ring, rayA, rayB, lotusGroup, sparkGroup, light);
  root.visible = false;
  return { root, core, ring, rayA, rayB, lotusGroup, sparkGroup, light };
}

// =========================================================================
// HIGH-END GLSL AREA-OF-EFFECT RING / TELEGRAPH (replaces flat N64 plane!)
// =========================================================================
export interface AoERingVfxRig {
  root: THREE.Group;
  plasmaDisc: THREE.Mesh;
  plasmaMat: THREE.ShaderMaterial;
  runeOuter: THREE.Mesh;
  sigilInner: THREE.Mesh;
  curtain: THREE.Mesh;
  curtainMat: THREE.ShaderMaterial;
}

const aoeDiscGeo = new THREE.PlaneGeometry(2.3, 2.3);
aoeDiscGeo.rotateX(-Math.PI / 2);

const aoeCurtainGeo = new THREE.CylinderGeometry(1.0, 1.0, 1.25, 48, 1, true);
aoeCurtainGeo.translate(0, 0.625, 0);

export function createAoERingVfx(): AoERingVfxRig {
  const root = new THREE.Group();

  // Animated turbulent energy plasma ground disc with crisp leading-edge rim & telegraph fill
  const plasmaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    uniforms: {
      uColor: { value: new THREE.Color(0xff9944) },
      uTime: { value: 0 },
      uFill: { value: 0.0 },
      uIntensity: { value: 0.85 },
      uMode: { value: 0.0 }, // 0 = expanding shockwave ring, 1 = telegraph danger zone
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uFill;
      uniform float uIntensity;
      uniform float uMode;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float dist = length(p);
        if (dist > 1.0) discard;
        float ang = atan(p.y, p.x);

        float swirl = fbm(vec2(dist * 4.5 - uTime * 2.2, ang * 2.2 + uTime * 1.1));
        float wave = 0.5 + 0.5 * sin(dist * 22.0 - uTime * 9.0 + swirl * 3.0);

        float outerRim = smoothstep(0.76, 0.90, dist) * (1.0 - smoothstep(0.92, 1.0, dist));
        float innerBand = smoothstep(0.45, 0.62, dist) * (1.0 - smoothstep(0.68, 0.80, dist));

        float fillZone = 0.0;
        float fillEdge = 0.0;
        if (uMode > 0.5) {
          // Rising danger telegraph fill racing from center outward to impact rim
          fillZone = (1.0 - smoothstep(uFill - 0.05, uFill + 0.02, dist)) * (0.28 + swirl * 0.3);
          fillEdge = smoothstep(uFill - 0.07, uFill - 0.01, dist) * (1.0 - smoothstep(uFill, uFill + 0.04, dist));
        } else {
          // Expanding AoE pulse wave energy
          fillZone = (1.0 - smoothstep(0.0, 0.96, dist)) * (0.12 + swirl * 0.28) * (0.65 + 0.35 * wave);
        }

        float alpha = (outerRim * 1.15 + innerBand * 0.45 * swirl + fillZone + fillEdge * 0.95) * uIntensity;
        alpha = clamp(alpha, 0.0, 1.0);
        if (alpha < 0.01) discard;

        vec3 hot = mix(uColor, vec3(1.0, 0.97, 0.88), clamp(outerRim * 0.82 + fillEdge * 0.92, 0.0, 1.0));
        gl_FragColor = vec4(hot * (1.1 + outerRim * 0.65 + fillEdge * 0.8), alpha);
      }
    `,
  });

  const plasmaDisc = new THREE.Mesh(aoeDiscGeo, plasmaMat);
  plasmaDisc.position.y = 0.02;

  const runeOuter = new THREE.Mesh(
    aoeDiscGeo,
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture(),
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  runeOuter.position.y = 0.06;

  const sigilInner = new THREE.Mesh(
    aoeDiscGeo,
    new THREE.MeshBasicMaterial({
      map: getArcaneSigilTexture(),
      color: 0xffffff,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  sigilInner.position.y = 0.09;

  // Vertical rising translucent energy shockwave wall (eliminates flat sticker look!)
  const curtainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xffaa44) },
      uTime: { value: 0 },
      uOpacity: { value: 0.55 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        float bottomBoost = pow(1.0 - vUv.y, 1.75);
        float verticalEdge = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
        float streaks = fbm(vec2(vUv.x * 16.0, vUv.y * 3.5 - uTime * 3.2));
        float wisps = smoothstep(0.28, 0.85, streaks);
        vec3 col = mix(uColor, vec3(1.0, 0.96, 0.86), bottomBoost * 0.65);
        float a = (bottomBoost * 0.85 + verticalEdge * wisps * 0.55) * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(col * 1.25, a);
      }
    `,
  });
  const curtain = new THREE.Mesh(aoeCurtainGeo, curtainMat);

  root.add(plasmaDisc, runeOuter, sigilInner, curtain);
  return { root, plasmaDisc, plasmaMat, runeOuter, sigilInner, curtain, curtainMat };
}

// =========================================================================
// CRESCENT GLSL SLASH WAVE VFX (smooth razor-sharp energy ribbon!)
// =========================================================================
export interface SlashVfxRig {
  root: THREE.Group;
  arc: THREE.Mesh;
  arcMat: THREE.ShaderMaterial;
  echoArc: THREE.Mesh;
  echoMat: THREE.ShaderMaterial;
}

const slashBandGeo = new THREE.RingGeometry(0.42, 1.05, 56, 1, -1.28, 2.56);
slashBandGeo.rotateX(-Math.PI / 2);

function makeSlashShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xffffff) },
      uTime: { value: 0 },
      uRatio: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uRatio;
      varying vec3 vPos;
      ${GLSL_NOISE}
      void main() {
        float r = length(vPos.xz);
        float ang = atan(vPos.z, vPos.x);
        float t = clamp(abs(ang) / 1.28, 0.0, 1.0);
        // Tapered razor crescent tips
        float innerCutoff = mix(0.45, 0.88, pow(t, 1.5));
        float blade = smoothstep(innerCutoff, 0.96, r) * (1.0 - smoothstep(0.98, 1.06, r));
        float edgeHot = smoothstep(0.84, 0.98, r);
        float n = fbm(vec2(ang * 4.5 - uTime * 8.0, r * 7.5));
        float fadeTip = 1.0 - smoothstep(0.55, 1.0, t);
        float dissolve = smoothstep((1.0 - uRatio) * 0.85, (1.0 - uRatio) * 0.85 + 0.35, n + edgeHot * 0.65);
        vec3 col = mix(uColor, vec3(1.0, 0.98, 0.92), clamp(edgeHot * 0.85 + n * 0.2, 0.0, 1.0));
        float a = blade * fadeTip * dissolve * (0.45 + 0.75 * uRatio);
        if (a < 0.01) discard;
        gl_FragColor = vec4(col * (1.25 + edgeHot * 0.9), a);
      }
    `,
  });
}

export function createSlashVfx(): SlashVfxRig {
  const root = new THREE.Group();
  const arcMat = makeSlashShader();
  const arc = new THREE.Mesh(slashBandGeo, arcMat);
  const echoMat = makeSlashShader();
  const echoArc = new THREE.Mesh(slashBandGeo, echoMat);
  echoArc.position.y = 0.14;
  echoArc.scale.setScalar(0.88);
  root.add(arc, echoArc);
  return { root, arc, arcMat, echoArc, echoMat };
}

// =========================================================================
// MOLTEN VOLCANIC METEOR (displaced basalt crust + magma crack shader!)
// =========================================================================
export interface MeteorVfxRig {
  root: THREE.Group;
  rock: THREE.Mesh;
  rockMat: THREE.ShaderMaterial;
  shell: THREE.Mesh;
  shellMat: THREE.ShaderMaterial;
  trail: THREE.Mesh;
  trailMat: THREE.ShaderMaterial;
}

const meteorRockGeo = (() => {
  const g = new THREE.IcosahedronGeometry(0.82, 3);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 3.8 + y * 2.1) * Math.cos(z * 3.4 - x * 1.9) * 0.14 +
      Math.cos(y * 6.1 + z * 5.2) * 0.05;
    const len = Math.hypot(x, y, z) || 1;
    pos.setXYZ(i, x + (x / len) * n, y + (y / len) * n, z + (z / len) * n);
  }
  g.computeVertexNormals();
  return g;
})();

const meteorShellGeo = new THREE.SphereGeometry(1.18, 28, 20);
const meteorTrailGeo = new THREE.ConeGeometry(1.15, 8.8, 28, 1, true);
meteorTrailGeo.translate(0, 4.4, 0);

export function createMeteorVfx(): MeteorVfxRig {
  const root = new THREE.Group();

  const rockMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xff7722) },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vObjPos;
      varying vec3 vNormalV;
      void main() {
        vObjPos = position;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec3 vObjPos;
      varying vec3 vNormalV;
      ${GLSL_NOISE}
      void main() {
        float n = fbm(vObjPos.xy * 2.6 + vObjPos.z * 1.9 + uTime * 0.4);
        float crack = smoothstep(0.46, 0.25, abs(n - 0.52));
        vec3 crust = vec3(0.09, 0.06, 0.07) * (0.6 + 0.5 * max(0.0, vNormalV.y));
        vec3 magma = mix(uColor, vec3(1.0, 0.96, 0.72), pow(crack, 2.0));
        vec3 col = mix(crust, magma * 1.9, crack);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const shellMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xff8c42) },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vNormalV = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        float fres = pow(1.0 - max(0.0, dot(normalize(vNormalV), normalize(vViewPos))), 2.2);
        float n = fbm(vec2(vUv.x * 7.0, vUv.y * 5.0 - uTime * 4.5));
        float a = (fres * 0.85 + (1.0 - vUv.y) * 0.35) * (0.55 + n * 0.75);
        vec3 col = mix(uColor, vec3(1.0, 0.92, 0.65), fres * 0.6 + n * 0.25);
        gl_FragColor = vec4(col * 1.35, clamp(a, 0.0, 0.9));
      }
    `,
  });

  const trailMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xff8c42) },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        float n = fbm(vec2(vUv.x * 8.0, vUv.y * 6.0 - uTime * 6.5));
        float fade = pow(1.0 - vUv.y, 1.55);
        float flame = smoothstep(0.22, 0.86, n + fade * 0.35);
        vec3 col = mix(uColor, vec3(1.0, 0.95, 0.72), pow(fade, 2.2) * 0.78);
        float a = fade * flame * 0.72;
        if (a < 0.01) discard;
        gl_FragColor = vec4(col * 1.25, a);
      }
    `,
  });

  const rock = new THREE.Mesh(meteorRockGeo, rockMat);
  const shell = new THREE.Mesh(meteorShellGeo, shellMat);
  const trail = new THREE.Mesh(meteorTrailGeo, trailMat);
  root.add(trail, shell, rock);
  return { root, rock, rockMat, shell, shellMat, trail, trailMat };
}

// =========================================================================
// CINEMATIC VOLUMETRIC AoE EXPLOSION / NOVA (GLSL plasma + shockwall + shards!)
// =========================================================================
export interface ExplosionVfxRig {
  root: THREE.Group;
  dome: THREE.Mesh;
  domeMat: THREE.ShaderMaterial;
  core: THREE.Mesh;
  shockwave: THREE.Mesh;
  shockMat: THREE.ShaderMaterial;
  pillar: THREE.Mesh;
  pillarMat: THREE.ShaderMaterial;
  ring: THREE.Mesh;
  shards: THREE.Points;
  shardSeeds: Float32Array;
  light: THREE.PointLight;
}

const expDomeGeo = new THREE.SphereGeometry(1, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.56);
const expCoreGeo = new THREE.SphereGeometry(0.64, 24, 18);
const expRingGeo = new THREE.PlaneGeometry(2.7, 2.7);
expRingGeo.rotateX(-Math.PI / 2);
const expPillarGeo = new THREE.CylinderGeometry(0.72, 0.34, 3.8, 32, 1, true);
expPillarGeo.translate(0, 1.9, 0);

const SHARD_COUNT = 18;

export function createExplosionVfx(): ExplosionVfxRig {
  const root = new THREE.Group();

  // Turbulent Fresnel plasma blast dome with hot-to-ember dissolve!
  const domeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xff943d) },
      uTime: { value: 0 },
      uProgress: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        vUv = uv;
        float disp = (fbm(position.xz * 2.4 + vec2(uTime * 1.4, position.y * 2.0)) - 0.45) * 0.24;
        vec3 p = position + normal * disp * (0.35 + uProgress * 0.85);
        vNormalV = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uProgress;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        float fres = pow(1.0 - max(0.0, dot(normalize(vNormalV), normalize(vViewPos))), 1.75);
        float n = fbm(vec2(vUv.x * 7.5 + uTime * 0.6, vUv.y * 5.5 - uTime * 2.4));
        float dissolveEdge = smoothstep(uProgress * 0.92, uProgress * 0.92 + 0.24, n + fres * 0.32);
        float rimGlow = smoothstep(0.0, 0.25, (n + fres * 0.32) - uProgress * 0.88);
        vec3 hot = mix(uColor, vec3(1.0, 0.95, 0.78), clamp(fres * 0.8 + (1.0 - uProgress) * 0.5, 0.0, 1.0));
        vec3 col = mix(hot * 1.65, uColor * 0.75, uProgress);
        float a = dissolveEdge * (0.3 + fres * 0.9) * (1.0 - uProgress * 0.72) * (0.75 + rimGlow * 0.35);
        if (a < 0.01) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.96));
      }
    `,
  });
  const dome = new THREE.Mesh(expDomeGeo, domeMat);

  const core = new THREE.Mesh(
    expCoreGeo,
    new THREE.MeshBasicMaterial({
      color: 0xfff8df,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  core.position.y = 0.28;

  // Expanding supersonic ground shockwave ring with noise flicker
  const shockMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    uniforms: {
      uColor: { value: new THREE.Color(0xffaa44) },
      uTime: { value: 0 },
      uProgress: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uProgress;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float dist = length(p);
        float ang = atan(p.y, p.x);
        float n = fbm(vec2(ang * 4.0, dist * 5.0 - uTime * 3.0));
        float band = smoothstep(0.62, 0.84, dist) * (1.0 - smoothstep(0.88, 1.0, dist));
        float innerGlow = (1.0 - smoothstep(0.0, 0.85, dist)) * (1.0 - uProgress) * 0.42;
        vec3 col = mix(uColor, vec3(1.0, 0.97, 0.88), band * 0.75);
        float a = (band * (0.6 + n * 0.7) + innerGlow) * (1.0 - uProgress);
        if (a < 0.01) discard;
        gl_FragColor = vec4(col * 1.45, clamp(a, 0.0, 1.0));
      }
    `,
  });
  const shockwave = new THREE.Mesh(expRingGeo, shockMat);
  shockwave.position.y = 0.05;

  // Vertical skyward blast plume
  const pillarMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xff943d) },
      uTime: { value: 0 },
      uProgress: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uProgress;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        float n = fbm(vec2(vUv.x * 10.0, vUv.y * 4.0 - uTime * 5.5));
        float vFade = smoothstep(0.0, 0.14, vUv.y) * pow(1.0 - vUv.y, 1.65);
        float lifeFade = pow(1.0 - uProgress, 1.35);
        vec3 col = mix(uColor, vec3(1.0, 0.96, 0.82), pow(1.0 - vUv.y, 2.5) * 0.75);
        float a = vFade * (0.35 + n * 0.85) * lifeFade * 0.82;
        if (a < 0.01) discard;
        gl_FragColor = vec4(col * 1.35, a);
      }
    `,
  });
  const pillar = new THREE.Mesh(expPillarGeo, pillarMat);

  const ring = new THREE.Mesh(
    expRingGeo,
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture(),
      color: 0xffaa44,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  ring.position.y = 0.09;

  // Radial flying ember/spark debris burst
  const shardPositions = new Float32Array(SHARD_COUNT * 3);
  const shardSeeds = new Float32Array(SHARD_COUNT * 4); // dirX, upV, dirZ, speed
  for (let i = 0; i < SHARD_COUNT; i++) {
    const a = (i / SHARD_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
    shardSeeds[i * 4] = Math.cos(a);
    shardSeeds[i * 4 + 1] = 1.6 + Math.random() * 2.2;
    shardSeeds[i * 4 + 2] = Math.sin(a);
    shardSeeds[i * 4 + 3] = 0.8 + Math.random() * 0.9;
  }
  const shardGeo = new THREE.BufferGeometry();
  shardGeo.setAttribute('position', new THREE.BufferAttribute(shardPositions, 3));
  const shards = new THREE.Points(
    shardGeo,
    new THREE.PointsMaterial({
      color: 0xffe4a8,
      map: getSparkTexture(),
      size: 0.62,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  shards.frustumCulled = false;

  const light = new THREE.PointLight(0xffaa44, 0, 14, 1.6);
  light.position.y = 1.1;

  root.add(shockwave, ring, dome, pillar, core, shards, light);
  return { root, dome, domeMat, core, shockwave, shockMat, pillar, pillarMat, ring, shards, shardSeeds, light };
}

export interface BoltSegmentRig {
  core: THREE.Mesh;
  glow: THREE.Mesh;
}

const boltCylGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);

export function createBoltSegment(): BoltSegmentRig {
  const core = new THREE.Mesh(
    boltCylGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const glow = new THREE.Mesh(
    boltCylGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  return { core, glow };
}
