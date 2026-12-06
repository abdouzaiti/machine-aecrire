import { audioAssetManager } from '../audio/AudioAssetManager';
import { resolveBasketSlotForChar } from './keyboardLayout';
import {
  DEFAULT_MACHINE_CONFIG,
  TIMING_PRESETS,
  type MachineConfig,
  type RibbonColor,
  type TimingPresetId,
  type TypewriterFontId,
  type LineSpacingOption,
} from './timingConfig';

export interface CellImpression {
  id: string;
  char: string;
  color: RibbonColor;
  inkOpacity: number;
  offsetX: number;
  offsetY: number;
  rotationDeg: number;
  inkSpreadPx: number;
}

export interface ActiveTypebarState {
  char: string;
  basketSlot: number;
  color: RibbonColor;
  phase: 'rising' | 'impact' | 'returning';
  startedAt: number;
}

export interface TypewriterSnapshot {
  config: MachineConfig;
  rowHalfLine: number; // current vertical print line in half-lines (0, 2, 4...)
  col: number;         // current carriage column (0..totalColumns-1)
  platenAngleDeg: number;
  shiftActive: boolean;
  shiftLock: boolean;
  marginReleased: boolean;
  marginLockedHit: boolean; // flashes when user types at rightMargin stop
  bellRungThisLine: boolean;
  bellRingNonce: number;    // increments whenever margin bell strikes
  isReturning: boolean;
  returnDurationMs: number;
  returnLeverPulling: boolean;
  ribbonLift: boolean;
  activeTypebar: ActiveTypebarState | null;
  pressedCodes: string[];
  impressions: Map<string, CellImpression[]>;
  autoTyping: boolean;
  totalKeystrokes: number;
}

const STORAGE_DOC_KEY = 'precisa1954_manuscript_v1';

export class TypewriterEngine {
  private config: MachineConfig = structuredClone(DEFAULT_MACHINE_CONFIG);
  private rowHalfLine = 0;
  private col = DEFAULT_MACHINE_CONFIG.leftMargin;
  private platenAngleDeg = 0;
  private shiftHeld = false;
  private shiftLock = false;
  private marginReleased = false;
  private marginLockedHit = false;
  private bellRungThisLine = false;
  private bellRingNonce = 0;
  private isReturning = false;
  private returnDurationMs = 260;
  private returnLeverPulling = false;
  private ribbonLift = false;
  private activeTypebar: ActiveTypebarState | null = null;
  private pressedCodes = new Set<string>();
  private impressions = new Map<string, CellImpression[]>();
  private totalKeystrokes = 0;
  private impressionSeq = 0;
  private pendingAdvances = 0;

  private listeners = new Set<() => void>();
  private snapshotCache: TypewriterSnapshot | null = null;
  private timers = new Set<number>();
  private autoTypeTimer: number | null = null;
  private autoTyping = false;

  constructor() {
    this.restoreManuscript();
  }

  private schedule(fn: () => void, ms: number): number {
    const id = window.setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, ms);
    this.timers.add(id);
    return id;
  }

  private clearAllTimers() {
    for (const id of this.timers) {
      window.clearTimeout(id);
    }
    this.timers.clear();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit() {
    this.snapshotCache = null;
    for (const l of this.listeners) l();
  }

  getSnapshot(): TypewriterSnapshot {
    if (!this.snapshotCache) {
      this.snapshotCache = {
        config: this.config,
        rowHalfLine: this.rowHalfLine,
        col: this.col,
        platenAngleDeg: this.platenAngleDeg,
        shiftActive: this.shiftHeld || this.shiftLock,
        shiftLock: this.shiftLock,
        marginReleased: this.marginReleased,
        marginLockedHit: this.marginLockedHit,
        bellRungThisLine: this.bellRungThisLine,
        bellRingNonce: this.bellRingNonce,
        isReturning: this.isReturning,
        returnDurationMs: this.returnDurationMs,
        returnLeverPulling: this.returnLeverPulling,
        ribbonLift: this.ribbonLift,
        activeTypebar: this.activeTypebar,
        pressedCodes: Array.from(this.pressedCodes),
        impressions: this.impressions,
        autoTyping: this.autoTyping,
        totalKeystrokes: this.totalKeystrokes,
      };
    }
    return this.snapshotCache;
  }

  private saveManuscript() {
    try {
      const serialized: Array<[string, CellImpression[]]> = Array.from(this.impressions.entries());
      localStorage.setItem(
        STORAGE_DOC_KEY,
        JSON.stringify({
          rowHalfLine: this.rowHalfLine,
          col: this.col,
          impressions: serialized,
          config: {
            fontId: this.config.fontId,
            ribbonColor: this.config.ribbonColor,
            lineSpacing: this.config.lineSpacing,
            leftMargin: this.config.leftMargin,
            rightMargin: this.config.rightMargin,
          },
        })
      );
    } catch {
      // Ignore quota errors
    }
  }

  private restoreManuscript() {
    try {
      const raw = localStorage.getItem(STORAGE_DOC_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.impressions)) {
        this.impressions = new Map(parsed.impressions);
      }
      if (typeof parsed.rowHalfLine === 'number') this.rowHalfLine = parsed.rowHalfLine;
      if (typeof parsed.col === 'number') this.col = parsed.col;
      if (parsed.config) {
        if (parsed.config.fontId) this.config.fontId = parsed.config.fontId;
        if (parsed.config.ribbonColor) this.config.ribbonColor = parsed.config.ribbonColor;
        if (parsed.config.lineSpacing) this.config.lineSpacing = parsed.config.lineSpacing;
        if (typeof parsed.config.leftMargin === 'number') {
          this.config.leftMargin = parsed.config.leftMargin;
        }
        if (typeof parsed.config.rightMargin === 'number') {
          this.config.rightMargin = parsed.config.rightMargin;
        }
      }
    } catch {
      // Ignore corrupt saved state
    }
  }

  private effectiveCol(): number {
    return this.col + this.pendingAdvances;
  }

  private canAdvanceCol(): boolean {
    const effCol = this.effectiveCol();
    if (effCol >= this.config.totalColumns - 1) return false;
    if (this.config.marginStopLock && !this.marginReleased && effCol >= this.config.rightMargin) {
      return false;
    }
    return true;
  }

  private triggerMarginStopFeedback() {
    this.marginLockedHit = true;
    audioAssetManager.play('keyRelease', { gainScale: 0.65, playbackRateScale: 0.85 });
    this.emit();
    this.schedule(() => {
      this.marginLockedHit = false;
      this.emit();
    }, 220);
  }

  private checkMarginBell() {
    const bellCol = this.config.rightMargin - this.config.bellWarningOffset;
    if (!this.bellRungThisLine && this.col >= bellCol && this.col < this.config.rightMargin) {
      this.bellRungThisLine = true;
      this.bellRingNonce += 1;
      audioAssetManager.play('marginBell');
    }
  }

  private createImpression(char: string): CellImpression {
    const imp = this.config.imperfectionLevel;
    const baseInk = this.config.ribbonFreshness;
    // Slight deterministic/organic variance per strike (subtle and crisp)
    const inkJitter = (Math.random() - 0.5) * 0.16 * (0.4 + imp * 0.6);
    const inkOpacity = Math.max(0.62, Math.min(0.98, baseInk + inkJitter));

    // Mechanical alignment tolerance in pixels
    const offsetX = (Math.random() * 2 - 1) * 0.32 * imp;
    const offsetY = (Math.random() * 2 - 1) * 0.44 * imp;
    const rotationDeg = (Math.random() * 2 - 1) * 0.42 * imp;
    const inkSpreadPx = (0.12 + Math.random() * 0.22) * (0.5 + imp * 0.5);

    this.impressionSeq += 1;
    return {
      id: `imp_${this.impressionSeq}_${Date.now()}`,
      char,
      color: this.config.ribbonColor,
      inkOpacity,
      offsetX,
      offsetY,
      rotationDeg,
      inkSpreadPx,
    };
  }

  strikeChar(rawChar: string, code?: string) {
    void audioAssetManager.ensureReady();
    if (this.isReturning) return;

    if (code) {
      this.pressedCodes.add(code);
    }

    if (!this.canAdvanceCol()) {
      this.triggerMarginStopFeedback();
      return;
    }

    const char = this.shiftLock && /^[a-z]$/.test(rawChar) ? rawChar.toUpperCase() : rawChar;
    const targetRow = this.rowHalfLine;
    const targetCol = this.effectiveCol();
    this.pendingAdvances += 1;
    const activeColor = this.config.ribbonColor;
    const basketSlot = resolveBasketSlotForChar(char);
    const { typebarTravelMs, typebarReturnMs } = this.config.timing;

    this.activeTypebar = {
      char,
      basketSlot,
      color: activeColor,
      phase: 'rising',
      startedAt: performance.now(),
    };
    this.ribbonLift = true;
    this.emit();

    // Mechanical sequence: typebar reaches platen impact after typebarTravelMs
    this.schedule(() => {
      this.pendingAdvances = Math.max(0, this.pendingAdvances - 1);
      if (this.activeTypebar) {
        this.activeTypebar = { ...this.activeTypebar, phase: 'impact' };
      }

      audioAssetManager.play('keyStrike');

      const key = `${targetRow}:${targetCol}`;
      const existing = this.impressions.get(key) ?? [];
      const nextImpressions = new Map(this.impressions);
      nextImpressions.set(key, [...existing, this.createImpression(char)]);
      this.impressions = nextImpressions;
      this.totalKeystrokes += 1;

      // Escapement releases carriage by 1 column
      if (this.col < this.config.totalColumns - 1) {
        this.col += 1;
      }
      this.checkMarginBell();
      this.saveManuscript();
      this.emit();

      // Typebar & ribbon vibrator fall back after strike
      this.schedule(() => {
        if (this.activeTypebar && this.activeTypebar.phase === 'impact') {
          this.activeTypebar = { ...this.activeTypebar, phase: 'returning' };
        }
        this.ribbonLift = false;
        this.emit();

        this.schedule(() => {
          this.activeTypebar = null;
          this.emit();
        }, Math.max(18, Math.round(typebarReturnMs * 0.55)));
      }, Math.max(16, Math.round(typebarReturnMs * 0.45)));
    }, typebarTravelMs);
  }

  space(code = 'Space') {
    void audioAssetManager.ensureReady();
    if (this.isReturning) return;
    this.pressedCodes.add(code);

    if (!this.canAdvanceCol()) {
      this.triggerMarginStopFeedback();
      return;
    }

    audioAssetManager.play('spacebarStrike');
    this.col = Math.min(this.config.totalColumns - 1, this.col + 1);
    this.checkMarginBell();
    this.totalKeystrokes += 1;
    this.saveManuscript();
    this.emit();
  }

  backspace(code = 'Backspace') {
    void audioAssetManager.ensureReady();
    if (this.isReturning) return;
    this.pressedCodes.add(code);

    const minCol = this.marginReleased ? 0 : this.config.leftMargin;
    if (this.col > minCol) {
      this.col -= 1;
      audioAssetManager.play('keyRelease', { gainScale: 0.78, playbackRateScale: 0.9 });
      this.saveManuscript();
      this.emit();
    } else if (this.col > 0 && !this.marginReleased) {
      this.col -= 1;
      audioAssetManager.play('keyRelease', { gainScale: 0.78, playbackRateScale: 0.9 });
      this.saveManuscript();
      this.emit();
    }
  }

  tab(code = 'Tab') {
    void audioAssetManager.ensureReady();
    if (this.isReturning) return;
    this.pressedCodes.add(code);

    const interval = Math.max(2, this.config.tabInterval);
    const nextStop = Math.floor(this.col / interval + 1) * interval;
    const limit = this.marginReleased
      ? this.config.totalColumns - 1
      : this.config.rightMargin;
    const targetCol = Math.min(limit, nextStop);

    if (targetCol > this.col) {
      audioAssetManager.play('spacebarStrike', { gainScale: 0.9, playbackRateScale: 0.92 });
      this.col = targetCol;
      this.checkMarginBell();
      this.saveManuscript();
      this.emit();
    }
  }

  carriageReturn(code = 'Enter') {
    void audioAssetManager.ensureReady();
    if (this.isReturning) return;
    if (code) this.pressedCodes.add(code);

    const travelCols = Math.max(0, this.col - this.config.leftMargin);
    const { carriageReturnBaseMs, carriageReturnMsPerCol, platenAdvanceMs } = this.config.timing;
    const duration = Math.round(
      Math.max(160, Math.min(540, carriageReturnBaseMs + travelCols * carriageReturnMsPerCol))
    );

    this.isReturning = true;
    this.returnDurationMs = duration;
    this.returnLeverPulling = true;

    // 1. Line-advance platen ratchet at start of lever throw
    audioAssetManager.play('paperFeed', { roleTag: 'line', gainScale: 0.92 });
    const advanceHalfLines = Math.round(this.config.lineSpacing * 2);
    this.rowHalfLine = Math.min(
      this.config.totalHalfLines - 2,
      this.rowHalfLine + advanceHalfLines
    );
    this.platenAngleDeg += advanceHalfLines * 18;

    // 2. Carriage slides smoothly left -> right back to leftMargin
    if (travelCols > 2) {
      audioAssetManager.play('carriageReturn', { roleTag: 'travel', gainScale: 0.85 });
    }
    this.col = this.config.leftMargin;
    this.pendingAdvances = 0;
    this.bellRungThisLine = false;
    this.marginReleased = false;
    this.saveManuscript();
    this.emit();

    // Release return lever partway through glide
    this.schedule(() => {
      this.returnLeverPulling = false;
      this.emit();
    }, Math.min(180, Math.round(platenAdvanceMs * 0.9)));

    // 3. Carriage hits left margin stop catch + optional secondary return bell
    this.schedule(() => {
      audioAssetManager.play('carriageReturn', { roleTag: 'snap', gainScale: 0.65 });
      if (this.config.returnBellEnabled && travelCols > 8) {
        audioAssetManager.play('returnBell', { delaySec: 0.02, gainScale: 0.42 });
      }
      this.isReturning = false;
      this.emit();
    }, duration);
  }

  feedPaper(halfLinesDelta: number) {
    void audioAssetManager.ensureReady();
    const next = Math.max(
      0,
      Math.min(this.config.totalHalfLines - 2, this.rowHalfLine + halfLinesDelta)
    );
    if (next === this.rowHalfLine) return;
    this.rowHalfLine = next;
    this.platenAngleDeg += halfLinesDelta * 18;
    audioAssetManager.play('paperFeed', { roleTag: 'line', gainScale: 0.85 });
    this.saveManuscript();
    this.emit();
  }

  releaseKey(code: string) {
    if (this.pressedCodes.has(code)) {
      this.pressedCodes.delete(code);
      if (code === 'Space') {
        audioAssetManager.play('spacebarRelease');
      } else if (
        code.startsWith('Key') ||
        code.startsWith('Digit') ||
        ['Minus', 'Slash', 'Semicolon', 'Comma', 'Period', 'Quote'].includes(code)
      ) {
        audioAssetManager.play('keyRelease');
      }
      this.emit();
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.shiftHeld = false;
      this.emit();
    }
  }

  setShiftHeld(held: boolean, code = 'ShiftLeft') {
    if (held) this.pressedCodes.add(code);
    else this.pressedCodes.delete(code);
    this.shiftHeld = held;
    this.emit();
  }

  toggleShiftLock() {
    void audioAssetManager.ensureReady();
    this.shiftLock = !this.shiftLock;
    audioAssetManager.play('keyRelease', { gainScale: 0.9 });
    this.emit();
  }

  toggleMarginRelease() {
    void audioAssetManager.ensureReady();
    this.marginReleased = !this.marginReleased;
    this.marginLockedHit = false;
    audioAssetManager.play('keyRelease', { gainScale: 0.85 });
    this.emit();
  }

  setRibbonColor(color: RibbonColor) {
    void audioAssetManager.ensureReady();
    if (this.config.ribbonColor === color) return;
    this.config = { ...this.config, ribbonColor: color };
    audioAssetManager.play('keyRelease', { gainScale: 0.72 });
    this.saveManuscript();
    this.emit();
  }

  setLineSpacing(spacing: LineSpacingOption) {
    void audioAssetManager.ensureReady();
    this.config = { ...this.config, lineSpacing: spacing };
    audioAssetManager.play('keyRelease', { gainScale: 0.72 });
    this.saveManuscript();
    this.emit();
  }

  setFont(fontId: TypewriterFontId) {
    this.config = { ...this.config, fontId };
    this.saveManuscript();
    this.emit();
  }

  updateConfig(partial: Partial<MachineConfig>) {
    this.config = {
      ...this.config,
      ...partial,
      leftMargin: Math.max(
        0,
        Math.min((partial.rightMargin ?? this.config.rightMargin) - 10, partial.leftMargin ?? this.config.leftMargin)
      ),
      rightMargin: Math.min(
        this.config.totalColumns - 2,
        Math.max((partial.leftMargin ?? this.config.leftMargin) + 10, partial.rightMargin ?? this.config.rightMargin)
      ),
    };
    this.saveManuscript();
    this.emit();
  }

  setTimingPreset(presetId: Exclude<TimingPresetId, 'custom'>) {
    this.config = {
      ...this.config,
      timing: { ...TIMING_PRESETS[presetId] },
    };
    this.emit();
  }

  updateTiming(partial: Partial<MachineConfig['timing']>) {
    this.config = {
      ...this.config,
      timing: {
        ...this.config.timing,
        ...partial,
        presetId: 'custom',
      },
    };
    this.emit();
  }

  newSheet() {
    void audioAssetManager.ensureReady();
    this.stopAutoType();
    this.clearAllTimers();
    audioAssetManager.play('paperFeed', { roleTag: 'sheet' });
    this.impressions = new Map();
    this.rowHalfLine = 0;
    this.col = this.config.leftMargin;
    this.pendingAdvances = 0;
    this.platenAngleDeg += 180;
    this.bellRungThisLine = false;
    this.marginReleased = false;
    this.isReturning = false;
    this.activeTypebar = null;
    this.ribbonLift = false;
    this.totalKeystrokes = 0;
    this.saveManuscript();
    this.emit();
  }

  stopAutoType() {
    if (this.autoTypeTimer !== null) {
      window.clearTimeout(this.autoTypeTimer);
      this.autoTypeTimer = null;
    }
    if (this.autoTyping) {
      this.autoTyping = false;
      this.emit();
    }
  }

  /**
   * Demonstrates authentic paragraph typing through the real mechanical engine
   * (typebars, ribbon vibrator, escapement, margin bell, and carriage return).
   */
  startAutoType(text: string) {
    void audioAssetManager.ensureReady();
    this.stopAutoType();
    this.autoTyping = true;
    this.emit();

    const chars = Array.from(text);
    let idx = 0;

    const step = () => {
      if (!this.autoTyping || idx >= chars.length) {
        this.autoTyping = false;
        this.autoTypeTimer = null;
        this.emit();
        return;
      }

      if (this.isReturning) {
        this.autoTypeTimer = window.setTimeout(step, 40);
        return;
      }

      const ch = chars[idx];
      // Natural mechanical word-wrap check near right margin (like a real typist hearing the bell)
      if (ch === '\n') {
        idx += 1;
        this.carriageReturn();
        this.autoTypeTimer = window.setTimeout(step, this.returnDurationMs + 120);
        return;
      }

      if (ch === ' ') {
        // Look ahead to next space; if next word crosses rightMargin, throw carriage return on bell!
        const nextSpace = chars.indexOf(' ', idx + 1);
        const nextNl = chars.indexOf('\n', idx + 1);
        const endWord =
          nextSpace === -1
            ? nextNl === -1
              ? chars.length
              : nextNl
            : nextNl === -1
              ? nextSpace
              : Math.min(nextSpace, nextNl);
        const wordLen = endWord - (idx + 1);
        if (this.col + 1 + wordLen > this.config.rightMargin) {
          idx += 1; // consume the wrapping space
          this.carriageReturn();
          this.autoTypeTimer = window.setTimeout(step, this.returnDurationMs + 120);
          return;
        }
        this.space();
        this.schedule(() => this.releaseKey('Space'), 75);
      } else {
        if (this.col >= this.config.rightMargin) {
          this.carriageReturn();
          this.autoTypeTimer = window.setTimeout(step, this.returnDurationMs + 120);
          return;
        }
        const keyCode = `Auto_${ch}`;
        this.strikeChar(ch, keyCode);
        this.schedule(() => this.releaseKey(keyCode), 85);
      }

      idx += 1;
      // Realistic human mechanical cadence (95–175ms per stroke, longer on punctuation)
      const isPunct = ['.', ',', ';', ':', '!', '?'].includes(ch);
      const delay = isPunct
        ? 190 + Math.random() * 90
        : ch === ' '
          ? 125 + Math.random() * 65
          : 92 + Math.random() * 65;
      this.autoTypeTimer = window.setTimeout(step, delay);
    };

    step();
  }

  getPlainText(): string {
    if (this.impressions.size === 0) return '';
    let maxRow = 0;
    for (const k of this.impressions.keys()) {
      const r = Number(k.split(':')[0]);
      if (r > maxRow) maxRow = r;
    }

    const lines: string[] = [];
    for (let r = 0; r <= maxRow; r += 1) {
      let rowHasChars = false;
      let line = '';
      let lastNonSpace = -1;
      for (let c = 0; c < this.config.totalColumns; c += 1) {
        const imps = this.impressions.get(`${r}:${c}`);
        if (imps && imps.length > 0) {
          rowHasChars = true;
          line += imps[imps.length - 1].char;
          lastNonSpace = c;
        } else {
          line += ' ';
        }
      }
      if (rowHasChars || r % 2 === 0) {
        lines.push(lastNonSpace >= 0 ? line.slice(0, lastNonSpace + 1) : '');
      }
    }
    while (lines.length > 0 && lines[lines.length - 1] === '') {
      lines.pop();
    }
    return lines.join('\n');
  }
}

export const typewriterEngine = new TypewriterEngine();
