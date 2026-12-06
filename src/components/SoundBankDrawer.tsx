import React, { useRef, useState } from 'react';
import { Play, RotateCcw, Trash2, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { audioAssetManager, type AudioManagerSnapshot } from '../audio/AudioAssetManager';
import { SOUND_CATEGORIES, type SoundCategory } from '../audio/soundManifest';

interface SoundBankDrawerProps {
  open: boolean;
  onClose: () => void;
  audioState: AudioManagerSnapshot;
}

const CATEGORY_ORDER: SoundCategory[] = [
  'keyStrike',
  'keyRelease',
  'spacebarStrike',
  'spacebarRelease',
  'marginBell',
  'carriageReturn',
  'returnBell',
  'paperFeed',
];

export const SoundBankDrawer: React.FC<SoundBankDrawerProps> = ({
  open,
  onClose,
  audioState,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingSlotId, setPendingSlotId] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  if (!open) return null;

  const readyCount = audioState.slots.filter(
    (s) => s.status === 'ready' || s.status === 'custom'
  ).length;
  const missingCount = audioState.slots.filter(
    (s) => s.status === 'missing' || s.status === 'error'
  ).length;

  const triggerUpload = (slotId: string) => {
    setPendingSlotId(slotId);
    setUploadNotice(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = pendingSlotId;
    e.target.value = '';
    if (!file || !targetId) return;

    const result = await audioAssetManager.replaceSlotAsset(targetId, file);
    if (!result.ok) {
      setUploadNotice(result.error ?? 'Failed to decode selected audio file.');
    } else {
      setUploadNotice(`Loaded "${file.name}" into slot.`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-lg flex-col border-l border-white/10 bg-[#1e1c1a] text-[#e7e2d8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        aria-label="Audio Asset Manager"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={handleFileChange}
        />

        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="font-display text-lg font-medium tracking-tight text-[#f4efe4]">
            Sound Bank & Asset Manager
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sound bank"
            className="rounded-md p-2 text-[#a8a296] hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Provenance & Master Audio Bar */}
        <div className="border-b border-white/10 bg-[#171513] px-6 py-4 text-xs">
          <p className="leading-relaxed text-[#b8b1a3]">
            Key strikes, key releases, spacebar, and bells use studio CC0 recordings of a{' '}
            <span className="text-[#f4efe4]">Hermes Precisa 305</span> mechanical typewriter.
            Carriage return and platen feed use companion CC0 manual mechanical recordings.
            No synthesized audio is used; replace any individual slot below.
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[#9c968a]">
              <span className="font-mono-ui">{readyCount}/{audioState.slots.length} Loaded</span>
              {missingCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-ui text-[#fca5a5]">{missingCount} Missing</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => audioAssetManager.setMasterMuted(!audioState.masterMuted)}
                className="flex items-center gap-1.5 rounded border border-white/15 px-2.5 py-1 text-xs font-medium text-[#e7e2d8] hover:bg-white/5"
              >
                {audioState.masterMuted ? (
                  <>
                    <VolumeX className="h-3.5 w-3.5 text-[#fca5a5]" /> Muted
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-[#d6b36a]" /> Active
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void audioAssetManager.ensureReady()}
                className="rounded border border-white/15 px-2.5 py-1 text-xs font-medium text-[#e7e2d8] hover:bg-white/5"
              >
                Load All
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <span className="w-24 text-[#a8a296]">Master Gain</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={audioState.masterVolume}
              onChange={(e) => audioAssetManager.setMasterVolume(Number(e.target.value))}
              className="flex-1 accent-[#c89b3c]"
            />
            <span className="w-10 text-right font-mono-ui text-[#e7e2d8]">
              {Math.round(audioState.masterVolume * 100)}%
            </span>
          </div>

          {uploadNotice && (
            <p className="mt-2 text-xs text-[#d6b36a]" role="status">
              {uploadNotice}
            </p>
          )}
        </div>

        {/* Category Sections & Individual Replaceable Slots */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {CATEGORY_ORDER.map((catId) => {
            const meta = SOUND_CATEGORIES[catId];
            const catCfg = audioState.categories[catId];
            const slots = audioState.slots.filter((s) => s.slot.category === catId);

            return (
              <section key={catId} className="space-y-2.5 border-b border-white/10 pb-5 last:border-b-0">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-medium text-[#f4efe4]">{meta.label}</h3>
                    <p className="text-xs text-[#9c968a]">{meta.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => audioAssetManager.setCategoryMuted(catId, !catCfg.muted)}
                    className={`rounded border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                      catCfg.muted
                        ? 'border-[#fca5a5]/40 text-[#fca5a5]'
                        : 'border-white/15 text-[#d6d0c4] hover:bg-white/5'
                    }`}
                  >
                    {catCfg.muted ? 'Muted' : 'Enabled'}
                  </button>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span className="w-14 text-[#9c968a]">Level</span>
                  <input
                    type="range"
                    min={0}
                    max={1.4}
                    step={0.05}
                    value={catCfg.volume}
                    onChange={(e) =>
                      audioAssetManager.setCategoryVolume(catId, Number(e.target.value))
                    }
                    className="flex-1 accent-[#c89b3c]"
                  />
                  <span className="w-10 text-right font-mono-ui text-[#d6d0c4]">
                    {Math.round(catCfg.volume * 100)}%
                  </span>
                </div>

                <div className="divide-y divide-white/5 rounded-lg border border-white/10 bg-[#171513]">
                  {slots.map(({ slot, status, customFileName, durationSec, errorMessage }) => {
                    const statusLabel =
                      status === 'custom'
                        ? `Custom (${customFileName ?? 'file'})`
                        : status === 'ready'
                          ? 'Loaded'
                          : status === 'loading'
                            ? 'Loading'
                            : status === 'unloaded'
                              ? 'Standby'
                              : `Missing (${errorMessage ?? 'unavailable'})`;

                    return (
                      <div
                        key={slot.id}
                        className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 truncate font-medium text-[#e7e2d8]">
                            <span className="truncate">{slot.label}</span>
                            {durationSec !== undefined && (
                              <span className="font-mono-ui text-[11px] text-[#8f897e]">
                                {Math.round(durationSec * 1000)}ms
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-[#8f897e]">
                            {slot.machineProfile} · {slot.license} ·{' '}
                            <span
                              className={
                                status === 'missing' || status === 'error'
                                  ? 'text-[#fca5a5]'
                                  : status === 'custom'
                                    ? 'text-[#d6b36a]'
                                    : 'text-[#9c968a]'
                              }
                            >
                              {statusLabel}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void audioAssetManager.auditionSlot(slot.id)}
                            title="Play recording"
                            aria-label={`Play ${slot.label}`}
                            className="rounded p-1.5 text-[#c8c2b6] hover:bg-white/10 hover:text-white"
                          >
                            <Play className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerUpload(slot.id)}
                            title="Replace with custom audio file"
                            aria-label={`Replace ${slot.label}`}
                            className="rounded p-1.5 text-[#c8c2b6] hover:bg-white/10 hover:text-white"
                          >
                            <Upload className="h-3.5 w-3.5" />
                          </button>
                          {status === 'custom' || status === 'missing' || status === 'error' ? (
                            <button
                              type="button"
                              onClick={() => void audioAssetManager.resetSlotAsset(slot.id)}
                              title="Restore original CC0 recording"
                              aria-label={`Restore ${slot.label}`}
                              className="rounded p-1.5 text-[#d6b36a] hover:bg-white/10"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => audioAssetManager.clearSlotAsset(slot.id)}
                              title="Clear slot (test missing asset handling)"
                              aria-label={`Clear ${slot.label}`}
                              className="rounded p-1.5 text-[#8f897e] hover:bg-white/10 hover:text-[#fca5a5]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </aside>
    </div>
  );
};
