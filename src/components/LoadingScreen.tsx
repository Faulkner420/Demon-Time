import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import imgThrone from '../assets/images/loading_demon_hourglass_throne_1797862806244.jpg';
import imgEclipseGate from '../assets/images/loading_hourglass_eclipse_gate_1797862807829.jpg';
import imgSanctumSand from '../assets/images/loading_hourglass_sanctum_sand_1797862808144.jpg';
import imgRiftCitadel from '../assets/images/loading_demon_rift_citadel_1797862808282.jpg';

export interface LoadingScreenArt {
  src: string;
  caption: string;
  accent: string;
}

const LOADING_ARTS: LoadingScreenArt[] = [
  {
    src: imgThrone,
    caption: 'The Hourglass Throne awaits the next Vigil.',
    accent: '#fbbf24',
  },
  {
    src: imgEclipseGate,
    caption: 'When the eclipse aligns, the breach widens.',
    accent: '#c084fc',
  },
  {
    src: imgSanctumSand,
    caption: 'Every grain of sand buys another breath against the dark.',
    accent: '#f59e0b',
  },
  {
    src: imgRiftCitadel,
    caption: 'Ancient demons stir beneath the Rift Citadel.',
    accent: '#f97316',
  },
];

const LORE_TIPS: string[] = [
  'Rift Guardians tear open the realm at 2:00 and 4:00 — watch the floor runes to dodge their slam.',
  'Socketed gems and weapon rarity shine directly on your hero’s blades, bow, staff, and shield.',
  'Feed duplicate drops or excess spirit stones to your companions to unlock stronger stats.',
  'Complete Daily Bounties before midnight reset for bonus Crystals, Essence, gems, and rare gear.',
  'Hold Space to dash through enemy swarms when Overcharge or Horde Rage ignites.',
  'Higher difficulties multiply loot rewards — Hell mode guarantees bonus forging stones.',
  'Defeat the 6:00 Sovereign Guardian to claim the realm and unlock its Bestiary rewards.',
];

// Deterministic ember/sand motes so positions never jitter across renders
const MOTES = Array.from({ length: 18 }, (_, i) => ({
  left: ((i * 53 + 11) % 96) + 2,
  size: 2 + (i % 3) * 1.4,
  delay: (i * 0.45) % 4,
  duration: 5 + (i % 4) * 1.4,
  isGold: i % 3 !== 0,
}));

export interface LoadingScreenProps {
  visible: boolean;
  progress: number; // 0..100
  mode: 'boot' | 'launch';
  realmName?: string;
  difficultyLabel?: string;
  artSeed?: number;
}

export function LoadingScreen({
  visible,
  progress,
  mode,
  realmName,
  difficultyLabel,
  artSeed = 0,
}: LoadingScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [tipIndex, setTipIndex] = useState(() => artSeed % LORE_TIPS.length);

  const selectedArt = useMemo(
    () => LOADING_ARTS[Math.abs(artSeed) % LOADING_ARTS.length],
    [artSeed]
  );

  useEffect(() => {
    setImgFailed(false);
  }, [selectedArt.src]);

  useEffect(() => {
    if (!visible) return;
    setTipIndex(Math.abs(artSeed) % LORE_TIPS.length);
    const id = window.setInterval(() => {
      setTipIndex((i) => (i + 1) % LORE_TIPS.length);
    }, 3800);
    return () => window.clearInterval(id);
  }, [visible, artSeed]);

  const clamped = Math.max(0, Math.min(100, progress));
  // Upper chamber drains from 1 -> 0, lower fills from 0 -> 1
  const drainRatio = clamped / 100;
  const topHeight = Math.max(0, 26 * (1 - drainRatio * 0.88));
  const topY = 48 - topHeight;
  const botHeight = Math.max(2, 26 * (0.12 + drainRatio * 0.88));
  const botY = 92 - botHeight;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="demontime-loading"
          initial={{ opacity: mode === 'boot' ? 1 : 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#06040a] select-none pointer-events-auto"
          role="status"
          aria-live="polite"
          aria-label="Loading DemonTime"
        >
          {/* Full-bleed dark fantasy artwork with subtle slow push-in */}
          {!imgFailed && (
            <motion.img
              key={selectedArt.src}
              src={selectedArt.src}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              initial={{ scale: 1.03 }}
              animate={{ scale: 1.1 }}
              transition={{ duration: 8, ease: 'easeOut' }}
              className="absolute inset-0 w-full h-full object-cover object-center brightness-[0.82] saturate-[1.08]"
            />
          )}

          {/* Atmospheric fallback & cinematic scrim */}
          <div
            className="absolute inset-0"
            style={{
              background: imgFailed
                ? 'radial-gradient(circle at 50% 35%, #2a132d 0%, #120918 48%, #050408 100%)'
                : 'radial-gradient(circle at 50% 42%, rgba(251,191,36,0.08) 0%, rgba(10,6,16,0.42) 48%, rgba(4,3,8,0.92) 100%)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(5,4,9,0.72) 0%, rgba(5,4,9,0.12) 32%, rgba(5,4,9,0.28) 64%, rgba(4,3,8,0.95) 100%)',
            }}
          />

          {/* Subtle golden sand / demon ember motes */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {MOTES.map((m, idx) => (
              <motion.span
                key={idx}
                className="absolute rounded-full"
                style={{
                  left: `${m.left}%`,
                  bottom: '-12px',
                  width: `${m.size}px`,
                  height: `${m.size}px`,
                  background: m.isGold ? '#fbbf24' : '#f97316',
                  boxShadow: m.isGold
                    ? '0 0 10px rgba(251,191,36,0.8)'
                    : '0 0 10px rgba(249,115,22,0.8)',
                }}
                initial={{ y: 0, opacity: 0 }}
                animate={{ y: '-105vh', opacity: [0, 0.85, 0.6, 0] }}
                transition={{
                  duration: m.duration,
                  delay: m.delay,
                  repeat: Infinity,
                  ease: 'linear',
                }}
              />
            ))}
          </div>

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between px-6 md:px-12 pt-7">
            <div className="font-display text-xl md:text-2xl font-extrabold tracking-tight text-white flex items-center gap-0.5 drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]">
              <span>DEMON</span>
              <span className="text-[#fbbf24]">TIME</span>
              <span className="text-[10px] font-sans font-semibold text-slate-300 align-top ml-0.5 -mt-2">
                ™
              </span>
            </div>
            <div className="text-xs font-medium tracking-[0.18em] uppercase text-[#e6c98a]/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
              {mode === 'launch' ? 'Entering Realm' : 'Awakening Vigil'}
            </div>
          </div>

          {/* Center Hourglass Emblem & Title */}
          <div className="relative z-10 flex flex-col items-center text-center px-6 -mt-4">
            <div className="relative flex items-center justify-center mb-4">
              <div
                className="absolute w-32 h-32 rounded-full blur-2xl opacity-55"
                style={{
                  background: `radial-gradient(circle, ${selectedArt.accent} 0%, transparent 72%)`,
                }}
              />
              <motion.svg
                width="96"
                height="112"
                viewBox="0 0 80 100"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="relative drop-shadow-[0_8px_28px_rgba(251,191,36,0.35)]"
                animate={{ y: [0, -4, 0] }}
                transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
              >
                <defs>
                  <clipPath id="hg-top-glass">
                    <path d="M18 14 H62 C62 34 46 44 42 49 H38 C34 44 18 34 18 14 Z" />
                  </clipPath>
                  <clipPath id="hg-bot-glass">
                    <path d="M38 51 H42 C46 56 62 66 62 86 H18 C18 66 34 56 38 51 Z" />
                  </clipPath>
                  <linearGradient id="hg-gold" x1="0" y1="0" x2="80" y2="100" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#fde68a" />
                    <stop offset="48%" stopColor="#d99429" />
                    <stop offset="100%" stopColor="#924e10" />
                  </linearGradient>
                  <linearGradient id="hg-sand" x1="40" y1="18" x2="40" y2="92" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="60%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#ea580c" />
                  </linearGradient>
                </defs>

                {/* Glass tint */}
                <path
                  d="M18 14 H62 C62 34 46 44 42 49 H38 C34 44 18 34 18 14 Z"
                  fill="rgba(16,12,26,0.68)"
                  stroke="rgba(253,230,138,0.55)"
                  strokeWidth="1.5"
                />
                <path
                  d="M38 51 H42 C46 56 62 66 62 86 H18 C18 66 34 56 38 51 Z"
                  fill="rgba(16,12,26,0.68)"
                  stroke="rgba(253,230,138,0.55)"
                  strokeWidth="1.5"
                />

                {/* Top sand draining */}
                <g clipPath="url(#hg-top-glass)">
                  <rect x="14" y={topY} width="52" height={topHeight + 4} fill="url(#hg-sand)" opacity="0.95" />
                </g>

                {/* Bottom sand filling */}
                <g clipPath="url(#hg-bot-glass)">
                  <rect x="14" y={botY} width="52" height={botHeight + 4} fill="url(#hg-sand)" opacity="0.95" />
                </g>

                {/* Falling sand stream */}
                {drainRatio < 0.99 && (
                  <motion.line
                    x1="40"
                    y1="49"
                    x2="40"
                    y2="88"
                    stroke="#fde047"
                    strokeWidth="2.1"
                    strokeDasharray="4 3"
                    animate={{ strokeDashoffset: [0, -14] }}
                    transition={{ duration: 0.65, repeat: Infinity, ease: 'linear' }}
                  />
                )}

                {/* Ornate top & bottom frames */}
                <rect x="10" y="6" width="60" height="8" rx="3" fill="url(#hg-gold)" />
                <rect x="10" y="86" width="60" height="8" rx="3" fill="url(#hg-gold)" />
                {/* Side demon-horn pillars */}
                <path d="M14 14 L14 86" stroke="url(#hg-gold)" strokeWidth="2.8" strokeLinecap="round" />
                <path d="M66 14 L66 86" stroke="url(#hg-gold)" strokeWidth="2.8" strokeLinecap="round" />
                <circle cx="14" cy="50" r="3" fill="#fde68a" />
                <circle cx="66" cy="50" r="3" fill="#fde68a" />
              </motion.svg>
            </div>

            {mode === 'launch' && realmName ? (
              <>
                <div className="text-xs font-mono-nums uppercase tracking-[0.22em] text-[#fbbf24] mb-1.5 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                  {difficultyLabel ? `${difficultyLabel} Difficulty` : 'Realm Hunt'}
                </div>
                <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-[#fff6e0] drop-shadow-[0_6px_28px_rgba(0,0,0,0.95)]">
                  {realmName}
                </h1>
              </>
            ) : (
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-[#fff6e0] drop-shadow-[0_6px_28px_rgba(0,0,0,0.95)]">
                Sands of the Rift
              </h1>
            )}
            <p className="text-sm text-[#e6d7b4]/90 mt-2 max-w-lg drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              {selectedArt.caption}
            </p>
          </div>

          {/* Bottom Progress Bar & Lore Tip */}
          <div className="relative z-10 w-full max-w-3xl mx-auto px-6 md:px-10 pb-9 md:pb-11 space-y-4">
            <div className="flex items-end justify-between gap-4 text-xs">
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#fbbf24]/90 mb-1">
                  Vigil Lore
                </div>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={tipIndex}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.28 }}
                    className="text-xs sm:text-[13px] text-[#e8dfd0] leading-relaxed"
                  >
                    {LORE_TIPS[tipIndex]}
                  </motion.p>
                </AnimatePresence>
              </div>
              <span className="font-mono-nums text-sm font-bold text-[#fde68a] shrink-0">
                {Math.round(clamped)}%
              </span>
            </div>

            {/* Ornate gilded progress track */}
            <div className="relative h-2.5 rounded-full bg-black/75 border border-[#fbbf24]/35 overflow-hidden shadow-[inset_0_2px_8px_rgba(0,0,0,0.85),0_0_20px_rgba(251,191,36,0.12)]">
              <motion.div
                className="h-full rounded-full relative"
                style={{
                  background:
                    'linear-gradient(90deg, #92400e 0%, #d97706 38%, #fbbf24 75%, #fef08a 100%)',
                  boxShadow: '0 0 18px rgba(251,191,36,0.55)',
                }}
                animate={{ width: `${clamped}%` }}
                transition={{ duration: 0.24, ease: 'easeOut' }}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
