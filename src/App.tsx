import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Menu, Volume2, VolumeX, X } from 'lucide-react';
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
  const typingSurfaceRef = useRef<HTMLDivElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  const focusTypingSurface = useCallback(() => {
    const isCoarse =
      typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    if (isCoarse && mobileInputRef.current) {
      mobileInputRef.current.focus({ preventScroll: true });
    } else {
      typingSurfaceRef.current?.focus({ preventScroll: true });
    }
  }, []);

  useEffect(() => {
    typingSurfaceRef.current?.focus({ preventScroll: true });
  }, []);

  // Global physical keyboard listener when no modal/drawer input is focused
  useEffect(() => {
    const isInteractiveElement = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      if (target === mobileInputRef.current) return false;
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

  const handleMobileInput = (e: React.FormEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const val = input.value;
    input.value = '';
    if (!val || activePanel !== 'none') return;
    if (snapshot.autoTyping) typewriterEngine.stopAutoType();
    for (const ch of Array.from(val)) {
      if (ch === '\n') {
        typewriterEngine.carriageReturn('Enter');
      } else if (ch === ' ') {
        typewriterEngine.space('Space');
        window.setTimeout(() => typewriterEngine.releaseKey('Space'), 75);
      } else {
        typewriterEngine.strikeChar(ch, `Touch_${ch}`);
        window.setTimeout(() => typewriterEngine.releaseKey(`Touch_${ch}`), 85);
      }
    }
  };

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col bg-[#171513] text-[#e7e2d8]">
      {/* Hidden input to summon mobile soft keyboard cleanly on touch tap */}
      <input
        ref={mobileInputRef}
        type="text"
        aria-label="Typewriter mobile keyboard input"
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        onInput={handleMobileInput}
        onKeyDown={(e) => {
          if (e.key === 'Backspace') {
            e.preventDefault();
            typewriterEngine.backspace('Backspace');
          } else if (e.key === 'Enter') {
            e.preventDefault();
            typewriterEngine.carriageReturn('Enter');
          }
        }}
        className="fixed -left-[9999px] top-0 h-px w-px opacity-0"
      />

      {/* Top Bar Contract: 3 zones on desktop, compact single row on phone */}
      <header className="relative z-40 flex w-full items-center justify-between gap-4 border-b border-white/10 bg-[#171513] px-4 py-2.5 sm:px-6 sm:py-3 md:gap-8 shrink-0 print:hidden">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActivePanel('none');
            setMobileMenuOpen(false);
            focusTypingSurface();
          }}
          className="font-display text-base sm:text-lg font-medium tracking-tight text-[#f4efe4] whitespace-nowrap shrink-0"
        >
          Precisa 1954
        </a>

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
            className="flex md:hidden h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-[#e7e2d8] hover:bg-white/5 shrink-0"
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
          <CarriageStage snapshot={snapshot} onFocusTyping={focusTypingSurface} />
        </div>

        {/* Clean Unboxed Mechanical Readout & Compact Ribbon / Line Controls */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-white/10 bg-[#1c1f1d] px-3 py-2 sm:px-6 sm:py-2.5 text-xs text-[#a8a296] shrink-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-ui text-[11px] sm:text-xs">
            <span>
              Col {String(snapshot.col).padStart(2, '0')}/{snapshot.config.rightMargin}
            </span>
            <span aria-hidden="true">·</span>
            <span>Line {currentLineDisplay}</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span className="hidden sm:inline">{activeFont.label}</span>
            <span aria-hidden="true">·</span>
            <span>{snapshot.totalKeystrokes} strikes</span>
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

            <div className="flex items-center gap-0.5 rounded-md border border-white/10 bg-[#1e1c19] p-0.5 font-mono-ui">
              {([1, 1.5, 2] as const).map((spacing) => (
                <button
                  key={spacing}
                  type="button"
                  onClick={() => {
                    typewriterEngine.setLineSpacing(spacing);
                    focusTypingSurface();
                  }}
                  title={`Line spacing ${spacing}x`}
                  className={`rounded px-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                    snapshot.config.lineSpacing === spacing
                      ? 'bg-[#e7e2d8] text-[#181715] font-semibold'
                      : 'text-[#b5afa2] hover:text-white'
                  }`}
                >
                  {spacing === 1.5 ? '1½' : `${spacing}×`}
                </button>
              ))}
            </div>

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
              {snapshot.autoTyping ? 'Stop' : <><span className="sm:hidden">Demo</span><span className="hidden sm:inline">Type Sample Paragraph</span></>}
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
          className="whitespace-pre-wrap text-sm leading-relaxed"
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
