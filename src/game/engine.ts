import { AudioEngine } from './audio';
import {
  CREATURES,
  ELEMENT_META,
  ENEMY_ARCHETYPES,
  MOVES,
  RARITY_META,
  RELICS,
  RIFT_GUARDIAN_NAMES,
  getBiomeById,
  getCreatureById,
  getForgeBonusPercent,
  getHeroById,
  getMoveById,
  getRelicById,
  hasElementAdvantage,
} from './data';
import {
  GEM_META,
  applyRunToBounties,
  computeEquippedGearTotals,
  computeHeroVisualMods,
  createGearItem,
  createGem,
  ensureDailyBounties,
  getRomanTier,
  rollGearRarity,
} from './gearSystem';
import { applyCompanionXp, getCompanionDuplicateXpValue, getCompanionLevel } from './storage';
import type { WeeklyChallenge } from './weeklyChallenge';
import { computeRelicCollectionBonuses } from './achievements';
import { WorldRenderer3D } from './world3d';
import type {
  ActiveMove,
  ActiveRelic,
  BiomeDefinition,
  ChestReward,
  DifficultyMode,
  ElementType,
  EncounterWarning,
  EnemyArchetype,
  GameMode,
  GearItem,
  GemItem,
  HeroDefinition,
  HudSnapshot,
  PersistentSave,
  RunSummary,
  StoneTier,
  UpgradeChoice,
} from './types';

interface EnemyEntity {
  id: number;
  archetypeId: string;
  arch: EnemyArchetype;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  seed: number;
  hitFlash: number;
  burn: number;
  burnTick: number;
  chill: number;
  poison: number;
  poisonTick: number;
  shock: number;
  isElite: boolean;
  isBoss: boolean;
  isFinalBoss?: boolean;
  bossElement?: ElementType;
  bossAttackTimer?: number;
  eliteAttackTimer?: number;
  bossPhase?: number;
  touchCooldown: number;
}

interface ProjectileEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  element: ElementType;
  color: string;
  pierce: number;
  life: number;
  maxLife: number;
  hitIds: Set<number>;
  kind: 'bolt' | 'arrow' | 'wave' | 'lance' | 'petal' | 'spark' | 'orb';
  angle: number;
  homing?: boolean;
  explodeRadius?: number;
  statusEffect?: 'burn' | 'chill' | 'poison' | 'shock';
  isEnemy?: boolean;
  healHeroOnHit?: boolean;
  heightOffset?: number;
  classStyle?: HeroDefinition['weaponType'];
}

interface AreaEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'ring' | 'slash' | 'meteor_telegraph' | 'lightning' | 'explosion' | 'boss_telegraph';
  angle?: number;
  points?: { x: number; y: number }[];
  damage?: number;
  element?: ElementType;
  triggered?: boolean;
  isEnemy?: boolean;
}

interface PickupEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'xp' | 'gold' | 'berry' | 'magnet' | 'chest' | 'crystal' | 'stone' | 'gem' | 'gear';
  value: number;
  life: number;
  magnetized: boolean;
  color: string;
  stoneTier?: StoneTier;
  gemItem?: GemItem;
  gearItem?: GearItem;
}

interface ParticleEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  drag: number;
}

interface FloatingNumber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
  kind?: 'normal' | 'crit' | 'dot' | 'status' | 'advantage' | 'heal' | 'hurt';
  tag?: string;
  glow?: string;
  statusKey?: 'burn' | 'chill' | 'poison' | 'shock';
}

interface CompanionRuntime {
  id: string;
  shiny: boolean;
  level: number;
  x: number;
  y: number;
  slotIndex: number;
  cooldownTimer: number;
  facing: number;
  facingAngle: number;
  orbitAngle: number;
  attackPulse: number;
  joyPulse: number;
  castCount: number;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  alpha: number;
}

const TARGET_RUN_SECONDS = 360; // 6-minute intense Vigil run with bosses at 2:00, 4:00, and 6:00

export class GameEngine {
  private mountEl: HTMLElement;
  private world3d: WorldRenderer3D;
  private audio: AudioEngine;
  private onSnapshot: (snap: HudSnapshot) => void;
  private onSaveUpdate: (save: PersistentSave) => void;

  private save: PersistentSave;
  private mode: GameMode = 'TITLE_MENU';
  private hero: HeroDefinition;
  private biome: BiomeDefinition;
  private difficulty: DifficultyMode = 'normal';

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private snapshotTimer = 0;
  private elapsedTime = 0;
  private hitStopTimer = 0;
  private bossSlowMoTimer = 0;
  private weeklyChallenge: WeeklyChallenge | null = null;
  private newBestiaryRun = new Set<string>();
  private shakeTime = 0;
  private shakeStrength = 0;
  private fpsSamples = 60;
  private miniMode = false;

  // Player state
  private px = 0;
  private py = 0;
  private pvx = 0;
  private pvy = 0;
  private facingAngle = 0;
  private hp = 120;
  private maxHp = 120;
  private xp = 0;
  private xpToNext = 55;
  private level = 1;
  private hurtFlash = 0;
  private heroAttackTimer = 0;
  private heroOverchargeTimer = 0;
  private heroAttackDuration = 0.28;
  private heroAttackColor = '#ffd86b';
  private heroAttackHand: 'left' | 'right' = 'right';
  private heroAttackToggle = false;
  private invulnTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashMaxCooldown = 2.0;
  private dashDirX = 1;
  private dashDirY = 0;

  // Camera
  private camX = 0;
  private camY = 0;
  private viewW = 1280;
  private viewH = 720;

  // Input & WoW camera drag state
  private keys = new Set<string>();
  private pointerX = 0;
  private pointerY = 0;
  private pointerClientX = 0;
  private pointerClientY = 0;
  private pointerActive = false;
  private dragMode: 'none' | 'orbit' | 'pan' = 'none';
  private lastDragX = 0;
  private lastDragY = 0;
  private joystickX = 0;
  private joystickY = 0;
  private lastDt = 0.016;

  // Run state
  private nextEnemyId = 1;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private areas: AreaEffect[] = [];
  private pickups: PickupEntity[] = [];
  private particles: ParticleEntity[] = [];
  private floatingNumbers: FloatingNumber[] = [];
  private ambientMotes: AmbientMote[] = [];
  private moves: ActiveMove[] = [];
  private relics: ActiveRelic[] = [];
  private companions: CompanionRuntime[] = [];

  private spawnTimer = 0;
  private eliteTimer = 18;
  private hordeSurgeTimer = 26;
  private bossMilestonesSpawned = new Set<number>();
  private bossesDefeated = 0;
  private elitesKilledRun = 0;
  private chestsOpenedRun = 0;
  private evolvedMovesRun = 0;
  private kills = 0;
  private essenceRun = 0;
  private crystalsRun = 0;
  private stonesRun: Record<StoneTier, number> = { rough: 0, cut: 0, pure: 0 };
  private newCreaturesRun: { id: string; shiny: boolean }[] = [];
  private duplicateDropsRun: Record<string, number> = {};
  private gearFoundRun: GearItem[] = [];
  private gemsFoundRun: GemItem[] = [];
  private colOut = { x: 0, y: 0, hit: false, nx: 0, nz: 0 };
  private combo = 0;
  private comboTimer = 0;
  private readonly comboMaxTimer = 2.8;
  private comboCrystalsRun = 0;
  private comboMilestonePulse = 0;
  private comboMilestonesHit = new Set<number>();
  private hordeRage = 0;
  private readonly hordeRageMax = 100;
  private hordeRageActive = false;
  private hordeRageTimer = 0;
  private readonly hordeRageDuration = 10.0;
  private hordeRageCount = 0;
  private regenAccumulator = 0;
  private rerollsLeft = 2;
  private levelUpChoices: UpgradeChoice[] = [];
  private chestReward: ChestReward | null = null;
  private runSummary: RunSummary | null = null;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private warning: EncounterWarning | null = null;
  private warningTimer = 0;
  private nextWarningId = 1;

  constructor(
    mountEl: HTMLElement,
    initialSave: PersistentSave,
    onSnapshot: (snap: HudSnapshot) => void,
    onSaveUpdate: (save: PersistentSave) => void
  ) {
    this.mountEl = mountEl;
    this.save = initialSave;
    this.hero = getHeroById(initialSave.selectedHero);
    this.biome = getBiomeById(initialSave.selectedBiome);
    this.difficulty = initialSave.selectedDifficulty;
    this.onSnapshot = onSnapshot;
    this.onSaveUpdate = onSaveUpdate;
    this.audio = new AudioEngine();
    this.audio.syncAudioSettings(initialSave.settings);

    this.world3d = new WorldRenderer3D(mountEl, this.hero, this.biome);
    this.world3d.setGraphicsQuality(initialSave.settings.graphicsQuality ?? 'high');

    this.initAmbientMotes();
    this.bindEvents();
    this.resize();
    this.emitSnapshot(true);
    this.startLoop();
  }

  private initAmbientMotes() {
    this.ambientMotes = [];
    for (let i = 0; i < 42; i++) {
      this.ambientMotes.push({
        x: (Math.random() - 0.5) * 1400,
        y: (Math.random() - 0.5) * 900,
        vx: (Math.random() - 0.5) * 20,
        vy: -8 - Math.random() * 14,
        size: 1.5 + Math.random() * 2.5,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.35 + Math.random() * 0.55,
      });
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointerdown', this.handleWindowPointerDown);
    window.addEventListener('pointermove', this.handleWindowPointerMove);
    this.mountEl.addEventListener('pointerdown', this.handlePointerDown);
    this.mountEl.addEventListener('wheel', this.handleWheel, { passive: false });
    this.mountEl.addEventListener('contextmenu', this.handleContextMenu);
  }

  destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      clearTimeout(this.rafId);
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointerdown', this.handleWindowPointerDown);
    window.removeEventListener('pointermove', this.handleWindowPointerMove);
    this.mountEl.removeEventListener('pointerdown', this.handlePointerDown);
    this.mountEl.removeEventListener('wheel', this.handleWheel);
    this.mountEl.removeEventListener('contextmenu', this.handleContextMenu);
    this.audio.dispose();
    this.world3d.dispose();
  }

  private handleWindowPointerDown = () => {
    this.audio.unlock();
  };

  private handleResize = () => {
    this.resize();
  };

  private handleContextMenu = (e: MouseEvent) => {
    if (this.mode === 'PLAYING' || this.mode === 'PAUSED') {
      e.preventDefault();
    }
  };

  resize() {
    const rect = this.mountEl.getBoundingClientRect();
    const w = Math.max(240, rect.width || window.innerWidth);
    const h = Math.max(160, rect.height || window.innerHeight);
    this.viewW = w;
    this.viewH = h;
    this.world3d.resize(w, h);
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    this.audio.unlock();

    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      e.preventDefault();
    }

    if (key === 'f10') {
      e.preventDefault();
      this.toggleMiniMode();
      return;
    }

    if (key === 'escape' || key === 'p') {
      if (this.mode === 'PLAYING') {
        this.setPaused(true);
      } else if (this.mode === 'PAUSED') {
        this.setPaused(false);
      }
      return;
    }

    if (this.mode === 'LEVEL_UP') {
      const idx = parseInt(key, 10) - 1;
      if (idx >= 0 && idx < this.levelUpChoices.length) {
        this.selectUpgrade(this.levelUpChoices[idx].uid);
      }
      return;
    }

    if (key === 'c' && this.mode === 'PLAYING' && !e.repeat) {
      const locked = this.world3d.toggleCameraLock();
      this.showToast(locked ? 'Camera Locked to Hero' : 'Camera Unlocked · Drag to Pan · C to Lock');
      this.emitSnapshot(true);
      return;
    }

    if ((key === ' ' || key === 'shift') && this.mode === 'PLAYING') {
      this.triggerDash();
    }

    this.keys.add(key);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.mode !== 'PLAYING' && this.mode !== 'PAUSED') return;
    e.preventDefault();
    this.world3d.zoomBy(e.deltaY);
  };

  private handleWindowPointerMove = (e: PointerEvent) => {
    const rect = this.mountEl.getBoundingClientRect();
    this.pointerX = e.clientX - rect.left;
    this.pointerY = e.clientY - rect.top;
    this.pointerClientX = e.clientX;
    this.pointerClientY = e.clientY;
    this.pointerActive = true;

    if (this.dragMode !== 'none') {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      if (this.dragMode === 'orbit') {
        this.world3d.orbitBy(dx, dy);
      } else if (this.dragMode === 'pan') {
        this.world3d.panFree(dx, dy);
      }
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.audio.unlock();
    if (this.mode !== 'PLAYING') return;
    if (e.button === 2 || e.button === 1) {
      this.dragMode = 'orbit';
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    } else if (e.button === 0 && !this.world3d.camLocked) {
      this.dragMode = 'pan';
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  };

  private handlePointerUp = () => {
    this.dragMode = 'none';
  };

  setJoystick(dx: number, dy: number) {
    this.joystickX = dx;
    this.joystickY = dy;
  }

  syncSave(nextSave: PersistentSave) {
    this.save = nextSave;
    this.audio.syncAudioSettings(nextSave.settings);
    this.world3d.setGraphicsQuality(nextSave.settings.graphicsQuality ?? 'high');
    if (this.mode === 'TITLE_MENU') {
      this.hero = getHeroById(nextSave.selectedHero);
      this.biome = getBiomeById(nextSave.selectedBiome);
      this.difficulty = nextSave.selectedDifficulty;
    }
    this.emitSnapshot(true);
  }

  unlockAudio() {
    this.audio.unlock();
  }

  previewSfx() {
    this.audio.unlock();
    this.audio.playLevelUp();
  }

  toggleMute() {
    this.audio.unlock();
    const nextMuted = !this.save.settings.muted;
    this.save = {
      ...this.save,
      settings: { ...this.save.settings, muted: nextMuted },
    };
    this.audio.setMuted(nextMuted);
    this.onSaveUpdate(this.save);
    this.emitSnapshot(true);
  }

  toggleAutoAim() {
    this.save = {
      ...this.save,
      settings: { ...this.save.settings, autoAim: !this.save.settings.autoAim },
    };
    this.onSaveUpdate(this.save);
    this.showToast(this.save.settings.autoAim ? 'Auto-Aim enabled' : 'Manual Pointer Aim enabled');
    this.emitSnapshot(true);
  }

  toggleMiniMode() {
    this.miniMode = !this.miniMode;
    this.emitSnapshot(true);
    window.setTimeout(() => this.resize(), 40);
  }

  setMinimapCanvas(canvas: HTMLCanvasElement | null) {
    this.world3d.setMinimapCanvas(canvas);
  }

  toggleMinimapZoom(): number {
    return this.world3d.toggleMinimapZoom();
  }

  setPaused(paused: boolean) {
    if (paused && this.mode === 'PLAYING') {
      this.mode = 'PAUSED';
      this.emitSnapshot(true);
    } else if (!paused && this.mode === 'PAUSED') {
      this.mode = 'PLAYING';
      this.lastTimestamp = performance.now();
      this.emitSnapshot(true);
    }
  }

  returnToMenu() {
    this.mode = 'TITLE_MENU';
    this.miniMode = false;
    this.enemies = [];
    this.projectiles = [];
    this.areas = [];
    this.pickups = [];
    this.particles = [];
    this.floatingNumbers = [];
    this.levelUpChoices = [];
    this.chestReward = null;
    this.runSummary = null;
    this.world3d.clearRunMeshes();
    this.emitSnapshot(true);
    window.setTimeout(() => this.resize(), 40);
  }

  startRun(heroId?: string, biomeId?: string, difficulty?: DifficultyMode, weeklyChallenge?: WeeklyChallenge | null) {
    this.audio.unlock();
    this.audio.playUiClick();

    this.weeklyChallenge = weeklyChallenge ?? null;
    this.hero = getHeroById(heroId ?? this.save.selectedHero);
    this.biome = getBiomeById(weeklyChallenge?.biomeId ?? biomeId ?? this.save.selectedBiome);
    this.difficulty = weeklyChallenge?.difficulty ?? difficulty ?? this.save.selectedDifficulty;

    // Reset world state
    this.mode = 'PLAYING';
    this.elapsedTime = 0;
    this.hitStopTimer = 0;
    this.bossSlowMoTimer = 0;
    this.shakeTime = 0;
    this.px = 0;
    this.py = 0;
    this.pvx = 0;
    this.pvy = 0;
    this.camX = 0;
    this.camY = 0;
    this.facingAngle = 0;
    this.hurtFlash = 0;
    this.heroAttackTimer = 0;
    this.heroOverchargeTimer = 0;
    this.invulnTimer = 0.8;
    this.dashTimer = 0;
    this.dashCooldown = 0;

    // Active companion squad (up to 2 loyal partners when 2nd slot is unlocked)
    const maxSlots = this.save.secondCompanionUnlocked ? 2 : 1;
    const eqIds = this.save.equippedCreatures.slice(0, maxSlots);
    this.companions = eqIds.map((cid, idx) => ({
      id: cid,
      shiny: this.save.shinyCreatures.includes(cid),
      level: getCompanionLevel(this.save, cid),
      x: idx === 0 ? -42 : 42,
      y: 52,
      slotIndex: idx,
      cooldownTimer: 0.4 + idx * 0.25,
      facing: idx === 0 ? -1 : 1,
      facingAngle: this.facingAngle,
      orbitAngle: idx === 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      attackPulse: 0,
      joyPulse: 0,
      castCount: 0,
    }));

    this.maxHp = this.computeMaxHp();
    this.hp = this.maxHp;
    this.xp = 0;
    this.level = 1;
    this.xpToNext = 52;
    this.kills = 0;
    this.elitesKilledRun = 0;
    this.chestsOpenedRun = 0;
    this.evolvedMovesRun = 0;
    this.essenceRun = 0;
    this.crystalsRun = 0;
    this.stonesRun = { rough: 0, cut: 0, pure: 0 };
    this.newCreaturesRun = [];
    this.newBestiaryRun.clear();
    this.duplicateDropsRun = {};
    this.gearFoundRun = [];
    this.gemsFoundRun = [];
    this.bossesDefeated = 0;
    this.bossMilestonesSpawned.clear();
    this.combo = 0;
    this.comboTimer = 0;
    this.comboCrystalsRun = 0;
    this.comboMilestonePulse = 0;
    this.comboMilestonesHit.clear();
    this.hordeRage = 0;
    this.hordeRageActive = false;
    this.hordeRageTimer = 0;
    this.hordeRageCount = 0;
    this.warning = null;
    this.warningTimer = 0;
    this.rerollsLeft = 2;
    this.regenAccumulator = 0;

    this.enemies = [];
    this.projectiles = [];
    this.areas = [];
    this.pickups = [];
    this.particles = [];
    this.floatingNumbers = [];
    this.levelUpChoices = [];
    this.chestReward = null;
    this.runSummary = null;
    this.world3d.clearRunMeshes();
    this.world3d.resetCamera();
    this.world3d.applyBiomeTheme(this.biome);

    this.moves = [
      {
        id: this.hero.startingMoveId,
        level: 1,
        evolved: false,
        cooldownTimer: 0.15,
      },
    ];
    this.relics = [];

    this.spawnTimer = 0.2;
    this.eliteTimer = 18;
    this.hordeSurgeTimer = 26;

    // Larger encircling opening swarm so combat feels explosive from second 1
    const openingCount = 18;
    for (let i = 0; i < openingCount; i++) {
      const a = (i * Math.PI * 2) / openingCount + (Math.random() - 0.5) * 0.12;
      const rx = 310 + Math.random() * 140;
      const ry = 250 + Math.random() * 120;
      this.spawnEnemyAt(this.pickEnemyArchetype(1), Math.cos(a) * rx, Math.sin(a) * ry, false);
    }

    this.showToast(`Entered ${this.biome.name}`);
    this.lastTimestamp = performance.now();
    this.emitSnapshot(true);
  }

  private getRelicLevel(id: string): number {
    return this.relics.find((r) => r.id === id)?.level ?? 0;
  }

  private computeMaxHp(): number {
    let base = this.hero.stats.maxHp;
    base += this.getRelicLevel('vital_sap') * getRelicById('vital_sap').perLevel;
    base += computeEquippedGearTotals(this.save).maxHp;
    base += computeRelicCollectionBonuses(this.save).maxHp;
    for (const c of this.companions) {
      const def = getCreatureById(c.id);
      const lvlMult = 1 + (c.level - 1) * 0.1;
      if (def.bonusStat.kind === 'hp') base += def.bonusStat.value * (c.shiny ? 1.35 : 1) * lvlMult;
    }
    return Math.round(base);
  }

  private computePower(): number {
    let p = this.hero.stats.power;
    p += this.getRelicLevel('power_sigil') * getRelicById('power_sigil').perLevel;
    p += getForgeBonusPercent(this.save.forgeLevel) / 100;
    p += computeEquippedGearTotals(this.save).power;
    p += computeRelicCollectionBonuses(this.save).power;
    p += this.getComboMeta(this.combo).mult - 1;
    for (const c of this.companions) {
      const def = getCreatureById(c.id);
      const lvlMult = 1 + (c.level - 1) * 0.1;
      if (def.bonusStat.kind === 'power') p += def.bonusStat.value * (c.shiny ? 1.35 : 1) * lvlMult;
    }
    return p;
  }

  private computeMoveSpeed(): number {
    let mult = 1 + this.getRelicLevel('swift_boots') * getRelicById('swift_boots').perLevel;
    mult += computeEquippedGearTotals(this.save).moveSpeed;
    mult += computeRelicCollectionBonuses(this.save).moveSpeed;
    for (const c of this.companions) {
      const def = getCreatureById(c.id);
      const lvlMult = 1 + (c.level - 1) * 0.1;
      if (def.bonusStat.kind === 'speed') mult += def.bonusStat.value * (c.shiny ? 1.25 : 1) * lvlMult;
    }
    return this.hero.stats.moveSpeed * mult;
  }

  private computeCdr(): number {
    let cdr =
      this.hero.stats.cooldownReduction +
      this.getRelicLevel('cooldown_feather') * getRelicById('cooldown_feather').perLevel +
      computeEquippedGearTotals(this.save).cooldownReduction +
      computeRelicCollectionBonuses(this.save).cooldownReduction;
    for (const c of this.companions) {
      const def = getCreatureById(c.id);
      const lvlMult = 1 + (c.level - 1) * 0.1;
      if (def.bonusStat.kind === 'cdr') cdr += def.bonusStat.value * (c.shiny ? 1.25 : 1) * lvlMult;
    }
    return Math.min(0.62, cdr);
  }

  private computeCritChance(): number {
    let crit =
      this.hero.stats.critChance +
      this.getRelicLevel('crit_fang') * getRelicById('crit_fang').perLevel +
      computeEquippedGearTotals(this.save).critChance +
      computeRelicCollectionBonuses(this.save).critChance;
    for (const c of this.companions) {
      const def = getCreatureById(c.id);
      const lvlMult = 1 + (c.level - 1) * 0.1;
      if (def.bonusStat.kind === 'crit') crit += def.bonusStat.value * (c.shiny ? 1.3 : 1) * lvlMult;
    }
    return Math.min(0.85, crit);
  }

  private computePickupRange(): number {
    let range =
      108 +
      this.getRelicLevel('magnet_charm') * getRelicById('magnet_charm').perLevel +
      computeRelicCollectionBonuses(this.save).pickupRange;
    for (const c of this.companions) {
      const def = getCreatureById(c.id);
      const lvlMult = 1 + (c.level - 1) * 0.1;
      if (def.bonusStat.kind === 'pickup') range += def.bonusStat.value * lvlMult;
    }
    return range;
  }

  private computeArmor(): number {
    return (
      this.hero.stats.armor +
      this.getRelicLevel('shield_brooch') * getRelicById('shield_brooch').perLevel +
      computeEquippedGearTotals(this.save).armor +
      computeRelicCollectionBonuses(this.save).armor
    );
  }

  private computeRegen(): number {
    const regenMult =
      this.difficulty === 'hell'
        ? 0.4
        : this.difficulty === 'hard'
          ? 0.72
          : this.difficulty === 'medium'
            ? 0.88
            : 1;
    const baseRegen =
      this.getRelicLevel('dew_vial') * getRelicById('dew_vial').perLevel +
      computeRelicCollectionBonuses(this.save).regen;
    return baseRegen * regenMult;
  }

  private getCameraRelativeMove(): { mx: number; my: number; len: number } {
    let inputX = this.joystickX;
    let inputZ = this.joystickY;
    if (this.keys.has('w') || this.keys.has('arrowup')) inputZ -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) inputZ += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) inputX -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) inputX += 1;

    const len = Math.hypot(inputX, inputZ);
    if (len > 1) {
      inputX /= len;
      inputZ /= len;
    }

    // Transform input vector into world space using camera yaw (exact Azeroth Survivors feel!)
    const yaw = this.world3d.camYaw;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const mx = inputX * cos + inputZ * sin;
    const my = -inputX * sin + inputZ * cos;
    return { mx, my, len: Math.min(1, len) };
  }

  triggerDash() {
    if (this.mode !== 'PLAYING' || this.dashCooldown > 0) return;
    const { mx, my, len } = this.getCameraRelativeMove();

    if (len > 0.1) {
      this.dashDirX = mx / len;
      this.dashDirY = my / len;
    } else {
      this.dashDirX = Math.cos(this.facingAngle);
      this.dashDirY = Math.sin(this.facingAngle);
    }

    this.dashTimer = 0.17;
    this.invulnTimer = Math.max(this.invulnTimer, 0.28);
    this.dashCooldown = this.dashMaxCooldown * (1 - this.computeCdr() * 0.45);
    this.audio.playDash();

    for (let i = 0; i < 10; i++) {
      this.spawnParticle(
        this.px + (Math.random() - 0.5) * 14,
        this.py + 10 + (Math.random() - 0.5) * 10,
        -this.dashDirX * (60 + Math.random() * 80) + (Math.random() - 0.5) * 40,
        -this.dashDirY * (60 + Math.random() * 80) + (Math.random() - 0.5) * 40,
        3 + Math.random() * 3,
        this.hero.cloakTrim,
        0.38
      );
    }
  }

  private startLoop() {
    this.lastTimestamp = performance.now();
    const tick = () => {
      const now = performance.now();
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      this.lastDt = dt;
      this.fpsSamples = this.fpsSamples * 0.92 + (1 / dt) * 0.08;

      this.update(dt);
      this.render();

      if (this.world3d.isSoftwareGl) {
        const gl = this.world3d.domElement.getContext('webgl2') as WebGL2RenderingContext | null;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              this.rafId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              this.rafId = window.setTimeout(tick, 80);
            }
          };
          this.rafId = window.setTimeout(poll, 5);
          return;
        }
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number) {
    // Always animate drifting ambient fireflies/spores
    this.updateAmbientMotes(dt);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastMessage = null;
        this.emitSnapshot(true);
      }
    }

    if (this.warningTimer > 0) {
      this.warningTimer -= dt;
      if (this.warningTimer <= 0) {
        this.warning = null;
        this.emitSnapshot(true);
      }
    }

    if (this.mode !== 'PLAYING') {
      return;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      this.updateParticles(dt * 0.35);
      return;
    }

    if (this.bossSlowMoTimer > 0) {
      this.bossSlowMoTimer = Math.max(0, this.bossSlowMoTimer - dt);
      dt *= 0.4;
    }

    this.elapsedTime += dt;
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    if (this.heroAttackTimer > 0) this.heroAttackTimer = Math.max(0, this.heroAttackTimer - dt);
    if (this.heroOverchargeTimer > 0) this.heroOverchargeTimer = Math.max(0, this.heroOverchargeTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboTimer = 0;
        this.comboMilestonesHit.clear();
      }
    }
    if (this.hordeRageActive) {
      this.hordeRageTimer -= dt;
      if (this.hordeRageTimer <= 0) {
        this.hordeRageActive = false;
        this.hordeRageTimer = 0;
        this.hordeRage = 0;
      } else {
        this.hordeRage = (this.hordeRageTimer / this.hordeRageDuration) * this.hordeRageMax;
      }
    }

    // Passive HP regeneration
    const regen = this.computeRegen();
    if (regen > 0 && this.hp < this.maxHp) {
      this.regenAccumulator += regen * dt;
      if (this.regenAccumulator >= 1) {
        const heal = Math.floor(this.regenAccumulator);
        this.regenAccumulator -= heal;
        this.hp = Math.min(this.maxHp, this.hp + heal);
      }
    }

    this.updatePlayer(dt);
    this.updateCompanions(dt);
    this.updateMoves(dt);
    this.updateDirector(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateAreas(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);
    this.updateFloatingNumbers(dt);

    // Victory check when final Sovereign boss falls after 6:00 OR survived past 6:30 with no boss
    const hasBoss = this.enemies.some((e) => e.isBoss);
    if (this.elapsedTime >= TARGET_RUN_SECONDS && !this.bossMilestonesSpawned.has(3)) {
      this.spawnBoss(true);
      this.bossMilestonesSpawned.add(3);
    } else if (this.elapsedTime >= TARGET_RUN_SECONDS + 5 && this.bossMilestonesSpawned.has(3) && !hasBoss) {
      this.finishRun(true);
      return;
    }

    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.06) {
      this.snapshotTimer = 0;
      this.emitSnapshot(false);
    }
  }

  private updateAmbientMotes(dt: number) {
    const cx = this.mode === 'TITLE_MENU' ? 0 : this.camX;
    const cy = this.mode === 'TITLE_MENU' ? 0 : this.camY;
    for (const m of this.ambientMotes) {
      m.phase += dt * 2.2;
      m.x += (m.vx + Math.sin(m.phase) * 14) * dt;
      m.y += m.vy * dt;

      if (m.x < cx - this.viewW * 0.6) m.x += this.viewW * 1.2;
      if (m.x > cx + this.viewW * 0.6) m.x -= this.viewW * 1.2;
      if (m.y < cy - this.viewH * 0.6) m.y += this.viewH * 1.2;
      if (m.y > cy + this.viewH * 0.6) m.y -= this.viewH * 1.2;
    }
  }

  private updatePlayer(dt: number) {
    // Q / E smoothly orbit the camera yaw around the hero (WoW-style)
    if (this.keys.has('q')) this.world3d.camYaw += 2.0 * dt;
    if (this.keys.has('e')) this.world3d.camYaw -= 2.0 * dt;

    const { mx, my, len } = this.getCameraRelativeMove();

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const dashSpeed = this.computeMoveSpeed() * 3.1;
      this.pvx = this.dashDirX * dashSpeed;
      this.pvy = this.dashDirY * dashSpeed;
    } else {
      const targetSpeed = this.computeMoveSpeed();
      const accel = len > 0.05 ? 16 : 12;
      this.pvx += (mx * targetSpeed - this.pvx) * Math.min(1, accel * dt);
      this.pvy += (my * targetSpeed - this.pvy) * Math.min(1, accel * dt);
    }

    // Substep during high-speed dash so hero can never clip/tunnel through stone walls or buildings
    const steps = this.dashTimer > 0 ? 2 : 1;
    const subDt = dt / steps;
    for (let st = 0; st < steps; st++) {
      this.px += this.pvx * subDt;
      this.py += this.pvy * subDt;
      const col = this.world3d.resolveWorldCollision(this.px, this.py, 15, this.colOut);
      this.px = col.x;
      this.py = col.y;
    }

    // Facing direction (smoothly tracks manual aim or camera-relative run vector)
    const aimAngle = this.getAimAngle();
    if (!this.save.settings.autoAim && this.pointerActive) {
      this.facingAngle = aimAngle;
    } else if (Math.hypot(this.pvx, this.pvy) > 18) {
      const desired = Math.atan2(this.pvy, this.pvx);
      const diff = normalizeAngle(desired - this.facingAngle);
      this.facingAngle += diff * Math.min(1, 14 * dt);
    } else if (this.enemies.length > 0) {
      const diff = normalizeAngle(aimAngle - this.facingAngle);
      this.facingAngle += diff * Math.min(1, 10 * dt);
    }

    // Mirror camera coords for director/motes compatibility
    this.camX += (this.px + this.pvx * 0.14 - this.camX) * Math.min(1, 9.5 * dt);
    this.camY += (this.py + this.pvy * 0.14 - this.camY) * Math.min(1, 9.5 * dt);
  }

  private getAimAngle(): number {
    if (!this.save.settings.autoAim && this.pointerActive) {
      const hit = this.world3d.screenToWorldSim(this.pointerClientX, this.pointerClientY, this.px, this.py);
      if (hit) {
        return Math.atan2(hit.y - this.py, hit.x - this.px);
      }
      const wx = this.camX + (this.pointerX - this.viewW / 2);
      const wy = this.camY + (this.pointerY - this.viewH / 2);
      return Math.atan2(wy - this.py, wx - this.px);
    }
    const nearest = this.findNearestEnemy(this.px, this.py, 560);
    if (nearest) {
      return Math.atan2(nearest.y - this.py, nearest.x - this.px);
    }
    if (Math.hypot(this.pvx, this.pvy) > 20) {
      return Math.atan2(this.pvy, this.pvx);
    }
    return this.facingAngle;
  }

  private findNearestEnemy(x: number, y: number, maxRange: number, exclude?: Set<number>): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestDistSq = maxRange * maxRange;
    for (const e of this.enemies) {
      if (exclude && exclude.has(e.id)) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = e;
      }
    }
    return best;
  }

  private updateCompanions(dt: number) {
    const cdr = this.computeCdr();
    const power = this.computePower();
    const backX = -Math.cos(this.facingAngle);
    const backY = -Math.sin(this.facingAngle);

    for (const comp of this.companions) {
      const def = getCreatureById(comp.id);
      const isShiny = comp.shiny;
      const color = isShiny ? def.shinyAccentColor : ELEMENT_META[def.element].color;

      // Universal Auto-Loot Fetching: every pet eagerly sprints to gather nearby drops for the player!
      const fetchRadius = Math.max(290, this.computePickupRange() + 185);
      let lootTargetIdx = -1;
      let bestScore = Infinity;
      for (let i = 0; i < this.pickups.length; i++) {
        const pk = this.pickups[i];
        const dHero = Math.hypot(pk.x - this.px, pk.y - this.py);
        if (dHero > fetchRadius) continue;
        // Prioritize rare/valuable loot first (gear > gem > chest > stone > crystal > magnet > berry > gold > xp)
        const priorityBias =
          pk.kind === 'gear'
            ? -340
            : pk.kind === 'gem'
              ? -300
              : pk.kind === 'chest'
                ? -260
                : pk.kind === 'stone'
                  ? -220
                  : pk.kind === 'crystal'
                    ? -200
                    : pk.kind === 'magnet'
                      ? -180
                      : pk.kind === 'berry'
                        ? -130
                        : pk.kind === 'gold'
                          ? -45
                          : 0;
        const dPet = Math.hypot(pk.x - comp.x, pk.y - comp.y);
        const score = dPet + priorityBias;
        if (score < bestScore) {
          bestScore = score;
          lootTargetIdx = i;
        }
      }

      if (lootTargetIdx >= 0) {
        const pk = this.pickups[lootTargetIdx];
        const ldx = pk.x - comp.x;
        const ldy = pk.y - comp.y;
        const ldist = Math.hypot(ldx, ldy) || 1;
        const fetchSpeed = (isShiny ? 480 : 430) * (this.hordeRageActive ? 1.35 : 1);
        const step = Math.min(ldist, fetchSpeed * dt);
        comp.x += (ldx / ldist) * step;
        comp.y += (ldy / ldist) * step;
        const moveAng = Math.atan2(ldy, ldx);
        const angDiff = normalizeAngle(moveAng - comp.facingAngle);
        comp.facingAngle += angDiff * Math.min(1, 14 * dt);
        if (Math.abs(ldx) > 1) comp.facing = ldx >= 0 ? 1 : -1;

        // Subtle sparkling sprint trail while fetching loot
        if (Math.random() < dt * 16) {
          this.spawnParticle(
            comp.x,
            comp.y,
            (Math.random() - 0.5) * 28,
            (Math.random() - 0.5) * 28,
            2.4,
            pk.kind === 'chest' ? '#ffd966' : pk.kind === 'gear' || pk.kind === 'gem' ? pk.color : color,
            0.22
          );
        }

        // Pull non-beacon loot smoothly in the last bit & collect directly for hero!
        if (pk.kind !== 'chest' && pk.kind !== 'gear' && ldist < 62) {
          pk.x += (comp.x - pk.x) * Math.min(1, 16 * dt);
          pk.y += (comp.y - pk.y) * Math.min(1, 16 * dt);
        }
        if (ldist < 28) {
          const px = pk.x;
          const py = pk.y;
          const pColor =
            pk.kind === 'chest'
              ? '#ffd966'
              : pk.kind === 'berry'
                ? '#6ff29d'
                : pk.kind === 'gear' || pk.kind === 'gem' || pk.kind === 'crystal' || pk.kind === 'stone'
                  ? pk.color
                  : color;
          this.pickups.splice(lootTargetIdx, 1);
          this.collectPickup(pk);
          // Looting rare drops excites the pet: happy hop & instant 35% cooldown reduction!
          if (pk.kind === 'gear' || pk.kind === 'gem' || pk.kind === 'chest' || pk.kind === 'stone' || pk.kind === 'crystal') {
            comp.joyPulse = 1.0;
            comp.cooldownTimer *= 0.65;
          } else {
            comp.joyPulse = Math.max(comp.joyPulse, 0.45);
          }
          for (let s = 0; s < 6; s++) {
            const sa = (s / 6) * Math.PI * 2 + Math.random() * 0.4;
            this.spawnParticle(px, py, Math.cos(sa) * 75, Math.sin(sa) * 75, 3.0, pColor, 0.3);
          }
        }
      } else {
        // Smart combat posture: orbit-flank toward the nearest threat when fighting, trail behind hero when safe
        const nearestThreat = this.findNearestEnemy(this.px, this.py, def.range * 1.15);
        comp.orbitAngle += dt * (this.hordeRageActive ? 2.4 : nearestThreat ? 1.55 : 0.65);
        const flankSide = comp.slotIndex % 2 === 0 ? -1 : 1;
        let targetX = this.px + backX * 56 + -backY * flankSide * 44;
        let targetY = this.py + backY * 56 + backX * flankSide * 44;
        if (nearestThreat) {
          const threatAng = Math.atan2(nearestThreat.y - this.py, nearestThreat.x - this.px);
          const flankAng = threatAng + Math.sin(comp.orbitAngle) * 0.9 + flankSide * 0.45;
          const flankDist = this.hordeRageActive ? 88 : 74;
          targetX = this.px + Math.cos(flankAng) * flankDist;
          targetY = this.py + Math.sin(flankAng) * flankDist;
        }
        const dx = targetX - comp.x;
        const dy = targetY - comp.y;
        const dist = Math.hypot(dx, dy);
        const followRate = Math.min(1, (dist > 140 ? 9.8 : 6.6) * dt);
        comp.x += dx * followRate;
        comp.y += dy * followRate;

        const desiredAngle = nearestThreat
          ? Math.atan2(nearestThreat.y - comp.y, nearestThreat.x - comp.x)
          : dist > 10
            ? Math.atan2(dy, dx)
            : this.facingAngle;
        const angDiff = normalizeAngle(desiredAngle - comp.facingAngle);
        comp.facingAngle += angDiff * Math.min(1, 10.5 * dt);
        if (Math.abs(dx) > 1) comp.facing = dx >= 0 ? 1 : -1;
      }

      // Pets must also run around buildings, stone walls, fences, and boulders!
      const pCol = this.world3d.resolveWorldCollision(comp.x, comp.y, 12, this.colOut);
      comp.x = pCol.x;
      comp.y = pCol.y;

      // Fiery overdrive sparks when Horde Rage is active
      if (this.hordeRageActive && Math.random() < dt * 18) {
        const ra = Math.random() * Math.PI * 2;
        this.spawnParticle(
          comp.x + Math.cos(ra) * 14,
          comp.y + Math.sin(ra) * 14,
          Math.cos(ra) * 32,
          Math.sin(ra) * 32,
          3.2,
          Math.random() < 0.5 ? '#ff5722' : '#ffe066',
          0.26
        );
      }

      // Decay expressive animation pulses
      if (comp.attackPulse > 0) comp.attackPulse = Math.max(0, comp.attackPulse - dt * 3.4);
      if (comp.joyPulse > 0) comp.joyPulse = Math.max(0, comp.joyPulse - dt * 2.8);

      // Unique signature combat ability & visual effect per pet! (Every 3rd cast, or every 2nd at Lv.7+, = OVERCHARGE finale!)
      comp.cooldownTimer -= dt;
      if (comp.cooldownTimer <= 0) {
        const lvlRange = def.range * (1 + (comp.level - 1) * 0.04);
        const target = this.findNearestEnemy(comp.x, comp.y, lvlRange);
        if (target) {
          const rageSpeedMult = this.hordeRageActive ? 2.0 : 1.0;
          const lvlCdMult = Math.max(0.62, 1 - (comp.level - 1) * 0.04);
          const lvlDmgMult = 1 + (comp.level - 1) * 0.18;
          const overchargeEvery = comp.level >= 7 ? 2 : 3;
          comp.cooldownTimer = Math.max(
            this.hordeRageActive ? 0.2 : 0.4,
            (def.cooldown * lvlCdMult * (1 - cdr)) / rageSpeedMult
          );
          comp.castCount += 1;
          const isOvercharge = comp.castCount % overchargeEvery === 0;
          comp.attackPulse = isOvercharge ? 1.25 : 1.0;
          const dmg = def.damage * power * lvlDmgMult * (isShiny ? 1.35 : 1) * (isOvercharge ? 1.65 : 1);
          const ang = Math.atan2(target.y - comp.y, target.x - comp.x);
          comp.facing = Math.cos(ang) >= 0 ? 1 : -1;
          comp.facingAngle = ang;

          if (isOvercharge) {
            this.heroOverchargeTimer = Math.max(this.heroOverchargeTimer, 2.6);
            this.areas.push({ x: comp.x, y: comp.y, radius: 14, maxRadius: 96, life: 0.34, maxLife: 0.34, color, kind: 'ring' });
            for (const e of this.enemies) {
              if (Math.hypot(e.x - comp.x, e.y - comp.y) <= 96 + e.arch.radius) {
                this.damageEnemy(e, dmg * 0.45, def.element, 120, Math.atan2(e.y - comp.y, e.x - comp.x));
              }
            }
            this.floatingNumbers.push({
              x: comp.x,
              y: comp.y - 26,
              vx: 0,
              vy: -42,
              text: 'OVERCHARGE!',
              color: '#fff2a6',
              life: 0.85,
              maxLife: 0.85,
              scale: 0.92,
              kind: 'advantage',
              glow: color,
            });
          }

          const burstCount = isOvercharge ? 12 : 6;
          for (let s = 0; s < burstCount; s++) {
            const sa = isOvercharge ? (s / burstCount) * Math.PI * 2 : ang + (Math.random() - 0.5) * 1.1;
            const spd = (isOvercharge ? 85 : 48) + Math.random() * 72;
            this.spawnParticle(comp.x, comp.y, Math.cos(sa) * spd, Math.sin(sa) * spd, isOvercharge ? 4.0 : 3.2, color, 0.28 + Math.random() * 0.14);
          }

          switch (comp.id) {
            case 'capy_sage': {
              // Dual piercing emerald leaves + gentle HP mend
              for (const offset of [-0.14, 0.14]) {
                this.projectiles.push({
                  x: comp.x,
                  y: comp.y,
                  vx: Math.cos(ang + offset) * 410,
                  vy: Math.sin(ang + offset) * 410,
                  radius: 8,
                  damage: dmg * 0.8,
                  element: 'nature',
                  color,
                  pierce: 3,
                  life: 0.95,
                  maxLife: 0.95,
                  hitIds: new Set(),
                  kind: 'petal',
                  angle: ang + offset,
                  healHeroOnHit: offset < 0,
                });
              }
              const mend = isShiny ? 5 : 3;
              if (this.hp < this.maxHp) {
                this.hp = Math.min(this.maxHp, this.hp + mend);
                this.areas.push({ x: this.px, y: this.py, radius: 14, maxRadius: 56, life: 0.28, maxLife: 0.28, color: '#6ff29d', kind: 'ring' });
              }
              break;
            }
            case 'toucan_zephyr': {
              // 3-feather piercing gale fan volley
              for (const offset of [-0.22, 0, 0.22]) {
                this.projectiles.push({
                  x: comp.x,
                  y: comp.y,
                  vx: Math.cos(ang + offset) * 485,
                  vy: Math.sin(ang + offset) * 485,
                  radius: 7,
                  damage: dmg * 0.72,
                  element: 'wind',
                  color,
                  pierce: 3,
                  life: 0.85,
                  maxLife: 0.85,
                  hitIds: new Set(),
                  kind: 'wave',
                  angle: ang + offset,
                });
              }
              break;
            }
            case 'frog_ember': {
              // Explosive fireball applying Burn
              this.projectiles.push({
                x: comp.x,
                y: comp.y,
                vx: Math.cos(ang) * 395,
                vy: Math.sin(ang) * 395,
                radius: 9,
                damage: dmg * 1.15,
                element: 'fire',
                color,
                pierce: 1,
                life: 1.05,
                maxLife: 1.05,
                hitIds: new Set(),
                kind: 'orb',
                angle: ang,
                explodeRadius: 72,
                statusEffect: 'burn',
              });
              break;
            }
            case 'morpho_wisp': {
              // Homing arcane rune orb with splash burst
              this.projectiles.push({
                x: comp.x,
                y: comp.y,
                vx: Math.cos(ang) * 365,
                vy: Math.sin(ang) * 365,
                radius: 9,
                damage: dmg * 1.1,
                element: 'arcane',
                color,
                pierce: 2,
                life: 1.25,
                maxLife: 1.25,
                hitIds: new Set(),
                kind: 'orb',
                angle: ang,
                homing: true,
                explodeRadius: 56,
              });
              break;
            }
            case 'armadillo_stone': {
              // Heavy steel shockwave knocking nearby foes back
              this.areas.push({ x: comp.x, y: comp.y, radius: 18, maxRadius: 122, life: 0.36, maxLife: 0.36, color, kind: 'ring' });
              this.areas.push({ x: comp.x, y: comp.y, radius: 12, maxRadius: 78, life: 0.28, maxLife: 0.28, color: '#ffffff', kind: 'explosion' });
              for (const e of this.enemies) {
                if (Math.hypot(e.x - comp.x, e.y - comp.y) <= 122 + e.arch.radius) {
                  this.damageEnemy(e, dmg * 1.15, 'steel', 280, Math.atan2(e.y - comp.y, e.x - comp.x));
                }
              }
              break;
            }
            case 'axolotl_tide': {
              // Dual chilling bubbles + mist heal when hero HP < 85%
              for (const offset of [-0.16, 0.16]) {
                this.projectiles.push({
                  x: comp.x,
                  y: comp.y,
                  vx: Math.cos(ang + offset) * 370,
                  vy: Math.sin(ang + offset) * 370,
                  radius: 9,
                  damage: dmg * 0.78,
                  element: 'water',
                  color,
                  pierce: 2,
                  life: 1.05,
                  maxLife: 1.05,
                  hitIds: new Set(),
                  kind: 'orb',
                  angle: ang + offset,
                  statusEffect: 'chill',
                });
              }
              if (this.hp < this.maxHp * 0.85) {
                this.hp = Math.min(this.maxHp, this.hp + (isShiny ? 6 : 4));
                this.areas.push({ x: this.px, y: this.py, radius: 12, maxRadius: 62, life: 0.3, maxLife: 0.3, color: '#58c9f2', kind: 'ring' });
              }
              break;
            }
            case 'jaguar_volt':
            case 'spirit_nebula': {
              // Real volumetric 3D Chain Lightning bolt across 4 (Onca) or 5 (Yara) enemies!
              const maxJumps = comp.id === 'spirit_nebula' ? 5 : 4;
              const hitSet = new Set<number>();
              const pts: { x: number; y: number }[] = [{ x: comp.x, y: comp.y }];
              let currX = comp.x;
              let currY = comp.y;
              for (let j = 0; j < maxJumps; j++) {
                let best: EnemyEntity | null = null;
                let bestD = 210;
                for (const e of this.enemies) {
                  if (hitSet.has(e.id) || e.hp <= 0) continue;
                  const d = Math.hypot(e.x - currX, e.y - currY);
                  if (d < bestD) {
                    bestD = d;
                    best = e;
                  }
                }
                if (!best) break;
                hitSet.add(best.id);
                pts.push({ x: best.x, y: best.y });
                this.damageEnemy(best, dmg * (1 - j * 0.1), def.element, 75, Math.atan2(best.y - currY, best.x - currX), 'shock');
                currX = best.x;
                currY = best.y;
              }
              if (pts.length > 1) {
                this.areas.push({ x: comp.x, y: comp.y, radius: 0, maxRadius: 0, life: 0.28, maxLife: 0.28, color, kind: 'lightning', points: pts });
              }
              if (comp.id === 'spirit_nebula') {
                // Cosmic supernova burst at last struck enemy!
                this.areas.push({ x: currX, y: currY, radius: 14, maxRadius: 96, life: 0.36, maxLife: 0.36, color: '#f28ce0', kind: 'explosion' });
                for (const e of this.enemies) {
                  if (Math.hypot(e.x - currX, e.y - currY) <= 96 + e.arch.radius) {
                    this.damageEnemy(e, dmg * 0.55, 'arcane', 130, Math.atan2(e.y - currY, e.x - currX));
                  }
                }
              }
              break;
            }
            case 'owl_rune': {
              // Radiant sunbeam lance + blinding flare explosion
              this.projectiles.push({
                x: comp.x,
                y: comp.y,
                vx: Math.cos(ang) * 520,
                vy: Math.sin(ang) * 520,
                radius: 8,
                damage: dmg * 1.1,
                element: 'light',
                color,
                pierce: 2,
                life: 0.9,
                maxLife: 0.9,
                hitIds: new Set(),
                kind: 'lance',
                angle: ang,
              });
              this.areas.push({ x: target.x, y: target.y, radius: 10, maxRadius: 86, life: 0.32, maxLife: 0.32, color: '#ffe59c', kind: 'explosion' });
              for (const e of this.enemies) {
                if (Math.hypot(e.x - target.x, e.y - target.y) <= 86 + e.arch.radius) {
                  this.damageEnemy(e, dmg * 0.6, 'light', 110, Math.atan2(e.y - target.y, e.x - target.x));
                }
              }
              break;
            }
            case 'fox_frost': {
              // Triple crystalline ice lance fan with Chill
              for (const offset of [-0.18, 0, 0.18]) {
                this.projectiles.push({
                  x: comp.x,
                  y: comp.y,
                  vx: Math.cos(ang + offset) * 470,
                  vy: Math.sin(ang + offset) * 470,
                  radius: 7,
                  damage: dmg * 0.78,
                  element: 'ice',
                  color,
                  pierce: 2,
                  life: 0.95,
                  maxLife: 0.95,
                  hitIds: new Set(),
                  kind: 'lance',
                  angle: ang + offset,
                  statusEffect: 'chill',
                });
              }
              break;
            }
            case 'beetle_umbra': {
              // Homing shadow vortex orb exploding in void ring
              this.projectiles.push({
                x: comp.x,
                y: comp.y,
                vx: Math.cos(ang) * 350,
                vy: Math.sin(ang) * 350,
                radius: 10,
                damage: dmg * 1.15,
                element: 'shadow',
                color,
                pierce: 1,
                life: 1.3,
                maxLife: 1.3,
                hitIds: new Set(),
                kind: 'orb',
                angle: ang,
                homing: true,
                explodeRadius: 82,
              });
              break;
            }
            case 'moth_solar': {
              // Golden dawn nova blasting foes & restoring hero HP
              this.areas.push({ x: comp.x, y: comp.y, radius: 14, maxRadius: 132, life: 0.38, maxLife: 0.38, color: '#ffe59c', kind: 'ring' });
              this.areas.push({ x: comp.x, y: comp.y, radius: 10, maxRadius: 82, life: 0.3, maxLife: 0.3, color, kind: 'explosion' });
              for (const e of this.enemies) {
                if (Math.hypot(e.x - comp.x, e.y - comp.y) <= 132 + e.arch.radius) {
                  this.damageEnemy(e, dmg, 'light', 150, Math.atan2(e.y - comp.y, e.x - comp.x));
                }
              }
              const heal = isShiny ? 8 : 5;
              if (this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + heal);
              break;
            }
            case 'tapir_moss': {
              // Seismic root quake explosion shattering enemy packs around target
              this.areas.push({ x: target.x, y: target.y, radius: 16, maxRadius: 118, life: 0.38, maxLife: 0.38, color: '#c4945c', kind: 'ring' });
              this.areas.push({ x: target.x, y: target.y, radius: 12, maxRadius: 92, life: 0.34, maxLife: 0.34, color, kind: 'explosion' });
              for (const e of this.enemies) {
                if (Math.hypot(e.x - target.x, e.y - target.y) <= 118 + e.arch.radius) {
                  this.damageEnemy(e, dmg * 1.15, 'earth', 220, Math.atan2(e.y - target.y, e.x - target.x));
                }
              }
              break;
            }
            case 'macaw_flare': {
              // Rapid triple blazing feather arc applying Burn
              for (const offset of [-0.2, 0, 0.2]) {
                this.projectiles.push({
                  x: comp.x,
                  y: comp.y,
                  vx: Math.cos(ang + offset) * 490,
                  vy: Math.sin(ang + offset) * 490,
                  radius: 8,
                  damage: dmg * 0.72,
                  element: 'fire',
                  color,
                  pierce: 2,
                  life: 0.9,
                  maxLife: 0.9,
                  hitIds: new Set(),
                  kind: 'petal',
                  angle: ang + offset,
                  statusEffect: 'burn',
                });
              }
              break;
            }
            case 'sloth_spore': {
              // Venomous miasma cloud blast applying heavy Poison DoT
              this.areas.push({ x: target.x, y: target.y, radius: 16, maxRadius: 114, life: 0.42, maxLife: 0.42, color: '#a2d94c', kind: 'ring' });
              this.areas.push({ x: target.x, y: target.y, radius: 10, maxRadius: 76, life: 0.32, maxLife: 0.32, color, kind: 'explosion' });
              for (const e of this.enemies) {
                if (Math.hypot(e.x - target.x, e.y - target.y) <= 114 + e.arch.radius) {
                  this.damageEnemy(e, dmg, 'poison', 80, Math.atan2(e.y - target.y, e.x - target.x), 'poison');
                }
              }
              break;
            }
            default: {
              this.projectiles.push({
                x: comp.x,
                y: comp.y,
                vx: Math.cos(ang) * 430,
                vy: Math.sin(ang) * 430,
                radius: 7,
                damage: dmg,
                element: def.element,
                color,
                pierce: 1,
                life: 1.0,
                maxLife: 1.0,
                hitIds: new Set(),
                kind: 'bolt',
                angle: ang,
              });
              break;
            }
          }
        } else {
          comp.cooldownTimer = 0.2;
        }
      }
    }
  }

  private updateMoves(dt: number) {
    const cdr = this.computeCdr();
    const power = this.computePower();

    for (const m of this.moves) {
      const def = getMoveById(m.id);
      const lvl = m.level;
      const dmg = def.baseDamage * (1 + (lvl - 1) * 0.26) * (m.evolved ? 1.55 : 1) * power;

      m.cooldownTimer -= dt;
      if (m.cooldownTimer > 0) continue;

      const cd = Math.max(0.24, def.baseCooldown * (1 - (lvl - 1) * 0.06) * (1 - cdr) * (m.evolved ? 0.78 : 1));
      m.cooldownTimer = cd;

      const aim = this.getAimAngle();
      const color = ELEMENT_META[def.element].color;

      switch (def.pattern) {
        case 'projectile': {
          const wSide = this.hero.weaponType === 'bow' ? 'left' : this.hero.weaponType === 'blade' ? (this.heroAttackToggle ? 'left' : 'right') : 'right';
          const sp = this.getWeaponSpawn(aim, wSide);
          const count = def.baseCount + Math.floor((lvl + 1) / 2) + (m.evolved ? 1 : 0);
          for (let i = 0; i < count; i++) {
            const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.14;
            const ang = aim + spread;
            this.projectiles.push({
              x: sp.x,
              y: sp.y,
              vx: Math.cos(ang) * def.baseSpeed,
              vy: Math.sin(ang) * def.baseSpeed,
              radius: m.evolved ? 12 : 8,
              damage: dmg,
              element: def.element,
              color: m.evolved ? '#ffd86b' : color,
              pierce: m.evolved ? 3 : 1,
              life: 1.25,
              maxLife: 1.25,
              hitIds: new Set(),
              kind: 'orb',
              angle: ang,
              homing: true,
              explodeRadius: m.evolved ? 86 : 42,
              statusEffect: def.statusEffect,
              heightOffset: sp.height,
              classStyle: this.hero.weaponType,
            });
          }
          this.triggerHeroAttack(m.evolved ? '#ffd86b' : color, aim, wSide);
          this.audio.playCast('fire');
          break;
        }
        case 'fan': {
          const wSide = this.hero.weaponType === 'bow' ? 'left' : 'right';
          const sp = this.getWeaponSpawn(aim, wSide);
          const count = def.baseCount + lvl - 1 + (m.evolved ? 3 : 0);
          const totalSpread = Math.min(1.3, 0.18 * count);
          for (let i = 0; i < count; i++) {
            const ang = aim - totalSpread / 2 + (count === 1 ? 0 : (totalSpread * i) / (count - 1));
            this.projectiles.push({
              x: sp.x,
              y: sp.y,
              vx: Math.cos(ang) * def.baseSpeed,
              vy: Math.sin(ang) * def.baseSpeed,
              radius: m.evolved ? 9 : 6,
              damage: dmg,
              element: def.element,
              color,
              pierce: 2 + Math.floor(lvl / 2) + (m.evolved ? 2 : 0),
              life: 1.1,
              maxLife: 1.1,
              hitIds: new Set(),
              kind: 'arrow',
              angle: ang,
              heightOffset: sp.height,
              classStyle: this.hero.weaponType,
            });
          }
          this.triggerHeroAttack(color, aim, wSide);
          this.audio.playCast('wind');
          break;
        }
        case 'wave': {
          const sp = this.getWeaponSpawn(aim, this.hero.weaponType === 'bow' ? 'left' : 'right');
          const waves = m.evolved ? 2 : 1;
          for (let w = 0; w < waves; w++) {
            const ang = aim + w * Math.PI;
            const wsp = w === 0 ? sp : { x: this.px + Math.cos(ang) * 26, y: this.py + Math.sin(ang) * 26, height: sp.height };
            this.projectiles.push({
              x: wsp.x,
              y: wsp.y,
              vx: Math.cos(ang) * def.baseSpeed,
              vy: Math.sin(ang) * def.baseSpeed,
              radius: m.evolved ? 52 : 36 + lvl * 3,
              damage: dmg,
              element: def.element,
              color,
              pierce: 99,
              life: 0.72,
              maxLife: 0.72,
              hitIds: new Set(),
              kind: 'wave',
              angle: ang,
              statusEffect: 'chill',
              heightOffset: sp.height,
              classStyle: this.hero.weaponType,
            });
          }
          this.triggerHeroAttack(color, aim);
          this.audio.playCast('magic');
          break;
        }
        case 'slash': {
          const wSide = this.hero.weaponType === 'blade' ? (this.heroAttackToggle ? 'left' : 'right') : 'right';
          const sp = this.getWeaponSpawn(aim, wSide);
          const sides = m.evolved ? 2 : 1;
          const slashRadius = def.baseRange + lvl * 12 + (m.evolved ? 32 : 0);
          for (let s = 0; s < sides; s++) {
            const ang = aim + s * Math.PI;
            this.areas.push({
              x: s === 0 ? sp.x : this.px,
              y: s === 0 ? sp.y : this.py,
              radius: slashRadius,
              maxRadius: slashRadius,
              life: 0.24,
              maxLife: 0.24,
              color: m.evolved ? '#fff18c' : color,
              kind: 'slash',
              angle: ang,
            });
            for (const e of this.enemies) {
              const dist = Math.hypot(e.x - this.px, e.y - this.py);
              if (dist <= slashRadius + e.arch.radius) {
                const ea = Math.atan2(e.y - this.py, e.x - this.px);
                const diff = Math.abs(normalizeAngle(ea - ang));
                if (diff <= (m.evolved ? 1.55 : 1.15)) {
                  this.damageEnemy(e, dmg, def.element, 210, ea, 'shock');
                }
              }
            }
          }
          this.triggerHeroAttack(m.evolved ? '#fff18c' : color, aim, wSide);
          this.audio.playCast('thunder');
          break;
        }
        case 'chain': {
          const wSide = this.hero.weaponType === 'blade' ? (this.heroAttackToggle ? 'left' : 'right') : 'right';
          const sp = this.getWeaponSpawn(aim, wSide);
          const bounces = def.baseCount + lvl + (m.evolved ? 4 : 0);
          const hit = new Set<number>();
          let curX = this.px;
          let curY = this.py;
          const pts: { x: number; y: number }[] = [{ x: sp.x, y: sp.y }];
          for (let b = 0; b < bounces; b++) {
            const target = this.findNearestEnemy(curX, curY, b === 0 ? def.baseRange : 220, hit);
            if (!target) break;
            hit.add(target.id);
            pts.push({ x: target.x, y: target.y });
            this.damageEnemy(target, dmg * (1 - b * 0.05), def.element, 65, Math.atan2(target.y - curY, target.x - curX), 'shock');
            curX = target.x;
            curY = target.y;
          }
          if (pts.length > 1) {
            this.areas.push({
              x: sp.x,
              y: sp.y,
              radius: 0,
              maxRadius: 0,
              life: 0.28,
              maxLife: 0.28,
              color: m.evolved ? '#fff18c' : color,
              kind: 'lightning',
              points: pts,
            });
            this.triggerHeroAttack(m.evolved ? '#fff18c' : color, aim, wSide);
            this.audio.playCast('thunder');
          }
          break;
        }
        case 'meteor': {
          const count = def.baseCount + Math.floor(lvl / 2) + (m.evolved ? 2 : 0);
          for (let i = 0; i < count; i++) {
            const target = this.enemies[Math.floor(Math.random() * this.enemies.length)];
            const tx = target ? target.x + (Math.random() - 0.5) * 60 : this.px + (Math.random() - 0.5) * 260;
            const ty = target ? target.y + (Math.random() - 0.5) * 60 : this.py + (Math.random() - 0.5) * 200;
            this.areas.push({
              x: tx,
              y: ty,
              radius: m.evolved ? 128 : 88 + lvl * 6,
              maxRadius: m.evolved ? 128 : 88 + lvl * 6,
              life: 0.62,
              maxLife: 0.62,
              color: m.evolved ? '#ff9ee8' : color,
              kind: 'meteor_telegraph',
              damage: dmg,
              element: def.element,
            });
          }
          this.triggerHeroAttack(m.evolved ? '#ff9ee8' : color, aim);
          break;
        }
        case 'nova': {
          const radius = def.baseRange + lvl * 18 + (m.evolved ? 52 : 0);
          const isEarth = def.element === 'earth';
          this.areas.push({
            x: this.px,
            y: this.py,
            radius: 20,
            maxRadius: radius,
            life: 0.48,
            maxLife: 0.48,
            color: m.evolved ? (isEarth ? '#ffd966' : '#c2ff5e') : color,
            kind: 'ring',
          });
          for (const e of this.enemies) {
            if (Math.hypot(e.x - this.px, e.y - this.py) <= radius + e.arch.radius) {
              this.damageEnemy(
                e,
                dmg,
                def.element,
                isEarth ? (m.evolved ? 310 : 240) : 150,
                Math.atan2(e.y - this.py, e.x - this.px),
                def.statusEffect
              );
            }
          }
          this.triggerHeroAttack(m.evolved ? (isEarth ? '#ffd966' : '#c2ff5e') : color, aim);
          this.audio.playCast('magic');
          break;
        }
        case 'blossom': {
          const sp = this.getWeaponSpawn(aim, 'right');
          const count = def.baseCount + Math.floor(lvl / 2) + (m.evolved ? 2 : 0);
          for (let i = 0; i < count; i++) {
            const ang = (i * Math.PI * 2) / count + this.elapsedTime;
            this.projectiles.push({
              x: sp.x,
              y: sp.y,
              vx: Math.cos(ang) * def.baseSpeed,
              vy: Math.sin(ang) * def.baseSpeed,
              radius: m.evolved ? 11 : 8,
              damage: dmg,
              element: def.element,
              color: '#ffe89c',
              pierce: m.evolved ? 3 : 1,
              life: 1.5,
              maxLife: 1.5,
              hitIds: new Set(),
              kind: 'petal',
              angle: ang,
              homing: true,
              healHeroOnHit: true,
              heightOffset: sp.height,
              classStyle: this.hero.weaponType,
            });
          }
          if (m.evolved) {
            this.hp = Math.min(this.maxHp, this.hp + 2);
          }
          this.triggerHeroAttack('#ffe89c', aim, 'right');
          this.audio.playCast('magic');
          break;
        }
        case 'lash': {
          const wSide = this.hero.weaponType === 'bow' ? 'left' : 'right';
          const sp = this.getWeaponSpawn(aim, wSide);
          const count = def.baseCount + Math.floor(lvl / 2) + (m.evolved ? 2 : 0);
          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 0.16;
            const ang = aim + spread;
            this.projectiles.push({
              x: sp.x,
              y: sp.y,
              vx: Math.cos(ang) * def.baseSpeed,
              vy: Math.sin(ang) * def.baseSpeed,
              radius: m.evolved ? 10 : 7,
              damage: dmg,
              element: def.element,
              color: '#8ee8ff',
              pierce: 4 + (m.evolved ? 3 : 0),
              life: 1.05,
              maxLife: 1.05,
              hitIds: new Set(),
              kind: 'lance',
              angle: ang,
              statusEffect: 'chill',
              heightOffset: sp.height,
              classStyle: this.hero.weaponType,
            });
          }
          this.triggerHeroAttack('#8ee8ff', aim, wSide);
          this.audio.playCast('wind');
          break;
        }
      }
    }
  }

  private getWeaponSpawn(ang: number, side: 'right' | 'left' = 'right'): { x: number; y: number; height: number } {
    const wt = this.hero.weaponType;
    // Lateral offset perpendicular to aim (positive right-side of character when looking down aim)
    const latSign = side === 'left' ? -1 : 1;
    const fwd = wt === 'bow' ? 38 : wt === 'staff' ? 30 : wt === 'lotus' ? 28 : 32;
    const lat = wt === 'bow' ? 8 * latSign : 14 * latSign;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const height = wt === 'staff' ? 2.15 : wt === 'lotus' ? 1.88 : wt === 'bow' ? 1.24 : 1.18;
    return {
      x: this.px + cosA * fwd - sinA * lat,
      y: this.py + sinA * fwd + cosA * lat,
      height,
    };
  }

  private triggerHeroAttack(color: string, ang: number, preferredSide?: 'left' | 'right') {
    const isDuelist = this.hero.weaponType === 'blade';
    const side = preferredSide ?? (isDuelist ? (this.heroAttackToggle ? 'left' : 'right') : this.hero.weaponType === 'bow' ? 'left' : 'right');
    if (isDuelist) this.heroAttackToggle = !this.heroAttackToggle;
    this.heroAttackHand = side;
    this.heroAttackColor = color;
    this.heroAttackDuration = isDuelist ? 0.22 : this.hero.weaponType === 'bow' ? 0.2 : 0.3;
    this.heroAttackTimer = this.heroAttackDuration;
    const sp = this.getWeaponSpawn(ang, side);
    for (let i = 0; i < 6; i++) {
      const a = ang + (Math.random() - 0.5) * 0.9;
      const spd = 70 + Math.random() * 140;
      this.particles.push({
        x: sp.x,
        y: sp.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 3,
        color,
        life: 0.2 + Math.random() * 0.14,
        maxLife: 0.34,
        drag: 0.9,
      });
    }
  }

  private getCurrentWave(): number {
    return Math.floor(this.elapsedTime / 35) + 1;
  }

  private pickEnemyArchetype(wave: number): string {
    const pool = ['moss_slime', 'thorn_sprite', 'blood_bat', 'ember_beetle'];
    if (wave >= 2) pool.push('hollow_wisp', 'cult_mage', 'venom_spider');
    if (wave >= 3) pool.push('cap_shroom', 'bone_knight', 'night_shade');
    if (wave >= 4) pool.push('fallen_valkyrie', 'eye_horror');
    if (wave >= 5) pool.push('bone_drake', 'moss_golem');
    // Slight preference for newly introduced higher-tier foes without hiding earlier ones
    if (pool.length > 4 && Math.random() < 0.45) {
      const recent = pool.slice(Math.max(0, pool.length - 5));
      return recent[Math.floor(Math.random() * recent.length)];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private getDifficultyProfile() {
    switch (this.difficulty) {
      case 'medium':
        return { spawnRate: 1.12, hp: 1.25, damage: 1.15, speed: 1.05, loot: 1.15, berries: true, bonusStone: 0 };
      case 'hard':
        return { spawnRate: 1.28, hp: 1.55, damage: 1.35, speed: 1.12, loot: 1.35, berries: true, bonusStone: 1 };
      case 'hell':
        return { spawnRate: 1.5, hp: 2.0, damage: 1.65, speed: 1.22, loot: 1.75, berries: false, bonusStone: 2 };
      default:
        return { spawnRate: 1.0, hp: 1.0, damage: 1.0, speed: 1.0, loot: 1.0, berries: true, bonusStone: 0 };
    }
  }

  private updateDirector(dt: number) {
    const wave = this.getCurrentWave();
    const diffMult = this.getDifficultyProfile().spawnRate;

    // Boss milestones at 2:00 and 4:00
    if (this.elapsedTime >= 120 && !this.bossMilestonesSpawned.has(1)) {
      this.bossMilestonesSpawned.add(1);
      this.spawnBoss(false);
    }
    if (this.elapsedTime >= 240 && !this.bossMilestonesSpawned.has(2)) {
      this.bossMilestonesSpawned.add(2);
      this.spawnBoss(false);
    }

    // Periodic elite champion + escort squad
    this.eliteTimer -= dt;
    if (this.eliteTimer <= 0) {
      this.eliteTimer = Math.max(10, 20 - wave * 1.1);
      const a = Math.random() * Math.PI * 2;
      const dist = Math.max(this.viewW, this.viewH) * 0.56 + 60;
      const ex = this.px + Math.cos(a) * dist;
      const ey = this.py + Math.sin(a) * dist;
      const archId = this.pickEnemyArchetype(Math.max(2, wave));
      this.spawnEnemyAt(archId, ex, ey, true);
      const escortCount = 5 + Math.min(4, Math.floor(wave / 2));
      for (let i = 0; i < escortCount; i++) {
        const ea = (i / escortCount) * Math.PI * 2;
        this.spawnEnemyAt(archId, ex + Math.cos(ea) * 68, ey + Math.sin(ea) * 68, false);
      }
    }

    // Bigger Horde Swarm packing & dual-flank pincer spawns
    const maxEnemies = Math.min(320, 80 + wave * 34);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < maxEnemies) {
      const interval = Math.max(0.22, (0.92 - wave * 0.068) / diffMult);
      this.spawnTimer = interval;
      const packSize = Math.min(22, 6 + Math.floor(wave * 2.1));
      const baseAngle = Math.random() * Math.PI * 2;
      const dist = Math.max(this.viewW, this.viewH) * 0.54 + 55;
      const archId = this.pickEnemyArchetype(wave);

      for (let i = 0; i < packSize; i++) {
        if (this.enemies.length >= maxEnemies) break;
        const a = baseAngle + (i - packSize / 2) * 0.11;
        this.spawnEnemyAt(
          archId,
          this.px + Math.cos(a) * (dist + Math.random() * 90),
          this.py + Math.sin(a) * (dist + Math.random() * 90),
          false
        );
      }

      // Starting Wave 2, spawn a second flanking pincer pack simultaneously!
      if (wave >= 2 && this.enemies.length < maxEnemies) {
        const flankAngle = baseAngle + Math.PI * (0.65 + Math.random() * 0.7);
        const flankSize = Math.max(4, Math.floor(packSize * 0.58));
        const flankArch = this.pickEnemyArchetype(wave);
        for (let i = 0; i < flankSize; i++) {
          if (this.enemies.length >= maxEnemies) break;
          const a = flankAngle + (i - flankSize / 2) * 0.13;
          this.spawnEnemyAt(
            flankArch,
            this.px + Math.cos(a) * (dist + 20 + Math.random() * 85),
            this.py + Math.sin(a) * (dist + 20 + Math.random() * 85),
            false
          );
        }
      }
    }

    // Periodic Horde Surge ring wave!
    this.hordeSurgeTimer -= dt;
    if (this.hordeSurgeTimer <= 0 && this.enemies.length < maxEnemies) {
      this.hordeSurgeTimer = Math.max(20, 30 - wave * 1.0);
      const surgeCount = Math.min(36, 14 + wave * 2);
      const dist = Math.max(this.viewW, this.viewH) * 0.55 + 70;
      const surgeArch = this.pickEnemyArchetype(wave);
      for (let i = 0; i < surgeCount; i++) {
        if (this.enemies.length >= maxEnemies) break;
        const a = (i / surgeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.1;
        this.spawnEnemyAt(
          i % 3 === 0 ? this.pickEnemyArchetype(wave) : surgeArch,
          this.px + Math.cos(a) * (dist + Math.random() * 60),
          this.py + Math.sin(a) * (dist + Math.random() * 60),
          false
        );
      }
      this.showToast(`Horde Surge! ${surgeCount} enemies closing in`);
    }
  }

  private spawnEnemyAt(archId: string, x: number, y: number, isElite: boolean) {
    const arch = ENEMY_ARCHETYPES[archId] ?? ENEMY_ARCHETYPES.moss_slime;
    const wave = this.getCurrentWave();
    const dp = this.getDifficultyProfile();
    const biomeScale = 1 + (this.biome.recommendedLevel - 1) * 0.24;
    const waveScale = 1 + (wave - 1) * 0.22;
    const eliteMult = isElite ? 4.2 : 1;

    const wkHp = this.weeklyChallenge?.enemyHpMult ?? 1;
    const wkSpd = this.weeklyChallenge?.enemySpeedMult ?? 1;
    const maxHp = Math.round(arch.hp * biomeScale * waveScale * dp.hp * eliteMult * wkHp);
    const spCol = this.world3d.resolveWorldCollision(x, y, Math.min(24, arch.radius * 0.72), this.colOut);
    const commanderName = isElite ? `Commander ${arch.name}` : arch.name;
    this.enemies.push({
      id: this.nextEnemyId++,
      archetypeId: arch.id,
      arch: isElite
        ? { ...arch, name: commanderName, radius: arch.radius * 1.28, xpValue: arch.xpValue * 3, goldValue: arch.goldValue * 3 }
        : arch,
      x: spCol.x,
      y: spCol.y,
      vx: 0,
      vy: 0,
      hp: maxHp,
      maxHp,
      damage: Math.round(arch.damage * biomeScale * (1 + (wave - 1) * 0.1) * dp.damage * (isElite ? 1.35 : 1)),
      speed: arch.speed * (1 + Math.min(0.4, (wave - 1) * 0.04)) * dp.speed * wkSpd,
      seed: Math.random() * 100,
      hitFlash: 0,
      burn: 0,
      burnTick: 0,
      chill: 0,
      poison: 0,
      poisonTick: 0,
      shock: 0,
      isElite,
      isBoss: false,
      eliteAttackTimer: isElite ? 4.2 : undefined,
      bossPhase: isElite ? 1 : undefined,
      touchCooldown: 0,
    });

    if (isElite) {
      this.triggerWarning({
        kind: 'elite',
        title: 'ELITE COMMANDER',
        subtitle: `${commanderName} enters ${this.biome.name}`,
        element: arch.element,
      }, 3.1);
      this.shake(0.16, 3.6);
    }
  }

  private spawnBoss(isFinal: boolean) {
    const a = Math.random() * Math.PI * 2;
    const dist = Math.max(this.viewW, this.viewH) * 0.5 + 80;
    const wave = this.getCurrentWave();
    const dp = this.getDifficultyProfile();
    const biomeScale = 1 + (this.biome.recommendedLevel - 1) * 0.3;
    const wkHp = this.weeklyChallenge?.enemyHpMult ?? 1;
    const wkSpd = this.weeklyChallenge?.enemySpeedMult ?? 1;
    const maxHp = Math.round((isFinal ? 2600 : 1200) * biomeScale * (1 + wave * 0.14) * dp.hp * wkHp);

    const bossArch: EnemyArchetype = {
      id: (isFinal ? 'boss_' : 'rift_') + this.biome.id,
      name: isFinal ? this.biome.bossName : RIFT_GUARDIAN_NAMES[this.biome.id],
      element: this.biome.bossElement,
      shape: 'boss',
      color: isFinal ? ELEMENT_META[this.biome.bossElement].color : '#52348f',
      accent: isFinal ? '#ffe078' : '#c084fc',
      hp: maxHp,
      speed: (isFinal ? 88 : 80) * dp.speed * wkSpd,
      damage: Math.round(28 * biomeScale * dp.damage),
      radius: isFinal ? 48 : 40,
      xpValue: isFinal ? 240 : 140,
      goldValue: isFinal ? 180 : 90,
      scoreValue: 500,
    };

    const bossSpawn = this.world3d.resolveWorldCollision(this.px + Math.cos(a) * dist, this.py + Math.sin(a) * dist, 28, this.colOut);
    this.enemies.push({
      id: this.nextEnemyId++,
      archetypeId: bossArch.id,
      arch: bossArch,
      x: bossSpawn.x,
      y: bossSpawn.y,
      vx: 0,
      vy: 0,
      hp: maxHp,
      maxHp,
      damage: bossArch.damage,
      speed: bossArch.speed,
      seed: 0,
      hitFlash: 0,
      burn: 0,
      burnTick: 0,
      chill: 0,
      poison: 0,
      poisonTick: 0,
      shock: 0,
      isElite: true,
      isBoss: true,
      isFinalBoss: isFinal,
      bossElement: this.biome.bossElement,
      bossAttackTimer: 3.2,
      bossPhase: 1,
      touchCooldown: 0,
    });

    this.audio.playBossHorn();
    this.shake(0.42, 9);
    this.triggerWarning(
      {
        kind: isFinal ? 'final_boss' : 'boss',
        title: isFinal ? 'SOVEREIGN AWAKENS' : 'RIFT GUARDIAN EMERGES',
        subtitle: `${bossArch.name} · ${this.biome.name}`,
        element: this.biome.bossElement,
        phase: 1,
      },
      4.0
    );
  }

  private updateEnemies(dt: number) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.touchCooldown > 0) e.touchCooldown = Math.max(0, e.touchCooldown - dt);

      // Status DoTs
      if (e.burn > 0) {
        e.burn -= dt;
        e.burnTick -= dt;
        if (e.burnTick <= 0) {
          e.burnTick = 0.45;
          this.damageEnemy(e, Math.max(6, e.maxHp * 0.03), 'fire', 0, 0, undefined, true);
          if (e.hp <= 0) continue;
        }
      }
      if (e.poison > 0) {
        e.poison -= dt;
        e.poisonTick -= dt;
        if (e.poisonTick <= 0) {
          e.poisonTick = 0.55;
          this.damageEnemy(e, Math.max(5, e.maxHp * 0.025), 'poison', 0, 0, undefined, true);
          if (e.hp <= 0) continue;
        }
      }
      if (e.chill > 0) e.chill -= dt;
      if (e.shock > 0) e.shock -= dt;

      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      const speedMult = e.chill > 0 ? 0.54 : e.shock > 0 ? 0.72 : 1;
      const desiredVx = (dx / dist) * e.speed * speedMult;
      const desiredVy = (dy / dist) * e.speed * speedMult;

      e.vx += (desiredVx - e.vx) * Math.min(1, 5.5 * dt);
      e.vy += (desiredVy - e.vy) * Math.min(1, 5.5 * dt);

      // Soft separation against neighbors (sample stride for speed)
      if (!e.isBoss && i % 2 === 0) {
        for (let j = Math.max(0, i - 10); j < Math.min(this.enemies.length, i + 10); j++) {
          if (i === j) continue;
          const o = this.enemies[j];
          const sx = e.x - o.x;
          const sy = e.y - o.y;
          const sd = Math.hypot(sx, sy);
          const minD = e.arch.radius + o.arch.radius - 2;
          if (sd > 0.1 && sd < minD) {
            const push = (minD - sd) * 2.2 * dt;
            e.x += (sx / sd) * push;
            e.y += (sy / sd) * push;
          }
        }
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;

      // Solid obstacle collision for all enemies & bosses (with natural corner sliding!)
      const eCol = this.world3d.resolveWorldCollision(e.x, e.y, Math.min(28, e.arch.radius * 0.72), this.colOut);
      if (eCol.hit) {
        e.x = eCol.x;
        e.y = eCol.y;
        // Slide tangentially around wide buildings, stone walls & fences toward the hero
        const tx = -eCol.nz;
        const tz = eCol.nx;
        const sideDot = tx * dx + tz * dy >= 0 ? 1 : -1;
        const slideSpd = e.speed * speedMult * 0.65;
        e.x += tx * sideDot * slideSpd * dt;
        e.y += tz * sideDot * slideSpd * dt;
        const reCol = this.world3d.resolveWorldCollision(e.x, e.y, Math.min(28, e.arch.radius * 0.72), this.colOut);
        e.x = reCol.x;
        e.y = reCol.y;
      }

      // Teleport far-off regular enemies back around the clearing so action stays intense
      if (!e.isBoss && dist > 1050) {
        const a = Math.random() * Math.PI * 2;
        const tp = this.world3d.resolveWorldCollision(this.px + Math.cos(a) * 620, this.py + Math.sin(a) * 480, 18, this.colOut);
        e.x = tp.x;
        e.y = tp.y;
      }

      // Track Boss / Elite Commander phases & fire dramatic phase transition alerts
      if (e.isBoss || e.isElite) {
        const hpRatio = e.hp / Math.max(1, e.maxHp);
        const computedPhase = hpRatio <= 0.33 ? 3 : hpRatio <= 0.66 ? 2 : 1;
        const prevPhase = e.bossPhase ?? 1;
        if (computedPhase > prevPhase) {
          e.bossPhase = computedPhase;
          if (e.isBoss) {
            this.audio.playBossHorn();
            this.shake(0.32, computedPhase === 3 ? 8.5 : 6.0);
            this.triggerWarning(
              {
                kind: 'phase',
                title: computedPhase === 3 ? 'PHASE III · CATACLYSM' : 'PHASE II · ENRAGED',
                subtitle: `${e.arch.name} unleashes its true fury`,
                element: e.bossElement ?? e.arch.element,
                phase: computedPhase,
              },
              3.0
            );
            this.areas.push({
              x: e.x,
              y: e.y,
              radius: 135,
              maxRadius: 135,
              life: 0.72,
              maxLife: 0.72,
              color: computedPhase === 3 ? '#ff3d4d' : '#ff9d3b',
              kind: 'ring',
              damage: 0,
              isEnemy: false,
            });
          }
        }
      }

      // Boss telegraphed radial shock attack (accelerates across Phase II & III, double slam at Phase II+)
      if (e.isBoss && e.bossAttackTimer !== undefined) {
        const phase = e.bossPhase ?? 1;
        e.bossAttackTimer -= dt;
        if (e.bossAttackTimer <= 0) {
          e.bossAttackTimer = phase === 3 ? 2.4 : phase === 2 ? 2.95 : 3.6;
          this.areas.push({
            x: this.px + (Math.random() - 0.5) * 55,
            y: this.py + (Math.random() - 0.5) * 55,
            radius: phase === 3 ? 126 : 108,
            maxRadius: phase === 3 ? 126 : 108,
            life: phase === 3 ? 0.85 : 0.98,
            maxLife: phase === 3 ? 0.85 : 0.98,
            color: phase === 3 ? '#ff2a4b' : '#ff6d4d',
            kind: 'boss_telegraph',
            damage: e.damage * (phase === 3 ? 1.4 : 1.25),
            isEnemy: true,
          });
          if (phase >= 2) {
            // Secondary pulsing slam ring around the boss itself for clearer melee dodging
            this.areas.push({
              x: e.x,
              y: e.y,
              radius: phase === 3 ? 148 : 122,
              maxRadius: phase === 3 ? 148 : 122,
              life: phase === 3 ? 0.92 : 1.05,
              maxLife: phase === 3 ? 0.92 : 1.05,
              color: '#ff9d3b',
              kind: 'boss_telegraph',
              damage: e.damage * 1.1,
              isEnemy: true,
            });
          }
        }
      }

      // Elite Commander telegraphed ground shock slam when closing in on the hero
      if (e.isElite && !e.isBoss && e.eliteAttackTimer !== undefined) {
        e.eliteAttackTimer -= dt;
        if (e.eliteAttackTimer <= 0 && dist < 320) {
          e.eliteAttackTimer = 5.4;
          this.areas.push({
            x: this.px + (Math.random() - 0.5) * 32,
            y: this.py + (Math.random() - 0.5) * 32,
            radius: 82,
            maxRadius: 82,
            life: 1.05,
            maxLife: 1.05,
            color: '#ffb84d',
            kind: 'boss_telegraph',
            damage: e.damage * 1.15,
            isEnemy: true,
          });
        }
      }

      // Hero contact damage
      if (dist < e.arch.radius + 15 && this.invulnTimer <= 0 && e.touchCooldown <= 0) {
        e.touchCooldown = 0.65;
        this.damagePlayer(e.damage);
      }
    }
  }

  private damagePlayer(rawAmount: number) {
    if (this.invulnTimer > 0 || this.mode !== 'PLAYING') return;
    const armor = this.computeArmor();
    const mitigated = Math.max(2, Math.round(rawAmount * (100 / (100 + armor * 2.2))));
    this.hp = Math.max(0, this.hp - mitigated);
    this.hurtFlash = 0.25;
    this.invulnTimer = 0.45;
    this.audio.playPlayerHurt();
    this.shake(0.22, 7);

    if (this.save.settings.showDamageNumbers) {
      this.pushFloating({
        x: this.px + (Math.random() - 0.5) * 14,
        y: this.py - 28,
        vx: (Math.random() - 0.5) * 28,
        vy: -24,
        text: `-${mitigated}`,
        color: '#ff7066',
        life: 0.85,
        maxLife: 0.85,
        scale: 1.18,
        kind: 'hurt',
        glow: 'rgba(255, 72, 64, 0.55)',
      });
    }

    if (this.hp <= 0) {
      this.finishRun(false);
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    baseDamage: number,
    element: ElementType,
    knockback: number,
    angle: number,
    status?: 'burn' | 'chill' | 'poison' | 'shock',
    isDot = false
  ) {
    if (e.hp <= 0) return;

    const advantage = hasElementAdvantage(element, e.arch.element);
    const isCrit = !isDot && Math.random() < this.computeCritChance();
    const finalDmg = Math.max(1, Math.round(baseDamage * (advantage ? 1.25 : 1) * (isCrit ? 1.75 : 1)));

    e.hp -= finalDmg;
    if (!isDot) {
      e.hitFlash = 0.1;
      if (knockback > 0 && !e.isBoss) {
        e.vx += Math.cos(angle) * knockback;
        e.vy += Math.sin(angle) * knockback;
      }
      this.audio.playHit(isCrit);
    }

    // Detect newly applied status afflictions for dramatic floating elemental callouts
    let newlyAppliedStatus: 'burn' | 'chill' | 'poison' | 'shock' | undefined;
    if (status === 'burn') {
      if (e.burn <= 0.15) newlyAppliedStatus = 'burn';
      e.burn = 3.0;
      if (e.burnTick <= 0) e.burnTick = 0.45;
    } else if (status === 'chill') {
      if (e.chill <= 0.15) newlyAppliedStatus = 'chill';
      e.chill = 2.6;
    } else if (status === 'poison') {
      if (e.poison <= 0.15) newlyAppliedStatus = 'poison';
      e.poison = 4.0;
      if (e.poisonTick <= 0) e.poisonTick = 0.55;
    } else if (status === 'shock') {
      if (e.shock <= 0.15) newlyAppliedStatus = 'shock';
      e.shock = 1.6;
    }

    if (this.save.settings.showDamageNumbers) {
      if (!isDot || Math.random() < 0.65) {
        const fanDir = (Math.random() < 0.5 ? -1 : 1) * (16 + Math.random() * 26);
        this.pushFloating({
          x: e.x + (Math.random() - 0.5) * 18,
          y: e.y - e.arch.radius * 0.4,
          vx: isCrit ? fanDir * 1.45 : isDot ? (Math.random() - 0.5) * 16 : fanDir * 0.85,
          vy: isCrit ? -18 : isDot ? -10 : -14,
          text: isCrit ? `${finalDmg}!` : `${finalDmg}`,
          color: isCrit ? '#ffe97d' : advantage ? '#88ffaa' : isDot ? ELEMENT_META[element].color : '#f5efe0',
          life: isCrit ? 0.96 : isDot ? 0.62 : advantage ? 0.72 : 0.62,
          maxLife: isCrit ? 0.96 : isDot ? 0.62 : advantage ? 0.72 : 0.62,
          scale: isCrit ? 1.48 : advantage ? 1.14 : isDot ? 0.86 : 0.94,
          kind: isCrit ? 'crit' : isDot ? 'dot' : advantage ? 'advantage' : 'normal',
          tag: isCrit ? 'CRIT' : undefined,
          glow: isCrit
            ? 'rgba(255, 196, 56, 0.72)'
            : advantage
              ? 'rgba(92, 240, 148, 0.48)'
              : isDot
                ? ELEMENT_META[element].glow
                : undefined,
        });
      }

      if (newlyAppliedStatus) {
        const statusMeta: Record<
          'burn' | 'chill' | 'poison' | 'shock',
          { label: string; color: string; glow: string }
        > = {
          burn: { label: 'BURN', color: '#ff8a47', glow: 'rgba(255, 102, 36, 0.7)' },
          chill: { label: 'CHILL', color: '#82ebff', glow: 'rgba(72, 210, 255, 0.68)' },
          poison: { label: 'POISON', color: '#b4f552', glow: 'rgba(138, 224, 52, 0.65)' },
          shock: { label: 'SHOCK', color: '#ffea5e', glow: 'rgba(255, 224, 56, 0.72)' },
        };
        const sm = statusMeta[newlyAppliedStatus];
        this.pushFloating({
          x: e.x + (Math.random() - 0.5) * 22,
          y: e.y - e.arch.radius * 0.55 - 8,
          vx: (Math.random() - 0.5) * 22,
          vy: -22,
          text: sm.label,
          color: sm.color,
          life: 0.92,
          maxLife: 0.92,
          scale: 1.0,
          kind: 'status',
          statusKey: newlyAppliedStatus,
          glow: sm.glow,
        });
      }
    }

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: EnemyEntity) {
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);

    this.kills += 1;
    if (e.isElite && !e.isBoss) this.elitesKilledRun += 1;
    this.combo += 1;
    this.comboTimer = this.comboMaxTimer;
    this.checkComboMilestone();

    // Fill Horde Rage meter on kills (temporarily boosts companion attack speed & drop rates when maxed)
    if (!this.hordeRageActive) {
      const rageGain = e.isBoss ? 35 : e.isElite ? 16 : 2.2;
      this.hordeRage = Math.min(this.hordeRageMax, this.hordeRage + rageGain);
      if (this.hordeRage >= this.hordeRageMax) {
        this.activateHordeRage();
      }
    }

    const killMap = { ...this.save.bestiaryKills };
    if (!killMap[e.archetypeId]) {
      this.newBestiaryRun.add(e.archetypeId);
    }
    killMap[e.archetypeId] = (killMap[e.archetypeId] ?? 0) + 1;
    if (e.isElite && !e.isBoss) {
      const eliteKey = `elite_${e.archetypeId}`;
      killMap[eliteKey] = (killMap[eliteKey] ?? 0) + 1;
    }
    this.save.bestiaryKills = killMap;

    // Burst particles
    const count = e.isBoss ? 36 : e.isElite ? 18 : 8;
    const col = e.isBoss ? '#ffd870' : e.arch.color;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * (e.isBoss ? 240 : 120);
      this.spawnParticle(e.x, e.y, Math.cos(a) * spd, Math.sin(a) * spd, e.isBoss ? 6 : 3.5, col, 0.45 + Math.random() * 0.25);
    }

    // Loot drops (boosted by Horde Rage!)
    const rageDropMult = this.hordeRageActive ? 2.0 : 1.0;
    const diffLuck =
      (this.difficulty === 'hell'
        ? 1.55
        : this.difficulty === 'hard'
          ? 1.28
          : this.difficulty === 'medium'
            ? 1.12
            : 1.0) * rageDropMult;
    const rarityLuck =
      (this.difficulty === 'hell'
        ? 0.24
        : this.difficulty === 'hard'
          ? 0.14
          : this.difficulty === 'medium'
            ? 0.06
            : 0) + (this.hordeRageActive ? 0.1 : 0);

    const stoneColorFor = (t: StoneTier) =>
      t === 'pure' ? '#d88cff' : t === 'cut' ? '#60c5ff' : '#8ce0b3';

    const pushRareScatter = (item: Omit<PickupEntity, 'vx' | 'vy' | 'magnetized'>, angle?: number, speed = 78) => {
      const a = angle ?? Math.random() * Math.PI * 2;
      this.pickups.push({
        ...item,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        magnetized: false,
      });
    };

    if (e.isBoss) {
      this.bossesDefeated += 1;
      this.hitStopTimer = 0.11;
      this.bossSlowMoTimer = 0.48;
      this.shake(0.55, 13);
      for (let i = 0; i < 28; i++) {
        const ba = (i / 28) * Math.PI * 2;
        const bspd = 110 + (i % 3) * 70;
        this.spawnParticle(e.x, e.y, Math.cos(ba) * bspd, Math.sin(ba) * bspd, 7.5, i % 2 === 0 ? '#ffd870' : '#ffffff', 0.65);
      }
      this.pickups.push({
        x: e.x,
        y: e.y,
        vx: 0,
        vy: 0,
        kind: 'chest',
        value: 1,
        life: 999,
        magnetized: false,
        color: '#f2c14e',
      });

      // Dramatic fountain of real boss loot: Crystals, Stones, Gems & Gear!
      const cryCount = 3 + Math.floor(Math.random() * 3) + (this.difficulty === 'hell' ? 1 : 0) + (this.hordeRageActive ? 2 : 0);
      for (let i = 0; i < cryCount; i++) {
        pushRareScatter(
          { x: e.x, y: e.y, kind: 'crystal', value: 1, life: 120, color: '#38bdf8' },
          (i / cryCount) * Math.PI * 2 + 0.3,
          92
        );
      }

      const stoneCount = this.difficulty === 'hell' ? 2 : 1;
      for (let i = 0; i < stoneCount; i++) {
        const tier: StoneTier =
          this.elapsedTime > 200 || this.difficulty === 'hell'
            ? Math.random() < 0.55
              ? 'pure'
              : 'cut'
            : Math.random() < 0.7
              ? 'cut'
              : 'rough';
        pushRareScatter(
          { x: e.x, y: e.y, kind: 'stone', value: 1, life: 120, color: stoneColorFor(tier), stoneTier: tier },
          Math.random() * Math.PI * 2,
          108
        );
      }

      const isFinal = this.elapsedTime >= TARGET_RUN_SECONDS;
      const gemCount = isFinal || this.difficulty === 'hell' ? 2 : 1;
      for (let i = 0; i < gemCount; i++) {
        const tier = isFinal
          ? this.difficulty === 'hell'
            ? 3
            : 2
          : Math.random() < 0.45 + rarityLuck
            ? 2
            : 1;
        const gem = createGem(undefined, tier);
        pushRareScatter(
          { x: e.x, y: e.y, kind: 'gem', value: 1, life: 180, color: GEM_META[gem.type].color, gemItem: gem },
          (i === 0 ? 0.6 : Math.PI + 0.6),
          118
        );
      }

      const bossGear = createGearItem({ rarity: rollGearRarity(rarityLuck + 0.28), element: this.biome.bossElement });
      pushRareScatter(
        {
          x: e.x,
          y: e.y,
          kind: 'gear',
          value: 1,
          life: 240,
          color: RARITY_META[bossGear.rarity].color,
          gearItem: bossGear,
        },
        Math.PI * 0.5,
        125
      );

      // Guaranteed duplicate companion spirit drop from Rift Guardians (1x) & Final Sovereigns (2x)
      const ownedIds = this.save.unlockedCreatures;
      if (ownedIds.length > 0) {
        const dupCount = isFinal ? 2 : 1;
        for (let d = 0; d < dupCount; d++) {
          const pool =
            this.companions.length > 0 && Math.random() < 0.65
              ? this.companions.map((c) => c.id)
              : ownedIds;
          const dupId = pool[Math.floor(Math.random() * pool.length)];
          this.duplicateDropsRun[dupId] = (this.duplicateDropsRun[dupId] ?? 0) + 1;
        }
        this.floatingNumbers.push({
          x: e.x,
          y: e.y - 44,
          vx: 0,
          vy: -38,
          text: isFinal ? '+2 DUPLICATE SPIRITS!' : '+1 DUPLICATE SPIRIT!',
          color: '#fde047',
          life: 1.5,
          maxLife: 1.5,
          scale: 1.05,
          kind: 'advantage',
          glow: '#fbbf24',
        });
      }

      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        this.pickups.push({
          x: e.x + Math.cos(a) * 28,
          y: e.y + Math.sin(a) * 28,
          vx: Math.cos(a) * 40,
          vy: Math.sin(a) * 40,
          kind: 'xp',
          value: 28,
          life: 60,
          magnetized: false,
          color: '#78f0ff',
        });
      }
      if (isFinal && !this.enemies.some((o) => o.isBoss)) {
        // Auto-collect any uncollected rare ground drops from the Sovereign before ending
        for (let i = this.pickups.length - 1; i >= 0; i--) {
          const pk = this.pickups[i];
          if (pk.kind === 'crystal' || pk.kind === 'stone' || pk.kind === 'gem' || pk.kind === 'gear') {
            this.collectPickup(pk);
            this.pickups.splice(i, 1);
          }
        }
        this.finishRun(true);
      }
      return;
    }

    if (e.isElite) {
      if (Math.random() < 0.5) {
        this.pickups.push({
          x: e.x,
          y: e.y,
          vx: 0,
          vy: 0,
          kind: 'chest',
          value: 1,
          life: 999,
          magnetized: false,
          color: '#f2c14e',
        });
      }
      // Elite Horde Commander random drops: Crystals, Stones, Gems & Gear!
      if (Math.random() < Math.min(0.95, 0.58 * diffLuck)) {
        const qty = Math.random() < 0.35 ? 2 : 1;
        for (let q = 0; q < qty; q++) {
          pushRareScatter({ x: e.x, y: e.y, kind: 'crystal', value: 1, life: 90, color: '#38bdf8' }, undefined, 70);
        }
      }
      if (Math.random() < Math.min(0.95, 0.42 * diffLuck)) {
        const tier: StoneTier =
          this.difficulty === 'hell' && Math.random() < 0.28
            ? 'pure'
            : this.elapsedTime > 90 || this.difficulty === 'hard' || this.difficulty === 'hell'
              ? 'cut'
              : 'rough';
        pushRareScatter(
          { x: e.x, y: e.y, kind: 'stone', value: 1, life: 90, color: stoneColorFor(tier), stoneTier: tier },
          undefined,
          76
        );
      }
      if (Math.random() < Math.min(0.9, 0.28 * diffLuck)) {
        const tier = this.elapsedTime > 180 || Math.random() < 0.24 + rarityLuck ? 2 : 1;
        const gem = createGem(undefined, tier);
        pushRareScatter(
          { x: e.x, y: e.y, kind: 'gem', value: 1, life: 120, color: GEM_META[gem.type].color, gemItem: gem },
          undefined,
          82
        );
      }
      if (Math.random() < Math.min(0.8, 0.18 * diffLuck)) {
        const gear = createGearItem({ rarity: rollGearRarity(rarityLuck + 0.12), element: this.biome.stoneDropBonus });
        pushRareScatter(
          { x: e.x, y: e.y, kind: 'gear', value: 1, life: 160, color: RARITY_META[gear.rarity].color, gearItem: gear },
          undefined,
          86
        );
      }
    } else {
      const xpColor = e.arch.xpValue >= 30 ? '#f2c14e' : e.arch.xpValue >= 18 ? '#d87df2' : '#6ae8b8';
      this.pickups.push({
        x: e.x,
        y: e.y,
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 40,
        kind: 'xp',
        value: e.arch.xpValue,
        life: 40,
        magnetized: false,
        color: xpColor,
      });

      // Regular Monster rare random drops!
      if (Math.random() < 0.032 * diffLuck) {
        pushRareScatter({ x: e.x, y: e.y, kind: 'crystal', value: 1, life: 55, color: '#38bdf8' }, undefined, 54);
      }
      if (Math.random() < 0.019 * diffLuck) {
        const tier: StoneTier =
          (this.elapsedTime > 180 || this.difficulty === 'hard' || this.difficulty === 'hell') && Math.random() < 0.25
            ? 'cut'
            : 'rough';
        pushRareScatter(
          { x: e.x, y: e.y, kind: 'stone', value: 1, life: 60, color: stoneColorFor(tier), stoneTier: tier },
          undefined,
          56
        );
      }
      if (Math.random() < 0.0085 * diffLuck) {
        const tier = this.difficulty === 'hell' && Math.random() < 0.15 ? 2 : 1;
        const gem = createGem(undefined, tier);
        pushRareScatter(
          { x: e.x, y: e.y, kind: 'gem', value: 1, life: 85, color: GEM_META[gem.type].color, gemItem: gem },
          undefined,
          62
        );
      }
      if (Math.random() < 0.0032 * diffLuck) {
        const gear = createGearItem({ rarity: rollGearRarity(rarityLuck), element: this.biome.stoneDropBonus });
        pushRareScatter(
          { x: e.x, y: e.y, kind: 'gear', value: 1, life: 110, color: RARITY_META[gear.rarity].color, gearItem: gear },
          undefined,
          66
        );
      }
    }

    if (Math.random() < (this.hordeRageActive ? 0.52 : 0.28)) {
      this.pickups.push({
        x: e.x + 8,
        y: e.y - 4,
        vx: (Math.random() - 0.5) * 50,
        vy: (Math.random() - 0.5) * 50,
        kind: 'gold',
        value: e.arch.goldValue,
        life: 35,
        magnetized: false,
        color: '#f5cb5c',
      });
    }

    if (this.getDifficultyProfile().berries && Math.random() < 0.032) {
      this.pickups.push({
        x: e.x,
        y: e.y,
        vx: 0,
        vy: 0,
        kind: 'berry',
        value: 28,
        life: 30,
        magnetized: false,
        color: '#ff6e7a',
      });
    }

    if (Math.random() < 0.012) {
      this.pickups.push({
        x: e.x,
        y: e.y,
        vx: 0,
        vy: 0,
        kind: 'magnet',
        value: 1,
        life: 35,
        magnetized: false,
        color: '#78e3ff',
      });
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.homing && !p.isEnemy) {
        const nearest = this.findNearestEnemy(p.x, p.y, 260, p.hitIds);
        if (nearest) {
          const desired = Math.atan2(nearest.y - p.y, nearest.x - p.x);
          const cur = Math.atan2(p.vy, p.vx);
          const speed = Math.hypot(p.vx, p.vy);
          const diff = normalizeAngle(desired - cur);
          const next = cur + Math.max(-4.5 * dt, Math.min(4.5 * dt, diff));
          p.vx = Math.cos(next) * speed;
          p.vy = Math.sin(next) * speed;
          p.angle = next;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.isEnemy) {
        if (Math.hypot(p.x - this.px, p.y - this.py) < p.radius + 13) {
          this.damagePlayer(p.damage);
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      for (const e of this.enemies) {
        if (p.hitIds.has(e.id)) continue;
        if (Math.hypot(p.x - e.x, p.y - e.y) <= p.radius + e.arch.radius) {
          p.hitIds.add(e.id);
          this.damageEnemy(e, p.damage, p.element, p.kind === 'wave' ? 230 : 85, p.angle, p.statusEffect);
          if (p.healHeroOnHit && Math.random() < 0.25) {
            this.hp = Math.min(this.maxHp, this.hp + 3);
          }

          if (p.explodeRadius) {
            this.areas.push({
              x: p.x,
              y: p.y,
              radius: 10,
              maxRadius: p.explodeRadius,
              life: 0.28,
              maxLife: 0.28,
              color: p.color,
              kind: 'ring',
            });
            for (const o of this.enemies) {
              if (o.id !== e.id && Math.hypot(o.x - p.x, o.y - p.y) <= p.explodeRadius + o.arch.radius) {
                this.damageEnemy(o, p.damage * 0.6, p.element, 95, Math.atan2(o.y - p.y, o.x - p.x), p.statusEffect);
              }
            }
          }

          p.pierce -= 1;
          if (p.pierce <= 0) {
            this.projectiles.splice(i, 1);
            break;
          }
        }
      }
    }
  }

  private updateAreas(dt: number) {
    for (let i = this.areas.length - 1; i >= 0; i--) {
      const a = this.areas[i];
      a.life -= dt;
      if (a.kind === 'ring') {
        const progress = 1 - Math.max(0, a.life / a.maxLife);
        a.radius = a.maxRadius * (0.18 + 0.82 * easeOutCubic(progress));
      }

      if (a.life <= 0) {
        if (a.kind === 'meteor_telegraph' && a.damage && a.element) {
          this.areas.push({
            x: a.x,
            y: a.y,
            radius: 14,
            maxRadius: a.maxRadius,
            life: 0.36,
            maxLife: 0.36,
            color: a.color,
            kind: 'ring',
          });
          this.shake(0.18, 5);
          for (const e of this.enemies) {
            if (Math.hypot(e.x - a.x, e.y - a.y) <= a.maxRadius + e.arch.radius) {
              this.damageEnemy(e, a.damage, a.element, 210, Math.atan2(e.y - a.y, e.x - a.x), 'burn');
            }
          }
        } else if (a.kind === 'boss_telegraph' && a.damage) {
          this.areas.push({
            x: a.x,
            y: a.y,
            radius: 18,
            maxRadius: a.maxRadius,
            life: 0.3,
            maxLife: 0.3,
            color: '#ff6d4d',
            kind: 'ring',
          });
          this.shake(0.24, 6);
          if (Math.hypot(this.px - a.x, this.py - a.y) <= a.maxRadius + 10) {
            this.damagePlayer(a.damage);
          }
        }
        this.areas.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number) {
    const magnetRange = this.computePickupRange();
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }

      const dx = this.px - pk.x;
      const dy = this.py - pk.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (pk.kind !== 'chest' && pk.kind !== 'gear' && (pk.magnetized || dist < magnetRange)) {
        pk.magnetized = true;
        const speed = 420 + (1 - Math.min(1, dist / 300)) * 240;
        pk.vx = (dx / dist) * speed;
        pk.vy = (dy / dist) * speed;
      } else {
        pk.vx *= Math.pow(0.05, dt);
        pk.vy *= Math.pow(0.05, dt);
      }

      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;

      // Keep un-magnetized ground loot & treasure chests outside solid walls/buildings
      if (!pk.magnetized) {
        const pkCol = this.world3d.resolveWorldCollision(
          pk.x,
          pk.y,
          pk.kind === 'chest' || pk.kind === 'gear' ? 16 : 8,
          this.colOut
        );
        pk.x = pkCol.x;
        pk.y = pkCol.y;
      }

      if (dist < (pk.kind === 'chest' || pk.kind === 'gear' ? 30 : 22)) {
        this.collectPickup(pk);
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(pk: PickupEntity) {
    if (pk.kind === 'xp') {
      this.xp += pk.value;
      this.audio.playXpPickup();
      if (this.xp >= this.xpToNext) {
        this.levelUp();
      }
    } else if (pk.kind === 'gold') {
      this.essenceRun += pk.value;
      this.audio.playXpPickup();
    } else if (pk.kind === 'crystal') {
      this.crystalsRun += pk.value;
      this.audio.playXpPickup();
      this.pushFloating({
        x: this.px + (Math.random() - 0.5) * 14,
        y: this.py - 30,
        vx: (Math.random() - 0.5) * 18,
        vy: -20,
        text: `+${pk.value} Crystal`,
        color: '#38bdf8',
        life: 0.95,
        maxLife: 0.95,
        scale: 1.05,
        kind: 'heal',
        glow: 'rgba(56, 189, 248, 0.55)',
      });
    } else if (pk.kind === 'stone' && pk.stoneTier) {
      this.stonesRun[pk.stoneTier] += pk.value;
      this.audio.playLevelUp();
      const label = pk.stoneTier === 'pure' ? 'Pure Stone' : pk.stoneTier === 'cut' ? 'Cut Stone' : 'Rough Stone';
      this.pushFloating({
        x: this.px + (Math.random() - 0.5) * 14,
        y: this.py - 32,
        vx: (Math.random() - 0.5) * 16,
        vy: -22,
        text: `+${pk.value} ${label}`,
        color: pk.color,
        life: 1.15,
        maxLife: 1.15,
        scale: 1.12,
        kind: 'heal',
        glow: `${pk.color}88`,
      });
      this.showToast(`Found ${label}`);
    } else if (pk.kind === 'gem' && pk.gemItem) {
      this.gemsFoundRun.push(pk.gemItem);
      this.audio.playChest();
      const meta = GEM_META[pk.gemItem.type];
      const gemLabel = `${meta.name} ${getRomanTier(pk.gemItem.tier)}`;
      this.pushFloating({
        x: this.px + (Math.random() - 0.5) * 14,
        y: this.py - 36,
        vx: (Math.random() - 0.5) * 14,
        vy: -24,
        text: gemLabel,
        color: meta.color,
        life: 1.4,
        maxLife: 1.4,
        scale: 1.2,
        kind: 'crit',
        glow: meta.glow,
      });
      this.showToast(`Gem Drop: ${gemLabel}`);
    } else if (pk.kind === 'gear' && pk.gearItem) {
      this.gearFoundRun.push(pk.gearItem);
      this.audio.playChest();
      const rarity = RARITY_META[pk.gearItem.rarity];
      this.pushFloating({
        x: this.px + (Math.random() - 0.5) * 14,
        y: this.py - 38,
        vx: (Math.random() - 0.5) * 12,
        vy: -26,
        text: pk.gearItem.name,
        color: rarity.color,
        life: 1.55,
        maxLife: 1.55,
        scale: 1.22,
        kind: 'crit',
        glow: `${rarity.color}88`,
      });
      this.showToast(`${pk.gearItem.rarity} Drop: ${pk.gearItem.name}`);
    } else if (pk.kind === 'berry') {
      this.hp = Math.min(this.maxHp, this.hp + pk.value);
      this.pushFloating({
        x: this.px + (Math.random() - 0.5) * 14,
        y: this.py - 28,
        vx: (Math.random() - 0.5) * 16,
        vy: -16,
        text: `+${pk.value} HP`,
        color: '#73f7a4',
        life: 0.9,
        maxLife: 0.9,
        scale: 1.08,
        kind: 'heal',
        glow: 'rgba(84, 240, 148, 0.55)',
      });
      this.audio.playLevelUp();
    } else if (pk.kind === 'magnet') {
      for (const other of this.pickups) {
        if (
          other.kind === 'xp' ||
          other.kind === 'gold' ||
          other.kind === 'crystal' ||
          other.kind === 'stone' ||
          other.kind === 'gem'
        ) {
          other.magnetized = true;
        }
      }
      this.showToast('Spirit Magnet pulled all motes & loot');
      this.audio.playLevelUp();
    } else if (pk.kind === 'chest') {
      this.openChestReward();
    }
  }

  private levelUp() {
    this.xp -= this.xpToNext;
    this.level += 1;
    this.xpToNext = Math.round(52 + this.level * 24 + Math.pow(this.level, 1.38) * 6);
    this.audio.playLevelUp();

    // Gentle radial knockback shockwave on level-up
    this.areas.push({
      x: this.px,
      y: this.py,
      radius: 16,
      maxRadius: 185,
      life: 0.42,
      maxLife: 0.42,
      color: '#ffe078',
      kind: 'ring',
    });
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - this.px, e.y - this.py);
      if (d < 185 && !e.isBoss) {
        const a = Math.atan2(e.y - this.py, e.x - this.px);
        e.vx += Math.cos(a) * 260;
        e.vy += Math.sin(a) * 260;
      }
    }

    const choices = this.rollUpgradeChoices(3);
    this.levelUpChoices = choices;
    this.mode = 'LEVEL_UP';
    this.emitSnapshot(true);
  }

  private rollUpgradeChoices(count: number): UpgradeChoice[] {
    const pool: UpgradeChoice[] = [];

    // 1. Evolutions first! (High priority Pokémon Survivors feel)
    for (const m of this.moves) {
      if (m.level >= 5 && !m.evolved) {
        const def = getMoveById(m.id);
        if (this.getRelicLevel(def.catalystRelicId) >= 1) {
          pool.push({
            uid: `evolve_${m.id}`,
            kind: 'evolve',
            id: m.id,
            name: def.evolvedName,
            subtitle: `Evolution · ${def.name}`,
            description: def.evolvedDescription,
            element: def.element,
            rarity: 'Solar',
            currentLevel: 5,
            nextLevel: 6,
            isEvolution: true,
          });
        }
      }
    }

    // 2. Existing moves that can level up
    for (const m of this.moves) {
      if (m.level < 5) {
        const def = getMoveById(m.id);
        pool.push({
          uid: `move_up_${m.id}`,
          kind: 'move',
          id: m.id,
          name: def.name,
          subtitle: `Move · Lv.${m.level} → ${m.level + 1}`,
          description: `${def.description} (+26% power)`,
          element: def.element,
          rarity: def.rarity,
          currentLevel: m.level,
          nextLevel: m.level + 1,
        });
      }
    }

    // 3. New moves if under 6 slots
    if (this.moves.length < 6) {
      for (const def of MOVES) {
        if (!this.moves.some((m) => m.id === def.id)) {
          pool.push({
            uid: `move_new_${def.id}`,
            kind: 'move',
            id: def.id,
            name: def.name,
            subtitle: `New Move · ${ELEMENT_META[def.element].name}`,
            description: def.description,
            element: def.element,
            rarity: def.rarity,
            currentLevel: 0,
            nextLevel: 1,
            isNew: true,
          });
        }
      }
    }

    // 4. Relics (existing up to Lv 5, or new up to 6 slots)
    for (const r of this.relics) {
      if (r.level < 5) {
        const def = getRelicById(r.id);
        const amt = def.unit === '%' ? Math.round(def.perLevel * 100) : def.perLevel;
        pool.push({
          uid: `relic_up_${r.id}`,
          kind: 'relic',
          id: r.id,
          name: def.name,
          subtitle: `Relic · Lv.${r.level} → ${r.level + 1}`,
          description: `${def.description} (+${amt}${def.unit})`,
          element: def.element,
          rarity: def.rarity,
          currentLevel: r.level,
          nextLevel: r.level + 1,
        });
      }
    }
    if (this.relics.length < 6) {
      for (const def of RELICS) {
        if (!this.relics.some((r) => r.id === def.id)) {
          const amt = def.unit === '%' ? Math.round(def.perLevel * 100) : def.perLevel;
          pool.push({
            uid: `relic_new_${def.id}`,
            kind: 'relic',
            id: def.id,
            name: def.name,
            subtitle: `New Relic · ${ELEMENT_META[def.element].name}`,
            description: `${def.description} (+${amt}${def.unit})`,
            element: def.element,
            rarity: def.rarity,
            currentLevel: 0,
            nextLevel: 1,
            isNew: true,
          });
        }
      }
    }

    // Pick evolutions first, then shuffle remaining
    const evolutions = pool.filter((c) => c.isEvolution);
    const others = pool.filter((c) => !c.isEvolution).sort(() => Math.random() - 0.5);
    const selected = [...evolutions, ...others].slice(0, count);

    if (selected.length === 0) {
      selected.push({
        uid: 'heal_elixir',
        kind: 'heal',
        id: 'heal',
        name: 'Forest Elixir',
        subtitle: 'Instant Recovery',
        description: 'Restores 45% of your maximum health and grants 40 bonus Essence.',
        element: 'light',
        rarity: 'Uncommon',
        currentLevel: 1,
        nextLevel: 1,
      });
    }
    return selected;
  }

  rerollChoices() {
    if (this.mode !== 'LEVEL_UP' || this.rerollsLeft <= 0) return;
    this.rerollsLeft -= 1;
    this.audio.playUiClick();
    this.levelUpChoices = this.rollUpgradeChoices(3);
    this.emitSnapshot(true);
  }

  selectUpgrade(uid: string) {
    const choice = this.levelUpChoices.find((c) => c.uid === uid);
    if (!choice) return;

    this.applyUpgrade(choice);
    this.audio.playUiClick();
    this.levelUpChoices = [];
    this.mode = 'PLAYING';
    this.lastTimestamp = performance.now();
    this.emitSnapshot(true);
  }

  private applyUpgrade(choice: UpgradeChoice) {
    if (choice.kind === 'evolve') {
      const m = this.moves.find((x) => x.id === choice.id);
      if (m) {
        m.evolved = true;
        m.level = 6;
        this.evolvedMovesRun += 1;
        this.showToast(`Evolved into ${choice.name}!`);
      }
    } else if (choice.kind === 'move') {
      const existing = this.moves.find((x) => x.id === choice.id);
      if (existing) existing.level += 1;
      else this.moves.push({ id: choice.id, level: 1, evolved: false, cooldownTimer: 0.1 });
    } else if (choice.kind === 'relic') {
      const existing = this.relics.find((x) => x.id === choice.id);
      if (existing) existing.level += 1;
      else this.relics.push({ id: choice.id, level: 1 });
      if (choice.id === 'vital_sap') {
        const nextMax = this.computeMaxHp();
        this.hp = Math.min(nextMax, this.hp + (nextMax - this.maxHp) + 25);
        this.maxHp = nextMax;
      }
    } else if (choice.kind === 'heal') {
      this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.45));
      this.essenceRun += 40;
    }
  }

  private openChestReward() {
    this.audio.playChest();
    this.chestsOpenedRun += 1;
    const gold = 55 + Math.floor(Math.random() * 65) + this.getCurrentWave() * 14;
    const crystals = 2 + Math.floor(Math.random() * 3) + (this.elapsedTime > 180 ? 2 : 0);
    this.essenceRun += gold;
    this.crystalsRun += crystals;

    const stoneTier: StoneTier = this.elapsedTime > 220 ? 'pure' : this.elapsedTime > 100 ? 'cut' : 'rough';
    const stoneAmount = stoneTier === 'pure' ? 1 : 1 + Math.floor(Math.random() * 2);
    this.stonesRun[stoneTier] += stoneAmount;

    const bonusUpgrade = this.rollUpgradeChoices(1)[0];
    if (bonusUpgrade) this.applyUpgrade(bonusUpgrade);

    // Guarantee exciting RPG loot: Gear piece or Gem inside treasure chests!
    let gearDrop: GearItem | undefined;
    let gemDrop: GemItem | undefined;
    if (Math.random() < 0.62) {
      const luck = this.difficulty === 'hell' ? 0.24 : this.difficulty === 'hard' ? 0.14 : this.difficulty === 'medium' ? 0.06 : 0;
      gearDrop = createGearItem({ rarity: rollGearRarity(luck), element: this.biome.stoneDropBonus });
      this.gearFoundRun.push(gearDrop);
    } else {
      const gTier = this.elapsedTime > 240 ? 2 : 1;
      gemDrop = createGem(undefined, gTier);
      this.gemsFoundRun.push(gemDrop);
    }

    // Chance to discover a new wild companion, shiny variant, OR duplicate spirit drop for leveling!
    let discoveredCreature: { id: string; shiny: boolean } | undefined;
    let duplicateCreature: { id: string; shiny: boolean; count: number; xpValue: number } | undefined;
    const locked = CREATURES.filter((c) => !this.save.unlockedCreatures.includes(c.id));
    if (locked.length > 0 && Math.random() < 0.36) {
      const pick = locked[Math.floor(Math.random() * locked.length)];
      const shiny = Math.random() < 0.08;
      discoveredCreature = { id: pick.id, shiny };
      this.newCreaturesRun.push(discoveredCreature);
    } else if (Math.random() < 0.09) {
      const nonShiny = this.save.unlockedCreatures.filter((id) => !this.save.shinyCreatures.includes(id));
      if (nonShiny.length > 0) {
        const pick = nonShiny[Math.floor(Math.random() * nonShiny.length)];
        discoveredCreature = { id: pick, shiny: true };
        this.newCreaturesRun.push(discoveredCreature);
      }
    }

    if (!discoveredCreature && this.save.unlockedCreatures.length > 0 && Math.random() < 0.58) {
      const pool =
        this.companions.length > 0 && Math.random() < 0.6
          ? this.companions.map((c) => c.id)
          : this.save.unlockedCreatures;
      const pickId = pool[Math.floor(Math.random() * pool.length)];
      const isShinyOwned = this.save.shinyCreatures.includes(pickId);
      const count = this.elapsedTime > 200 && Math.random() < 0.3 ? 2 : 1;
      this.duplicateDropsRun[pickId] = (this.duplicateDropsRun[pickId] ?? 0) + count;
      duplicateCreature = {
        id: pickId,
        shiny: isShinyOwned,
        count,
        xpValue: getCompanionDuplicateXpValue(pickId, pickId, isShinyOwned).xp * count,
      };
    }

    this.chestReward = {
      gold,
      crystals,
      stones: [{ tier: stoneTier, element: this.biome.stoneDropBonus, amount: stoneAmount }],
      bonusUpgrade,
      discoveredCreature,
      duplicateCreature,
      gearDrop,
      gemDrop,
    };
    this.mode = 'CHEST';
    this.emitSnapshot(true);
  }

  closeChest() {
    if (this.mode !== 'CHEST') return;
    this.chestReward = null;
    this.mode = 'PLAYING';
    this.lastTimestamp = performance.now();
    this.emitSnapshot(true);
  }

  private finishRun(victory: boolean) {
    const waveReached = this.getCurrentWave();
    const dp = this.getDifficultyProfile();
    const wk = this.weeklyChallenge;
    const wkLootMult = wk?.lootMult ?? 1;
    const wkBonusEss = wk && victory ? wk.bonusEssence : 0;
    const wkBonusCry = wk && victory ? wk.bonusCrystals : 0;

    const bonusEssence = victory ? 180 + this.biome.recommendedLevel * 55 : Math.floor(this.elapsedTime * 0.45);
    const totalEssence = Math.round((this.essenceRun + bonusEssence) * dp.loot * wkLootMult) + wkBonusEss;
    const bonusCrystals = victory ? 8 + this.biome.recommendedLevel * 2 : this.kills >= 60 ? 2 : 1;
    const totalCrystals = Math.round((this.crystalsRun + bonusCrystals) * dp.loot * wkLootMult) + wkBonusCry;

    const stonesEarned: Record<StoneTier, number> = {
      rough: this.stonesRun.rough + (victory ? 3 + dp.bonusStone : this.kills >= 40 ? 1 : 0),
      cut: this.stonesRun.cut + (victory ? 2 + (dp.bonusStone >= 2 ? 1 : 0) : 0),
      pure: this.stonesRun.pure + (victory && (this.biome.recommendedLevel >= 3 || this.difficulty === 'hell') ? 1 : 0),
    };

    // Award bonus victory gear drop if none dropped from chests
    if (victory) {
      const luck = this.difficulty === 'hell' ? 0.32 : this.difficulty === 'hard' ? 0.2 : 0.1;
      this.gearFoundRun.push(createGearItem({ rarity: rollGearRarity(luck), element: this.biome.bossElement }));
      this.gemsFoundRun.push(createGem(undefined, this.difficulty === 'hell' ? 2 : 1));
    } else if (this.kills >= 80 && this.gearFoundRun.length === 0) {
      this.gemsFoundRun.push(createGem(undefined, 1));
    }

    const prevBest = this.save.bestTimes[this.biome.id] ?? 0;
    const newRecord = this.elapsedTime > prevBest;

    const unlockedCreatures = new Set(this.save.unlockedCreatures);
    const shinyCreatures = new Set(this.save.shinyCreatures);
    for (const nc of this.newCreaturesRun) {
      unlockedCreatures.add(nc.id);
      if (nc.shiny) shinyCreatures.add(nc.id);
    }

    const clearedBiomes = new Set(this.save.clearedBiomes);
    if (victory) clearedBiomes.add(this.biome.id);

    const refreshed = ensureDailyBounties(this.save);
    const updatedBounties = applyRunToBounties(refreshed.dailyBounties, {
      kills: this.kills,
      elites: this.elitesKilledRun,
      bosses: this.bossesDefeated,
      chests: this.chestsOpenedRun,
      surviveSec: this.elapsedTime,
      level: this.level,
    });

    const bountyProgressSummary: string[] = [];
    for (let i = 0; i < updatedBounties.length; i++) {
      const before = refreshed.dailyBounties[i];
      const after = updatedBounties[i];
      if (!before || !after || after.claimed) continue;
      if (after.progress > before.progress) {
        if (after.progress >= after.target && before.progress < before.target) {
          bountyProgressSummary.push(`${after.title}: Complete!`);
        } else {
          bountyProgressSummary.push(`${after.title}: ${after.progress}/${after.target}`);
        }
      }
    }

    const discoveredRelics = new Set(refreshed.discoveredRelics ?? []);
    for (const r of this.relics) {
      discoveredRelics.add(r.id);
    }

    const nextDuplicates: Record<string, number> = { ...(refreshed.companionDuplicates ?? {}) };
    const duplicateDropsSummary: { id: string; count: number }[] = [];
    for (const [cid, count] of Object.entries(this.duplicateDropsRun)) {
      if (count > 0) {
        nextDuplicates[cid] = (nextDuplicates[cid] ?? 0) + count;
        duplicateDropsSummary.push({ id: cid, count });
      }
    }

    let nextSave: PersistentSave = {
      ...refreshed,
      essence: refreshed.essence + totalEssence,
      crystals: (refreshed.crystals ?? 0) + totalCrystals,
      totalKills: refreshed.totalKills + this.kills,
      runsCompleted: refreshed.runsCompleted + 1,
      totalBossesDefeated: (refreshed.totalBossesDefeated ?? 0) + this.bossesDefeated,
      totalElitesDefeated: (refreshed.totalElitesDefeated ?? 0) + this.elitesKilledRun,
      totalChestsOpened: (refreshed.totalChestsOpened ?? 0) + this.chestsOpenedRun,
      highestLevelReached: Math.max(refreshed.highestLevelReached ?? 0, this.level),
      victoriesCount: (refreshed.victoriesCount ?? 0) + (victory ? 1 : 0),
      hellVictoriesCount: (refreshed.hellVictoriesCount ?? 0) + (victory && this.difficulty === 'hell' ? 1 : 0),
      evolvedMovesCount: (refreshed.evolvedMovesCount ?? 0) + this.evolvedMovesRun,
      discoveredRelics: Array.from(discoveredRelics),
      stones: {
        rough: refreshed.stones.rough + stonesEarned.rough,
        cut: refreshed.stones.cut + stonesEarned.cut,
        pure: refreshed.stones.pure + stonesEarned.pure,
      },
      gearBag: [...(refreshed.gearBag ?? []), ...this.gearFoundRun],
      gemBag: [...(refreshed.gemBag ?? []), ...this.gemsFoundRun],
      companionDuplicates: nextDuplicates,
      dailyBounties: updatedBounties,
      unlockedCreatures: Array.from(unlockedCreatures),
      shinyCreatures: Array.from(shinyCreatures),
      clearedBiomes: Array.from(clearedBiomes),
      bestTimes: {
        ...refreshed.bestTimes,
        [this.biome.id]: Math.max(prevBest, Math.round(this.elapsedTime)),
      },
    };

    const companionXpGained = Math.max(
      15,
      Math.round(35 + this.kills * 0.35 + this.bossesDefeated * 60 + (victory ? 90 : 0))
    );
    for (const comp of this.companions) {
      nextSave = applyCompanionXp(nextSave, comp.id, companionXpGained).save;
    }

    this.save = nextSave;
    this.onSaveUpdate(this.save);

    this.runSummary = {
      victory,
      biomeId: this.biome.id,
      heroId: this.hero.id,
      difficulty: this.difficulty,
      timeSurvived: this.elapsedTime,
      waveReached,
      levelReached: this.level,
      kills: this.kills,
      bossesDefeated: this.bossesDefeated,
      essenceEarned: totalEssence,
      crystalsEarned: totalCrystals,
      stonesEarned,
      newRecord,
      newCreatures: this.newCreaturesRun,
      duplicateDrops: duplicateDropsSummary,
      gearFound: this.gearFoundRun,
      gemsFound: this.gemsFoundRun,
      newBestiaryIds: Array.from(this.newBestiaryRun),
      companionXpGained,
      bountyProgressSummary,
      weeklyWeekKey: wk?.weekKey,
      weeklyModifierName: wk?.modifierName,
    };

    this.mode = victory ? 'VICTORY' : 'GAME_OVER';
    if (victory) this.audio.playChest();
    this.emitSnapshot(true);
  }

  private spawnParticle(x: number, y: number, vx: number, vy: number, size: number, color: string, life: number) {
    if (this.particles.length > 260) this.particles.shift();
    this.particles.push({ x, y, vx, vy, size, color, life, maxLife: life, drag: 0.92 });
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.08, dt);
      p.vy *= Math.pow(0.08, dt);
    }
  }

  private pushFloating(entry: FloatingNumber) {
    if (this.floatingNumbers.length >= 96) {
      // Evict oldest normal/dot text first so crits & elemental status popups stay crisp
      const evictIdx = this.floatingNumbers.findIndex((f) => f.kind === 'normal' || f.kind === 'dot' || !f.kind);
      this.floatingNumbers.splice(evictIdx >= 0 ? evictIdx : 0, 1);
    }
    this.floatingNumbers.push(entry);
  }

  private updateFloatingNumbers(dt: number) {
    for (let i = this.floatingNumbers.length - 1; i >= 0; i--) {
      const f = this.floatingNumbers[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.floatingNumbers.splice(i, 1);
        continue;
      }
      f.x += f.vx * dt;
      f.vx *= Math.pow(0.08, dt);
      f.y += f.vy * dt;
      f.vy *= Math.pow(0.14, dt);
    }
  }

  private shake(duration: number, strength: number) {
    if (this.save.settings.reducedShake) return;
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeStrength = Math.max(this.shakeStrength, strength);
  }

  private getComboMeta(combo: number): { mult: number; label: string } {
    if (combo >= 200) return { mult: 2.0, label: 'MYTHIC' };
    if (combo >= 100) return { mult: 1.75, label: 'INFERNAL' };
    if (combo >= 50) return { mult: 1.5, label: 'SAVAGE' };
    if (combo >= 25) return { mult: 1.3, label: 'RELENTLESS' };
    if (combo >= 10) return { mult: 1.15, label: 'FIERCE' };
    return { mult: 1.0, label: 'STREAK' };
  }

  private getNextComboMilestone(combo: number): number {
    const fixed = [25, 50, 100, 150, 200, 300, 400, 500];
    for (const m of fixed) {
      if (combo < m) return m;
    }
    return Math.floor(combo / 100) * 100 + 100;
  }

  private checkComboMilestone() {
    const rewardTable: Record<number, number> = {
      25: 2,
      50: 4,
      100: 7,
      150: 9,
      200: 12,
      300: 16,
      400: 20,
      500: 25,
    };
    let bonus = rewardTable[this.combo] ?? 0;
    if (bonus === 0 && this.combo > 500 && this.combo % 100 === 0) {
      bonus = 25;
    }
    if (bonus <= 0 || this.comboMilestonesHit.has(this.combo)) return;

    this.comboMilestonesHit.add(this.combo);
    this.crystalsRun += bonus;
    this.comboCrystalsRun += bonus;
    this.comboMilestonePulse += 1;
    this.audio.playLevelUp();
    this.shake(0.14, 3.2);
    this.showToast(`${this.combo}× Combo Streak! +${bonus} Crystals`);

    this.pushFloating({
      x: this.px,
      y: this.py - 42,
      vx: 0,
      vy: -20,
      text: `+${bonus} CRYSTALS`,
      color: '#7fe8ff',
      life: 1.15,
      maxLife: 1.15,
      scale: 1.25,
      kind: 'crit',
      tag: `${this.combo}× COMBO`,
      glow: 'rgba(82, 206, 255, 0.85)',
    });
  }

  private showToast(message: string) {
    this.toastMessage = message;
    this.toastTimer = 2.6;
  }

  private activateHordeRage() {
    this.hordeRage = this.hordeRageMax;
    this.hordeRageActive = true;
    this.hordeRageTimer = this.hordeRageDuration;
    this.hordeRageCount += 1;
    this.shake(0.32, 8);
    this.audio.playBossHorn();
    this.areas.push({
      x: this.px,
      y: this.py,
      radius: 24,
      maxRadius: 210,
      life: 0.52,
      maxLife: 0.52,
      color: '#ff5722',
      kind: 'ring',
    });
    for (const c of this.companions) {
      this.areas.push({
        x: c.x,
        y: c.y,
        radius: 12,
        maxRadius: 96,
        life: 0.42,
        maxLife: 0.42,
        color: '#ffe066',
        kind: 'ring',
      });
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const spd = 90 + Math.random() * 140;
      this.spawnParticle(
        this.px,
        this.py,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        4.5,
        i % 2 === 0 ? '#ff5722' : '#ffe066',
        0.55
      );
    }
    this.floatingNumbers.push({
      x: this.px,
      y: this.py - 32,
      vx: 0,
      vy: -54,
      text: 'HORDE RAGE!',
      color: '#ffe066',
      life: 1.5,
      maxLife: 1.5,
      scale: 1.38,
      kind: 'crit',
      tag: '2× PET SPD · 2× DROPS',
      glow: 'rgba(255, 87, 34, 0.72)',
    });
    this.showToast('HORDE RAGE! 2× Companion Attack Speed & 2× Drop Rates');
    this.emitSnapshot(true);
  }

  private triggerWarning(info: Omit<EncounterWarning, 'id'>, duration = 3.4) {
    this.warning = { ...info, id: this.nextWarningId++ };
    this.warningTimer = duration;
    this.emitSnapshot(true);
  }

  private emitSnapshot(force: boolean) {
    const boss = this.enemies.find((e) => e.isBoss);
    const elite = !boss ? this.enemies.find((e) => e.isElite && !e.isBoss) : undefined;
    const snap: HudSnapshot = {
      mode: this.mode,
      heroId: this.hero.id,
      biomeId: this.biome.id,
      difficulty: this.difficulty,
      time: this.elapsedTime,
      targetTime: TARGET_RUN_SECONDS,
      wave: this.getCurrentWave(),
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      xp: this.xp,
      xpToNext: this.xpToNext,
      level: this.level,
      kills: this.kills,
      essenceRun: this.essenceRun,
      combo: this.combo,
      comboTimerPct: this.combo > 0 ? Math.max(0, Math.min(1, this.comboTimer / this.comboMaxTimer)) : 0,
      comboMultiplier: this.getComboMeta(this.combo).mult,
      comboTierLabel: this.getComboMeta(this.combo).label,
      nextComboMilestone: this.getNextComboMilestone(this.combo),
      comboCrystalsEarned: this.comboCrystalsRun,
      comboMilestonePulse: this.comboMilestonePulse,
      dashCharge: 1 - Math.min(1, this.dashCooldown / this.dashMaxCooldown),
      dashReady: this.dashCooldown <= 0,
      bossActive: Boolean(boss),
      bossName: boss?.arch.name ?? this.biome.bossName,
      bossElement: boss?.bossElement ?? this.biome.bossElement,
      bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 1,
      bossPhase: boss ? (boss.bossPhase ?? 1) : 1,
      bossIsFinal: Boolean(boss?.isFinalBoss),
      eliteActive: Boolean(elite),
      eliteName: elite?.arch.name ?? '',
      eliteElement: elite?.arch.element ?? this.biome.bossElement,
      eliteHp: elite ? Math.max(0, Math.ceil(elite.hp)) : 0,
      eliteMaxHp: elite ? elite.maxHp : 1,
      elitePhase: elite ? (elite.bossPhase ?? 1) : 1,
      warning: this.warning,
      moves: this.moves.map((m) => ({ ...m })),
      relics: this.relics.map((r) => ({ ...r })),
      companions: this.companions.map((c) => ({ id: c.id, shiny: c.shiny })),
      rerollsLeft: this.rerollsLeft,
      levelUpChoices: this.levelUpChoices,
      chestReward: this.chestReward,
      runSummary: this.runSummary,
      hordeRage: this.hordeRage,
      hordeRageMax: this.hordeRageMax,
      hordeRageActive: this.hordeRageActive,
      hordeRageTimer: this.hordeRageTimer,
      hordeRageDuration: this.hordeRageDuration,
      hordeRageCount: this.hordeRageCount,
      toastMessage: this.toastMessage,
      autoAim: this.save.settings.autoAim,
      muted: this.save.settings.muted,
      miniMode: this.miniMode,
      fpsEstimate: Math.round(this.fpsSamples),
    };
    if (force || this.mode === 'PLAYING') {
      this.onSnapshot(snap);
    }
  }

  private render() {
    const shakeMag = this.shakeTime > 0 ? this.shakeStrength * Math.min(1, this.shakeTime * 5) : 0;

    this.world3d.render({
      titleMode: this.mode === 'TITLE_MENU',
      elapsedTime: this.elapsedTime,
      dt: this.lastDt,
      hero: this.hero,
      biome: this.biome,
      forgeLevel: this.save.forgeLevel,
      forgeElement: this.save.forgeElement,
      heroVisualMods: computeHeroVisualMods(this.save, this.hordeRageActive, this.heroOverchargeTimer > 0),
      hordeRageActive: this.hordeRageActive,
      overchargeActive: this.heroOverchargeTimer > 0,
      px: this.px,
      py: this.py,
      pvx: this.pvx,
      pvy: this.pvy,
      facingAngle: this.facingAngle,
      hurtFlash: this.hurtFlash,
      heroAttackTimer: this.heroAttackTimer,
      heroAttackDuration: this.heroAttackDuration,
      heroAttackColor: this.heroAttackColor,
      heroAttackHand: this.heroAttackHand,
      shakeMag,
      enemies: this.enemies,
      companions: this.companions.map((c) => ({
        id: c.id,
        shiny: c.shiny,
        def: getCreatureById(c.id),
        x: c.x,
        y: c.y,
        facing: c.facing,
        facingAngle: c.facingAngle,
        attackPulse: Math.min(1, c.attackPulse),
        joyPulse: Math.min(1, c.joyPulse),
        rageActive: this.hordeRageActive,
        chargeRatio: (c.castCount % (c.level >= 7 ? 2 : 3)) / (c.level >= 7 ? 2 : 3),
        level: c.level,
      })),
      projectiles: this.projectiles,
      areas: this.areas,
      pickups: this.pickups.map((pk) => ({
        ref: pk,
        x: pk.x,
        y: pk.y,
        kind: pk.kind,
        color: pk.color,
      })),
      particles: this.particles,
      floatingNumbers: this.save.settings.showDamageNumbers ? this.floatingNumbers : [],
    });
  }

}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}
