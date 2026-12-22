import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCw, Swords, RefreshCw, Lock, Footprints, Flame, Zap } from 'lucide-react';
import { ELEMENT_META, RARITY_META } from '../game/data';
import type { HeroVisualMods } from '../game/gearSystem';
import { applyHeroAuraState, createDetailedHeroModel, type DetailedHeroRig } from '../game/heroModels3d';
import type { ElementType, HeroDefinition } from '../game/types';

interface Hero3DPreviewProps {
  hero: HeroDefinition;
  unlocked: boolean;
  forgeLevel: number;
  forgeElement: ElementType;
  visualMods?: HeroVisualMods;
}

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRuneRingTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.arc(cx, cy, 98, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const inner = i % 3 === 0 ? 91 : 101;
    const outer = i % 3 === 0 ? 113 : 110;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.2;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.4)';
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Note: heroModels3d caches procedural textures globally in texCache — only dispose materials & geometries here.
function disposeHeroRigObjects(root: THREE.Object3D) {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      if (obj.geometry && !seenGeo.has(obj.geometry)) {
        seenGeo.add(obj.geometry);
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!seenMat.has(m)) {
            seenMat.add(m);
            m.dispose();
          }
        }
      }
    }
  });
}

export function Hero3DPreview({
  hero,
  unlocked,
  forgeLevel,
  forgeElement,
  visualMods,
}: Hero3DPreviewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [isAttacking, setIsAttacking] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [auraMode, setAuraMode] = useState<'none' | 'overcharge' | 'rage'>('none');

  const autoRotateRef = useRef(true);
  const isRunningRef = useRef(false);
  const auraModeRef = useRef<'none' | 'overcharge' | 'rage'>('none');
  const attackTriggerRef = useRef<() => void>(() => {});
  const resetViewRef = useRef<() => void>(() => {});
  const setHeroRef = useRef<
    (
      h: HeroDefinition,
      isUnlocked: boolean,
      fLevel: number,
      fElement: ElementType,
      vMods?: HeroVisualMods
    ) => void
  >(() => {});

  const heroRef = useRef(hero);
  const unlockedRef = useRef(unlocked);
  const forgeLevelRef = useRef(forgeLevel);
  const forgeElementRef = useRef(forgeElement);
  const visualModsRef = useRef(visualMods);

  heroRef.current = hero;
  unlockedRef.current = unlocked;
  forgeLevelRef.current = forgeLevel;
  forgeElementRef.current = forgeElement;
  visualModsRef.current = visualMods;

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    auraModeRef.current = auraMode;
  }, [auraMode]);

  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(180, mount.clientWidth || 420);
    const height = Math.max(240, mount.clientHeight || 360);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b11);
    scene.fog = new THREE.FogExp2(0x070b11, 0.036);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 80);
    camera.position.set(1.2, 2.0, 5.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    // Studio environment reflections for polished armor, gold trim & glowing blades
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // 4-point showcase lighting
    const hemi = new THREE.HemisphereLight(0xd4e8ff, 0x161d26, 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 2.35);
    keyLight.position.set(4.0, 6.8, 5.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.camera.left = -3.8;
      keyLight.shadow.camera.right = 3.8;
      keyLight.shadow.camera.top = 4.6;
      keyLight.shadow.camera.bottom = -2.8;
      keyLight.shadow.bias = -0.00045;
      keyLight.shadow.normalBias = 0.02;
      keyLight.shadow.radius = 3.2;
    }
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x34d399, 3.4, 16, 1.35);
    rimLight.position.set(-3.4, 3.0, -3.2);
    scene.add(rimLight);

    const counterRim = new THREE.PointLight(0xfbbf24, 2.5, 14, 1.35);
    counterRim.position.set(3.4, 2.4, -2.5);
    scene.add(counterRim);

    const bounceLight = new THREE.PointLight(0x60a5fa, 1.35, 9, 1.5);
    bounceLight.position.set(0, 0.55, 2.5);
    scene.add(bounceLight);

    // Modern Obsidian & Brushed Gold Showcase Pedestal
    const plinthGroup = new THREE.Group();
    const plinthMat = new THREE.MeshPhysicalMaterial({
      color: 0x0d131a,
      roughness: 0.24,
      metalness: 0.44,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    });
    const trimMat = new THREE.MeshPhysicalMaterial({
      color: 0xf5c452,
      roughness: 0.16,
      metalness: 0.96,
      anisotropy: 0.82,
      clearcoat: 0.5,
      envMapIntensity: 1.9,
    });

    const topDiscGeo = new THREE.CylinderGeometry(1.48, 1.66, 0.16, 64);
    const topDisc = new THREE.Mesh(topDiscGeo, plinthMat);
    topDisc.position.y = -0.08;
    topDisc.receiveShadow = true;
    plinthGroup.add(topDisc);

    const baseDiscGeo = new THREE.CylinderGeometry(1.74, 1.92, 0.09, 64);
    const baseDisc = new THREE.Mesh(baseDiscGeo, plinthMat);
    baseDisc.position.y = -0.2;
    baseDisc.receiveShadow = true;
    plinthGroup.add(baseDisc);

    const topTrimGeo = new THREE.TorusGeometry(1.47, 0.026, 14, 72);
    topTrimGeo.rotateX(Math.PI / 2);
    const topTrim = new THREE.Mesh(topTrimGeo, trimMat);
    topTrim.position.y = 0.004;
    plinthGroup.add(topTrim);

    const baseTrimGeo = new THREE.TorusGeometry(1.73, 0.018, 12, 72);
    baseTrimGeo.rotateX(Math.PI / 2);
    const baseTrim = new THREE.Mesh(baseTrimGeo, trimMat);
    baseTrim.position.y = -0.155;
    plinthGroup.add(baseTrim);

    // 4 cardinal accent studs matching studio pedestal craft
    const pylonGeo = new THREE.OctahedronGeometry(0.068, 0);
    for (let p = 0; p < 4; p++) {
      const a = (p / 4) * Math.PI * 2 + Math.PI / 4;
      const pylon = new THREE.Mesh(pylonGeo, trimMat);
      pylon.scale.set(0.85, 1.75, 0.85);
      pylon.position.set(Math.cos(a) * 1.63, -0.02, Math.sin(a) * 1.63);
      plinthGroup.add(pylon);
    }

    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(2.55, 2.55);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.position.y = 0.006;
    plinthGroup.add(shadowPlane);

    const runeTex = createRuneRingTexture();
    const runeGeo = new THREE.PlaneGeometry(2.74, 2.74);
    runeGeo.rotateX(-Math.PI / 2);
    const runeMat = new THREE.MeshBasicMaterial({
      map: runeTex,
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const runePlane = new THREE.Mesh(runeGeo, runeMat);
    runePlane.position.y = 0.012;
    plinthGroup.add(runePlane);

    const shockGeo = new THREE.RingGeometry(0.45, 0.76, 48);
    shockGeo.rotateX(-Math.PI / 2);
    const shockMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const shockRing = new THREE.Mesh(shockGeo, shockMat);
    shockRing.position.y = 0.028;
    plinthGroup.add(shockRing);

    scene.add(plinthGroup);

    // Floating elemental motes
    const moteCount = 30;
    const motePos = new Float32Array(moteCount * 3);
    const moteSpeed = new Float32Array(moteCount);
    const motePhase = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.58 + Math.random() * 1.25;
      motePos[i * 3] = Math.cos(ang) * rad;
      motePos[i * 3 + 1] = 0.1 + Math.random() * 2.7;
      motePos[i * 3 + 2] = Math.sin(ang) * rad;
      moteSpeed[i] = 0.25 + Math.random() * 0.42;
      motePhase[i] = Math.random() * Math.PI * 2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xfbbf24,
      size: 0.072,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    // Full 360° interactive OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI * 0.51;
    controls.autoRotate = !isSoftwareGl && autoRotateRef.current;
    controls.autoRotateSpeed = 1.65;

    let cameraTransitioning = false;
    controls.addEventListener('start', () => {
      cameraTransitioning = false;
    });

    const modelPivot = new THREE.Group();
    scene.add(modelPivot);

    const activeRig: DetailedHeroRig = createDetailedHeroModel(
      heroRef.current,
      visualModsRef.current
    );
    activeRig.selectionRing.visible = false;
    modelPivot.add(activeRig.root);

    let activeWeaponType = heroRef.current.weaponType;
    let attackTime = -1;
    let attackHand: 'left' | 'right' = 'right';
    const ATTACK_DURATION = 0.72;
    let fitRadius = 1.5;

    const frameCamera = (snap: boolean) => {
      const dist = THREE.MathUtils.clamp(fitRadius * 3.15, 3.6, 8.2);
      const targetY = Math.max(0.75, _center.y);
      _camGoalTarget.set(0, targetY, 0);
      _camGoalPos.set(dist * 0.34, targetY + fitRadius * 0.42, dist * 0.92);
      controls.minDistance = Math.max(2.0, fitRadius * 1.25);
      controls.maxDistance = Math.max(6.8, fitRadius * 5.2);
      if (snap || isSoftwareGl) {
        controls.target.copy(_camGoalTarget);
        camera.position.copy(_camGoalPos);
        controls.update();
        cameraTransitioning = false;
      } else {
        cameraTransitioning = true;
      }
    };

    const loadHeroVisual = (
      nextHero: HeroDefinition,
      nextUnlocked: boolean,
      fLevel: number,
      fElement: ElementType,
      vMods?: HeroVisualMods,
      skipRebuild = false
    ) => {
      if (!skipRebuild) {
        // Clear previous hero sub-geometries safely before rebuilding
        const keptGroups = new Set<THREE.Object3D>([
          activeRig.headGroup,
          activeRig.mantleGroup,
          activeRig.skirtGroup,
          activeRig.leftLegPivot,
          activeRig.rightLegPivot,
          activeRig.leftArmPivot,
          activeRig.rightArmPivot,
        ]);
        keptGroups.forEach((g) => disposeHeroRigObjects(g));
        for (const ch of activeRig.body.children) {
          if (!keptGroups.has(ch)) disposeHeroRigObjects(ch);
        }

        // Also reset static torso/weapon transforms before measuring bounds
        activeRig.root.scale.setScalar(1);
        activeRig.root.position.set(0, 0, 0);
        activeRig.body.position.set(0, 0, 0);
        activeRig.body.rotation.set(0, 0, 0);
        activeRig.leftLegPivot.rotation.set(0, 0, 0);
        activeRig.rightLegPivot.rotation.set(0, 0, 0);
        activeRig.leftArmPivot.rotation.set(0, 0, 0);
        activeRig.rightArmPivot.rotation.set(0, 0, 0);
        activeRig.headGroup.rotation.set(0, 0, 0);
        activeRig.hairBackGroup.rotation.set(0, 0, 0);
        activeRig.sideLocksGroup.rotation.set(0, 0, 0);
        activeRig.mantleGroup.rotation.set(0, 0, 0);
        activeRig.skirtGroup.rotation.set(0, 0, 0);

        activeRig.setHeroVisual(nextHero, nextUnlocked ? fLevel : 0, fElement, vMods);
      } else if (nextUnlocked && fLevel > 0) {
        const mat = activeRig.forgeAura.material as THREE.MeshBasicMaterial;
        mat.color.set(vMods?.gemColor ?? ELEMENT_META[fElement].color);
        mat.opacity = Math.min(0.68, 0.22 + fLevel * 0.045);
      } else if (vMods?.weaponRarity && vMods.weaponRarity !== 'Common') {
        const mat = activeRig.forgeAura.material as THREE.MeshBasicMaterial;
        mat.color.set(RARITY_META[vMods.weaponRarity].color);
        mat.opacity = vMods.weaponRarity === 'Ancestral' ? 0.42 : vMods.weaponRarity === 'Epic' ? 0.3 : 0.18;
      }

      activeRig.selectionRing.visible = false; // pedestal rune ring already frames the hero cleanly
      activeWeaponType = nextHero.weaponType;

      activeRig.root.updateMatrixWorld(true);
      _box.setFromObject(activeRig.body);
      _box.getSize(_size);
      const rawH = Math.max(_size.y, 1.2);
      const targetHeight = 2.38;
      activeRig.root.scale.setScalar(targetHeight / rawH);
      activeRig.root.updateMatrixWorld(true);

      _box.setFromObject(activeRig.body);
      activeRig.root.position.y = -_box.min.y;
      activeRig.root.updateMatrixWorld(true);

      _box.setFromObject(activeRig.body);
      _box.getSize(_size);
      _box.getCenter(_center);
      fitRadius = Math.max(_size.y * 0.62, Math.max(_size.x, _size.z) * 0.44, 0.92);

      const accent = vMods?.gemColor ?? ELEMENT_META[nextHero.primaryElement].color;
      const trim = nextHero.cloakTrim;
      rimLight.color.set(accent);
      rimLight.intensity = nextUnlocked ? 3.4 : 2.1;
      counterRim.color.set(trim);
      runeMat.color.set(accent);
      runeMat.opacity = nextUnlocked ? 0.5 : 0.24;
      moteMat.color.set(accent);
      moteMat.opacity = nextUnlocked ? 0.68 : 0.28;
      shockMat.color.set(accent);
      shockMat.opacity = 0;
      keyLight.intensity = nextUnlocked ? 2.35 : 1.55;

      attackTime = -1;
      setIsAttacking(false);
      frameCamera(true);
    };

    const triggerAttack = () => {
      attackTime = 0;
      attackHand = attackHand === 'right' ? 'left' : 'right';
      setIsAttacking(true);
    };

    setHeroRef.current = (h, u, fl, fe, vm) => loadHeroVisual(h, u, fl, fe, vm, false);
    attackTriggerRef.current = triggerAttack;
    resetViewRef.current = () => frameCamera(false);

    // Measure, light, and frame the initial hero WITHOUT rebuilding it a second time
    loadHeroVisual(
      heroRef.current,
      unlockedRef.current,
      forgeLevelRef.current,
      forgeElementRef.current,
      visualModsRef.current,
      true
    );

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Crisp click triggers attack; drag orbits 360°
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) < 6) {
        triggerAttack();
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 10 || rect.height < 10) return;
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height);
    });
    resizeObserver.observe(mount);

    let frameId = 0;
    let disposed = false;
    let elapsed = 0;
    let lastNow = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      controls.autoRotate = !isSoftwareGl && autoRotateRef.current;
      controls.update();

      if (cameraTransitioning) {
        camera.position.lerp(_camGoalPos, 1 - Math.exp(-8 * dt));
        controls.target.lerp(_camGoalTarget, 1 - Math.exp(-8 * dt));
        if (camera.position.distanceTo(_camGoalPos) < 0.03) {
          cameraTransitioning = false;
        }
      }

      const acting = attackTime >= 0;
      const runFactor = isRunningRef.current ? 1 : 0;
      const cycle = elapsed * 8.4;
      const stride = Math.sin(cycle) * runFactor;
      const breathe = Math.sin(elapsed * 2.5);

      runePlane.rotation.z += dt * (acting ? 2.0 : 0.32 + runFactor * 0.45);
      activeRig.forgeAura.rotation.z = elapsed * (acting ? 2.4 : 1.05);

      const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        let y = attr.getY(i) + dt * moteSpeed[i] * (acting ? 2.6 : 1 + runFactor * 0.4);
        if (y > 2.85) y = 0.08;
        attr.setY(i, y);
        const phase = motePhase[i] + elapsed * 0.9;
        attr.setX(i, attr.getX(i) + Math.sin(phase) * dt * 0.065);
      }
      attr.needsUpdate = true;

      let atkP = 0;
      let atkEnv = 0;
      if (acting) {
        attackTime += dt;
        if (attackTime >= ATTACK_DURATION) {
          attackTime = -1;
          setIsAttacking(false);
          shockMat.opacity = 0;
        } else {
          atkP = attackTime / ATTACK_DURATION;
          atkEnv = Math.sin(atkP * Math.PI);
          const ringScale = 0.6 + atkP * 2.35;
          shockRing.scale.set(ringScale, ringScale, 1);
          shockMat.opacity = (1 - atkP) * 0.88;
        }
      } else {
        shockMat.opacity = Math.max(0, shockMat.opacity - dt * 4);
      }

      // Locomotion & poised idle
      activeRig.body.rotation.x = runFactor * 0.24;
      activeRig.body.position.y = Math.abs(Math.cos(cycle)) * 0.1 * runFactor + breathe * 0.022;
      activeRig.leftLegPivot.rotation.x = stride * 0.66;
      activeRig.rightLegPivot.rotation.x = -stride * 0.66;

      let lArmX = -stride * 0.5 - runFactor * 0.22 + breathe * 0.04;
      let rArmX = stride * 0.5 - runFactor * 0.14 - breathe * 0.04;
      let lArmZ = -0.14 - runFactor * 0.14;
      let rArmZ = 0.14 + runFactor * 0.14;
      let bodyTwist = Math.sin(elapsed * 0.9) * 0.04 * (1 - runFactor);

      // Class-authentic weapon attack choreography
      if (atkEnv > 0.001) {
        if (activeWeaponType === 'staff') {
          rArmX = -1.52 * atkEnv + rArmX * (1 - atkEnv);
          rArmZ = 0.22 * atkEnv;
          lArmX = -0.62 * atkEnv;
          bodyTwist = -0.18 * atkEnv;
        } else if (activeWeaponType === 'bow') {
          lArmX = -1.48 * atkEnv;
          lArmZ = -0.05;
          rArmX = -0.88 * atkEnv;
          rArmZ = 0.52 * atkEnv;
          bodyTwist = 0.36 * atkEnv;
        } else if (activeWeaponType === 'lotus') {
          rArmX = -1.22 * atkEnv;
          rArmZ = 0.52 * atkEnv;
          lArmX = -0.82 * atkEnv;
          bodyTwist = -0.26 * atkEnv;
        } else if (activeWeaponType === 'blade') {
          const swing = Math.sin(atkP * Math.PI * 1.15);
          if (attackHand === 'left') {
            lArmX = -1.58 * swing;
            lArmZ = -0.58 + atkP * 0.72;
            rArmX = -0.45 * atkEnv;
            bodyTwist = 0.44 * atkEnv;
          } else {
            rArmX = -1.58 * swing;
            rArmZ = 0.58 - atkP * 0.72;
            lArmX = -0.45 * atkEnv;
            bodyTwist = -0.44 * atkEnv;
          }
        } else {
          // Guardian shield bash + rune-sword thrust
          rArmX = -1.38 * atkEnv;
          lArmX = -0.98 * atkEnv;
          lArmZ = -0.36 * atkEnv;
          bodyTwist = -0.24 * atkEnv;
        }
      }

      activeRig.body.rotation.y = bodyTwist;
      activeRig.leftArmPivot.rotation.x = lArmX;
      activeRig.rightArmPivot.rotation.x = rArmX;
      activeRig.leftArmPivot.rotation.z = lArmZ;
      activeRig.rightArmPivot.rotation.z = rArmZ;

      // Expressive head glance, billowing mantle & skirt flutter
      activeRig.headGroup.rotation.x = -runFactor * 0.18 + breathe * 0.025;
      activeRig.headGroup.rotation.y = Math.sin(elapsed * 1.1) * 0.08 * (1 - atkEnv);
      activeRig.headGroup.rotation.z = Math.sin(cycle * 0.5) * 0.03 * runFactor;
      activeRig.hairBackGroup.rotation.x =
        0.04 + runFactor * 0.34 + Math.sin(elapsed * 3.8) * 0.05 * (0.55 + runFactor) + atkEnv * 0.22;
      activeRig.hairBackGroup.rotation.z = Math.sin(elapsed * 2.1) * 0.04 - bodyTwist * 0.28;
      activeRig.sideLocksGroup.rotation.x =
        0.02 + runFactor * 0.18 + Math.cos(elapsed * 3.4) * 0.04 * (0.5 + runFactor);
      activeRig.sideLocksGroup.rotation.z = Math.sin(elapsed * 2.4) * 0.035 - bodyTwist * 0.2;
      activeRig.mantleGroup.rotation.x =
        runFactor * 0.22 + Math.sin(elapsed * 4.5) * 0.035 * (0.45 + runFactor) + atkEnv * 0.16;
      activeRig.skirtGroup.rotation.x =
        runFactor * 0.18 + Math.cos(cycle) * 0.045 * runFactor + atkEnv * 0.08;

      // Animate weapon rarity sheen, socketed gem crystals, shield energy barrier & Overcharge / Horde Rage preview
      const mode = auraModeRef.current;
      const ocActive = mode === 'overcharge' || Boolean(visualModsRef.current?.overcharge);
      const rageActive = mode === 'rage' || Boolean(visualModsRef.current?.hordeRage);
      applyHeroAuraState(activeRig, elapsed, atkEnv, ocActive, rageActive);
      activeRig.forgeAura.scale.setScalar(
        rageActive
          ? 1.24 + Math.sin(elapsed * 11) * 0.09
          : ocActive
            ? 1.12 + Math.sin(elapsed * 8) * 0.06
            : 1
      );

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      modelPivot.remove(activeRig.root);
      disposeHeroRigObjects(activeRig.root);
      topDiscGeo.dispose();
      baseDiscGeo.dispose();
      plinthMat.dispose();
      topTrimGeo.dispose();
      baseTrimGeo.dispose();
      trimMat.dispose();
      pylonGeo.dispose();
      shadowTex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      runeTex.dispose();
      runeGeo.dispose();
      runeMat.dispose();
      shockGeo.dispose();
      shockMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  const didSkipFirstRef = useRef(true);
  const gemKeys = (visualMods?.weaponGemColors ?? []).join(',');
  useEffect(() => {
    if (didSkipFirstRef.current) {
      didSkipFirstRef.current = false;
      return;
    }
    setHeroRef.current(hero, unlocked, forgeLevel, forgeElement, visualMods);
  }, [
    hero,
    unlocked,
    forgeLevel,
    forgeElement,
    visualMods?.weaponRarity,
    visualMods?.shieldRarity,
    visualMods?.gemColor,
    visualMods?.gemTier,
    gemKeys,
  ]);

  const elMeta = ELEMENT_META[hero.primaryElement];

  return (
    <div className="relative w-full h-[332px] sm:h-[372px] overflow-hidden border-b border-white/[0.08] select-none bg-[#070b11]">
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label={`Interactive 360 degree 3D preview of ${hero.name} the ${hero.title}`}
      />

      {/* Top metadata tags */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 flex flex-wrap items-center gap-1.5 text-[11px] font-mono-nums max-w-[74%]">
        <span
          className="px-2.5 py-1 rounded-md border"
          style={{
            background: 'rgba(7, 11, 17, 0.86)',
            borderColor: `${elMeta.color}55`,
            color: elMeta.color,
          }}
        >
          360° Live 3D
        </span>
        {unlocked && forgeLevel > 0 && (
          <span
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border"
            style={{
              background: 'rgba(7, 11, 17, 0.86)',
              borderColor: `${ELEMENT_META[forgeElement].color}66`,
              color: ELEMENT_META[forgeElement].color,
            }}
          >
            <Flame className="w-3 h-3" />
            <span>Forge +{forgeLevel}</span>
          </span>
        )}
        {visualMods?.weaponRarity && visualMods.weaponRarity !== 'Common' && (
          <span
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border"
            style={{
              background: 'rgba(7, 11, 17, 0.86)',
              borderColor: `${RARITY_META[visualMods.weaponRarity].color}66`,
              color: RARITY_META[visualMods.weaponRarity].color,
            }}
          >
            <span>{visualMods.weaponRarity}</span>
            {(visualMods.weaponGemColors ?? []).slice(0, 3).map((hex, i) => (
              <span
                key={i}
                className="w-2 h-2 rounded-full border border-white/40"
                style={{ backgroundColor: hex, boxShadow: `0 0 6px ${hex}` }}
              />
            ))}
          </span>
        )}
      </div>

      {!unlocked ? (
        <div className="pointer-events-none absolute top-3.5 right-3.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#070b11]/86 border border-white/15 text-slate-300">
          <Lock className="w-3 h-3" />
          <span>Locked</span>
        </div>
      ) : (
        <div className="pointer-events-none absolute top-3.5 right-3.5 text-[10px] font-medium text-slate-400/90 hidden sm:block">
          Drag to rotate · Scroll to zoom
        </div>
      )}

      {/* Bottom Interactive Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 px-1.5 py-1 rounded-xl bg-[#070b11]/90 border border-white/15 shadow-xl">
        <button
          type="button"
          onClick={() => attackTriggerRef.current()}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            isAttacking
              ? 'bg-[#fbbf24]/25 text-[#fde68a]'
              : 'text-slate-200 hover:bg-white/10'
          }`}
        >
          <Swords className="w-3.5 h-3.5 text-[#fbbf24]" />
          <span>{isAttacking ? 'Striking' : 'Attack'}</span>
        </button>

        <span className="h-3.5 w-px bg-white/15" />

        <button
          type="button"
          onClick={() => setIsRunning((v) => !v)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            isRunning
              ? 'bg-[#38bdf8]/20 text-[#7dd3fc]'
              : 'text-slate-300 hover:text-white hover:bg-white/10'
          }`}
          title="Toggle running stance preview"
        >
          <Footprints className="w-3.5 h-3.5" />
          <span>Run</span>
        </button>

        <span className="h-3.5 w-px bg-white/15" />

        <button
          type="button"
          onClick={() =>
            setAuraMode((m) => (m === 'none' ? 'overcharge' : m === 'overcharge' ? 'rage' : 'none'))
          }
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            auraMode === 'rage'
              ? 'bg-[#ff5722]/25 text-[#fed7aa]'
              : auraMode === 'overcharge'
                ? 'bg-[#38bdf8]/25 text-[#bae6fd]'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
          }`}
          title="Cycle blade & shield aura preview (Normal / Overcharge / Horde Rage)"
        >
          {auraMode === 'rage' ? (
            <Flame className="w-3.5 h-3.5 text-[#ff8a65]" />
          ) : (
            <Zap className={`w-3.5 h-3.5 ${auraMode === 'overcharge' ? 'text-[#7dd3fc]' : ''}`} />
          )}
          <span>{auraMode === 'rage' ? 'Rage' : auraMode === 'overcharge' ? 'Overcharge' : 'Aura'}</span>
        </button>

        <span className="h-3.5 w-px bg-white/15" />

        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            autoRotate
              ? 'bg-[#10b981]/20 text-[#6ee7b7]'
              : 'text-slate-400 hover:text-white hover:bg-white/10'
          }`}
          title="Toggle 360° auto-rotation"
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span>Rotate</span>
        </button>

        <span className="h-3.5 w-px bg-white/15" />

        <button
          type="button"
          onClick={() => resetViewRef.current()}
          className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
          title="Reset camera angle"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
