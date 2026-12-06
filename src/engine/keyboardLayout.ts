export interface TypewriterKeyDef {
  id: string;
  primary: string;
  shifted: string;
  code: string;
  row: number;
  widthUnit?: number;
  kind: 'char' | 'space' | 'shift' | 'shiftLock' | 'backspace' | 'tab' | 'return' | 'marginRelease';
  basketSlot?: number; // 0..43 semicircular typebar index
}

export const KEYBOARD_ROWS: TypewriterKeyDef[][] = [
  [
    { id: 'mrel', primary: 'M.REL', shifted: 'M.REL', code: 'Escape', row: 0, widthUnit: 1.25, kind: 'marginRelease' },
    { id: 'k1', primary: '1', shifted: '!', code: 'Digit1', row: 0, kind: 'char', basketSlot: 1 },
    { id: 'k2', primary: '2', shifted: '"', code: 'Digit2', row: 0, kind: 'char', basketSlot: 3 },
    { id: 'k3', primary: '3', shifted: '#', code: 'Digit3', row: 0, kind: 'char', basketSlot: 6 },
    { id: 'k4', primary: '4', shifted: '$', code: 'Digit4', row: 0, kind: 'char', basketSlot: 10 },
    { id: 'k5', primary: '5', shifted: '%', code: 'Digit5', row: 0, kind: 'char', basketSlot: 14 },
    { id: 'k6', primary: '6', shifted: '&', code: 'Digit6', row: 0, kind: 'char', basketSlot: 19 },
    { id: 'k7', primary: '7', shifted: "'", code: 'Digit7', row: 0, kind: 'char', basketSlot: 24 },
    { id: 'k8', primary: '8', shifted: '(', code: 'Digit8', row: 0, kind: 'char', basketSlot: 29 },
    { id: 'k9', primary: '9', shifted: ')', code: 'Digit9', row: 0, kind: 'char', basketSlot: 34 },
    { id: 'k0', primary: '0', shifted: '_', code: 'Digit0', row: 0, kind: 'char', basketSlot: 38 },
    { id: 'kminus', primary: '-', shifted: '=', code: 'Minus', row: 0, kind: 'char', basketSlot: 41 },
    { id: 'kback', primary: 'BACK', shifted: 'BACK', code: 'Backspace', row: 0, widthUnit: 1.45, kind: 'backspace' },
  ],
  [
    { id: 'ktab', primary: 'TAB', shifted: 'TAB', code: 'Tab', row: 1, widthUnit: 1.35, kind: 'tab' },
    { id: 'kq', primary: 'Q', shifted: 'Q', code: 'KeyQ', row: 1, kind: 'char', basketSlot: 2 },
    { id: 'kw', primary: 'W', shifted: 'W', code: 'KeyW', row: 1, kind: 'char', basketSlot: 5 },
    { id: 'ke', primary: 'E', shifted: 'E', code: 'KeyE', row: 1, kind: 'char', basketSlot: 9 },
    { id: 'kr', primary: 'R', shifted: 'R', code: 'KeyR', row: 1, kind: 'char', basketSlot: 13 },
    { id: 'kt', primary: 'T', shifted: 'T', code: 'KeyT', row: 1, kind: 'char', basketSlot: 18 },
    { id: 'ky', primary: 'Y', shifted: 'Y', code: 'KeyY', row: 1, kind: 'char', basketSlot: 23 },
    { id: 'ku', primary: 'U', shifted: 'U', code: 'KeyU', row: 1, kind: 'char', basketSlot: 28 },
    { id: 'ki', primary: 'I', shifted: 'I', code: 'KeyI', row: 1, kind: 'char', basketSlot: 33 },
    { id: 'ko', primary: 'O', shifted: 'O', code: 'KeyO', row: 1, kind: 'char', basketSlot: 37 },
    { id: 'kp', primary: 'P', shifted: 'P', code: 'KeyP', row: 1, kind: 'char', basketSlot: 40 },
    { id: 'kslash', primary: '/', shifted: '?', code: 'Slash', row: 1, kind: 'char', basketSlot: 42 },
  ],
  [
    { id: 'klock', primary: 'LOCK', shifted: 'LOCK', code: 'CapsLock', row: 2, widthUnit: 1.55, kind: 'shiftLock' },
    { id: 'ka', primary: 'A', shifted: 'A', code: 'KeyA', row: 2, kind: 'char', basketSlot: 0 },
    { id: 'ks', primary: 'S', shifted: 'S', code: 'KeyS', row: 2, kind: 'char', basketSlot: 4 },
    { id: 'kd', primary: 'D', shifted: 'D', code: 'KeyD', row: 2, kind: 'char', basketSlot: 8 },
    { id: 'kf', primary: 'F', shifted: 'F', code: 'KeyF', row: 2, kind: 'char', basketSlot: 12 },
    { id: 'kg', primary: 'G', shifted: 'G', code: 'KeyG', row: 2, kind: 'char', basketSlot: 17 },
    { id: 'kh', primary: 'H', shifted: 'H', code: 'KeyH', row: 2, kind: 'char', basketSlot: 22 },
    { id: 'kj', primary: 'J', shifted: 'J', code: 'KeyJ', row: 2, kind: 'char', basketSlot: 27 },
    { id: 'kk', primary: 'K', shifted: 'K', code: 'KeyK', row: 2, kind: 'char', basketSlot: 32 },
    { id: 'kl', primary: 'L', shifted: 'L', code: 'KeyL', row: 2, kind: 'char', basketSlot: 36 },
    { id: 'ksemi', primary: ';', shifted: ':', code: 'Semicolon', row: 2, kind: 'char', basketSlot: 39 },
    { id: 'kret', primary: 'RETURN', shifted: 'RETURN', code: 'Enter', row: 2, widthUnit: 1.75, kind: 'return' },
  ],
  [
    { id: 'klshift', primary: 'SHIFT', shifted: 'SHIFT', code: 'ShiftLeft', row: 3, widthUnit: 1.85, kind: 'shift' },
    { id: 'kz', primary: 'Z', shifted: 'Z', code: 'KeyZ', row: 3, kind: 'char', basketSlot: 7 },
    { id: 'kx', primary: 'X', shifted: 'X', code: 'KeyX', row: 3, kind: 'char', basketSlot: 11 },
    { id: 'kc', primary: 'C', shifted: 'C', code: 'KeyC', row: 3, kind: 'char', basketSlot: 15 },
    { id: 'kv', primary: 'V', shifted: 'V', code: 'KeyV', row: 3, kind: 'char', basketSlot: 20 },
    { id: 'kb', primary: 'B', shifted: 'B', code: 'KeyB', row: 3, kind: 'char', basketSlot: 21 },
    { id: 'kn', primary: 'N', shifted: 'N', code: 'KeyN', row: 3, kind: 'char', basketSlot: 25 },
    { id: 'km', primary: 'M', shifted: 'M', code: 'KeyM', row: 3, kind: 'char', basketSlot: 26 },
    { id: 'kcomma', primary: ',', shifted: ',', code: 'Comma', row: 3, kind: 'char', basketSlot: 30 },
    { id: 'kperiod', primary: '.', shifted: '.', code: 'Period', row: 3, kind: 'char', basketSlot: 35 },
    { id: 'kquote', primary: "'", shifted: '@', code: 'Quote', row: 3, kind: 'char', basketSlot: 43 },
    { id: 'krshift', primary: 'SHIFT', shifted: 'SHIFT', code: 'ShiftRight', row: 3, widthUnit: 1.85, kind: 'shift' },
  ],
];

export const TOTAL_BASKET_BARS = 44;

/**
 * Resolves a character to a semicircular typebar index (0..43) so physical typebars
 * visibly converge from left, center, and right slots toward the center V-guide.
 */
export function resolveBasketSlotForChar(char: string): number {
  const upper = char.toUpperCase();
  for (const row of KEYBOARD_ROWS) {
    for (const key of row) {
      if (key.basketSlot !== undefined && (key.primary === upper || key.shifted === char)) {
        return key.basketSlot;
      }
    }
  }
  const code = char.charCodeAt(0);
  return code % TOTAL_BASKET_BARS;
}
