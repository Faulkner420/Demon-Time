import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCw, Swords, RefreshCw, Lock, Crown, ShieldAlert, Zap } from 'lucide-react';
import type { BestiaryEntry } from '../game/bestiary';
import { ENEMY_ARCHETYPES } from '../game/data';
import { createEnemyModel, type EnemyModelRig } from '../game/models3d';
import type { EnemyArchetype } from '../game/types';

interface Bestiary3DPreviewProps {
  entry: BestiaryEntry;
  discovered: boolean;
}

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _accentColor = new THREE.Color();
const _blackColor = new THREE.Color(0x000000);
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

function buildArchetypeForEntry(entry: BestiaryEntry): EnemyArchetype {
  const baseId = entry.baseArchetypeId ?? entry.id;
  const existing = ENEMY_ARCHETYPES[baseId];
  if (existing && !entry.isBoss) {
    if (!entry.isElite) return existing;
    return {
      ...existing,
      id: entry.id,
      name: entry.name,
      accent: entry.accent,
      hp: entry.hp,
      damage: entry.damage,
      speed: entry.speed,
      radius: Math.round(existing.radius * 1.28),
    };
  }
  return {
    id: entry.id,
    name: entry.name,
    element: entry.element,
    shape: entry.isBoss ? 'boss' : entry.shape,
    color: entry.color,
    accent: entry.accent,
    hp: entry.hp,
    speed: entry.speed,
    damage: entry.damage,
    radius: entry.isBoss ? 48 : entry.isElite ? 28 : 22,
    xpValue: entry.isBoss ? 240 : entry.isElite ? 54 : 18,
    goldValue: entry.isBoss ? 180 : entry.isElite ? 30 : 10,
    scoreValue: entry.isBoss ? 1000 : entry.isElite ? 300 : 100,
  };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.36)');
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
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(255,255,255,0.52)';
  ctx.beginPath();
  ctx.arc(cx, cy, 98, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle tick runes
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const inner = i % 3 === 0 ? 92 : 101;
    const outer = i % 3 === 0 ? 113 : 110;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.lineWidth = i % 3 === 0 ? 2.6 : 1.4;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.45)';
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeObjectTree(root: THREE.Object3D, skipSet?: Set<unknown>) {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      if (obj.geometry && !seenGeo.has(obj.geometry) && !skipSet?.has(obj.geometry)) {
        seenGeo.add(obj.geometry);
        // Only dispose per-instance custom geos? models3d caches some geos globally!
        // Skip disposing geometries owned by models3d cache by checking userData or leaving safe
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!seenMat.has(m) && !skipSet?.has(m)) {
            seenMat.add(m);
            m.dispose();
          }
        }
      }
    }
  });
}

function applySilhouetteLook(rig: EnemyModelRig): THREE.MeshStandardMaterial[] {
  const created: THREE.MeshStandardMaterial[] = [];
  const silhouetteMat = new THREE.MeshStandardMaterial({
    color: 0x101816,
    roughness: 0.72,
    metalness: 0.25,
    emissive: 0x1c3530,
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
  });
  created.push(silhouetteMat);
  rig.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      // Hide flat glowing floor rings on locked preview for a cleaner mystery silhouette
      if (obj.geometry instanceof THREE.RingGeometry) {
        obj.visible = false;
        return;
      }
      obj.material = silhouetteMat;
      obj.castShadow = true;
      obj.receiveShadow = false;
    }
  });
  return created;
}

function resetRigPose(rig: EnemyModelRig) {
  rig.body.position.set(0, rig.locomotion === 'hover' ? rig.floatHeight : 0, 0);
  rig.body.rotation.set(0, 0, 0);
  rig.body.scale.set(1, 1, 1);
  if (rig.leftArm) rig.leftArm.rotation.set(0, 0, 0);
  if (rig.rightArm) rig.rightArm.rotation.set(0, 0, 0);
  if (rig.leftLeg) rig.leftLeg.rotation.set(0, 0, 0);
  if (rig.rightLeg) rig.rightLeg.rotation.set(0, 0, 0);
  if (rig.leftWing) rig.leftWing.rotation.set(0, 0, 0);
  if (rig.rightWing) rig.rightWing.rotation.set(0, 0, 0);
  if (rig.head) rig.head.rotation.set(0, 0, 0);
  if (rig.cape) rig.cape.rotation.set(0, 0, 0);
  if (rig.tail) rig.tail.rotation.set(0, 0, 0);
  if (rig.tentacles) {
    for (const tent of rig.tentacles) tent.rotation.set(0, 0, 0);
  }
}

export function Bestiary3DPreview({ entry, discovered }: Bestiary3DPreviewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [isAttacking, setIsAttacking] = useState(false);

  const autoRotateRef = useRef(true);
  const attackTriggerRef = useRef<() => void>(() => {});
  const resetViewRef = useRef<() => void>(() => {});
  const setModelRef = useRef<(e: BestiaryEntry, disc: boolean) => void>(() => {});
  const entryRef = useRef(entry);
  const discoveredRef = useRef(discovered);

  entryRef.current = entry;
  discoveredRef.current = discovered;

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  // Mount Three.js studio scene once
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(120, mount.clientWidth || 380);
    const height = Math.max(180, mount.clientHeight || 290);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x091310);
    scene.fog = new THREE.FogExp2(0x091310, 0.045);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 80);
    camera.position.set(0, 2.1, 6.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    // Procedural Studio Environment Map for PBR metallic/clearcoat highlights
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // 3-Point Warm/Cool Studio Rig
    const hemi = new THREE.HemisphereLight(0xaad0ff, 0x1c2822, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d2, 2.1);
    keyLight.position.set(4.5, 7.5, 5.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.camera.left = -4.5;
      keyLight.shadow.camera.right = 4.5;
      keyLight.shadow.camera.top = 5.5;
      keyLight.shadow.camera.bottom = -3.5;
      keyLight.shadow.bias = -0.00045;
      keyLight.shadow.normalBias = 0.02;
      keyLight.shadow.radius = 3.0;
    }
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x7fe3ff, 3.2, 18, 1.35);
    rimLight.position.set(-3.8, 3.4, -3.5);
    scene.add(rimLight);

    const counterRim = new THREE.PointLight(0xffcf82, 2.1, 16, 1.4);
    counterRim.position.set(3.8, 2.6, -2.8);
    scene.add(counterRim);

    const bounceLight = new THREE.PointLight(0x52c7a4, 1.45, 9, 1.6);
    bounceLight.position.set(0, 0.35, 2.2);
    scene.add(bounceLight);

    const fillLight = new THREE.DirectionalLight(0x7cb8e3, 0.85);
    fillLight.position.set(-5, 2.4, 4.2);
    scene.add(fillLight);

    // Tiered Dark-Emerald Marble & Brushed Gold Plinth Pedestal
    const plinthGroup = new THREE.Group();
    const plinthMat = new THREE.MeshPhysicalMaterial({
      color: 0x101e19,
      roughness: 0.32,
      metalness: 0.28,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
    });
    const plinthTrimMat = new THREE.MeshPhysicalMaterial({
      color: 0xe3b14a,
      roughness: 0.18,
      metalness: 0.95,
      anisotropy: 0.8,
      clearcoat: 0.5,
      envMapIntensity: 1.85,
    });

    const baseGeo = new THREE.CylinderGeometry(1.72, 1.98, 0.18, 64);
    const baseMesh = new THREE.Mesh(baseGeo, plinthMat);
    baseMesh.position.y = -0.09;
    baseMesh.receiveShadow = true;
    plinthGroup.add(baseMesh);

    const lowerStepGeo = new THREE.CylinderGeometry(2.04, 2.2, 0.1, 64);
    const lowerStep = new THREE.Mesh(lowerStepGeo, plinthMat);
    lowerStep.position.y = -0.22;
    lowerStep.receiveShadow = true;
    plinthGroup.add(lowerStep);

    const topTrimGeo = new THREE.TorusGeometry(1.71, 0.032, 14, 72);
    topTrimGeo.rotateX(Math.PI / 2);
    const topTrim = new THREE.Mesh(topTrimGeo, plinthTrimMat);
    topTrim.position.y = 0.004;
    plinthGroup.add(topTrim);

    const lowerTrimGeo = new THREE.TorusGeometry(2.03, 0.02, 12, 72);
    lowerTrimGeo.rotateX(Math.PI / 2);
    const lowerTrim = new THREE.Mesh(lowerTrimGeo, plinthTrimMat);
    lowerTrim.position.y = -0.17;
    plinthGroup.add(lowerTrim);

    // 4 subtle cardinal rune pylon studs around outer plinth edge
    const pylonGeo = new THREE.OctahedronGeometry(0.085, 0);
    for (let p = 0; p < 4; p++) {
      const a = (p / 4) * Math.PI * 2 + Math.PI / 4;
      const pylon = new THREE.Mesh(pylonGeo, plinthTrimMat);
      pylon.scale.set(0.85, 1.85, 0.85);
      pylon.position.set(Math.cos(a) * 1.9, 0.02, Math.sin(a) * 1.9);
      plinthGroup.add(pylon);
    }

    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(3.1, 3.1);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.position.y = 0.006;
    plinthGroup.add(shadowPlane);

    const runeTex = createRuneRingTexture();
    const runeGeo = new THREE.PlaneGeometry(3.18, 3.18);
    runeGeo.rotateX(-Math.PI / 2);
    const runeMat = new THREE.MeshBasicMaterial({
      map: runeTex,
      color: 0xd9a043,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const runePlane = new THREE.Mesh(runeGeo, runeMat);
    runePlane.position.y = 0.012;
    plinthGroup.add(runePlane);

    // Expanding shockwave ring for attack animations
    const shockGeo = new THREE.RingGeometry(0.6, 0.92, 48);
    shockGeo.rotateX(-Math.PI / 2);
    const shockMat = new THREE.MeshBasicMaterial({
      color: 0xffe078,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const shockRing = new THREE.Mesh(shockGeo, shockMat);
    shockRing.position.y = 0.03;
    plinthGroup.add(shockRing);

    scene.add(plinthGroup);

    // Ambient floating elemental motes
    const moteCount = 26;
    const motePositions = new Float32Array(moteCount * 3);
    const moteSpeeds = new Float32Array(moteCount);
    const motePhases = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.7 + Math.random() * 1.45;
      motePositions[i * 3] = Math.cos(ang) * rad;
      motePositions[i * 3 + 1] = 0.15 + Math.random() * 2.8;
      motePositions[i * 3 + 2] = Math.sin(ang) * rad;
      moteSpeeds[i] = 0.28 + Math.random() * 0.45;
      motePhases[i] = Math.random() * Math.PI * 2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xffe078,
      size: 0.075,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.autoRotate = !isSoftwareGl && autoRotateRef.current;
    controls.autoRotateSpeed = 1.65;

    let cameraTransitioning = false;
    controls.addEventListener('start', () => {
      cameraTransitioning = false;
    });

    // Turntable group holds the current monster rig
    const modelPivot = new THREE.Group();
    scene.add(modelPivot);

    let activeRig: EnemyModelRig | null = null;
    let activeDiscovered = true;
    let activeAccentHex = '#ffe078';
    let silhouetteMats: THREE.MeshStandardMaterial[] = [];
    let attackTime = -1; // -1 = idle, >= 0 playing attack sequence
    const ATTACK_DURATION = 0.96;
    let lastAutoAttackCooldown = 4.2;
    let baseModelScale = 1;
    let fitRadius = 1.8;

    const frameCamera = (snap: boolean) => {
      const dist = THREE.MathUtils.clamp(fitRadius * 2.95, 3.8, 9.5);
      const targetY = Math.max(0.55, _center.y);
      _camGoalTarget.set(0, targetY, 0);
      _camGoalPos.set(dist * 0.32, targetY + fitRadius * 0.56, dist * 0.94);
      controls.minDistance = Math.max(2.2, fitRadius * 1.45);
      controls.maxDistance = Math.max(7.2, fitRadius * 5.2);
      if (snap || isSoftwareGl) {
        controls.target.copy(_camGoalTarget);
        camera.position.copy(_camGoalPos);
        controls.update();
        cameraTransitioning = false;
      } else {
        cameraTransitioning = true;
      }
    };

    const loadEntryModel = (nextEntry: BestiaryEntry, nextDiscovered: boolean) => {
      if (activeRig) {
        modelPivot.remove(activeRig.root);
        disposeObjectTree(activeRig.root);
        activeRig = null;
      }
      for (const m of silhouetteMats) m.dispose();
      silhouetteMats = [];

      const arch = buildArchetypeForEntry(nextEntry);
      const isEliteRig = Boolean(nextEntry.isElite || nextEntry.isBoss);
      const rig = createEnemyModel(arch, isEliteRig, nextEntry.isBoss, Boolean(nextEntry.isRiftGuardian));
      activeRig = rig;
      activeDiscovered = nextDiscovered;
      activeAccentHex = nextEntry.accent;

      // Normalize height so every creature (slime to Sovereign Boss) fills the plinth gracefully
      resetRigPose(rig);
      modelPivot.add(rig.root);
      rig.root.updateMatrixWorld(true);
      _box.setFromObject(rig.root);
      _box.getSize(_size);
      const rawMax = Math.max(_size.x, _size.y, _size.z, 0.5);
      const targetHeight = nextEntry.isRiftGuardian
        ? 2.3
        : nextEntry.isBoss
          ? 2.55
          : nextEntry.isElite
            ? nextEntry.shape === 'slime'
              ? 1.4
              : 2.15
            : nextEntry.shape === 'slime'
              ? 1.15
              : 1.9;
      baseModelScale = targetHeight / rawMax;
      rig.root.scale.setScalar(baseModelScale);
      rig.root.updateMatrixWorld(true);

      // Recompute grounded bounds after scale
      _box.setFromObject(rig.root);
      const minY = _box.min.y;
      if (rig.locomotion === 'hover') {
        rig.root.position.y = Math.max(0.18 - minY, 0);
      } else {
        rig.root.position.y = -minY;
      }
      rig.root.updateMatrixWorld(true);

      _box.setFromObject(rig.root);
      _box.getSize(_size);
      _box.getCenter(_center);
      fitRadius = Math.max(_size.y * 0.62, Math.max(_size.x, _size.z) * 0.44, 0.9);

      // Resize pedestal footprint gracefully
      const pScale = THREE.MathUtils.clamp(Math.max(_size.x, _size.z) * 0.58, 0.78, 1.32);
      plinthGroup.scale.set(pScale, 1, pScale);

      if (!nextDiscovered) {
        silhouetteMats = applySilhouetteLook(rig);
        rimLight.color.setHex(0x4c7c77);
        rimLight.intensity = 1.6;
        runeMat.color.setHex(0x4f756d);
        runeMat.opacity = 0.25;
        moteMat.opacity = 0.18;
        moteMat.color.setHex(0x6c9c95);
        scene.background = new THREE.Color(0x070e0c);
      } else {
        if (nextEntry.isRiftGuardian) {
          rimLight.color.setHex(0xa78bfa);
          rimLight.intensity = 3.85;
          runeMat.color.setHex(0x8b5cf6);
          runeMat.opacity = 0.68;
          moteMat.color.setHex(0xc4b5fd);
          moteMat.opacity = 0.88;
          shockMat.color.setHex(0xa78bfa);
        } else if (nextEntry.isElite) {
          rimLight.color.setHex(0xffb84d);
          rimLight.intensity = 3.45;
          runeMat.color.setHex(0xffc95e);
          runeMat.opacity = 0.56;
          moteMat.color.setHex(0xffd966);
          moteMat.opacity = 0.75;
          shockMat.color.set(nextEntry.accent);
        } else {
          _accentColor.set(nextEntry.color);
          rimLight.color.copy(_accentColor);
          rimLight.intensity = nextEntry.isBoss ? 3.8 : 2.8;
          runeMat.color.set(nextEntry.accent);
          runeMat.opacity = nextEntry.isBoss ? 0.62 : 0.42;
          moteMat.color.set(nextEntry.accent);
          moteMat.opacity = nextEntry.isBoss ? 0.85 : 0.55;
          shockMat.color.set(nextEntry.accent);
        }
        scene.background = new THREE.Color(0x091310);
      }

      attackTime = -1;
      lastAutoAttackCooldown = 3.8;
      shockMat.opacity = 0;
      setIsAttacking(false);
      frameCamera(true);
    };

    const triggerAttack = () => {
      if (!activeRig) return;
      attackTime = 0;
      lastAutoAttackCooldown = 5.4;
      setIsAttacking(true);
    };

    setModelRef.current = loadEntryModel;
    attackTriggerRef.current = triggerAttack;
    resetViewRef.current = () => frameCamera(false);

    // Initial creature load
    loadEntryModel(entryRef.current, discoveredRef.current);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Click-to-attack (distinguish clean click vs orbit drag)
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

    // Responsive resize observer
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

      // Gently spin floor rune ring
      runePlane.rotation.z += dt * (attackTime >= 0 ? 1.4 : 0.22);

      // Update floating elemental motes
      const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        let y = attr.getY(i) + dt * moteSpeeds[i] * (attackTime >= 0 ? 2.4 : 1);
        if (y > 3.2) y = 0.1;
        attr.setY(i, y);
        const phase = motePhases[i] + elapsed * 0.8;
        const baseX = attr.getX(i);
        attr.setX(i, baseX + Math.sin(phase) * dt * 0.08);
      }
      attr.needsUpdate = true;

      // Subtle periodic preview attack every few seconds when idle
      if (activeRig && attackTime < 0) {
        lastAutoAttackCooldown -= dt;
        if (lastAutoAttackCooldown <= 0 && !isSoftwareGl) {
          attackTime = 0;
          lastAutoAttackCooldown = 5.8;
          setIsAttacking(true);
        }
      }

      // Animate articulated monster rig (idle + signature attack choreography)
      if (activeRig) {
        const rig = activeRig;
        const t = elapsed;

        let atkP = -1;
        let wind = 0;
        let strike = 0;
        let recover = 0;

        if (attackTime >= 0) {
          attackTime += dt;
          if (attackTime >= ATTACK_DURATION) {
            attackTime = -1;
            setIsAttacking(false);
            shockMat.opacity = 0;
          } else {
            atkP = attackTime / ATTACK_DURATION;
            if (atkP < 0.34) {
              wind = Math.sin((atkP / 0.34) * (Math.PI / 2));
            } else if (atkP < 0.58) {
              const sT = (atkP - 0.34) / 0.24;
              wind = 1 - sT;
              strike = Math.sin(sT * Math.PI);
            } else {
              const rT = (atkP - 0.58) / 0.42;
              recover = 1 - rT;
            }
          }
        }

        // Shockwave ring on impact peak (atkP 0.42 -> 0.95)
        if (atkP >= 0.42 && activeDiscovered) {
          const ringT = (atkP - 0.42) / 0.54;
          const sc = 0.55 + ringT * 2.25;
          shockRing.scale.set(sc, sc, 1);
          shockMat.opacity = (1 - ringT) * 0.82;
        } else {
          shockMat.opacity = Math.max(0, shockMat.opacity - dt * 4);
        }

        // Idle + Attack pose by locomotion type
        if (rig.locomotion === 'hover') {
          const driftY = Math.sin(t * 2.5) * 0.11;
          rig.body.position.y = rig.floatHeight + driftY + wind * 0.34 - strike * 0.16;
          rig.body.position.x = Math.sin(t * 1.4) * 0.04;
          rig.body.position.z = -wind * 0.28 + strike * 0.48;
          rig.body.rotation.x = 0.08 - wind * 0.28 + strike * 0.46;
          rig.body.rotation.z = Math.sin(t * 1.8) * 0.06;
          rig.body.scale.setScalar(1);

          if (rig.leftWing && rig.rightWing) {
            const flapFreq = atkP >= 0 ? 12.5 : 5.4;
            const flap = Math.sin(t * flapFreq) * (0.42 + strike * 0.35) + wind * 0.52;
            rig.leftWing.rotation.y = -flap;
            rig.rightWing.rotation.y = flap;
            rig.leftWing.rotation.z = Math.cos(t * flapFreq) * 0.12;
            rig.rightWing.rotation.z = -Math.cos(t * flapFreq) * 0.12;
          }
          if (rig.leftArm && rig.rightArm) {
            rig.leftArm.rotation.x = -0.18 - wind * 1.15 + strike * 1.35;
            rig.rightArm.rotation.x = -0.22 - wind * 1.15 + strike * 1.35;
          }
          if (rig.leftLeg && rig.rightLeg) {
            rig.leftLeg.rotation.x = 0.24 + Math.sin(t * 2.4) * 0.1 + strike * 0.3;
            rig.rightLeg.rotation.x = 0.32 + Math.cos(t * 2.4) * 0.1 + strike * 0.3;
          }
          if (rig.tail) {
            rig.tail.rotation.y = Math.sin(t * 3.6) * (0.3 + strike * 0.4);
            rig.tail.rotation.x = Math.cos(t * 2.5) * 0.14 - wind * 0.35 + strike * 0.5;
          }
          if (rig.cape) {
            rig.cape.rotation.x = 0.16 + wind * 0.32 + strike * 0.45 + Math.sin(t * 4) * 0.06;
          }
          if (rig.tentacles) {
            for (let i = 0; i < rig.tentacles.length; i++) {
              const tent = rig.tentacles[i];
              tent.rotation.x = Math.sin(t * 3.2 + i * 1.3) * 0.22 - wind * 0.4 + strike * 0.65;
              tent.rotation.z = Math.cos(t * 2.8 + i * 1.8) * 0.22;
            }
          }
        } else if (rig.locomotion === 'skitter') {
          rig.body.position.y = wind * 0.14 + strike * 0.08;
          rig.body.position.z = -wind * 0.18 + strike * 0.38;
          rig.body.rotation.x = -wind * 0.34 + strike * 0.32;
          rig.body.rotation.z = Math.sin(t * 3.2) * 0.04;
          rig.body.scale.set(1, 1 + Math.sin(t * 3.5) * 0.02, 1);
          if (rig.leftLeg && rig.rightLeg) {
            const flurry = atkP >= 0 ? 14 : 4.2;
            rig.leftLeg.rotation.y = Math.sin(t * flurry) * 0.14;
            rig.rightLeg.rotation.y = -Math.sin(t * flurry) * 0.14;
            rig.leftLeg.rotation.x = -wind * 0.25 + strike * 0.2;
            rig.rightLeg.rotation.x = -wind * 0.25 + strike * 0.2;
          }
        } else if (rig.locomotion === 'slither') {
          const idlePulse = Math.sin(t * 2.6) * 0.055;
          const sx = 1 - idlePulse * 0.6 + wind * 0.28 - strike * 0.14;
          const sy = 1 + idlePulse - wind * 0.26 + strike * 0.34;
          const sz = 1 + idlePulse * 0.4 + wind * 0.22 + strike * 0.24;
          rig.body.scale.set(sx, sy, sz);
          rig.body.position.y = Math.max(0, strike * 0.42);
          rig.body.position.z = -wind * 0.12 + strike * 0.32;
          rig.body.rotation.x = -wind * 0.18 + strike * 0.28;
        } else {
          // Biped & towering Sovereign Boss
          const isBoss = rig.locomotion === 'boss';
          const breathe = Math.sin(t * 2.1) * 0.018;
          rig.body.position.y = Math.sin(t * 2.1) * 0.02 - wind * 0.08 + strike * 0.06;
          rig.body.position.z = -wind * 0.2 + strike * 0.38;
          rig.body.rotation.x = Math.sin(t * 2.1) * 0.018 - wind * 0.24 + strike * 0.32;
          rig.body.rotation.y = -wind * (isBoss ? 0.38 : 0.26) + strike * (isBoss ? 0.42 : 0.3);
          rig.body.rotation.z = Math.sin(t * 1.4) * 0.025;
          rig.body.scale.set(1, 1 + breathe, 1);

          if (rig.leftLeg && rig.rightLeg) {
            rig.leftLeg.rotation.x = Math.sin(t * 1.8) * 0.06 - wind * 0.22 + strike * 0.24;
            rig.rightLeg.rotation.x = -Math.sin(t * 1.8) * 0.06 + wind * 0.18 - strike * 0.24;
          }
          if (rig.leftArm && rig.rightArm) {
            rig.leftArm.rotation.x =
              -0.14 + Math.sin(t * 2.1) * 0.07 - wind * 1.15 + strike * 1.35 + recover * 0.12;
            rig.rightArm.rotation.x =
              -0.28 + Math.cos(t * 2.1) * 0.07 - wind * (isBoss ? 1.85 : 1.45) + strike * (isBoss ? 1.95 : 1.65);
            rig.rightArm.rotation.z = -wind * 0.32 + strike * 0.18;
          }
          if (rig.head) {
            rig.head.rotation.x = Math.sin(t * 1.9) * 0.04 - wind * 0.22 + strike * 0.28;
            rig.head.rotation.y = Math.sin(t * 1.2) * 0.12 + wind * 0.18 - strike * 0.22;
          }
          if (rig.cape) {
            rig.cape.rotation.x = 0.08 + Math.sin(t * 3.1) * 0.07 + wind * 0.32 + strike * 0.48;
          }
          if (rig.leftWing && rig.rightWing) {
            const wingFlap = Math.sin(t * 2.9) * 0.24 + wind * 0.56 - strike * 0.28;
            rig.leftWing.rotation.y = -wingFlap;
            rig.rightWing.rotation.y = wingFlap;
          }
          const halo = rig.body.getObjectByName('sovereignHalo');
          if (halo) {
            halo.rotation.z = t * (0.48 + strike * 1.15);
          }
          const riftHalo = rig.body.getObjectByName('riftHalo');
          if (riftHalo) {
            riftHalo.rotation.z = -t * (0.85 + strike * 1.6);
            const inner = riftHalo.getObjectByName('riftInnerRing');
            if (inner) {
              inner.rotation.z = t * (1.4 + strike * 2.1);
              inner.rotation.x = 0.45 + Math.sin(t * 1.8) * 0.14;
            }
          }
          const riftShards = rig.body.getObjectByName('riftShards');
          if (riftShards) {
            riftShards.rotation.y = t * (1.1 + strike * 2.2);
          }
        }

        // Emissive attack surge glow on discovered creatures
        if (activeDiscovered) {
          const glowBoost = strike * 0.65 + wind * 0.22;
          for (const mat of rig.flashMaterials) {
            if (glowBoost > 0.02) {
              mat.emissive.set(activeAccentHex);
              mat.emissiveIntensity = glowBoost;
            } else {
              mat.emissive.copy(_blackColor);
              mat.emissiveIntensity = 0;
            }
          }
        }
      }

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
      if (activeRig) {
        modelPivot.remove(activeRig.root);
        disposeObjectTree(activeRig.root);
      }
      for (const m of silhouetteMats) m.dispose();
      baseGeo.dispose();
      lowerStepGeo.dispose();
      plinthMat.dispose();
      topTrimGeo.dispose();
      lowerTrimGeo.dispose();
      pylonGeo.dispose();
      plinthTrimMat.dispose();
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

  // Swap model smoothly when user selects a different creature or unlocks it
  useEffect(() => {
    setModelRef.current(entry, discovered);
  }, [entry, discovered]);

  return (
    <div className="relative w-full h-[292px] sm:h-[324px] overflow-hidden border-b border-[#d9a043]/20 select-none bg-[#091310]">
      {/* Dedicated WebGL mount container */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label={`Interactive 3D preview of ${discovered ? entry.name : 'unknown creature'}`}
      />

      {/* Top subtle corner badges (solid translucent rgba — no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2">
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-semibold uppercase tracking-wider border"
          style={{
            background: 'rgba(10, 20, 16, 0.86)',
            borderColor: discovered ? `${entry.accent}55` : 'rgba(180,190,185,0.2)',
            color: discovered ? entry.accent : '#9ea8a1',
          }}
        >
          {entry.isRiftGuardian ? (
            <Zap className="w-3 h-3" />
          ) : entry.isBoss ? (
            <Crown className="w-3 h-3" />
          ) : entry.isElite ? (
            <ShieldAlert className="w-3 h-3" />
          ) : null}
          <span>{discovered ? entry.rank : 'Shrouded'}</span>
        </span>
      </div>

      {!discovered && (
        <div className="pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-[#0a1410]/85 border border-white/15 text-[#b5bdb7]">
          <Lock className="w-3 h-3" />
          <span>Locked Silhouette</span>
        </div>
      )}

      {/* Compact bottom control dock */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1 px-1.5 py-1 rounded-lg bg-[#0b1612]/90 border border-[#d9a043]/28">
        <button
          type="button"
          onClick={() => attackTriggerRef.current()}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            isAttacking
              ? 'bg-[#d9a043]/35 text-[#ffe6a3]'
              : 'text-[#f3ead8] hover:bg-[#d9a043]/20'
          }`}
        >
          <Swords className="w-3.5 h-3.5 text-[#f4cf77]" />
          <span>{isAttacking ? 'Attacking' : 'Attack'}</span>
        </button>

        <span className="h-3.5 w-px bg-[#d9a043]/20" />

        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            autoRotate
              ? 'bg-[#1d3b30] text-[#8fd9ad]'
              : 'text-[#b5ab96] hover:text-[#f3ead8] hover:bg-white/5'
          }`}
          title="Toggle turntable rotation"
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span>Rotate</span>
        </button>

        <span className="h-3.5 w-px bg-[#d9a043]/20" />

        <button
          type="button"
          onClick={() => resetViewRef.current()}
          className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-[#c9bfa9] hover:text-[#f3ead8] hover:bg-white/5 cursor-pointer transition-colors"
          title="Reset camera angle"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Reset</span>
        </button>
      </div>
    </div>
  );
}
