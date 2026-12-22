import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Crown, Flame, RefreshCw, Skull, Trophy, X, Calendar, Play, Shield } from 'lucide-react';
import type { User } from 'firebase/auth';
import { getBiomeById, getHeroById } from '../game/data';
import { getActiveWeeklyChallenge } from '../game/weeklyChallenge';
import {
  fetchLeaderboard,
  type LeaderboardBoardId,
  type LeaderboardRecord,
} from '../lib/leaderboard';

interface LeaderboardPanelProps {
  open: boolean;
  onClose: () => void;
  cloudUser: User | null;
  onStartWeekly?: () => void;
}

const BOARD_TABS: { id: LeaderboardBoardId; label: string; icon: typeof Trophy }[] = [
  { id: 'all_time', label: 'All-Time', icon: Trophy },
  { id: 'weekly', label: 'Weekly', icon: Calendar },
  { id: 'highest_kills', label: 'Most Kills', icon: Skull },
  { id: 'hell_mode', label: 'Hell Mode', icon: Flame },
];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function LeaderboardPanel({
  open,
  onClose,
  cloudUser,
  onStartWeekly,
}: LeaderboardPanelProps) {
  const [board, setBoard] = useState<LeaderboardBoardId>('all_time');
  const [rows, setRows] = useState<LeaderboardRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const weekly = getActiveWeeklyChallenge();

  const loadBoard = useCallback(async (target: LeaderboardBoardId) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLeaderboard(target, 25, weekly.weekKey);
      setRows(data);
    } catch {
      setError('Could not load rankings right now. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [weekly.weekKey]);

  useEffect(() => {
    if (!open) return;
    void loadBoard(board);
  }, [open, board, loadBoard]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040709]/80 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="lumanto-panel w-full max-w-3xl max-h-[86vh] rounded-2xl overflow-hidden flex flex-col border border-[#d9a043]/30 shadow-[0_24px_70px_rgba(0,0,0,0.75)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/[0.08] bg-[#090e14]/90">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#fbbf24] flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Cloud Leaderboards</span>
                </div>
                <h2 className="font-display text-2xl font-extrabold text-white tracking-tight">
                  Hall of Hunters
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadBoard(board)}
                  disabled={loading}
                  title="Refresh rankings"
                  className="p-2 rounded-lg lumanto-btn-ghost cursor-pointer disabled:opacity-40"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close leaderboards"
                  className="p-2 rounded-lg lumanto-btn-ghost cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-1.5 px-6 pt-3 pb-2 border-b border-white/[0.06] overflow-x-auto lumanto-scroll">
              {BOARD_TABS.map(({ id, label, icon: Icon }) => {
                const active = board === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setBoard(id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#fbbf24]/20 text-[#fde68a] border border-[#fbbf24]/50'
                        : 'text-slate-400 hover:text-white bg-white/[0.02] border border-transparent'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Weekly Modifier Banner */}
            {board === 'weekly' && (
              <div className="mx-6 mt-4 rounded-xl p-3.5 border bg-[#0e1620]/90 flex flex-wrap items-center justify-between gap-3"
                   style={{ borderColor: `${weekly.accentColor}55` }}>
                <div className="min-w-0">
                  <div className="text-[11px] font-mono-nums font-bold uppercase tracking-wider" style={{ color: weekly.accentColor }}>
                    {weekly.weekKey} · {weekly.modifierName}
                  </div>
                  <div className="text-sm font-bold text-white mt-0.5">{weekly.title}</div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    {weekly.description} ({getBiomeById(weekly.biomeId).name} · {weekly.difficulty.toUpperCase()})
                  </div>
                </div>
                {onStartWeekly && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onStartWeekly();
                    }}
                    className="lumanto-btn-primary px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play Weekly</span>
                  </button>
                )}
              </div>
            )}

            {/* Rankings Table */}
            <div className="flex-1 overflow-y-auto lumanto-scroll px-6 py-4">
              {error && (
                <div className="rounded-xl p-4 border border-rose-400/40 bg-rose-950/35 text-xs text-rose-100 mb-3">
                  {error}
                </div>
              )}

              {loading && rows.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  Loading rankings...
                </div>
              ) : rows.length === 0 ? (
                <div className="lumanto-card rounded-xl p-8 text-center space-y-2">
                  <Shield className="w-8 h-8 text-[#fbbf24]/70 mx-auto" />
                  <div className="font-display text-lg font-bold text-white">No Runs Ranked Yet</div>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    {cloudUser
                      ? 'Finish a Vigil and click Submit to Leaderboard on the run summary to claim #1!'
                      : 'Sign in with Google via Cloud Save & Backup to submit your personal best scores.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {rows.map((entry, idx) => {
                    const rank = idx + 1;
                    const isMe = cloudUser?.uid === entry.ownerId;
                    const hero = getHeroById(entry.heroId);
                    const biome = getBiomeById(entry.biomeId);
                    return (
                      <div
                        key={entry.id}
                        className={`rounded-xl px-4 py-3 border flex items-center justify-between gap-3 transition-colors ${
                          isMe
                            ? 'bg-[#193026]/85 border-[#34d399]/55'
                            : rank === 1
                              ? 'bg-[#2a1f0a]/80 border-[#fbbf24]/50'
                              : 'bg-white/[0.03] border-white/[0.07]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-7 h-7 rounded-lg font-mono-nums text-xs font-extrabold flex items-center justify-center shrink-0 ${
                              rank === 1
                                ? 'bg-[#fbbf24] text-[#1a1102]'
                                : rank === 2
                                  ? 'bg-slate-200 text-slate-900'
                                  : rank === 3
                                    ? 'bg-amber-700 text-amber-50'
                                    : 'bg-white/10 text-slate-300'
                            }`}
                          >
                            {rank === 1 ? <Crown className="w-3.5 h-3.5" /> : rank}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white flex items-center gap-2 truncate">
                              <span className="truncate">{entry.displayName}</span>
                              {isMe && (
                                <span className="text-[10px] font-mono-nums font-bold text-[#34d399] uppercase">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {hero.name} · {biome.name} · <span className="capitalize">{entry.difficulty}</span>
                              {entry.victory ? ' · Cleared' : ''}
                            </div>
                          </div>
                        </div>

                        <div className="text-right font-mono-nums shrink-0">
                          <div className="text-sm font-extrabold text-[#fde68a]">
                            {board === 'highest_kills'
                              ? `${entry.kills.toLocaleString()} Kills`
                              : `${entry.score.toLocaleString()} pts`}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {board === 'highest_kills'
                              ? `${entry.score.toLocaleString()} pts · ${formatDuration(entry.timeSurvived)}`
                              : `${entry.kills} kills · Lv.${entry.level} · ${formatDuration(entry.timeSurvived)}`}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Note */}
            <div className="px-6 py-3 border-t border-white/[0.08] bg-[#080d12]/80 flex items-center justify-between gap-3 text-[11px] text-slate-400">
              <span>One best entry per player per board · Public display alias only (no email shared)</span>
              <span className="font-mono-nums text-slate-300">
                {cloudUser ? 'Signed in' : 'Sign in to submit'}
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
