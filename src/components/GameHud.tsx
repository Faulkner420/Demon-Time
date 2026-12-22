import { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Volume2,
  VolumeX,
  Minimize2,
  Maximize2,
  Crosshair,
  Wind,
  Star,
  Crown,
  Flame,
  AlertTriangle,
  Diamond,
  Zap,
} from 'lucide-react';
import {
  ELEMENT_META,
  getBiomeById,
  getHeroById,
  getMoveById,
  getRelicById,
} from '../game/data';
import type { HudSnapshot } from '../game/types';
import { ElementIcon } from './CreaturePortrait';

interface GameHudProps {
  snap: HudSnapshot;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleAutoAim: () => void;
  onToggleMiniMode: () => void;
  onDash: () => void;
  onJoystick: (dx: number, dy: number) => void;
  onMinimapCanvas: (el: HTMLCanvasElement | null) => void;
  onToggleMinimapZoom: () => number;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function GameHud({
  snap,
  onPause,
  onToggleMute,
  onToggleAutoAim,
  onToggleMiniMode,
  onDash,
  onJoystick,
  onMinimapCanvas,
  onToggleMinimapZoom,
}: GameHudProps) {
  const hero = getHeroById(snap.heroId);
  const biome = getBiomeById(snap.biomeId);
  const xpPct = Math.min(100, (snap.xp / Math.max(1, snap.xpToNext)) * 100);
  const hpPct = Math.min(100, (snap.hp / Math.max(1, snap.maxHp)) * 100);
  const bossPct = Math.min(100, (snap.bossHp / Math.max(1, snap.bossMaxHp)) * 100);
  const elitePct = Math.min(100, (snap.eliteHp / Math.max(1, snap.eliteMaxHp)) * 100);
  const ragePct = Math.min(100, (snap.hordeRage / Math.max(1, snap.hordeRageMax)) * 100);
  const rageActive = snap.hordeRageActive;
  const [minimapWide, setMinimapWide] = useState(false);

  // Smooth delayed damage trail behind instant boss/elite HP drops
  const [bossTrailPct, setBossTrailPct] = useState(bossPct);
  const [eliteTrailPct, setEliteTrailPct] = useState(elitePct);

  useEffect(() => {
    if (!snap.bossActive) {
      setBossTrailPct(100);
      return;
    }
    if (bossPct >= bossTrailPct) {
      setBossTrailPct(bossPct);
      return;
    }
    const t = window.setTimeout(() => setBossTrailPct(bossPct), 180);
    return () => window.clearTimeout(t);
  }, [bossPct, bossTrailPct, snap.bossActive]);

  useEffect(() => {
    if (!snap.eliteActive) {
      setEliteTrailPct(100);
      return;
    }
    if (elitePct >= eliteTrailPct) {
      setEliteTrailPct(elitePct);
      return;
    }
    const t = window.setTimeout(() => setEliteTrailPct(elitePct), 160);
    return () => window.clearTimeout(t);
  }, [elitePct, eliteTrailPct, snap.eliteActive]);

  // Touch Virtual Joystick state
  const joyRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyActiveRef = useRef(false);

  const handleJoyMove = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);
    const kx = dist > 2 ? Math.cos(ang) * clamped : 0;
    const ky = dist > 2 ? Math.sin(ang) * clamped : 0;
    setJoyKnob({ x: kx, y: ky });
    onJoystick(kx / maxR, ky / maxR);
  };

  if (snap.miniMode) {
    // Signature Lumanto F10 Taskbar Mini Mode strip
    return (
      <div className="fixed bottom-4 right-4 z-30 lumanto-panel rounded-xl px-5 py-3 flex items-center gap-5 pointer-events-auto shadow-2xl">
        <div className="flex flex-col min-w-[144px]">
          <div className="flex items-center justify-between text-sm font-semibold text-[#f6e8c8]">
            <span>{hero.name}</span>
            <span className="font-mono-nums text-[#f0c46c]">Lv.{snap.level}</span>
          </div>
          <div className="h-2 bg-[#0a1410] rounded-full overflow-hidden mt-1.5">
            <div className="h-full bg-[#e05b4d]" style={{ width: `${hpPct}%` }} />
          </div>
          <div className="h-1.5 bg-[#0a1410] rounded-full overflow-hidden mt-1">
            <div className="h-full bg-[#68e0b0]" style={{ width: `${xpPct}%` }} />
          </div>
          <div className="h-1.5 bg-[#0a1410] rounded-full overflow-hidden mt-1">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${ragePct}%`,
                background: rageActive
                  ? 'linear-gradient(90deg, #dc2626 0%, #ff5722 60%, #ffe066 100%)'
                  : 'linear-gradient(90deg, #9a3412 0%, #f59e0b 100%)',
              }}
            />
          </div>
        </div>
        <div className="text-sm font-mono-nums text-[#dfd3b8] leading-snug">
          <div>{formatClock(snap.time)} · W{snap.wave}</div>
          <div className="text-[#f0c46c]">{snap.kills} kills · {snap.essenceRun}e</div>
        </div>
        <button
          onClick={onToggleMiniMode}
          aria-label="Expand from Mini Mode"
          className="p-2.5 rounded-xl lumanto-btn-ghost cursor-pointer"
        >
          <Maximize2 className="w-5 h-5" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
      {/* Top XP Bar + Compact Telemetry Strip */}
      <div>
        <div className="w-full h-3 bg-[#08120e]/85 border-b border-[#d9a043]/30 relative overflow-hidden">
          <div
            className="h-full transition-all duration-150"
            style={{
              width: `${xpPct}%`,
              background: 'linear-gradient(90deg, #35a87a 0%, #6ff0bc 65%, #f5cf66 100%)',
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-4 px-5 md:px-7 pt-3.5">
          {/* Left: Region, Wave & Difficulty */}
          <div className="flex items-center gap-3 text-sm md:text-base text-[#f3ead8] px-3.5 py-1.5 rounded-xl bg-[#09130f]/60 backdrop-blur-sm border border-[#d9a043]/30 shadow-lg">
            <span className="font-display font-bold text-base md:text-xl text-[#f6e8c8]">
              {biome.name}
            </span>
            <span className="text-[#d9a043]/65">·</span>
            <span className="font-mono-nums font-semibold">Wave {snap.wave}</span>
            <span className="hidden sm:inline text-[#d9a043]/65">·</span>
            <span
              className={`hidden sm:inline font-semibold capitalize ${
                snap.difficulty === 'hell'
                  ? 'text-[#ff8773]'
                  : snap.difficulty === 'hard'
                    ? 'text-[#f0ad5e]'
                    : 'text-[#d8ccb2]'
              }`}
            >
              {snap.difficulty}
            </span>
          </div>

          {/* Center: Run Timer */}
          <div className="font-mono-nums text-2xl md:text-3xl font-bold tracking-wide leading-none text-[#faf0d6] px-4 py-1.5 rounded-xl bg-[#09130f]/60 backdrop-blur-sm border border-[#d9a043]/30 shadow-lg">
            {formatClock(snap.time)}
          </div>

          {/* Right: Kills, Essence & Quick Controls */}
          <div className="flex items-center gap-2.5 pointer-events-auto">
            <div className="hidden sm:flex items-center gap-3 text-sm md:text-base font-mono-nums font-semibold text-[#f2e7ce] px-3.5 py-1.5 rounded-xl bg-[#09130f]/60 backdrop-blur-sm border border-[#d9a043]/30 shadow-lg">
              <span>{snap.kills} kills</span>
              <span className="text-[#d9a043]/65">·</span>
              <span className="text-[#f5cb66]">{snap.essenceRun} Essence</span>
            </div>
            <button
              onClick={onToggleAutoAim}
              title={snap.autoAim ? 'Auto-Aim Active' : 'Manual Pointer Aim Active'}
              className="p-2.5 rounded-xl lumanto-btn-ghost cursor-pointer"
            >
              <Crosshair className={`w-5 h-5 ${snap.autoAim ? 'text-[#73e8a7]' : 'text-[#f0c46c]'}`} />
            </button>
            <button
              onClick={onToggleMiniMode}
              title="Mini Mode (F10)"
              className="hidden sm:inline-flex p-2.5 rounded-xl lumanto-btn-ghost cursor-pointer"
            >
              <Minimize2 className="w-5 h-5" />
            </button>
            <button
              onClick={onToggleMute}
              title={snap.muted ? 'Unmute' : 'Mute'}
              className="p-2.5 rounded-xl lumanto-btn-ghost cursor-pointer"
            >
              {snap.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
            <button
              onClick={onPause}
              title="Pause (Esc)"
              className="p-2.5 rounded-xl lumanto-btn-ghost cursor-pointer"
            >
              <Pause className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Stylish Antique-Gold Circular Compass Minimap (top-right, click to toggle zoom) */}
        <div className="fixed top-[76px] md:top-[84px] right-5 md:right-7 z-20 pointer-events-auto flex flex-col items-center select-none">
          <button
            type="button"
            onClick={() => {
              const nextRange = onToggleMinimapZoom();
              setMinimapWide(nextRange >= 46);
            }}
            title="Click to toggle Minimap Zoom"
            className="group relative w-[138px] h-[138px] md:w-[178px] md:h-[178px] rounded-full p-[4px] cursor-pointer transition-transform active:scale-95"
            style={{
              background:
                'linear-gradient(145deg, #f5d88c 0%, #b8842e 38%, #5e3f10 72%, #d9aa4e 100%)',
              boxShadow:
                '0 10px 30px rgba(0,0,0,0.72), inset 0 1px 2px rgba(255,244,204,0.65)',
            }}
          >
            {/* Recessed inner bezel & live canvas */}
            <div className="relative w-full h-full rounded-full overflow-hidden bg-[#07110d] ring-1 ring-[#050b08]">
              <canvas
                ref={onMinimapCanvas}
                className="w-full h-full block"
              />
            </div>

            {/* Forged Compass Pips (N/E/S/W) */}
            <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 rounded bg-[#140e06] border border-[#d9a043]/80 text-[11px] font-display font-bold tracking-wider text-[#ffe7a3] leading-[18px] shadow">
              N
            </span>
            <span className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-2.5 rotate-45 bg-[#d9a043] border border-[#3a2508]" />
            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#b8842e] border border-[#3a2508]" />
            <span className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-2.5 h-2.5 rotate-45 bg-[#d9a043] border border-[#3a2508]" />

            {/* Subtle zoom indicator tag */}
            <span className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-[2px] rounded bg-[#09120e]/85 text-[10px] font-mono-nums font-bold text-[#f0d592] opacity-90 group-hover:opacity-100">
              {minimapWide ? '1.6×' : '1×'}
            </span>
          </button>
        </div>

        {/* Horde Rage Active Screen-Edge Overdrive Vignette */}
        {!snap.warning && rageActive && (
          <div
            key={`rage_vig_${snap.hordeRageCount}`}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-10 animate-pulse"
            style={{
              boxShadow: 'inset 0 0 95px rgba(255, 87, 34, 0.28), inset 0 0 36px rgba(255, 200, 64, 0.16)',
            }}
          />
        )}

        {/* Dramatic Screen-Edge Encounter Warning Vignette */}
        {snap.warning && (
          <div
            key={`vig_${snap.warning.id}`}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-10 animate-pulse"
            style={{
              boxShadow:
                snap.warning.kind === 'final_boss' || snap.warning.phase === 3
                  ? 'inset 0 0 110px rgba(230, 48, 56, 0.42)'
                  : snap.warning.kind === 'boss'
                    ? 'inset 0 0 95px rgba(168, 85, 247, 0.38)'
                    : snap.warning.kind === 'phase'
                      ? `inset 0 0 90px ${ELEMENT_META[snap.warning.element].glow}`
                      : 'inset 0 0 70px rgba(240, 178, 66, 0.28)',
            }}
          />
        )}

        {/* Cinematic Boss Health Bar & Phase Indicator Ring */}
        {snap.bossActive && (() => {
          const elMeta = ELEMENT_META[snap.bossElement];
          const isRift = !snap.bossIsFinal;
          const phase = snap.bossPhase;
          const phaseColor = phase === 3 ? '#ff4254' : phase === 2 ? '#ff9f2e' : isRift ? '#c084fc' : elMeta.color;
          const phaseLabel = phase === 3 ? 'PHASE III · CATACLYSM' : phase === 2 ? 'PHASE II · ENRAGED' : 'PHASE I';
          const ringRadius = 22;
          const ringCirc = 2 * Math.PI * ringRadius;
          const ringOffset = ringCirc * (1 - bossPct / 100);

          return (
            <div className="max-w-2xl mx-auto px-4 mt-3.5">
              <div
                className="relative rounded-2xl px-5 py-3.5 border backdrop-blur-md shadow-2xl"
                style={{
                  background:
                    phase === 3
                      ? 'linear-gradient(180deg, rgba(46, 12, 16, 0.92) 0%, rgba(16, 8, 10, 0.95) 100%)'
                      : isRift
                        ? 'linear-gradient(180deg, rgba(32, 16, 54, 0.92) 0%, rgba(12, 8, 22, 0.95) 100%)'
                        : 'linear-gradient(180deg, rgba(16, 26, 22, 0.92) 0%, rgba(8, 13, 12, 0.95) 100%)',
                  borderColor:
                    phase === 3
                      ? 'rgba(255, 66, 84, 0.78)'
                      : isRift
                        ? 'rgba(192, 132, 252, 0.72)'
                        : 'rgba(217, 160, 67, 0.68)',
                  boxShadow:
                    phase === 3
                      ? '0 10px 34px rgba(0,0,0,0.7), 0 0 30px rgba(255, 66, 84, 0.36)'
                      : isRift
                        ? '0 10px 30px rgba(0,0,0,0.68), 0 0 24px rgba(168, 85, 247, 0.34)'
                        : `0 10px 30px rgba(0,0,0,0.65), 0 0 22px ${elMeta.softBg}`,
                }}
              >
                <div className="flex items-center gap-4">
                  {/* Ornate Circular Phase Indicator Ring */}
                  <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                    <svg viewBox="0 0 52 52" className="w-16 h-16 -rotate-90" aria-hidden="true">
                      <circle cx="26" cy="26" r={ringRadius} fill="rgba(8,12,11,0.9)" stroke="rgba(255,255,255,0.14)" strokeWidth="4.5" />
                      <circle
                        cx="26"
                        cy="26"
                        r={ringRadius}
                        fill="none"
                        stroke={phaseColor}
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        strokeDasharray={ringCirc}
                        strokeDashoffset={ringOffset}
                        className="transition-all duration-150"
                      />
                      {/* Phase divider ticks around ring at 33% and 66% */}
                      <circle cx="26" cy="4" r="2" fill="#ffe07d" />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <ElementIcon element={snap.bossElement} className="w-7 h-7" />
                    </div>
                    <span
                      className="absolute -bottom-1.5 px-2 py-[2px] rounded bg-[#0a120f] border font-mono-nums text-[11px] font-bold leading-none"
                      style={{ borderColor: phaseColor, color: phaseColor }}
                    >
                      P{phase}
                    </span>
                  </div>

                  {/* Boss Name, Phase Pips & Bar */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {snap.bossIsFinal ? (
                          <Crown className="w-5 h-5 text-[#ffd966] fill-[#ffd966]/40 shrink-0" />
                        ) : (
                          <Zap className="w-5 h-5 text-[#c084fc] fill-[#a855f7]/35 shrink-0" />
                        )}
                        <span className={`font-display font-bold text-base md:text-xl truncate drop-shadow ${isRift ? 'text-[#f3e8ff]' : 'text-[#fff1cc]'}`}>
                          {snap.bossName}
                        </span>
                        <span
                          className={`hidden sm:inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 border ${
                            isRift
                              ? 'bg-[#2e1065]/80 text-[#e9d5ff] border-[#a855f7]/45'
                              : 'bg-[#3b290e]/80 text-[#ffe699] border-[#d9a043]/45'
                          }`}
                        >
                          {isRift ? 'Rift Guardian' : 'Final Sovereign'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`text-xs font-bold uppercase tracking-wider ${phase === 3 ? 'animate-pulse' : ''}`}
                          style={{ color: phaseColor }}
                        >
                          {phaseLabel}
                        </span>
                        {/* 3 Phase Diamond Pips */}
                        <div className="hidden sm:flex items-center gap-1.5" aria-label={`Boss Phase ${phase}`}>
                          {[1, 2, 3].map((p) => {
                            const active = p <= 4 - phase;
                            return (
                              <span
                                key={p}
                                className="w-2.5 h-2.5 rotate-45 border transition-colors"
                                style={{
                                  backgroundColor: active ? phaseColor : 'transparent',
                                  borderColor: active ? '#fff4d2' : 'rgba(255,255,255,0.22)',
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Bar with trailing ghost damage + 33%/66% phase markers */}
                    <div className="relative h-5 rounded-full bg-[#070d0b] border border-[#d9a043]/45 overflow-hidden mt-2">
                      <div
                        className="absolute inset-y-0 left-0 bg-[#fff2d2]/55 transition-all duration-500 ease-out"
                        style={{ width: `${bossTrailPct}%` }}
                      />
                      <div
                        className="absolute inset-y-0 left-0 transition-all duration-100"
                        style={{
                          width: `${bossPct}%`,
                          background:
                            phase === 3
                              ? 'linear-gradient(90deg, #8f1422 0%, #ff3347 65%, #ff9c5a 100%)'
                              : phase === 2
                                ? 'linear-gradient(90deg, #a64914 0%, #ff9f2e 65%, #ffe066 100%)'
                                : isRift
                                  ? 'linear-gradient(90deg, #5b21b6 0%, #a855f7 58%, #f0abfc 100%)'
                                  : `linear-gradient(90deg, ${elMeta.color} 0%, #f5c95c 100%)`,
                        }}
                      />
                      {/* Phase divider notches */}
                      <div className="absolute inset-y-0 left-[33.3%] w-[2px] bg-[#080d0b]/90" />
                      <div className="absolute inset-y-0 left-[66.6%] w-[2px] bg-[#080d0b]/90" />
                      <span className="relative z-10 flex items-center justify-center h-full text-xs md:text-sm font-mono-nums font-bold text-[#fff8eb] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                        {snap.bossHp.toLocaleString()} / {snap.bossMaxHp.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Compact Elite Horde Commander Bar (shown when no Boss is active) */}
        {!snap.bossActive && snap.eliteActive && (() => {
          const elMeta = ELEMENT_META[snap.eliteElement];
          const phase = snap.elitePhase;
          const barColor = phase === 3 ? '#ff4d5e' : phase === 2 ? '#ff9f2e' : '#f0b84d';

          return (
            <div className="max-w-lg mx-auto px-4 mt-3.5">
              <div className="rounded-xl px-4 py-3 border border-[#d9a043]/55 bg-[#101c17]/90 backdrop-blur-md shadow-xl">
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="flex items-center gap-2 font-display font-bold text-[#ffe5a3] truncate">
                    <Flame className="w-4 h-4 shrink-0" style={{ color: elMeta.color }} />
                    {snap.eliteName}
                  </span>
                  <span className="font-mono-nums text-xs font-semibold text-[#e0c898] shrink-0">
                    {snap.eliteHp.toLocaleString()} / {snap.eliteMaxHp.toLocaleString()}
                  </span>
                </div>
                <div className="relative h-3.5 rounded-full bg-[#08100d] border border-[#d9a043]/40 overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 bg-[#fff2d2]/45 transition-all duration-500 ease-out"
                    style={{ width: `${eliteTrailPct}%` }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 transition-all duration-100"
                    style={{
                      width: `${elitePct}%`,
                      background: `linear-gradient(90deg, ${elMeta.color}, ${barColor})`,
                    }}
                  />
                  <div className="absolute inset-y-0 left-[33.3%] w-[2px] bg-[#08100d]/90" />
                  <div className="absolute inset-y-0 left-[66.6%] w-[2px] bg-[#08100d]/90" />
                </div>
              </div>
            </div>
          );
        })()}

        {/* Dramatic Spawn & Phase Warning Banner */}
        {snap.warning && (() => {
          const w = snap.warning;
          const elMeta = ELEMENT_META[w.element];
          const isDanger = w.kind === 'final_boss' || w.phase === 3;
          const isRiftWarn = w.kind === 'boss';
          const accent = isDanger ? '#ff4d5c' : isRiftWarn ? '#c084fc' : w.kind === 'elite' ? '#ffca57' : elMeta.color;

          return (
            <div key={w.id} className="fixed top-[20%] left-1/2 -translate-x-1/2 z-20 w-[min(94vw,700px)] px-4 pointer-events-none">
              <div
                className="relative py-4 px-7 text-center backdrop-blur-md overflow-hidden rounded-xl border"
                style={{
                  background: isDanger
                    ? 'linear-gradient(90deg, rgba(20,6,8,0.1) 0%, rgba(56,12,18,0.92) 20%, rgba(56,12,18,0.92) 80%, rgba(20,6,8,0.1) 100%)'
                    : isRiftWarn
                      ? 'linear-gradient(90deg, rgba(16,8,30,0.1) 0%, rgba(44,18,78,0.92) 20%, rgba(44,18,78,0.92) 80%, rgba(16,8,30,0.1) 100%)'
                      : 'linear-gradient(90deg, rgba(10,16,14,0.1) 0%, rgba(22,30,24,0.92) 20%, rgba(22,30,24,0.92) 80%, rgba(10,16,14,0.1) 100%)',
                  borderColor: `${accent}88`,
                  boxShadow: `0 14px 42px rgba(0,0,0,0.7), 0 0 34px ${accent}42`,
                }}
              >
                <div
                  className="absolute top-0 left-0 right-0 h-[2px]"
                  style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
                />
                <div
                  className="absolute bottom-0 left-0 right-0 h-[2px]"
                  style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
                />
                <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-bold uppercase tracking-[0.26em]" style={{ color: accent }}>
                  <AlertTriangle className="w-4 h-4" />
                  <span>{w.kind === 'final_boss' ? 'Final Sovereign' : w.kind === 'phase' ? 'Phase Shift' : w.kind === 'boss' ? 'Rift Guardian' : 'Horde Threat'}</span>
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="font-display text-3xl sm:text-4xl font-bold tracking-wider text-[#fff2d2] mt-1 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                  {w.title}
                </div>
                <div className="text-sm sm:text-base font-medium text-[#e0d3b6] mt-1">
                  {w.subtitle}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Toast Notification */}
        {snap.toastMessage && !snap.warning && (
          <div className="mt-3.5 flex justify-center">
            <div className="px-5 py-2 rounded-xl bg-[#0d1c17]/90 border border-[#d9a043]/50 text-sm font-semibold text-[#f8e6b8] shadow-xl">
              {snap.toastMessage}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Bar: Hero Status + Active Moves / Relics */}
      <div className="flex items-end justify-between gap-5 px-5 md:px-7 pb-5">
        <div className="flex items-end gap-4 pointer-events-auto">
          {/* Hero Portrait & Level */}
          <div className="relative w-[76px] h-[76px] md:w-[88px] md:h-[88px] rounded-2xl overflow-hidden border-2 border-[#d9a043]/65 bg-[#12241d] shrink-0 shadow-2xl">
            {hero.portraitUrl ? (
              <img
                src={hero.portraitUrl}
                alt={hero.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <ElementIcon element={hero.primaryElement} className="w-10 h-10" />
              </div>
            )}
            <div className="absolute bottom-0 right-0 px-2 py-0.5 rounded-tl-lg bg-[#0a1310]/92 text-xs md:text-sm font-mono-nums font-bold text-[#f5cf66]">
              {snap.level}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {/* Active Horde Rage Meter (fills on monster defeats; boosts companion ATK SPD & drop rates) */}
            <div
              key={rageActive ? `rage_on_${snap.hordeRageCount}` : 'rage_off'}
              className={`w-[280px] sm:w-[348px] md:w-[412px] rounded-lg px-3 py-1.5 border backdrop-blur-md transition-all ${
                rageActive
                  ? 'bg-[#2a0c0c]/88 border-[#ff6b3d]/85 shadow-[0_0_24px_rgba(255,87,34,0.48)]'
                  : 'bg-[#0b1310]/82 border-[#d9a043]/40 shadow-lg'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] md:text-xs leading-none mb-1.5">
                <span
                  className={`flex items-center gap-1.5 font-display font-bold uppercase tracking-[0.12em] ${
                    rageActive ? 'text-[#ffe066] animate-pulse' : 'text-[#f2be68]'
                  }`}
                >
                  <Flame className={`w-3.5 h-3.5 ${rageActive ? 'text-[#ff6b3d]' : 'text-[#f59e0b]'}`} />
                  {rageActive ? 'Horde Rage!' : 'Horde Rage'}
                </span>
                <span className="flex items-center gap-2 font-mono-nums font-bold">
                  <span
                    className={`hidden sm:inline-flex items-center gap-1 text-[10px] md:text-[11px] ${
                      rageActive ? 'text-[#ffd966]' : 'text-[#c4b494]'
                    }`}
                  >
                    <Zap className="w-3 h-3" />
                    {rageActive ? '2× PET SPD · 2× DROPS' : 'MAX: 2× SPD & DROPS'}
                  </span>
                  <span className={rageActive ? 'text-[#fff3c4]' : 'text-[#f5d58e]'}>
                    {rageActive ? `${snap.hordeRageTimer.toFixed(1)}s` : `${Math.round(ragePct)}%`}
                  </span>
                </span>
              </div>
              <div className="relative h-2.5 md:h-3 rounded-full bg-[#070b0a] border border-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-100"
                  style={{
                    width: `${ragePct}%`,
                    background: rageActive
                      ? 'linear-gradient(90deg, #b91c1c 0%, #ff5722 50%, #fde047 100%)'
                      : 'linear-gradient(90deg, #9a3412 0%, #ea580c 45%, #fbbf24 100%)',
                    boxShadow: rageActive ? '0 0 12px rgba(255, 115, 36, 0.8)' : undefined,
                  }}
                />
                {/* Quarter-charge notches */}
                <div className="absolute inset-y-0 left-[25%] w-px bg-[#070b0a]/75" />
                <div className="absolute inset-y-0 left-[50%] w-px bg-[#070b0a]/75" />
                <div className="absolute inset-y-0 left-[75%] w-px bg-[#070b0a]/75" />
              </div>
            </div>

            {/* HP Bar + Dash Meter */}
            <div className="flex items-center gap-2.5">
              <div className="w-52 sm:w-64 md:w-80 h-6 md:h-7 rounded-lg bg-[#0a1410]/90 border border-[#d9a043]/45 overflow-hidden relative shadow-lg">
                <div
                  className="h-full transition-all duration-120"
                  style={{
                    width: `${hpPct}%`,
                    background:
                      hpPct < 30
                        ? 'linear-gradient(90deg, #b8322a, #f25f52)'
                        : 'linear-gradient(90deg, #2b8f5e, #5cd68c)',
                  }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-xs md:text-sm font-mono-nums font-bold text-[#fff8e8] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  {snap.hp} / {snap.maxHp}
                </span>
              </div>

              <button
                onClick={onDash}
                title="Dash (Space)"
                className={`h-8 md:h-9 px-3 md:px-3.5 rounded-lg text-xs md:text-sm font-semibold flex items-center gap-1.5 border cursor-pointer transition-colors shadow-lg ${
                  snap.dashReady
                    ? 'bg-[#d9a043]/28 border-[#f0c46c]/70 text-[#fae3a7]'
                    : 'bg-[#0e1b16]/85 border-white/15 text-[#9eb0a5]'
                }`}
              >
                <Wind className="w-4 h-4" />
                <span>{snap.dashReady ? 'Dash' : `${Math.round(snap.dashCharge * 100)}%`}</span>
              </button>
            </div>

            {/* Moves & Relics Slots */}
            <div className="flex flex-wrap items-center gap-2">
              {snap.moves.map((m) => {
                const def = getMoveById(m.id);
                return (
                  <div
                    key={m.id}
                    title={`${m.evolved ? def.evolvedName : def.name} (Lv.${m.level})`}
                    className={`w-10 h-10 md:w-12 md:h-12 rounded-xl flex flex-col items-center justify-center relative border shadow-md ${
                      m.evolved
                        ? 'bg-[#3d2f14]/92 border-[#ffd966] shadow-[0_0_12px_rgba(255,217,102,0.45)]'
                        : 'bg-[#11221c]/90 border-[#d9a043]/40'
                    }`}
                  >
                    <ElementIcon element={def.element} className="w-5 h-5 md:w-6 md:h-6" />
                    <span className="absolute -bottom-1 -right-1 px-1.5 rounded bg-[#0a1310] border border-[#d9a043]/35 text-[10px] md:text-[11px] font-mono-nums font-bold text-[#f6e4b8] leading-tight">
                      {m.evolved ? <Star className="w-3 h-3 text-[#ffd966] fill-[#ffd966] my-[1px]" /> : m.level}
                    </span>
                  </div>
                );
              })}

              {snap.relics.length > 0 && <div className="w-px h-8 bg-[#d9a043]/30 mx-0.5" />}

              {snap.relics.map((r) => {
                const def = getRelicById(r.id);
                return (
                  <div
                    key={r.id}
                    title={`${def.name} (Lv.${r.level})`}
                    className="w-9 h-9 md:w-10 md:h-10 rounded-lg flex items-center justify-center relative bg-[#152620]/86 border border-white/20 shadow-md"
                  >
                    <ElementIcon element={def.element} className="w-4 h-4 md:w-5 md:h-5" />
                    <span className="absolute -bottom-1 -right-1 px-1 rounded bg-[#0a1310] border border-white/15 text-[9px] md:text-[10px] font-mono-nums font-semibold text-[#cfd8ce] leading-tight">
                      {r.level}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mobile Touch Virtual Joystick */}
        <div
          ref={joyRef}
          onPointerDown={(e) => {
            joyActiveRef.current = true;
            (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
            handleJoyMove(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!joyActiveRef.current) return;
            handleJoyMove(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            joyActiveRef.current = false;
            setJoyKnob({ x: 0, y: 0 });
            onJoystick(0, 0);
          }}
          onPointerCancel={() => {
            joyActiveRef.current = false;
            setJoyKnob({ x: 0, y: 0 });
            onJoystick(0, 0);
          }}
          className="md:hidden pointer-events-auto relative w-28 h-28 rounded-full bg-[#0d1c17]/60 border-2 border-[#d9a043]/40 flex items-center justify-center touch-none shadow-xl"
        >
          <div
            className="w-12 h-12 rounded-full bg-[#d9a043]/70 border-2 border-[#fae3a7]/85 shadow-md"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>

        {/* Dynamic Combat Combo Multiplier Streak Counter */}
        {snap.combo >= 3 && (() => {
          const mult = snap.comboMultiplier;
          const isMythic = snap.combo >= 200;
          const isInfernal = snap.combo >= 100;
          const isSavage = snap.combo >= 50;
          const isRelentless = snap.combo >= 25;
          const accent = isMythic
            ? '#ff6be0'
            : isInfernal
              ? '#ff4d5c'
              : isSavage
                ? '#ff9d3b'
                : isRelentless
                  ? '#ffd966'
                  : '#8ce8b2';
          const timerPct = Math.round(snap.comboTimerPct * 100);
          const remainingToNext = Math.max(0, snap.nextComboMilestone - snap.combo);

          return (
            <div
              key={`combo_${snap.comboMilestonePulse}`}
              className="hidden sm:flex flex-col items-end gap-1 select-none"
            >
              <div
                className="relative rounded-2xl px-5 py-3.5 border backdrop-blur-md min-w-[232px] md:min-w-[264px] shadow-2xl transition-colors"
                style={{
                  background: isInfernal
                    ? 'linear-gradient(135deg, rgba(44, 12, 18, 0.92) 0%, rgba(14, 9, 12, 0.95) 100%)'
                    : 'linear-gradient(135deg, rgba(16, 28, 23, 0.9) 0%, rgba(8, 15, 13, 0.94) 100%)',
                  borderColor: `${accent}88`,
                  boxShadow: `0 12px 30px rgba(0,0,0,0.65), 0 0 ${isInfernal ? 28 : 18}px ${accent}3a`,
                }}
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em]"
                    style={{ color: accent }}
                  >
                    <Flame className={`w-4 h-4 ${isInfernal ? 'animate-pulse' : ''}`} />
                    {snap.comboTierLabel}
                  </span>
                  <span
                    className="font-mono-nums text-xs md:text-sm font-extrabold px-2 py-0.5 rounded bg-[#08100d]/85 border"
                    style={{ color: accent, borderColor: `${accent}55` }}
                  >
                    ×{mult.toFixed(2)} DMG
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-4 mt-1.5">
                  <span
                    className="font-mono-nums text-4xl md:text-5xl font-black leading-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]"
                    style={{ color: accent }}
                  >
                    {snap.combo}
                    <span className="text-xl md:text-2xl ml-0.5 opacity-85">×</span>
                  </span>

                  <div className="text-right text-xs font-mono-nums leading-snug">
                    <div className="text-[#d9cbb0]">
                      Next <Diamond className="inline w-3 h-3 text-[#7fe3ff] -mt-0.5" /> in{' '}
                      <span className="text-[#fff2d2] font-bold">{remainingToNext}</span>
                    </div>
                    {snap.comboCrystalsEarned > 0 && (
                      <div className="text-[#7fe3ff] font-bold mt-0.5">
                        +{snap.comboCrystalsEarned} streak gems
                      </div>
                    )}
                  </div>
                </div>

                {/* Decaying Streak Timer Bar */}
                <div className="h-2.5 rounded-full bg-[#070d0b] overflow-hidden mt-2.5 border border-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-75"
                    style={{
                      width: `${timerPct}%`,
                      background: `linear-gradient(90deg, ${accent}aa 0%, #fff2c2 100%)`,
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
