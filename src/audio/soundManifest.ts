export type SoundCategory =
  | 'keyStrike'
  | 'keyRelease'
  | 'spacebarStrike'
  | 'spacebarRelease'
  | 'carriageReturn'
  | 'returnBell'
  | 'paperFeed'
  | 'marginBell';

export interface SoundCategoryMeta {
  id: SoundCategory;
  label: string;
  description: string;
  defaultVolume: number;
  pitchVariation: number; // +/- fractional playbackRate jitter
  gainVariation: number;  // +/- fractional gain jitter
}

export interface SoundAssetSlot {
  id: string;
  category: SoundCategory;
  label: string;
  defaultUrl: string;
  machineProfile: string;
  license: string;
  attribution: string;
  isPrimaryMachine: boolean;
  roleTag?: string; // e.g., 'line' | 'sheet' | 'travel' | 'snap'
}

export const SOUND_CATEGORIES: Record<SoundCategory, SoundCategoryMeta> = {
  keyStrike: {
    id: 'keyStrike',
    label: 'Key Strikes',
    description: 'Typebar impact against ink ribbon and platen.',
    defaultVolume: 0.92,
    pitchVariation: 0.016,
    gainVariation: 0.08,
  },
  keyRelease: {
    id: 'keyRelease',
    label: 'Key Releases',
    description: 'Return spring and linkage snap upon key release.',
    defaultVolume: 0.55,
    pitchVariation: 0.022,
    gainVariation: 0.1,
  },
  spacebarStrike: {
    id: 'spacebarStrike',
    label: 'Spacebar Mechanism',
    description: 'Heavy escapement bar release advancing carriage.',
    defaultVolume: 0.88,
    pitchVariation: 0.014,
    gainVariation: 0.06,
  },
  spacebarRelease: {
    id: 'spacebarRelease',
    label: 'Spacebar Release',
    description: 'Spacebar linkage return clack.',
    defaultVolume: 0.52,
    pitchVariation: 0.018,
    gainVariation: 0.08,
  },
  carriageReturn: {
    id: 'carriageReturn',
    label: 'Carriage Return',
    description: 'Carriage rack glide and left-margin stop catch.',
    defaultVolume: 0.82,
    pitchVariation: 0.012,
    gainVariation: 0.05,
  },
  returnBell: {
    id: 'returnBell',
    label: 'Return Bell',
    description: 'Secondary bell strike triggered at carriage return completion.',
    defaultVolume: 0.72,
    pitchVariation: 0.005,
    gainVariation: 0.04,
  },
  paperFeed: {
    id: 'paperFeed',
    label: 'Paper Feed & Platen',
    description: 'Platen ratchet clicks and cotton bond sheet advance.',
    defaultVolume: 0.8,
    pitchVariation: 0.015,
    gainVariation: 0.06,
  },
  marginBell: {
    id: 'marginBell',
    label: 'Margin Bell',
    description: 'Brass warning bell struck 6 columns before right margin stop.',
    defaultVolume: 0.85,
    pitchVariation: 0.004,
    gainVariation: 0.03,
  },
};

export const DEFAULT_SOUND_SLOTS: SoundAssetSlot[] = [
  // Primary machine: Hermes Precisa 305 (BigSoundBank CC0, 48kHz 24-bit Neumann KM184)
  ...Array.from({ length: 10 }, (_, idx): SoundAssetSlot => {
    const n = String(idx + 1).padStart(2, '0');
    return {
      id: `hermes_key_strike_${n}`,
      category: 'keyStrike',
      label: `Key Strike #${idx + 1}`,
      defaultUrl: `/audio/hermes-305/key_strike_${n}.wav`,
      machineProfile: 'Hermes Precisa 305',
      license: 'CC0 1.0 Public Domain',
      attribution: 'Joseph Sardin · BigSoundBank (48kHz Neumann KM184)',
      isPrimaryMachine: true,
    };
  }),
  ...Array.from({ length: 4 }, (_, idx): SoundAssetSlot => {
    const n = String(idx + 1).padStart(2, '0');
    return {
      id: `hermes_key_release_${n}`,
      category: 'keyRelease',
      label: `Key Release #${idx + 1}`,
      defaultUrl: `/audio/hermes-305/key_release_${n}.wav`,
      machineProfile: 'Hermes Precisa 305',
      license: 'CC0 1.0 Public Domain',
      attribution: 'Joseph Sardin · BigSoundBank',
      isPrimaryMachine: true,
    };
  }),
  {
    id: 'hermes_spacebar_strike_01',
    category: 'spacebarStrike',
    label: 'Spacebar Strike',
    defaultUrl: '/audio/hermes-305/spacebar_strike_01.wav',
    machineProfile: 'Hermes Precisa 305',
    license: 'CC0 1.0 Public Domain',
    attribution: 'Joseph Sardin · BigSoundBank (#2843)',
    isPrimaryMachine: true,
  },
  {
    id: 'hermes_spacebar_release_01',
    category: 'spacebarRelease',
    label: 'Spacebar Release',
    defaultUrl: '/audio/hermes-305/spacebar_release_01.wav',
    machineProfile: 'Hermes Precisa 305',
    license: 'CC0 1.0 Public Domain',
    attribution: 'Joseph Sardin · BigSoundBank (#2843)',
    isPrimaryMachine: true,
  },
  {
    id: 'hermes_margin_bell_01',
    category: 'marginBell',
    label: 'Margin Warning Bell',
    defaultUrl: '/audio/hermes-305/margin_bell_01.wav',
    machineProfile: 'Hermes Precisa 305',
    license: 'CC0 1.0 Public Domain',
    attribution: 'Joseph Sardin · BigSoundBank (Bell #1 · #2844)',
    isPrimaryMachine: true,
  },
  {
    id: 'hermes_return_bell_01',
    category: 'returnBell',
    label: 'Return Lever Bell',
    defaultUrl: '/audio/hermes-305/return_bell_01.wav',
    machineProfile: 'Hermes Precisa 305',
    license: 'CC0 1.0 Public Domain',
    attribution: 'Joseph Sardin · BigSoundBank (Bell #2 · #2845)',
    isPrimaryMachine: true,
  },
  // Companion CC0 manual mechanical typewriter recordings for mechanisms absent from the Hermes 305 set
  {
    id: 'companion_carriage_return_01',
    category: 'carriageReturn',
    label: 'Carriage Rack Return',
    defaultUrl: '/audio/hermes-305/carriage_return_01.wav',
    machineProfile: 'Manual Mechanical Archive',
    license: 'CC0 1.0 Public Domain',
    attribution: 'Red Library Communications (R16-41 Roller)',
    isPrimaryMachine: false,
    roleTag: 'travel',
  },
  {
    id: 'companion_carriage_snap_01',
    category: 'carriageReturn',
    label: 'Carriage Stop Catch',
    defaultUrl: '/audio/hermes-305/carriage_return_snap_01.wav',
    machineProfile: 'Manual Mechanical Archive',
    license: 'CC0 1.0 Public Domain',
    attribution: 'ramsamba · Freesound (#318687)',
    isPrimaryMachine: false,
    roleTag: 'snap',
  },
  {
    id: 'companion_paper_feed_line_01',
    category: 'paperFeed',
    label: 'Platen Line Ratchet',
    defaultUrl: '/audio/hermes-305/paper_feed_line_01.wav',
    machineProfile: 'Manual Mechanical Archive',
    license: 'CC0 1.0 Public Domain',
    attribution: 'Red Library Communications (R16-41)',
    isPrimaryMachine: false,
    roleTag: 'line',
  },
  {
    id: 'companion_paper_feed_sheet_01',
    category: 'paperFeed',
    label: 'Paper Sheet Insert / Eject',
    defaultUrl: '/audio/hermes-305/paper_feed_sheet_01.wav',
    machineProfile: 'Manual Mechanical Archive',
    license: 'CC0 1.0 Public Domain',
    attribution: 'Red Library Communications (R17-47)',
    isPrimaryMachine: false,
    roleTag: 'sheet',
  },
];
