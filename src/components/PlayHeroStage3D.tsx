import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ELEMENT_META } from '../game/data';
import { createCompanionModel, type CompanionModelRig } from '../game/companionModels3d';
import type { HeroVisualMods } from '../game/gearSystem';
import { applyHeroAuraState, createDetailedHeroModel, type DetailedHeroRig } from '../game/heroModels3d';
import type { CreatureDefinition, ElementType, HeroDefinition } from '../game/types';

interface PlayHeroStage3DProps {
  hero: HeroDefinition;
  forgeLevel: number;
  forgeElement: ElementType;
  visualMods?: HeroVisualMods;
  companions: Array<{ def: CreatureDefinition; shiny: boolean; level: number }>;
}

const _box = new THREE.Box3();
const _size = new THREE.Vector3();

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

function disposeObjects(root: THREE.Object3D, includeGeo: boolean) {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      if (includeGeo && obj.geometry && !seenGeo.has(obj.geometry)) {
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

export function PlayHeroStage3D({
  hero,
  forgeLevel,
  forgeElement,
  visualMods,
  companions,
}: PlayHeroStage3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const updateStageRef = useRef<
    (
      h: HeroDefinition,
      fl: number,
      fe: ElementType,
      vm: HeroVisualMods | undefined,
      comps: PlayHeroStage3DProps['companions'],
      skipHeroRebuild?: boolean
    ) => void
  >(() => {});

  const propsRef = useRef({ hero, forgeLevel, forgeElement, visualMods, companions });
  propsRef.current = { hero, forgeLevel, forgeElement, visualMods, companions };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(240, mount.clientWidth || 440);
    const height = Math.max(240, mount.clientHeight || 340);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x06090e);
    scene.fog = new THREE.FogExp2(0x06090e, 0.032);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 80);
    camera.position.set(0.6, 2.0, 6.2);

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

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xd4e8ff, 0x161d26, 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 2.35);
    keyLight.position.set(4.5, 7.0, 5.4);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.camera.left = -4.2;
      keyLight.shadow.camera.right = 4.2;
      keyLight.shadow.camera.top = 4.6;
      keyLight.shadow.camera.bottom = -2.8;
      keyLight.shadow.bias = -0.00045;
      keyLight.shadow.radius = 3.2;
    }
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x34d399, 3.6, 18, 1.35);
    rimLight.position.set(-4.0, 3.1, -3.4);
    scene.add(rimLight);

    const counterRim = new THREE.PointLight(0xfbbf24, 2.8, 16, 1.35);
    counterRim.position.set(4.2, 2.5, -2.4);
    scene.add(counterRim);

    // Wide Obsidian & Brushed Gold Squad Pedestal
    const plinthGroup = new THREE.Group();
    const plinthMat = new THREE.MeshPhysicalMaterial({
      color: 0x0c1118,
      roughness: 0.24,
      metalness: 0.45,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    });
    const trimMat = new THREE.MeshPhysicalMaterial({
      color: 0xf5c452,
      roughness: 0.16,
      metalness: 0.96,
      envMapIntensity: 1.9,
    });

    const discGeo = new THREE.CylinderGeometry(2.35, 2.58, 0.16, 64);
    const disc = new THREE.Mesh(discGeo, plinthMat);
    disc.position.y = -0.08;
    disc.receiveShadow = true;
    plinthGroup.add(disc);

    const trimGeo = new THREE.TorusGeometry(2.34, 0.028, 12, 72);
    trimGeo.rotateX(Math.PI / 2);
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.y = 0.004;
    plinthGroup.add(trim);
    scene.add(plinthGroup);

    const moteCount = 32;
    const motePos = new Float32Array(moteCount * 3);
    const moteSpeed = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.8 + Math.random() * 1.9;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = 0.1 + Math.random() * 2.8;
      motePos[i * 3 + 2] = Math.sin(a) * r;
      moteSpeed[i] = 0.2 + Math.random() * 0.38;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xfbbf24,
      size: 0.075,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(moteGeo, moteMat));

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0.32;
    controls.maxPolarAngle = Math.PI * 0.5;
    controls.minDistance = 3.8;
    controls.maxDistance = 9.0;
    controls.autoRotate = !isSoftwareGl;
    controls.autoRotateSpeed = 0.9;
    controls.target.set(0, 1.05, 0);
    controls.update();

    const heroRig: DetailedHeroRig = createDetailedHeroModel(
      propsRef.current.hero,
      propsRef.current.visualMods
    );
    heroRig.selectionRing.visible = false;
    scene.add(heroRig.root);

    let compEntries: Array<{ rig: CompanionModelRig; baseY: number; slot: number }> = [];
    let actionTimer = -1;
    let activeWeaponType = propsRef.current.hero.weaponType;

    const rebuildSquad = (
      h: HeroDefinition,
      fl: number,
      fe: ElementType,
      vm: HeroVisualMods | undefined,
      comps: PlayHeroStage3DProps['companions'],
      skipHeroRebuild = false
    ) => {
      if (!skipHeroRebuild) {
        const kept = new Set<THREE.Object3D>([
          heroRig.headGroup,
          heroRig.mantleGroup,
          heroRig.skirtGroup,
          heroRig.leftLegPivot,
          heroRig.rightLegPivot,
          heroRig.leftArmPivot,
          heroRig.rightArmPivot,
        ]);
        kept.forEach((g) => disposeObjects(g, true));
        for (const ch of heroRig.body.children) {
          if (!kept.has(ch)) disposeObjects(ch, true);
        }
        heroRig.root.scale.setScalar(1);
        heroRig.root.position.set(0, 0, 0);
        heroRig.setHeroVisual(h, fl, fe, vm);
      }

      heroRig.selectionRing.visible = false;
      activeWeaponType = h.weaponType;
      heroRig.root.updateMatrixWorld(true);
      _box.setFromObject(heroRig.body);
      _box.getSize(_size);
      heroRig.root.scale.setScalar(2.35 / Math.max(_size.y, 1.2));
      heroRig.root.updateMatrixWorld(true);
      _box.setFromObject(heroRig.body);
      heroRig.root.position.set(0, -_box.min.y, 0);

      for (const old of compEntries) {
        scene.remove(old.rig.root);
        disposeObjects(old.rig.root, false);
      }
      compEntries = [];

      comps.slice(0, 2).forEach((entry, idx) => {
        const rig = createCompanionModel(entry.def, entry.shiny);
        scene.add(rig.root);
        rig.root.updateMatrixWorld(true);
        _box.setFromObject(rig.root);
        _box.getSize(_size);
        const s = 1.15 / Math.max(_size.x, _size.y, _size.z, 0.5);
        rig.root.scale.setScalar(s);
        rig.root.updateMatrixWorld(true);
        _box.setFromObject(rig.root);
        const xOff = idx === 0 ? -1.35 : 1.35;
        const zOff = idx === 0 ? 0.3 : 0.25;
        const isAir = rig.locomotion === 'bird' || rig.locomotion === 'flutter' || rig.locomotion === 'spirit';
        rig.root.position.set(xOff, isAir ? Math.max(0.45 - _box.min.y, 0.2) : -_box.min.y, zOff);
        rig.root.rotation.y = idx === 0 ? 0.35 : -0.35;
        compEntries.push({ rig, baseY: rig.body.position.y, slot: idx });
      });

      const accent = vm?.gemColor ?? ELEMENT_META[h.primaryElement].color;
      rimLight.color.set(accent);
      moteMat.color.set(accent);
      counterRim.color.set(h.cloakTrim);
    };

    updateStageRef.current = rebuildSquad;
    rebuildSquad(
      propsRef.current.hero,
      propsRef.current.forgeLevel,
      propsRef.current.forgeElement,
      propsRef.current.visualMods,
      propsRef.current.companions,
      true
    );

    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) < 6) {
        actionTimer = 0;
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
        frameId = window.setTimeout(cb, 90);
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
        if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 90);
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

      controls.update();

      const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        let y = attr.getY(i) + dt * moteSpeed[i];
        if (y > 2.9) y = 0.08;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;

      let atkEnv = 0;
      if (actionTimer >= 0) {
        actionTimer += dt;
        if (actionTimer >= 0.72) actionTimer = -1;
        else atkEnv = Math.sin((actionTimer / 0.72) * Math.PI);
      }

      const breathe = Math.sin(elapsed * 2.4);
      heroRig.body.position.y = breathe * 0.022;
      heroRig.body.rotation.y = Math.sin(elapsed * 0.85) * 0.04;
      heroRig.headGroup.rotation.y = Math.sin(elapsed * 1.15) * 0.08 * (1 - atkEnv);
      heroRig.hairBackGroup.rotation.x = 0.04 + Math.sin(elapsed * 3.2) * 0.038 + atkEnv * 0.18;
      heroRig.hairBackGroup.rotation.z = Math.sin(elapsed * 1.9) * 0.032;
      heroRig.sideLocksGroup.rotation.x = 0.02 + Math.cos(elapsed * 2.9) * 0.028 + atkEnv * 0.1;
      heroRig.sideLocksGroup.rotation.z = Math.sin(elapsed * 2.2) * 0.026;
      heroRig.mantleGroup.rotation.x = Math.sin(elapsed * 4.0) * 0.025 + atkEnv * 0.14;
      heroRig.forgeAura.rotation.z = elapsed * 1.05;

      let lArmX = breathe * 0.04;
      let rArmX = -breathe * 0.04;
      let lArmZ = -0.14;
      let rArmZ = 0.14;
      if (atkEnv > 0.001) {
        if (activeWeaponType === 'staff') {
          rArmX = -1.5 * atkEnv;
          lArmX = -0.58 * atkEnv;
        } else if (activeWeaponType === 'bow') {
          lArmX = -1.45 * atkEnv;
          rArmX = -0.82 * atkEnv;
          rArmZ = 0.48 * atkEnv;
        } else if (activeWeaponType === 'lotus') {
          rArmX = -1.2 * atkEnv;
          rArmZ = 0.5 * atkEnv;
          lArmX = -0.8 * atkEnv;
        } else {
          rArmX = -1.4 * atkEnv;
          lArmX = -0.85 * atkEnv;
        }
      }
      heroRig.leftArmPivot.rotation.set(lArmX, 0, lArmZ);
      heroRig.rightArmPivot.rotation.set(rArmX, 0, rArmZ);

      applyHeroAuraState(heroRig, elapsed, atkEnv, Boolean(visualMods?.overcharge), Boolean(visualMods?.hordeRage));

      for (const entry of compEntries) {
        const { rig, baseY, slot } = entry;
        const hop = atkEnv * 0.42;
        if (rig.locomotion === 'bird' || rig.locomotion === 'flutter' || rig.locomotion === 'spirit') {
          rig.body.position.y = baseY + Math.sin(elapsed * 3.6 + slot) * 0.12 + hop;
          if (rig.leftWing && rig.rightWing) {
            const flap = Math.sin(elapsed * 10 + slot) * 0.52;
            rig.leftWing.rotation.y = -flap;
            rig.rightWing.rotation.y = flap;
          }
        } else {
          rig.body.position.y = baseY + Math.sin(elapsed * 2.8 + slot) * 0.02 + hop;
          if (rig.tail) rig.tail.rotation.y = Math.sin(elapsed * 4.5 + slot) * 0.28;
        }
        if (rig.wispGroup) rig.wispGroup.rotation.y = elapsed * (1.5 + atkEnv * 2.5);
        if (rig.auraRing) rig.auraRing.rotation.z = elapsed * 0.6;
        if (rig.orbitRingA) rig.orbitRingA.rotation.z = elapsed * 1.4;
        if (rig.orbitRingB) rig.orbitRingB.rotation.z = -elapsed * 1.05;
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
      scene.remove(heroRig.root);
      disposeObjects(heroRig.root, true);
      for (const old of compEntries) {
        scene.remove(old.rig.root);
        disposeObjects(old.rig.root, false);
      }
      discGeo.dispose();
      plinthMat.dispose();
      trimGeo.dispose();
      trimMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  const compKey = companions.map((c) => `${c.def.id}_${c.shiny ? 1 : 0}_${c.level}`).join('|');
  const didSkipRef = useRef(true);
  useEffect(() => {
    if (didSkipRef.current) {
      didSkipRef.current = false;
      return;
    }
    updateStageRef.current(hero, forgeLevel, forgeElement, visualMods, companions, false);
  }, [hero.id, forgeLevel, forgeElement, visualMods?.weaponRarity, visualMods?.gemColor, compKey]);

  return (
    <div
      ref={mountRef}
      className="w-full h-full cursor-grab active:cursor-grabbing"
      aria-label={`Live 3D showcase of ${hero.name} and active companions`}
    />
  );
}
