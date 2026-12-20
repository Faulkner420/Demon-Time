import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCw, Sparkles, RefreshCw, Star, Lock, Play } from 'lucide-react';
import { ELEMENT_META } from '../game/data';
import { createCompanionModel, type CompanionModelRig } from '../game/companionModels3d';
import type { CreatureDefinition } from '../game/types';

interface Companion3DPreviewProps {
  creature: CreatureDefinition;
  unlocked: boolean;
  ownedShiny: boolean;
  previewShiny: boolean;
  onTogglePreviewShiny: () => void;
  celebrateTrigger?: number;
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
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.34)');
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

function disposeMaterials(root: THREE.Object3D) {
  const seen = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      if (!obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!seen.has(m)) {
          seen.add(m);
          m.dispose();
        }
      }
    }
  });
}

export function Companion3DPreview({
  creature,
  unlocked,
  ownedShiny,
  previewShiny,
  onTogglePreviewShiny,
  celebrateTrigger = 0,
}: Companion3DPreviewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [isPlayingAction, setIsPlayingAction] = useState(false);

  const autoRotateRef = useRef(true);
  const actionTriggerRef = useRef<() => void>(() => {});
  const resetViewRef = useRef<() => void>(() => {});
  const setModelRef = useRef<(c: CreatureDefinition, shiny: boolean, isUnlocked: boolean) => void>(() => {});

  const creatureRef = useRef(creature);
  const unlockedRef = useRef(unlocked);
  const shinyRef = useRef(previewShiny);

  creatureRef.current = creature;
  unlockedRef.current = unlocked;
  shinyRef.current = previewShiny;

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(180, mount.clientWidth || 420);
    const height = Math.max(220, mount.clientHeight || 340);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b11);
    scene.fog = new THREE.FogExp2(0x070b11, 0.042);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 80);
    camera.position.set(0.8, 1.9, 5.2);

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

    // Procedural studio reflections for lifelike fur/glossy eyes/metallic halos
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // 4-point modern showcase lighting
    const hemi = new THREE.HemisphereLight(0xc8e4ff, 0x161f29, 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 2.3);
    keyLight.position.set(4.2, 6.8, 5.0);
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
    rimLight.position.set(-3.4, 2.8, -3.2);
    scene.add(rimLight);

    const counterRim = new THREE.PointLight(0xfbbf24, 2.4, 14, 1.35);
    counterRim.position.set(3.4, 2.2, -2.5);
    scene.add(counterRim);

    const bounceLight = new THREE.PointLight(0x38bdf8, 1.4, 8.5, 1.5);
    bounceLight.position.set(0, 0.35, 2.2);
    scene.add(bounceLight);

    // Modern Obsidian & Brushed Gold Showcase Pedestal
    const plinthGroup = new THREE.Group();
    const plinthMat = new THREE.MeshPhysicalMaterial({
      color: 0x0d131a,
      roughness: 0.24,
      metalness: 0.42,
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

    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(2.6, 2.6);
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
    const runeGeo = new THREE.PlaneGeometry(2.68, 2.68);
    runeGeo.rotateX(-Math.PI / 2);
    const runeMat = new THREE.MeshBasicMaterial({
      map: runeTex,
      color: 0x34d399,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const runePlane = new THREE.Mesh(runeGeo, runeMat);
    runePlane.position.y = 0.012;
    plinthGroup.add(runePlane);

    const shockGeo = new THREE.RingGeometry(0.45, 0.72, 48);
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
    shockRing.position.y = 0.025;
    plinthGroup.add(shockRing);

    scene.add(plinthGroup);

    // Floating elemental motes
    const moteCount = 28;
    const motePos = new Float32Array(moteCount * 3);
    const moteSpeed = new Float32Array(moteCount);
    const motePhase = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.55 + Math.random() * 1.25;
      motePos[i * 3] = Math.cos(ang) * rad;
      motePos[i * 3 + 1] = 0.1 + Math.random() * 2.4;
      motePos[i * 3 + 2] = Math.sin(ang) * rad;
      moteSpeed[i] = 0.25 + Math.random() * 0.42;
      motePhase[i] = Math.random() * Math.PI * 2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0x34d399,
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
    controls.autoRotateSpeed = 1.9;

    let cameraTransitioning = false;
    controls.addEventListener('start', () => {
      cameraTransitioning = false;
    });

    const modelPivot = new THREE.Group();
    scene.add(modelPivot);

    let activeRig: CompanionModelRig | null = null;
    let actionTime = -1;
    const ACTION_DURATION = 0.88;
    let fitRadius = 1.4;
    let baseBodyY = 0;

    const frameCamera = (snap: boolean) => {
      const dist = THREE.MathUtils.clamp(fitRadius * 3.15, 3.4, 7.6);
      const targetY = Math.max(0.55, _center.y);
      _camGoalTarget.set(0, targetY, 0);
      _camGoalPos.set(dist * 0.34, targetY + fitRadius * 0.48, dist * 0.92);
      controls.minDistance = Math.max(1.9, fitRadius * 1.35);
      controls.maxDistance = Math.max(6.4, fitRadius * 5.2);
      if (snap || isSoftwareGl) {
        controls.target.copy(_camGoalTarget);
        camera.position.copy(_camGoalPos);
        controls.update();
        cameraTransitioning = false;
      } else {
        cameraTransitioning = true;
      }
    };

    const loadCompanion = (nextDef: CreatureDefinition, nextShiny: boolean, nextUnlocked: boolean) => {
      if (activeRig) {
        modelPivot.remove(activeRig.root);
        disposeMaterials(activeRig.root);
        activeRig = null;
      }

      const rig = createCompanionModel(nextDef, nextShiny);
      activeRig = rig;
      baseBodyY = rig.body.position.y;
      modelPivot.add(rig.root);

      rig.root.updateMatrixWorld(true);
      _box.setFromObject(rig.root);
      _box.getSize(_size);
      const rawMax = Math.max(_size.x, _size.y, _size.z, 0.4);
      const targetSize = 1.85;
      rig.root.scale.setScalar(targetSize / rawMax);
      rig.root.updateMatrixWorld(true);

      _box.setFromObject(rig.root);
      const minY = _box.min.y;
      if (rig.locomotion === 'bird' || rig.locomotion === 'flutter' || rig.locomotion === 'spirit') {
        rig.root.position.y = Math.max(0.35 - minY, 0);
      } else {
        rig.root.position.y = -minY;
      }
      rig.root.updateMatrixWorld(true);

      _box.setFromObject(rig.root);
      _box.getSize(_size);
      _box.getCenter(_center);
      fitRadius = Math.max(_size.y * 0.62, Math.max(_size.x, _size.z) * 0.46, 0.78);

      const accent = nextShiny ? nextDef.shinyAccentColor : ELEMENT_META[nextDef.element].color;
      rimLight.color.set(accent);
      rimLight.intensity = nextUnlocked ? (nextShiny ? 4.2 : 3.2) : 2.0;
      counterRim.color.set(nextShiny ? '#fde047' : '#fbbf24');
      runeMat.color.set(accent);
      runeMat.opacity = nextUnlocked ? (nextShiny ? 0.68 : 0.46) : 0.25;
      moteMat.color.set(accent);
      moteMat.opacity = nextUnlocked ? (nextShiny ? 0.9 : 0.6) : 0.28;
      shockMat.color.set(accent);
      shockMat.opacity = 0;
      keyLight.intensity = nextUnlocked ? 2.35 : 1.55;
      actionTime = -1;
      setIsPlayingAction(false);
      frameCamera(true);
    };

    const triggerAction = () => {
      if (!activeRig) return;
      actionTime = 0;
      setIsPlayingAction(true);
    };

    setModelRef.current = loadCompanion;
    actionTriggerRef.current = triggerAction;
    resetViewRef.current = () => frameCamera(false);

    loadCompanion(creatureRef.current, shinyRef.current, unlockedRef.current);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Distinguish crisp click vs orbit drag
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) < 6) {
        triggerAction();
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

      runePlane.rotation.z += dt * (actionTime >= 0 ? 1.8 : 0.3);

      const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        let y = attr.getY(i) + dt * moteSpeed[i] * (actionTime >= 0 ? 2.5 : 1);
        if (y > 2.6) y = 0.08;
        attr.setY(i, y);
        const phase = motePhase[i] + elapsed * 0.9;
        attr.setX(i, attr.getX(i) + Math.sin(phase) * dt * 0.07);
      }
      attr.needsUpdate = true;

      if (activeRig) {
        const rig = activeRig;
        const t = elapsed;
        let actHop = 0;
        let actEnergy = 0;

        if (actionTime >= 0) {
          actionTime += dt;
          if (actionTime >= ACTION_DURATION) {
            actionTime = -1;
            setIsPlayingAction(false);
            shockMat.opacity = 0;
          } else {
            const p = actionTime / ACTION_DURATION;
            actHop = Math.sin(p * Math.PI) * 0.52;
            actEnergy = Math.sin(p * Math.PI);
            const ringScale = 0.55 + p * 2.15;
            shockRing.scale.set(ringScale, ringScale, 1);
            shockMat.opacity = (1 - p) * 0.85;
          }
        } else {
          shockMat.opacity = Math.max(0, shockMat.opacity - dt * 4);
        }

        const breathe = Math.sin(t * 2.8);
        if (rig.locomotion === 'quadruped') {
          rig.body.position.y = baseBodyY + actHop + breathe * 0.014;
          rig.body.rotation.x = actEnergy * -0.18;
          const gait = Math.sin(t * (actEnergy > 0.05 ? 11 : 2.2));
          if (rig.frontLeftLeg) rig.frontLeftLeg.rotation.x = gait * (0.08 + actEnergy * 0.38);
          if (rig.frontRightLeg) rig.frontRightLeg.rotation.x = -gait * (0.08 + actEnergy * 0.38);
          if (rig.backLeftLeg) rig.backLeftLeg.rotation.x = -gait * (0.08 + actEnergy * 0.28);
          if (rig.backRightLeg) rig.backRightLeg.rotation.x = gait * (0.08 + actEnergy * 0.28);
          if (rig.tail) {
            rig.tail.rotation.y = Math.sin(t * (4.4 + actEnergy * 8)) * (0.3 + actEnergy * 0.25);
          }
          if (rig.head) {
            rig.head.rotation.y = Math.sin(t * 1.4) * 0.14;
            rig.head.rotation.x = breathe * 0.04 - actEnergy * 0.16;
          }
        } else if (rig.locomotion === 'hop') {
          const idleBounce = Math.max(0, Math.sin(t * 3.6)) * 0.06;
          rig.body.position.y = baseBodyY + idleBounce + actHop * 1.15;
          rig.body.rotation.x = actEnergy * 0.22;
          if (rig.backLeftLeg && rig.backRightLeg) {
            const kick = actHop > 0.06 ? -0.58 : 0;
            rig.backLeftLeg.rotation.x = kick;
            rig.backRightLeg.rotation.x = kick;
          }
          if (rig.head) rig.head.rotation.y = Math.sin(t * 1.8) * 0.16;
        } else if (rig.locomotion === 'swim') {
          rig.body.position.y = baseBodyY + 0.16 + Math.sin(t * 3.0) * 0.09 + actHop * 0.6;
          rig.body.rotation.y = Math.sin(t * 3.2) * 0.14;
          if (rig.tail) rig.tail.rotation.y = Math.sin(t * (4.8 + actEnergy * 7)) * 0.46;
        } else if (rig.locomotion === 'crawler') {
          rig.body.position.y = baseBodyY + actHop * 0.55;
          const sc = Math.sin(t * (6 + actEnergy * 12));
          if (rig.frontLeftLeg) rig.frontLeftLeg.rotation.x = sc * 0.24;
          if (rig.midRightLeg) rig.midRightLeg.rotation.x = sc * 0.24;
          if (rig.backLeftLeg) rig.backLeftLeg.rotation.x = sc * 0.24;
          if (rig.frontRightLeg) rig.frontRightLeg.rotation.x = -sc * 0.24;
          if (rig.midLeftLeg) rig.midLeftLeg.rotation.x = -sc * 0.24;
          if (rig.backRightLeg) rig.backRightLeg.rotation.x = -sc * 0.24;
          if (rig.leftWing && rig.rightWing) {
            const buzz = Math.sin(t * (18 + actEnergy * 14)) * (0.24 + actEnergy * 0.35);
            rig.leftWing.rotation.y = -buzz;
            rig.rightWing.rotation.y = buzz;
          }
        } else {
          // bird / flutter / spirit
          rig.body.position.y = baseBodyY + Math.sin(t * 3.4) * 0.12 + actHop * 0.65;
          rig.body.rotation.z = Math.sin(t * 2.1) * 0.08;
          rig.body.rotation.x = actEnergy * 0.2;
          if (rig.leftWing && rig.rightWing) {
            const spd = rig.locomotion === 'flutter' ? 14 + actEnergy * 8 : 9 + actEnergy * 7;
            const flap = Math.sin(t * spd) * (rig.locomotion === 'flutter' ? 0.68 : 0.52);
            rig.leftWing.rotation.y = -flap;
            rig.rightWing.rotation.y = flap;
          }
          if (rig.tail) rig.tail.rotation.x = Math.sin(t * 3.8) * 0.14;
        }

        if (rig.orbitRingA) rig.orbitRingA.rotation.z = t * (1.4 + actEnergy * 2.4);
        if (rig.orbitRingB) rig.orbitRingB.rotation.z = -t * (1.05 + actEnergy * 2.0);
        if (rig.wispGroup) {
          rig.wispGroup.rotation.y = t * (1.5 + actEnergy * 3.6);
          rig.wispGroup.position.y = 0.68 + Math.sin(t * 3.2) * 0.1 + actEnergy * 0.14;
        }
        if (rig.auraRing && rig.auraMat) {
          rig.auraRing.scale.setScalar(1 + Math.sin(t * 3.2) * 0.05 + actEnergy * 0.35);
          rig.auraRing.rotation.z = t * 0.55;
          rig.auraMat.opacity = Math.min(0.85, 0.28 + actEnergy * 0.35);
        }
        if (rig.emissiveMats && rig.baseEmissiveIntensities) {
          const flare = 1 + actEnergy * 1.8;
          for (let m = 0; m < rig.emissiveMats.length; m++) {
            rig.emissiveMats[m].emissiveIntensity = rig.baseEmissiveIntensities[m] * flare;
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
        disposeMaterials(activeRig.root);
      }
      topDiscGeo.dispose();
      baseDiscGeo.dispose();
      plinthMat.dispose();
      topTrimGeo.dispose();
      baseTrimGeo.dispose();
      trimMat.dispose();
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

  useEffect(() => {
    setModelRef.current(creature, previewShiny, unlocked);
  }, [creature, previewShiny, unlocked]);

  useEffect(() => {
    if (celebrateTrigger > 0) {
      actionTriggerRef.current();
    }
  }, [celebrateTrigger]);

  return (
    <div className="relative w-full h-[320px] sm:h-[360px] overflow-hidden border-b border-white/[0.08] select-none bg-[#070b11]">
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label={`Interactive 360 degree 3D preview of ${creature.name}`}
      />

      {/* Top metadata tags */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 flex items-center gap-2 text-[11px] font-mono-nums">
        <span
          className="px-2.5 py-1 rounded-md border"
          style={{
            background: 'rgba(7, 11, 17, 0.85)',
            borderColor: `${previewShiny ? creature.shinyAccentColor : ELEMENT_META[creature.element].color}55`,
            color: previewShiny ? creature.shinyAccentColor : ELEMENT_META[creature.element].color,
          }}
        >
          360° Live 3D
        </span>
        {previewShiny && (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#1f1907]/90 border border-[#fbbf24]/60 text-[#fde047]">
            <Star className="w-3 h-3 fill-[#fde047]" />
            <span>{ownedShiny ? 'Shiny Owned' : 'Shiny Preview'}</span>
          </span>
        )}
      </div>

      {!unlocked && (
        <div className="pointer-events-none absolute top-3.5 right-3.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#070b11]/85 border border-white/15 text-slate-300">
          <Lock className="w-3 h-3" />
          <span>Untamed</span>
        </div>
      )}

      {/* Subtle hint */}
      <div className="pointer-events-none absolute top-3.5 right-3.5 text-[10px] font-medium text-slate-400/90 hidden sm:block">
        {unlocked ? 'Drag to rotate · Scroll to zoom' : ''}
      </div>

      {/* Bottom Interactive Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 px-1.5 py-1 rounded-xl bg-[#070b11]/90 border border-white/15 shadow-xl">
        <button
          type="button"
          onClick={() => actionTriggerRef.current()}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            isPlayingAction
              ? 'bg-[#fbbf24]/25 text-[#fde68a]'
              : 'text-slate-200 hover:bg-white/10'
          }`}
        >
          <Play className="w-3.5 h-3.5 text-[#fbbf24]" />
          <span>{isPlayingAction ? 'Acting' : 'Action'}</span>
        </button>

        <span className="h-3.5 w-px bg-white/15" />

        <button
          type="button"
          onClick={onTogglePreviewShiny}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            previewShiny
              ? 'bg-[#fbbf24]/20 text-[#fde047]'
              : 'text-slate-300 hover:text-white hover:bg-white/10'
          }`}
          title="Toggle Shiny 3D variant preview"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Shiny</span>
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
