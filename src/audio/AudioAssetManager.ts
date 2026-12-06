import {
  DEFAULT_SOUND_SLOTS,
  SOUND_CATEGORIES,
  type SoundAssetSlot,
  type SoundCategory,
} from './soundManifest';

export type SlotLoadStatus = 'unloaded' | 'loading' | 'ready' | 'custom' | 'missing' | 'error';

export interface SlotRuntimeState {
  slot: SoundAssetSlot;
  status: SlotLoadStatus;
  customFileName?: string;
  durationSec?: number;
  errorMessage?: string;
}

export interface CategorySettings {
  volume: number;
  muted: boolean;
}

export interface AudioManagerSnapshot {
  masterMuted: boolean;
  masterVolume: number;
  initialized: boolean;
  slots: SlotRuntimeState[];
  categories: Record<SoundCategory, CategorySettings>;
}

const STORAGE_SETTINGS_KEY = 'precisa1954_audio_settings_v1';

export class AudioAssetManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private rawBuffers = new Map<string, ArrayBuffer>();
  private runtime = new Map<string, SlotRuntimeState>();
  private lastPlayedByCategory = new Map<SoundCategory, string>();
  private masterMuted = false;
  private masterVolume = 1.0;
  private categories: Record<SoundCategory, CategorySettings>;
  private listeners = new Set<() => void>();
  private snapshotCache: AudioManagerSnapshot | null = null;
  private rawFetchPromise: Promise<void> | null = null;
  private preloadPromise: Promise<void> | null = null;
  private hardwareUnlocked = false;

  constructor() {
    this.categories = {
      keyStrike: { volume: SOUND_CATEGORIES.keyStrike.defaultVolume, muted: false },
      keyRelease: { volume: SOUND_CATEGORIES.keyRelease.defaultVolume, muted: false },
      spacebarStrike: { volume: SOUND_CATEGORIES.spacebarStrike.defaultVolume, muted: false },
      spacebarRelease: { volume: SOUND_CATEGORIES.spacebarRelease.defaultVolume, muted: false },
      carriageReturn: { volume: SOUND_CATEGORIES.carriageReturn.defaultVolume, muted: false },
      returnBell: { volume: SOUND_CATEGORIES.returnBell.defaultVolume, muted: false },
      paperFeed: { volume: SOUND_CATEGORIES.paperFeed.defaultVolume, muted: false },
      marginBell: { volume: SOUND_CATEGORIES.marginBell.defaultVolume, muted: false },
    };

    for (const slot of DEFAULT_SOUND_SLOTS) {
      this.runtime.set(slot.id, { slot, status: 'unloaded' });
    }

    this.restoreSettings();
    if (typeof window !== 'undefined') {
      void this.prefetchRawAssets();
    }
  }

  private restoreSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.masterMuted === 'boolean') this.masterMuted = parsed.masterMuted;
      if (typeof parsed.masterVolume === 'number') this.masterVolume = parsed.masterVolume;
      if (parsed.categories) {
        for (const cat of Object.keys(this.categories) as SoundCategory[]) {
          const saved = parsed.categories[cat];
          if (saved && typeof saved.volume === 'number' && typeof saved.muted === 'boolean') {
            this.categories[cat] = { volume: saved.volume, muted: saved.muted };
          }
        }
      }
    } catch {
      // Ignore corrupt localStorage
    }
  }

  private saveSettings() {
    try {
      localStorage.setItem(
        STORAGE_SETTINGS_KEY,
        JSON.stringify({
          masterMuted: this.masterMuted,
          masterVolume: this.masterVolume,
          categories: this.categories,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit() {
    this.snapshotCache = null;
    for (const l of this.listeners) l();
  }

  getSnapshot(): AudioManagerSnapshot {
    if (!this.snapshotCache) {
      this.snapshotCache = {
        masterMuted: this.masterMuted,
        masterVolume: this.masterVolume,
        initialized: this.ctx !== null && this.ctx.state === 'running',
        slots: DEFAULT_SOUND_SLOTS.map((s) => this.runtime.get(s.id)!),
        categories: { ...this.categories },
      };
    }
    return this.snapshotCache;
  }

  private configureAudioSession() {
    if (typeof navigator === 'undefined') return;
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Ignore on browsers without navigator.audioSession
    }
  }

  private prefetchRawAssets(): Promise<void> {
    if (this.rawFetchPromise) return this.rawFetchPromise;
    this.rawFetchPromise = Promise.all(
      DEFAULT_SOUND_SLOTS.map(async (slot) => {
        if (this.rawBuffers.has(slot.id)) return;
        try {
          const res = await fetch(slot.defaultUrl);
          if (!res.ok) return;
          const buf = await res.arrayBuffer();
          this.rawBuffers.set(slot.id, buf);
        } catch {
          // Will retry during decode if needed
        }
      })
    ).then(() => undefined);
    return this.rawFetchPromise;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    this.configureAudioSession();
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterMuted ? 0 : this.masterVolume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().then(() => this.emit());
    }
    return this.ctx;
  }

  /**
   * Must be called synchronously inside a user gesture on mobile browsers
   * so Web Audio unlocks cleanly and decodes pre-fetched typewriter WAVs immediately.
   */
  unlockFromGesture(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        this.emit();
      });
    }
    if (!this.hardwareUnlocked) {
      try {
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
        if (ctx.state === 'running') {
          this.hardwareUnlocked = true;
        }
      } catch {
        // Retry on next user gesture
      }
    }
    void this.ensureReady();
  }

  async ensureReady(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.preloadPromise) {
      this.preloadPromise = this.preloadAll(ctx);
    }
    await this.preloadPromise;
  }

  private async preloadAll(ctx: AudioContext): Promise<void> {
    await this.prefetchRawAssets();
    await Promise.all(
      DEFAULT_SOUND_SLOTS.map(async (slot) => {
        const current = this.runtime.get(slot.id);
        if (current && (current.status === 'custom' || current.status === 'ready')) return;
        await this.loadUrlIntoSlot(ctx, slot, slot.defaultUrl, 'ready');
      })
    );
    this.emit();
  }

  private async loadUrlIntoSlot(
    ctx: AudioContext,
    slot: SoundAssetSlot,
    url: string,
    targetStatus: 'ready' | 'custom',
    customFileName?: string
  ): Promise<void> {
    this.runtime.set(slot.id, { slot, status: 'loading', customFileName });
    try {
      let buf: ArrayBuffer | null = null;
      if (targetStatus === 'ready') {
        const cached = this.rawBuffers.get(slot.id);
        if (cached) {
          buf = cached.slice(0);
        }
      }
      if (!buf) {
        const res = await fetch(url);
        if (!res.ok) {
          this.runtime.set(slot.id, {
            slot,
            status: 'missing',
            errorMessage: `HTTP ${res.status}`,
          });
          return;
        }
        buf = await res.arrayBuffer();
        if (targetStatus === 'ready') {
          this.rawBuffers.set(slot.id, buf.slice(0));
        }
      }
      const decoded = await ctx.decodeAudioData(buf);
      this.buffers.set(slot.id, decoded);
      this.runtime.set(slot.id, {
        slot,
        status: targetStatus,
        customFileName,
        durationSec: decoded.duration,
      });
    } catch (err) {
      this.runtime.set(slot.id, {
        slot,
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Decode failed',
      });
    }
  }

  async replaceSlotAsset(slotId: string, file: File): Promise<{ ok: boolean; error?: string }> {
    const state = this.runtime.get(slotId);
    if (!state) return { ok: false, error: 'Unknown sound slot' };
    const ctx = this.ensureContext();
    if (!ctx) return { ok: false, error: 'Web Audio API unavailable' };

    try {
      const arrayBuf = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuf);
      this.buffers.set(slotId, decoded);
      this.runtime.set(slotId, {
        slot: state.slot,
        status: 'custom',
        customFileName: file.name,
        durationSec: decoded.duration,
      });
      this.emit();
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not decode audio file';
      return { ok: false, error: msg };
    }
  }

  async resetSlotAsset(slotId: string): Promise<void> {
    const state = this.runtime.get(slotId);
    if (!state) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.buffers.delete(slotId);
    await this.loadUrlIntoSlot(ctx, state.slot, state.slot.defaultUrl, 'ready');
    this.emit();
  }

  clearSlotAsset(slotId: string): void {
    const state = this.runtime.get(slotId);
    if (!state) return;
    this.buffers.delete(slotId);
    this.runtime.set(slotId, {
      slot: state.slot,
      status: 'missing',
      errorMessage: 'Cleared by user (awaiting recording)',
    });
    this.emit();
  }

  setMasterMuted(muted: boolean) {
    this.masterMuted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : this.masterVolume,
        this.ctx.currentTime,
        0.01
      );
    }
    this.saveSettings();
    this.emit();
  }

  setMasterVolume(volume: number) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx && !this.masterMuted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.01);
    }
    this.saveSettings();
    this.emit();
  }

  setCategoryVolume(category: SoundCategory, volume: number) {
    this.categories[category] = {
      ...this.categories[category],
      volume: Math.max(0, Math.min(1.5, volume)),
    };
    this.saveSettings();
    this.emit();
  }

  setCategoryMuted(category: SoundCategory, muted: boolean) {
    this.categories[category] = {
      ...this.categories[category],
      muted,
    };
    this.saveSettings();
    this.emit();
  }

  private pickSlotForCategory(category: SoundCategory, roleTag?: string): SlotRuntimeState | null {
    const candidates = DEFAULT_SOUND_SLOTS.map((s) => this.runtime.get(s.id)!).filter(
      (r) =>
        r.slot.category === category &&
        (r.status === 'ready' || r.status === 'custom') &&
        this.buffers.has(r.slot.id) &&
        (!roleTag || r.slot.roleTag === roleTag)
    );

    if (candidates.length === 0) return null;
    if (candidates.length === 1) return candidates[0];

    const lastId = this.lastPlayedByCategory.get(category);
    const pool = candidates.filter((c) => c.slot.id !== lastId);
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? candidates[0];
    this.lastPlayedByCategory.set(category, chosen.slot.id);
    return chosen;
  }

  /**
   * Plays a genuine recorded sample from the specified mechanical category.
   * Never synthesizes fake audio if a recording is missing.
   */
  play(
    category: SoundCategory,
    options?: {
      delaySec?: number;
      gainScale?: number;
      roleTag?: string;
      playbackRateScale?: number;
    }
  ): boolean {
    if (this.masterMuted) return false;
    const catCfg = this.categories[category];
    if (!catCfg || catCfg.muted || catCfg.volume <= 0) return false;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;

    if (!this.preloadPromise) {
      void this.ensureReady();
    }

    const chosen = this.pickSlotForCategory(category, options?.roleTag);
    if (!chosen) return false;

    const buffer = this.buffers.get(chosen.slot.id);
    if (!buffer) return false;

    const meta = SOUND_CATEGORIES[category];
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    // Subtle natural variation across strikes — never distorted
    const pitchJitter = 1 + (Math.random() * 2 - 1) * meta.pitchVariation;
    src.playbackRate.value = pitchJitter * (options?.playbackRateScale ?? 1);

    const gainNode = ctx.createGain();
    const gainJitter = 1 + (Math.random() * 2 - 1) * meta.gainVariation;
    const finalGain = Math.max(
      0,
      Math.min(1.5, catCfg.volume * gainJitter * (options?.gainScale ?? 1))
    );
    gainNode.gain.value = finalGain;

    src.connect(gainNode);
    gainNode.connect(this.masterGain);

    const startTime = ctx.currentTime + Math.max(0, options?.delaySec ?? 0);
    src.start(startTime);
    return true;
  }

  async auditionSlot(slotId: string): Promise<boolean> {
    await this.ensureReady();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;
    const buffer = this.buffers.get(slotId);
    const state = this.runtime.get(slotId);
    if (!buffer || !state) return false;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gainNode = ctx.createGain();
    gainNode.gain.value = this.categories[state.slot.category]?.volume ?? 0.85;
    src.connect(gainNode);
    gainNode.connect(this.masterGain);
    src.start();
    return true;
  }
}

export const audioAssetManager = new AudioAssetManager();
