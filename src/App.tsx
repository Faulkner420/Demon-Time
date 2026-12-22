/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { GameHud } from './components/GameHud';
import { LoadingScreen } from './components/LoadingScreen';
import { Overlays } from './components/Overlays';
import { TitleMenu } from './components/TitleMenu';
import { BIOMES } from './game/data';
import { GameEngine } from './game/engine';
import { loadSave, persistSave } from './game/storage';
import { auth } from './lib/firebase';
import { uploadCloudSaveSlot } from './lib/cloudSave';
import type { WeeklyChallenge } from './game/weeklyChallenge';
import type { BiomeId, DifficultyMode, HeroId, HudSnapshot, PersistentSave } from './game/types';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<PersistentSave>(() => loadSave());
  const [snap, setSnap] = useState<HudSnapshot | null>(null);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const cloudUserRef = useRef<User | null>(null);

  // Demons & Hourglass loading screen state (initial boot + run launch)
  const [loadingVisible, setLoadingVisible] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(14);
  const [loadingMode, setLoadingMode] = useState<'boot' | 'launch'>('boot');
  const [loadingRealm, setLoadingRealm] = useState<string | undefined>(undefined);
  const [loadingDiff, setLoadingDiff] = useState<string | undefined>(undefined);
  const [loadingSeed, setLoadingSeed] = useState(() => Math.floor(Math.random() * 100));
  const [engineError, setEngineError] = useState<string | null>(null);
  const loadingTimerRef = useRef<number | null>(null);
  const loadingHideTimerRef = useRef<number | null>(null);

  const runLoadingTransition = useCallback(
    (mode: 'boot' | 'launch', durationMs: number, realmName?: string, difficultyLabel?: string) => {
      if (loadingTimerRef.current !== null) {
        window.clearInterval(loadingTimerRef.current);
        loadingTimerRef.current = null;
      }
      if (loadingHideTimerRef.current !== null) {
        window.clearTimeout(loadingHideTimerRef.current);
        loadingHideTimerRef.current = null;
      }
      setLoadingMode(mode);
      setLoadingRealm(realmName);
      setLoadingDiff(difficultyLabel);
      setLoadingSeed((s) => s + 1);
      setLoadingProgress(mode === 'boot' ? 16 : 20);
      setLoadingVisible(true);

      const started = performance.now();
      loadingTimerRef.current = window.setInterval(() => {
        const elapsed = performance.now() - started;
        const pct = Math.min(100, (elapsed / durationMs) * 100);
        // Smooth eased curve so hourglass drains dramatically
        const eased = pct < 100 ? Math.round(100 * (1 - Math.pow(1 - pct / 100, 1.8))) : 100;
        setLoadingProgress(eased);
        if (elapsed >= durationMs) {
          if (loadingTimerRef.current !== null) {
            window.clearInterval(loadingTimerRef.current);
            loadingTimerRef.current = null;
          }
          loadingHideTimerRef.current = window.setTimeout(() => {
            loadingHideTimerRef.current = null;
            setLoadingVisible(false);
          }, 180);
        }
      }, 45);
    },
    []
  );

  useEffect(() => {
    runLoadingTransition('boot', 1650);
    return () => {
      if (loadingTimerRef.current !== null) {
        window.clearInterval(loadingTimerRef.current);
      }
      if (loadingHideTimerRef.current !== null) {
        window.clearTimeout(loadingHideTimerRef.current);
      }
    };
  }, [runLoadingTransition]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      cloudUserRef.current = u;
      setCloudUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const handleSaveFromEngine = useCallback((nextSave: PersistentSave) => {
    setSave(nextSave);
    persistSave(nextSave);
    const activeUser = cloudUserRef.current;
    if (activeUser?.uid && nextSave.settings.autoCloudBackup) {
      void uploadCloudSaveSlot(activeUser.uid, nextSave, 'main', 'Main Save').catch(() => {
        // Silent background retry via manual backup menu if offline/quota hit
      });
    }
  }, []);

  const handleUpdateSave = useCallback((updater: (prev: PersistentSave) => PersistentSave) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSave(next);
      engineRef.current?.syncSave(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;
    const initialSave = loadSave();
    let engine: GameEngine | null = null;
    try {
      engine = new GameEngine(
        mountEl,
        initialSave,
        (nextSnap) => setSnap(nextSnap),
        handleSaveFromEngine
      );
      engineRef.current = engine;
      setEngineError(null);
    } catch (err) {
      console.error('Failed to initialize 3D game engine:', err);
      setEngineError(err instanceof Error ? err.message : 'Unable to start 3D renderer (WebGL).');
    }

    return () => {
      engine?.destroy();
      engineRef.current = null;
    };
  }, [handleSaveFromEngine]);

  const handleStartRun = useCallback(
    (heroId: HeroId, biomeId: BiomeId, difficulty: DifficultyMode, weeklyChallenge?: WeeklyChallenge | null) => {
      const targetBiomeId = weeklyChallenge?.biomeId ?? biomeId;
      const targetDiff = weeklyChallenge?.difficulty ?? difficulty;
      const biome = BIOMES.find((b) => b.id === targetBiomeId);
      const diffLabel = targetDiff.charAt(0).toUpperCase() + targetDiff.slice(1);
      runLoadingTransition(
        'launch',
        1200,
        weeklyChallenge ? `${biome?.name ?? targetBiomeId} · Weekly` : biome?.name,
        diffLabel
      );
      window.setTimeout(() => {
        engineRef.current?.startRun(heroId, targetBiomeId, targetDiff, weeklyChallenge);
      }, 260);
    },
    [runLoadingTransition]
  );

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleUnlockAudio = useCallback(() => {
    engineRef.current?.unlockAudio();
  }, []);

  const handlePreviewSfx = useCallback(() => {
    engineRef.current?.previewSfx();
  }, []);

  const handleToggleAutoAim = useCallback(() => {
    engineRef.current?.toggleAutoAim();
  }, []);

  const handleToggleMiniMode = useCallback(() => {
    engineRef.current?.toggleMiniMode();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.setPaused(true);
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.setPaused(false);
  }, []);

  const handleRestart = useCallback(() => {
    handleStartRun(save.selectedHero, save.selectedBiome, save.selectedDifficulty);
  }, [handleStartRun, save.selectedHero, save.selectedBiome, save.selectedDifficulty]);

  const handleReturnToMenu = useCallback(() => {
    engineRef.current?.returnToMenu();
  }, []);

  const handleSelectUpgrade = useCallback((uid: string) => {
    engineRef.current?.selectUpgrade(uid);
  }, []);

  const handleReroll = useCallback(() => {
    engineRef.current?.rerollChoices();
  }, []);

  const handleCloseChest = useCallback(() => {
    engineRef.current?.closeChest();
  }, []);

  const handleDash = useCallback(() => {
    engineRef.current?.triggerDash();
  }, []);

  const handleJoystick = useCallback((dx: number, dy: number) => {
    engineRef.current?.setJoystick(dx, dy);
  }, []);

  const handleMinimapCanvas = useCallback((el: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(el);
  }, []);

  const handleToggleMinimapZoom = useCallback(() => {
    return engineRef.current?.toggleMinimapZoom() ?? 36;
  }, []);

  const isTitle = !snap || snap.mode === 'TITLE_MENU';
  const isMini = Boolean(snap && snap.miniMode && !isTitle);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b1512]">
      {/* Persistent Three.js 3D Viewport Mount (shrinks into live preview strip in Mini Mode) */}
      <div
        ref={canvasMountRef}
        className={
          isMini
            ? 'fixed bottom-24 right-4 w-[320px] h-[180px] rounded-2xl border border-[#d9a043]/55 shadow-2xl z-20 transition-all overflow-hidden'
            : 'fixed inset-0 w-full h-full z-25 block pointer-events-auto overflow-hidden'
        }
        style={{ zIndex: isTitle ? 0 : isMini ? 20 : 1, pointerEvents: isTitle ? 'none' : 'auto' }}
      />

      {engineError && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-lg rounded-xl border border-rose-400/50 bg-[#1a0c10]/95 px-4 py-2.5 text-xs text-rose-100 shadow-2xl">
          3D engine warning: {engineError}
        </div>
      )}

      {/* Ambient backdrop message behind Mini Mode preview */}
      {isMini && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#08120e] text-[#c7bda6] p-6 text-center">
          <div className="max-w-md space-y-2">
            <h2 className="font-display text-2xl font-bold text-[#f6e8c8]">DemonTime™ Mini Mode</h2>
            <p className="text-xs leading-relaxed">
              Your Vigil continues in the corner window. Press <span className="font-mono-nums text-[#f0c46c]">F10</span> or click Expand to return to full screen.
            </p>
          </div>
        </div>
      )}

      {/* Title Menu (Hunt Road, Heroes, Creatures, Forge) */}
      {isTitle && (
        <TitleMenu
          save={save}
          onStartRun={handleStartRun}
          onUpdateSave={handleUpdateSave}
          onToggleMute={handleToggleMute}
          onUnlockAudio={handleUnlockAudio}
          onPreviewSfx={handlePreviewSfx}
          cloudUser={cloudUser}
          authReady={authReady}
        />
      )}

      {/* Active Gameplay HUD */}
      {snap && !isTitle && (
        <GameHud
          snap={snap}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
          onToggleAutoAim={handleToggleAutoAim}
          onToggleMiniMode={handleToggleMiniMode}
          onDash={handleDash}
          onJoystick={handleJoystick}
          onMinimapCanvas={handleMinimapCanvas}
          onToggleMinimapZoom={handleToggleMinimapZoom}
        />
      )}

      {/* Modal Overlays (Level-Up Card Draft, Chest Reveal, Pause, Summary) */}
      {snap && !isTitle && (
        <Overlays
          snap={snap}
          cloudUser={cloudUser}
          onSelectUpgrade={handleSelectUpgrade}
          onReroll={handleReroll}
          onCloseChest={handleCloseChest}
          onResume={handleResume}
          onRestart={handleRestart}
          onReturnToMenu={handleReturnToMenu}
          onToggleMute={handleToggleMute}
          onToggleAutoAim={handleToggleAutoAim}
        />
      )}

      {/* Epic Dark Fantasy Demons & Hourglass Loading Screen */}
      <LoadingScreen
        visible={loadingVisible}
        progress={loadingProgress}
        mode={loadingMode}
        realmName={loadingRealm}
        difficultyLabel={loadingDiff}
        artSeed={loadingSeed}
      />
    </div>
  );
}
