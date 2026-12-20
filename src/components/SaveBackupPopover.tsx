import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { User } from 'firebase/auth';
import {
  Save,
  Download,
  Upload,
  Copy,
  Check,
  X,
  AlertCircle,
  Cloud,
  CloudUpload,
  CloudDownload,
  LogOut,
  Trash2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { exportSaveJson, importSaveJson } from '../game/storage';
import type { PersistentSave } from '../game/types';
import {
  buildCloudSaveSummary,
  deleteCloudSaveSlot,
  fetchCloudSaveSlot,
  formatFriendlyCloudError,
  formatRelativeBackupTime,
  signInCloud,
  signOutCloud,
  uploadCloudSaveSlot,
  type CloudSaveRecord,
} from '../lib/cloudSave';

interface SaveBackupPopoverProps {
  open: boolean;
  onClose: () => void;
  save: PersistentSave;
  onUpdateSave: (updater: (prev: PersistentSave) => PersistentSave) => void;
  onRestoreSave: (next: PersistentSave) => void;
  cloudUser: User | null;
  authReady: boolean;
}

type BackupTab = 'cloud' | 'json';

export function SaveBackupPopover({
  open,
  onClose,
  save,
  onUpdateSave,
  onRestoreSave,
  cloudUser,
  authReady,
}: SaveBackupPopoverProps) {
  const [activeTab, setActiveTab] = useState<BackupTab>('cloud');
  const [pasteText, setPasteText] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [cloudRecord, setCloudRecord] = useState<CloudSaveRecord | null>(null);
  const [cloudBusy, setCloudBusy] = useState<'none' | 'auth' | 'fetch' | 'upload' | 'restore' | 'delete'>('none');
  const [confirmAction, setConfirmAction] = useState<'none' | 'restore' | 'delete'>('none');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const localSummary = buildCloudSaveSummary(save);

  const flash = (kind: 'ok' | 'err', msg: string) => {
    setFeedback({ kind, msg });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.msg === msg ? null : prev));
    }, 4000);
  };

  useEffect(() => {
    if (!open) {
      setConfirmAction('none');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (target.closest('[data-backup-trigger="true"]')) return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [open, onClose]);

  const refreshCloudSlot = async (uid: string) => {
    setCloudBusy('fetch');
    try {
      const rec = await fetchCloudSaveSlot(uid, 'main');
      setCloudRecord(rec);
    } catch (err) {
      flash('err', formatFriendlyCloudError(err));
    } finally {
      setCloudBusy('none');
    }
  };

  useEffect(() => {
    if (!open || !authReady || !cloudUser?.uid) {
      if (!cloudUser) setCloudRecord(null);
      return;
    }
    void refreshCloudSlot(cloudUser.uid);
  }, [open, authReady, cloudUser?.uid]);

  const handleSignIn = async () => {
    setCloudBusy('auth');
    setFeedback(null);
    try {
      await signInCloud();
      flash('ok', 'Signed in to Cloud Save.');
    } catch (err) {
      flash('err', formatFriendlyCloudError(err));
    } finally {
      setCloudBusy('none');
    }
  };

  const handleSignOut = async () => {
    setCloudBusy('auth');
    try {
      await signOutCloud();
      setCloudRecord(null);
      setConfirmAction('none');
      flash('ok', 'Signed out. Local progress remains intact.');
    } catch (err) {
      flash('err', formatFriendlyCloudError(err));
    } finally {
      setCloudBusy('none');
    }
  };

  const handleUploadCloud = async () => {
    if (!cloudUser?.uid) return;
    setCloudBusy('upload');
    setConfirmAction('none');
    try {
      const saved = await uploadCloudSaveSlot(cloudUser.uid, save, 'main', 'Main Save');
      setCloudRecord(saved);
      flash('ok', 'Progress safely backed up to the cloud!');
    } catch (err) {
      flash('err', formatFriendlyCloudError(err));
    } finally {
      setCloudBusy('none');
    }
  };

  const handleRestoreCloud = async () => {
    if (!cloudUser?.uid) return;
    if (confirmAction !== 'restore') {
      setConfirmAction('restore');
      return;
    }
    setCloudBusy('restore');
    setConfirmAction('none');
    try {
      const latest = await fetchCloudSaveSlot(cloudUser.uid, 'main');
      if (!latest) {
        flash('err', 'No cloud backup found for this account.');
        return;
      }
      setCloudRecord(latest);
      onRestoreSave(latest.save);
      flash('ok', 'Cloud save restored! Your heroes, gear, and Bestiary are synced.');
    } catch (err) {
      flash('err', formatFriendlyCloudError(err));
    } finally {
      setCloudBusy('none');
    }
  };

  const handleDeleteCloud = async () => {
    if (!cloudUser?.uid) return;
    if (confirmAction !== 'delete') {
      setConfirmAction('delete');
      return;
    }
    setCloudBusy('delete');
    setConfirmAction('none');
    try {
      await deleteCloudSaveSlot(cloudUser.uid, 'main');
      setCloudRecord(null);
      flash('ok', 'Cloud backup slot deleted.');
    } catch (err) {
      flash('err', formatFriendlyCloudError(err));
    } finally {
      setCloudBusy('none');
    }
  };

  const handleToggleAutoBackup = () => {
    onUpdateSave((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        autoCloudBackup: !prev.settings.autoCloudBackup,
      },
    }));
  };

  const handleDownload = () => {
    try {
      const json = exportSaveJson(save);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `demontime-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      flash('ok', 'Backup file downloaded.');
    } catch {
      flash('err', 'Could not create backup file.');
    }
  };

  const handleCopy = async () => {
    try {
      const json = exportSaveJson(save);
      await navigator.clipboard.writeText(json);
      flash('ok', 'Backup JSON copied to clipboard.');
    } catch {
      flash('err', 'Clipboard unavailable. Use Export .json instead.');
    }
  };

  const handleRestoreFromText = (raw: string) => {
    const res = importSaveJson(raw);
    if (!res.ok) {
      flash('err', res.error);
      return;
    }
    onRestoreSave(res.save);
    setPasteText('');
    flash('ok', 'JSON backup restored successfully!');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      handleRestoreFromText(String(reader.result ?? ''));
    };
    reader.onerror = () => flash('err', 'Could not read selected file.');
    reader.readAsText(file);
    e.target.value = '';
  };

  const busy = cloudBusy !== 'none';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={panelRef}
          initial={{ opacity: 0, y: -8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.98 }}
          transition={{ duration: 0.16 }}
          className="fixed top-[72px] right-4 sm:right-6 z-50 w-[min(390px,calc(100vw-2rem))] rounded-2xl bg-[#090e15]/96 border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.75)] p-4 space-y-3.5 backdrop-blur-xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
            <div className="flex items-center gap-2">
              <Save className="w-4 h-4 text-[#fbbf24]" />
              <span className="font-display text-sm font-bold text-white tracking-wide">
                Cloud Save & Backup
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Close save backup menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/45 border border-white/[0.07]">
            <button
              type="button"
              onClick={() => {
                setActiveTab('cloud');
                setConfirmAction('none');
              }}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'cloud'
                  ? 'bg-[#38bdf8]/20 text-[#bae6fd] border border-[#38bdf8]/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>Cloud Save</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('json');
                setConfirmAction('none');
              }}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'json'
                  ? 'bg-[#fbbf24]/20 text-[#fde68a] border border-[#fbbf24]/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON Backup</span>
            </button>
          </div>

          {activeTab === 'cloud' ? (
            <div className="space-y-3">
              {!authReady ? (
                <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-[#38bdf8]" />
                  <span>Connecting to Cloud Save...</span>
                </div>
              ) : !cloudUser ? (
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-3 text-center">
                  <div className="mx-auto w-10 h-10 rounded-xl bg-[#38bdf8]/15 border border-[#38bdf8]/35 flex items-center justify-center">
                    <Cloud className="w-5 h-5 text-[#7dd3fc]" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-white">Secure Your Progress Online</div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Sign in with Google to back up your unlocked heroes, shiny companions, forged gear, and Bestiary kills across devices.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSignIn}
                    className="w-full py-2.5 px-3 rounded-lg bg-[#38bdf8]/20 hover:bg-[#38bdf8]/30 border border-[#38bdf8]/50 text-xs font-bold text-[#e0f2fe] flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
                  >
                    {cloudBusy === 'auth' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Cloud className="w-3.5 h-3.5" />
                    )}
                    <span>Sign in with Google</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Account strip */}
                  <div className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 bg-white/[0.03] border border-white/[0.08]">
                    <div className="flex items-center gap-2 min-w-0">
                      {cloudUser.photoURL ? (
                        <img
                          src={cloudUser.photoURL}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 rounded-full border border-white/20 shrink-0"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-[#38bdf8]/25 border border-[#38bdf8]/45 flex items-center justify-center text-[11px] font-bold text-[#bae6fd] shrink-0">
                          {(cloudUser.displayName ?? cloudUser.email ?? 'P').slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-white truncate">
                          {cloudUser.displayName || 'Connected Account'}
                        </div>
                        <div className="text-[10px] text-[#34d399] truncate">
                          Cloud Sync Ready
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleSignOut}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
                      title="Sign out"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Sign Out</span>
                    </button>
                  </div>

                  {/* Side-by-side Local vs Cloud summary */}
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-xl p-2.5 bg-white/[0.025] border border-white/[0.08] space-y-1">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-[#fbbf24]">
                        This Device
                      </div>
                      <div className="font-mono-nums text-slate-200 space-y-0.5 text-[10px]">
                        <div>{localSummary.unlockedHeroesCount} Heroes · {localSummary.unlockedCreaturesCount} Pets</div>
                        <div>{localSummary.gearCount} Gear · {localSummary.bestiaryCount} Bestiary</div>
                        <div className="text-[#fde68a]">
                          {localSummary.essence.toLocaleString()} Ess · {localSummary.crystals} Cry
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl p-2.5 bg-[#0b1622]/90 border border-[#38bdf8]/25 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[#7dd3fc]">
                          Cloud Slot
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void refreshCloudSlot(cloudUser.uid)}
                          className="text-slate-400 hover:text-white cursor-pointer"
                          title="Refresh cloud slot"
                        >
                          <RefreshCw className={`w-3 h-3 ${cloudBusy === 'fetch' ? 'animate-spin' : ''}`} />
                        </button>
                      </div>
                      {cloudBusy === 'fetch' ? (
                        <div className="text-[10px] text-slate-400 pt-1">Checking backup...</div>
                      ) : cloudRecord ? (
                        <div className="font-mono-nums text-slate-200 space-y-0.5 text-[10px]">
                          <div>{cloudRecord.summary.unlockedHeroesCount} Heroes · {cloudRecord.summary.unlockedCreaturesCount} Pets</div>
                          <div>{cloudRecord.summary.gearCount} Gear · {cloudRecord.summary.bestiaryCount} Bestiary</div>
                          <div className="text-[#7fe3ff]">
                            Saved {formatRelativeBackupTime(cloudRecord.updatedAtMs)}
                          </div>
                        </div>
                      ) : (
                        <div className="text-[10px] text-slate-400 pt-1">
                          No backup yet. Save now to protect your progress.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Cloud actions */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleUploadCloud}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#10b981]/25 hover:bg-[#10b981]/35 border border-[#10b981]/50 text-xs font-bold text-[#6ee7b7] cursor-pointer transition-colors disabled:opacity-60"
                    >
                      {cloudBusy === 'upload' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CloudUpload className="w-3.5 h-3.5" />
                      )}
                      <span>Save to Cloud</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy || !cloudRecord}
                      onClick={handleRestoreCloud}
                      className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${
                        !cloudRecord
                          ? 'bg-white/[0.04] border-white/10 text-slate-500 cursor-not-allowed'
                          : confirmAction === 'restore'
                            ? 'bg-[#fbbf24]/30 border-[#fbbf24] text-[#fef08a] cursor-pointer'
                            : 'bg-[#38bdf8]/20 hover:bg-[#38bdf8]/30 border-[#38bdf8]/50 text-[#bae6fd] cursor-pointer'
                      }`}
                    >
                      {cloudBusy === 'restore' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CloudDownload className="w-3.5 h-3.5" />
                      )}
                      <span>{confirmAction === 'restore' ? 'Confirm?' : 'Restore'}</span>
                    </button>
                  </div>

                  {/* Auto-backup toggle & delete slot */}
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.08]">
                    <button
                      type="button"
                      onClick={handleToggleAutoBackup}
                      className="inline-flex items-center gap-2 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                    >
                      <span
                        className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                          save.settings.autoCloudBackup ? 'bg-[#10b981]' : 'bg-white/15'
                        }`}
                      >
                        <span
                          className={`w-3 h-3 rounded-full bg-white transition-transform ${
                            save.settings.autoCloudBackup ? 'translate-x-3' : 'translate-x-0'
                          }`}
                        />
                      </span>
                      <span>Auto-backup after runs</span>
                    </button>

                    {cloudRecord && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleDeleteCloud}
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-md cursor-pointer transition-colors ${
                          confirmAction === 'delete'
                            ? 'bg-rose-500/30 border border-rose-400 text-rose-200'
                            : 'text-slate-400 hover:text-rose-300'
                        }`}
                        title="Delete cloud backup slot"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{confirmAction === 'delete' ? 'Confirm Delete' : 'Delete'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Download an offline JSON snapshot of your unlocked heroes, shiny companions, forged gear, and Bestiary kills, or restore from any saved file.
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#fbbf24]/20 hover:bg-[#fbbf24]/30 border border-[#fbbf24]/45 text-xs font-semibold text-[#fde68a] cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export .json</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.10] border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy JSON</span>
                </button>
              </div>

              <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">Restore from Backup</span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#38bdf8] hover:text-[#7dd3fc] cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Choose File</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </div>

                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="Paste exported backup JSON here..."
                  rows={3}
                  className="w-full rounded-lg bg-black/45 border border-white/10 focus:border-[#38bdf8]/60 outline-none p-2.5 text-[11px] font-mono text-slate-200 placeholder:text-slate-500 resize-none"
                />

                <button
                  type="button"
                  disabled={!pasteText.trim()}
                  onClick={() => handleRestoreFromText(pasteText)}
                  className={`w-full py-2 rounded-lg text-xs font-bold transition-colors ${
                    pasteText.trim()
                      ? 'bg-[#10b981]/25 hover:bg-[#10b981]/35 border border-[#10b981]/50 text-[#6ee7b7] cursor-pointer'
                      : 'bg-white/[0.04] border border-white/10 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  Restore Pasted Backup
                </button>
              </div>
            </div>
          )}

          {feedback && (
            <div
              className={`rounded-lg px-3 py-2 text-[11px] font-medium flex items-center gap-2 border break-words ${
                feedback.kind === 'ok'
                  ? 'bg-[#10b981]/15 border-[#10b981]/45 text-[#6ee7b7]'
                  : 'bg-rose-500/15 border-rose-500/45 text-rose-300'
              }`}
            >
              {feedback.kind === 'ok' ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="min-w-0">{feedback.msg}</span>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
