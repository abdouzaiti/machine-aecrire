import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Download, Keyboard, Menu, Volume2, VolumeX, X } from 'lucide-react';
import { audioAssetManager } from './audio/AudioAssetManager';
import { CarriageStage } from './components/CarriageStage';
import { ExportModal } from './components/ExportModal';
import { MechanicsDrawer } from './components/MechanicsDrawer';
import { SoundBankDrawer } from './components/SoundBankDrawer';
import { TYPEWRITER_FONTS } from './engine/timingConfig';
import { typewriterEngine } from './engine/typewriterEngine';

type ActivePanel = 'none' | 'mechanics' | 'soundbank' | 'export';

const SAMPLE_DEMO_PARAGRAPH =
  'November 14, 1954.\n\nThe brass escapement clicks cleanly along the rail while each steel typebar lifts the bicolour ribbon against cotton bond paper. When the margin bell chimes six spaces before the stop, the carriage lever returns the sheet to the left margin.';

const MOBILE_INPUT_SENTINEL = ' ';

function isTouchCapableDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    ('ontouchstart' in window && window.innerWidth <= 1024)
  );
}

export default function App() {
  const snapshot = useSyncExternalStore(
    (cb) => typewriterEngine.subscribe(cb),
    () => typewriterEngine.getSnapshot()
  );

  const audioState = useSyncExternalStore(
    (cb) => audioAssetManager.subscribe(cb),
    () => audioAssetManager.getSnapshot()
  );

  const [activePanel, setActivePanel] = useState<ActivePanel>('none');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [viewportBox, setViewportBox] = useState<{
    height: number | null;
    offsetTop: number;
    keyboardOpen: boolean;
    isMobile: boolean;
  }>(() => ({
    height: null,
    offsetTop: 0,
    keyboardOpen: false,
    isMobile: isTouchCapableDevice(),
  }));

  const typingSurfaceRef = useRef<HTMLDivElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef(false);
  const lastComposedRef = useRef('');
  const baselineViewportRef = useRef<{ width: number; height: number }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 0,
    height:
      typeof window !== 'undefined'
        ? (window.visualViewport?.height ?? window.innerHeight)
        : 0,
  });

  const resetMobileInputSentinel = useCallback((input: HTMLInputElement | null) => {
    if (!input) return;
    input.value = MOBILE_INPUT_SENTINEL;
    try {
      input.setSelectionRange(1, 1);
    } catch {
      // Ignore selection errors on unsupported input states
    }
  }, []);

  const focusTypingSurface = useCallback(() => {
    audioAssetManager.unlockFromGesture();
    const mobile = isTouchCapableDevice();
    if (mobile && mobileInputRef.current) {
      const input = mobileInputRef.current;
      if (!isComposingRef.current && input.value.length === 0) {
        resetMobileInputSentinel(input);
      }
      input.focus({ preventScroll: true });
      try {
        if (!isComposingRef.current) {
          const end = input.value.length;
          input.setSelectionRange(end, end);
        }
      } catch {
        // Ignore selection errors
      }
      window.scrollTo(0, 0);
    } else {
      typingSurfaceRef.current?.focus({ preventScroll: true });
    }
  }, [resetMobileInputSentinel]);

  // Unlock app audio immediately on first user interaction anywhere in the app
  useEffect(() => {
    const unlock = () => {
      audioAssetManager.unlockFromGesture();
    };
    window.addEventListener('touchstart', unlock, { passive: true, capture: true });
    window.addEventListener('pointerdown', unlock, { passive: true, capture: true });
    window.addEventListener('keydown', unlock, { passive: true, capture: true });
    return () => {
      window.removeEventListener('touchstart', unlock, { capture: true });
      window.removeEventListener('pointerdown', unlock, { capture: true });
      window.removeEventListener('keydown', unlock, { capture: true });
    };
  }, []);

  // Track visualViewport so when mobile keyboard opens, app + paper sit in upper visible region
  useEffect(() => {
    const syncViewport = () => {
      const mobile = isTouchCapableDevice();
      const vv = window.visualViewport;
      const vpHeight = vv ? vv.height : window.innerHeight;
      const vpOffsetTop = vv ? vv.offsetTop : 0;
      const width = window.innerWidth;

      if (Math.abs(width - baselineViewportRef.current.width) > 80) {
        baselineViewportRef.current = { width, height: Math.max(vpHeight, window.innerHeight) };
      } else {
        baselineViewportRef.current.height = Math.max(
          baselineViewportRef.current.height,
          vpHeight,
          window.innerHeight
        );
      }

      const heightDiff = baselineViewportRef.current.height - vpHeight;
      const keyboardOpen =
        mobile &&
        (heightDiff > 110 ||
          (document.activeElement === mobileInputRef.current && heightDiff > 60));

      setViewportBox({
        height: Math.round(vpHeight),
        offsetTop: Math.max(0, Math.round(vpOffsetTop)),
        keyboardOpen,
        isMobile: mobile,
      });

      if (mobile && (window.scrollY !== 0 || window.scrollX !== 0)) {
        window.scrollTo(0, 0);
      }
    };

    syncViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);

    return () => {
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
    };
  }, []);

  // Attempt direct auto-focus on entry, plus immediate focus on first touch anywhere on the stage
  useEffect(() => {
    if (mobileInputRef.current) {
      resetMobileInputSentinel(mobileInputRef.current);
    }
    focusTypingSurface();

    let rafId = 0;
    let timerId = 0;
    if (isTouchCapableDevice()) {
      rafId = window.requestAnimationFrame(() => {
        focusTypingSurface();
      });
      timerId = window.setTimeout(() => {
        if (activePanel === 'none' && !mobileMenuOpen) {
          focusTypingSurface();
        }
      }, 120);
    }

    const handleFirstTouchOrTap = (e: Event) => {
      audioAssetManager.unlockFromGesture();
      if (activePanel !== 'none' || mobileMenuOpen) return;
      if (!isTouchCapableDevice()) return;
      const target = e.target;
      if (target instanceof HTMLElement) {
        if (target.closest('button, a, input, textarea, select, [role="button"]')) {
          return;
        }
      }
      focusTypingSurface();
    };

    window.addEventListener('touchend', handleFirstTouchOrTap, { passive: true, capture: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timerId) window.clearTimeout(timerId);
      window.removeEventListener('touchend', handleFirstTouchOrTap, { capture: true });
    };
  }, [activePanel, focusTypingSurface, mobileMenuOpen, resetMobileInputSentinel]);

  // Global physical keyboard listener when no modal/drawer input or mobile input is focused
  useEffect(() => {
    const isInteractiveElement = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      if (target === mobileInputRef.current) return true;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (activePanel !== 'none') {
        if (e.key === 'Escape') {
          setActivePanel('none');
          focusTypingSurface();
        }
        return;
      }

      if (isInteractiveElement(e.target)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (snapshot.autoTyping && e.key !== 'Escape') {
        typewriterEngine.stopAutoType();
      }

      if (e.key === 'Shift') {
        if (!e.repeat) {
          typewriterEngine.setShiftHeld(true, e.code || 'ShiftLeft');
        }
        return;
      }

      if (e.key === 'CapsLock') {
        if (!e.repeat) {
          typewriterEngine.toggleShiftLock();
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        typewriterEngine.toggleMarginRelease();
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) {
          typewriterEngine.carriageReturn(e.code || 'Enter');
        }
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        if (!e.repeat) {
          typewriterEngine.space(e.code || 'Space');
        }
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        typewriterEngine.backspace(e.code || 'Backspace');
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        if (!e.repeat) {
          typewriterEngine.tab(e.code || 'Tab');
        }
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        typewriterEngine.feedPaper(-1);
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        typewriterEngine.feedPaper(1);
        return;
      }

      if (e.key.length === 1) {
        e.preventDefault();
        if (!e.repeat) {
          typewriterEngine.strikeChar(e.key, e.code);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (activePanel !== 'none') return;
      if (isInteractiveElement(e.target)) return;
      typewriterEngine.releaseKey(e.code);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [activePanel, focusTypingSurface, snapshot.autoTyping]);

  const currentLineDisplay = Math.floor(snapshot.rowHalfLine / 2) + 1;
  const activeFont = TYPEWRITER_FONTS[snapshot.config.fontId];

  const emitTypedText = useCallback((text: string) => {
    if (!text) return;
    if (snapshot.autoTyping) typewriterEngine.stopAutoType();
    for (const ch of Array.from(text)) {
      if (ch === '\n' || ch === '\r') {
        typewriterEngine.carriageReturn('Enter');
      } else if (ch === ' ') {
        typewriterEngine.space('Space');
        window.setTimeout(() => typewriterEngine.releaseKey('Space'), 75);
      } else {
        typewriterEngine.strikeChar(ch, `Touch_${ch}`);
        window.setTimeout(() => typewriterEngine.releaseKey(`Touch_${ch}`), 85);
      }
    }
  }, [snapshot.autoTyping]);

  const handleMobileInput = (e: React.FormEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const raw = input.value;
    const nativeEvt = e.nativeEvent as InputEvent;

    if (activePanel !== 'none') {
      resetMobileInputSentinel(input);
      lastComposedRef.current = '';
      return;
    }

    if (isComposingRef.current || nativeEvt.isComposing) {
      const stripped = raw.startsWith(MOBILE_INPUT_SENTINEL)
        ? raw.slice(MOBILE_INPUT_SENTINEL.length)
        : raw;
      const prev = lastComposedRef.current;
      if (stripped.startsWith(prev)) {
        emitTypedText(stripped.slice(prev.length));
      } else if (prev.startsWith(stripped)) {
        const deleted = prev.length - stripped.length;
        for (let i = 0; i < deleted; i += 1) {
          typewriterEngine.backspace('Backspace');
        }
      } else {
        for (let i = 0; i < prev.length; i += 1) {
          typewriterEngine.backspace('Backspace');
        }
        emitTypedText(stripped);
      }
      lastComposedRef.current = stripped;
      return;
    }

    lastComposedRef.current = '';
    resetMobileInputSentinel(input);

    if (raw === '') {
      if (snapshot.autoTyping) typewriterEngine.stopAutoType();
      typewriterEngine.backspace('Backspace');
      return;
    }

    let typed = raw;
    if (typed.startsWith(MOBILE_INPUT_SENTINEL)) {
      typed = typed.slice(MOBILE_INPUT_SENTINEL.length);
    } else if (typed.endsWith(MOBILE_INPUT_SENTINEL) && typed.length > 1) {
      typed = typed.slice(0, -MOBILE_INPUT_SENTINEL.length);
    }

    emitTypedText(typed);
  };

  return (
    <div
      className="fixed inset-x-0 top-0 h-[100dvh] w-full overflow-hidden flex flex-col bg-[#171513] text-[#e7e2d8]"
      style={
        viewportBox.height !== null
          ? {
              height: `${viewportBox.height}px`,
              top: `${viewportBox.offsetTop}px`,
            }
          : undefined
      }
    >
      {/* In-viewport, 16px non-zooming invisible input to summon mobile soft keyboard cleanly */}
      <input
        ref={mobileInputRef}
        type="text"
        defaultValue={MOBILE_INPUT_SENTINEL}
        aria-label="Typewriter mobile keyboard input"
        inputMode="text"
        enterKeyHint="enter"
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        onFocus={(e) => {
          const input = e.currentTarget;
          if (!isComposingRef.current && input.value.length === 0) {
            resetMobileInputSentinel(input);
          }
          window.scrollTo(0, 0);
        }}
        onCompositionStart={() => {
          isComposingRef.current = true;
          lastComposedRef.current = '';
        }}
        onCompositionEnd={(e) => {
          isComposingRef.current = false;
          const input = e.currentTarget;
          const raw = input.value;
          const stripped = raw.startsWith(MOBILE_INPUT_SENTINEL)
            ? raw.slice(MOBILE_INPUT_SENTINEL.length)
            : raw;
          const prev = lastComposedRef.current;
          if (stripped.length > prev.length && stripped.startsWith(prev)) {
            emitTypedText(stripped.slice(prev.length));
          }
          lastComposedRef.current = '';
          resetMobileInputSentinel(input);
        }}
        onInput={handleMobileInput}
        onKeyDown={(e) => {
          if (activePanel !== 'none') return;
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          if (e.key === 'Backspace') {
            e.preventDefault();
            e.stopPropagation();
            if (snapshot.autoTyping) typewriterEngine.stopAutoType();
            typewriterEngine.backspace(e.code || 'Backspace');
            resetMobileInputSentinel(e.currentTarget);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            if (snapshot.autoTyping) typewriterEngine.stopAutoType();
            typewriterEngine.carriageReturn(e.code || 'Enter');
          } else if (e.key === 'Tab') {
            e.preventDefault();
            e.stopPropagation();
            typewriterEngine.tab(e.code || 'Tab');
          } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            typewriterEngine.toggleMarginRelease();
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            e.stopPropagation();
            typewriterEngine.feedPaper(-1);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            e.stopPropagation();
            typewriterEngine.feedPaper(1);
          }
        }}
        className="pointer-events-none fixed left-1/2 top-[24%] z-0 h-8 w-8 -translate-x-1/2 opacity-0 text-[16px] leading-none caret-transparent bg-transparent border-0 outline-none"
      />

      {/* Top Bar Contract: 3 zones on desktop, compact single row on phone */}
      <header
        className={`relative z-40 flex w-full items-center justify-between gap-4 border-b border-white/10 bg-[#171513] px-4 sm:px-6 md:gap-8 shrink-0 print:hidden ${
          viewportBox.keyboardOpen ? 'py-1.5' : 'py-2.5 sm:py-3'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setActivePanel('export');
            setMobileMenuOpen(false);
          }}
          className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
            activePanel === 'export'
              ? 'border-[#d6b36a] bg-[#d6b36a]/15 text-[#f5d58a]'
              : 'border-white/15 bg-[#1e1c19] text-[#e7e2d8] hover:border-white/30 hover:bg-white/5'
          }`}
        >
          <Download className="h-3.5 w-3.5 text-[#d6b36a]" />
          <span>Export</span>
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#b5afa2]">
          <button
            type="button"
            onClick={() => {
              setActivePanel('none');
              focusTypingSurface();
            }}
            className={`transition-colors hover:text-white whitespace-nowrap shrink-0 ${
              activePanel === 'none' ? 'text-white underline underline-offset-4' : ''
            }`}
          >
            Manuscript
          </button>
          <button
            type="button"
            onClick={() => setActivePanel('mechanics')}
            className={`transition-colors hover:text-white whitespace-nowrap shrink-0 ${
              activePanel === 'mechanics' ? 'text-white underline underline-offset-4' : ''
            }`}
          >
            Mechanics
          </button>
          <button
            type="button"
            onClick={() => setActivePanel('soundbank')}
            className={`transition-colors hover:text-white whitespace-nowrap shrink-0 ${
              activePanel === 'soundbank' ? 'text-white underline underline-offset-4' : ''
            }`}
          >
            Sound Bank
          </button>
          <button
            type="button"
            onClick={() => setActivePanel('export')}
            className={`transition-colors hover:text-white whitespace-nowrap shrink-0 ${
              activePanel === 'export' ? 'text-white underline underline-offset-4' : ''
            }`}
          >
            Export
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              typewriterEngine.newSheet();
              setMobileMenuOpen(false);
              focusTypingSurface();
            }}
            className="rounded-lg bg-[#e7e2d8] px-3 py-1.5 sm:px-4 sm:py-2 text-xs font-semibold text-[#181715] transition-colors hover:bg-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            New Sheet
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="flex md:hidden h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-[#e7e2d8] hover:bg-white/5 shrink-0"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {/* Mobile Dropdown Nav */}
        {mobileMenuOpen && (
          <div className="absolute left-0 right-0 top-full z-50 flex flex-col border-b border-white/10 bg-[#1c1a18] px-4 py-2 shadow-xl md:hidden">
            {(
              [
                { id: 'none', label: 'Manuscript' },
                { id: 'mechanics', label: 'Mechanics' },
                { id: 'soundbank', label: 'Sound Bank' },
                { id: 'export', label: 'Export' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActivePanel(item.id);
                  setMobileMenuOpen(false);
                  if (item.id === 'none') focusTypingSurface();
                }}
                className={`py-2.5 text-left text-sm font-medium ${
                  activePanel === item.id ? 'text-white' : 'text-[#b5afa2]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main Mechanical Typewriter Stage */}
      <main
        ref={typingSurfaceRef}
        tabIndex={0}
        className="flex flex-1 min-h-0 w-full flex-col outline-none print:hidden"
      >
        <div className="flex flex-1 min-h-0 w-full">
          <CarriageStage
            snapshot={snapshot}
            onFocusTyping={focusTypingSurface}
            keyboardOpen={viewportBox.keyboardOpen}
          />
        </div>

        {/* Clean Unboxed Mechanical Readout & Compact Ribbon / Line Controls */}
        <div
          className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-white/10 bg-[#1c1f1d] px-3 sm:px-6 text-xs text-[#a8a296] shrink-0 ${
            viewportBox.keyboardOpen ? 'py-1.5' : 'py-2 sm:py-2.5'
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-ui text-[11px] sm:text-xs">
            <span>
              Col {String(snapshot.col).padStart(2, '0')}/{snapshot.config.rightMargin}
            </span>
            <span aria-hidden="true">·</span>
            <span>Line {currentLineDisplay}</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span className="hidden sm:inline">{activeFont.label}</span>
            <span className={viewportBox.keyboardOpen ? 'hidden sm:inline' : ''} aria-hidden="true">
              ·
            </span>
            <span className={viewportBox.keyboardOpen ? 'hidden sm:inline' : ''}>
              {snapshot.totalKeystrokes} strikes
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            <div className="flex items-center gap-1 rounded-md border border-white/10 bg-[#1e1c19] p-0.5">
              <button
                type="button"
                onClick={() => {
                  typewriterEngine.setRibbonColor('black');
                  focusTypingSurface();
                }}
                className={`flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  snapshot.config.ribbonColor === 'black'
                    ? 'bg-[#e7e2d8] text-[#181715]'
                    : 'text-[#b5afa2] hover:text-white'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-[#181614] border border-black/40" />
                Black
              </button>
              <button
                type="button"
                onClick={() => {
                  typewriterEngine.setRibbonColor('red');
                  focusTypingSurface();
                }}
                className={`flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  snapshot.config.ribbonColor === 'red'
                    ? 'bg-[#991b1b] text-white'
                    : 'text-[#b5afa2] hover:text-white'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-[#ef4444]" />
                Red
              </button>
            </div>

            {viewportBox.isMobile && (
              <button
                type="button"
                onClick={() => {
                  if (viewportBox.keyboardOpen) {
                    mobileInputRef.current?.blur();
                  } else {
                    focusTypingSurface();
                  }
                }}
                aria-label={viewportBox.keyboardOpen ? 'Hide phone keyboard' : 'Open phone keyboard'}
                className="flex items-center gap-1 rounded border border-white/15 px-2 py-1 text-xs font-medium text-[#e7e2d8] hover:bg-white/5 whitespace-nowrap shrink-0"
              >
                <Keyboard className="h-3.5 w-3.5 text-[#d6b36a]" />
                <span>{viewportBox.keyboardOpen ? 'Hide' : 'Keys'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (snapshot.autoTyping) {
                  typewriterEngine.stopAutoType();
                } else {
                  typewriterEngine.startAutoType(SAMPLE_DEMO_PARAGRAPH);
                }
                focusTypingSurface();
              }}
              className="font-medium text-[#d6b36a] hover:text-[#f5d58a] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              {snapshot.autoTyping ? (
                'Stop'
              ) : (
                <>
                  <span className="sm:hidden">Demo</span>
                  <span className="hidden sm:inline">Type Sample Paragraph</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                audioAssetManager.setMasterMuted(!audioState.masterMuted);
                focusTypingSurface();
              }}
              className="flex items-center gap-1.5 font-medium text-[#d6d0c4] hover:text-white whitespace-nowrap shrink-0"
            >
              {audioState.masterMuted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-[#fca5a5]" />
                  <span className="hidden sm:inline">Audio Muted</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-[#d6b36a]" />
                  <span className="hidden sm:inline">Audio On</span>
                </>
              )}
            </button>
          </div>
        </div>
      </main>

      {/* Print-only Full Cotton Paper Sheet */}
      <section className="hidden bg-white p-12 text-black print:block">
        <pre
          dir="auto"
          className="arabic-poetry-run whitespace-pre-wrap text-sm leading-relaxed"
          style={{ fontFamily: activeFont.cssFamily }}
        >
          {typewriterEngine.getPlainText()}
        </pre>
      </section>

      <MechanicsDrawer
        open={activePanel === 'mechanics'}
        onClose={() => {
          setActivePanel('none');
          focusTypingSurface();
        }}
        snapshot={snapshot}
      />

      <SoundBankDrawer
        open={activePanel === 'soundbank'}
        onClose={() => {
          setActivePanel('none');
          focusTypingSurface();
        }}
        audioState={audioState}
      />

      <ExportModal
        open={activePanel === 'export'}
        onClose={() => {
          setActivePanel('none');
          focusTypingSurface();
        }}
        snapshot={snapshot}
      />
    </div>
  );
}
