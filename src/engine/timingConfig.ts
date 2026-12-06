export type TimingPresetId = 'crisp' | 'newsroom' | 'heavy' | 'custom';
export type TypewriterFontId = 'prime' | 'amiri' | 'ruqaa' | 'courier' | 'cutive' | 'elite';
export type RibbonColor = 'black' | 'red';
export type LineSpacingOption = 1 | 1.5 | 2;
export type WritingDirection = 'ltr' | 'rtl';

export interface MechanicalTimingConfig {
  presetId: TimingPresetId;
  typebarTravelMs: number;      // Key press to platen impact
  typebarReturnMs: number;      // Impact back to basket rest
  escapementStepMs: number;     // Carriage advance transition duration
  carriageReturnBaseMs: number; // Base lever throw duration
  carriageReturnMsPerCol: number; // Travel time per column returned
  platenAdvanceMs: number;      // Platen line-feed rotation duration
}

export interface MachineConfig {
  totalColumns: number;         // Printable columns across sheet
  totalHalfLines: number;       // Vertical sheet height in half-lines (2 half-lines = 1 single line)
  leftMargin: number;           // 0-indexed column
  rightMargin: number;          // 0-indexed column
  bellWarningOffset: number;    // Columns before rightMargin where bell rings
  lineSpacing: LineSpacingOption;
  fontId: TypewriterFontId;
  ribbonColor: RibbonColor;
  ribbonFreshness: number;      // 0.55..1.0
  imperfectionLevel: number;    // 0.0..1.0
  marginStopLock: boolean;      // Lock keys at rightMargin until CR or M.REL
  returnBellEnabled: boolean;   // Secondary bell chime when return lever lands
  tabInterval: number;
  writingDirection: WritingDirection;
  timing: MechanicalTimingConfig;
}

export const TIMING_PRESETS: Record<Exclude<TimingPresetId, 'custom'>, MechanicalTimingConfig> = {
  crisp: {
    presetId: 'crisp',
    typebarTravelMs: 22,
    typebarReturnMs: 42,
    escapementStepMs: 36,
    carriageReturnBaseMs: 140,
    carriageReturnMsPerCol: 4.5,
    platenAdvanceMs: 150,
  },
  newsroom: {
    presetId: 'newsroom',
    typebarTravelMs: 30,
    typebarReturnMs: 54,
    escapementStepMs: 46,
    carriageReturnBaseMs: 165,
    carriageReturnMsPerCol: 5.5,
    platenAdvanceMs: 185,
  },
  heavy: {
    presetId: 'heavy',
    typebarTravelMs: 42,
    typebarReturnMs: 70,
    escapementStepMs: 58,
    carriageReturnBaseMs: 210,
    carriageReturnMsPerCol: 7,
    platenAdvanceMs: 230,
  },
};

export interface TypewriterFontOption {
  id: TypewriterFontId;
  label: string;
  pitchLabel: string;
  cssFamily: string;
  fontSizePx: number;
  charWidthPx: number;
  lineHeightPx: number; // height of 1 single line (2 half-lines)
}

export const TYPEWRITER_FONTS: Record<TypewriterFontId, TypewriterFontOption> = {
  prime: {
    id: 'prime',
    label: 'Courier Prime',
    pitchLabel: '10-Pitch Pica',
    cssFamily: '"Courier Prime", "Amiri", "Courier New", Courier, monospace',
    fontSizePx: 17,
    charWidthPx: 10.2,
    lineHeightPx: 26,
  },
  amiri: {
    id: 'amiri',
    label: 'Amiri Poetry',
    pitchLabel: 'Arabic Diwan Naskh',
    cssFamily: '"Amiri", "Noto Naskh Arabic", serif',
    fontSizePx: 22,
    charWidthPx: 10.2,
    lineHeightPx: 34,
  },
  ruqaa: {
    id: 'ruqaa',
    label: 'Aref Ruqaa',
    pitchLabel: 'Arabic Calligraphic',
    cssFamily: '"Aref Ruqaa", "Amiri", serif',
    fontSizePx: 21,
    charWidthPx: 10.2,
    lineHeightPx: 34,
  },
  courier: {
    id: 'courier',
    label: 'Classic Courier',
    pitchLabel: '12-Pitch Elite',
    cssFamily: '"Courier New", "Amiri", Courier, monospace',
    fontSizePx: 15.5,
    charWidthPx: 9.3,
    lineHeightPx: 24,
  },
  cutive: {
    id: 'cutive',
    label: 'Cutive Mono',
    pitchLabel: '10-Pitch Correspondence',
    cssFamily: '"Cutive Mono", "Amiri", "Courier Prime", monospace',
    fontSizePx: 17,
    charWidthPx: 10.2,
    lineHeightPx: 26,
  },
  elite: {
    id: 'elite',
    label: 'Special Elite',
    pitchLabel: 'Worn Ribbon Pica',
    cssFamily: '"Special Elite", "Amiri", "Courier Prime", monospace',
    fontSizePx: 16.5,
    charWidthPx: 10.2,
    lineHeightPx: 26,
  },
};

export const DEFAULT_MACHINE_CONFIG: MachineConfig = {
  totalColumns: 74,
  totalHalfLines: 108, // 54 single-spaced lines
  leftMargin: 6,
  rightMargin: 66,
  bellWarningOffset: 6,
  lineSpacing: 1,
  fontId: 'prime',
  ribbonColor: 'black',
  ribbonFreshness: 0.94,
  imperfectionLevel: 0.45,
  marginStopLock: true,
  returnBellEnabled: true,
  tabInterval: 5,
  writingDirection: 'ltr',
  timing: { ...TIMING_PRESETS.crisp },
};
