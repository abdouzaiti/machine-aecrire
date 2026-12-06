import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { TOTAL_BASKET_BARS } from '../engine/keyboardLayout';
import { TYPEWRITER_FONTS } from '../engine/timingConfig';
import type { TypewriterSnapshot } from '../engine/typewriterEngine';
import { typewriterEngine } from '../engine/typewriterEngine';

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

interface CarriageStageProps {
  snapshot: TypewriterSnapshot;
  onFocusTyping: () => void;
  keyboardOpen?: boolean;
}

const PAPER_PAD_X = 44;
const PAPER_TOP_PAD = 42;
const PAPER_BOTTOM_PAD = 56;
const LOWER_CHASSIS_HEIGHT = 172; // Height of typebar basket & lower chassis apron

export const CarriageStage: React.FC<CarriageStageProps> = ({
  snapshot,
  onFocusTyping,
  keyboardOpen = false,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState({ width: 1024, height: 560 });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientHeight > 0 && el.clientWidth > 0) {
        setStageSize({ width: el.clientWidth, height: el.clientHeight });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isVeryCompactHeight = stageSize.height < 320 || (keyboardOpen && stageSize.height < 380);
  const isCompactHeight = stageSize.height < 430 || keyboardOpen;
  const isNarrowScreen = stageSize.width < 640;
  const lowerChassisHeight = isVeryCompactHeight
    ? 74
    : isCompactHeight
      ? 98
      : isNarrowScreen
        ? 148
        : LOWER_CHASSIS_HEIGHT;
  const strikeLineOffsetY = Math.max(
    86,
    Math.min(stageSize.height - lowerChassisHeight, stageSize.height - 68)
  );
  const {
    config,
    rowHalfLine,
    col,
    platenAngleDeg,
    marginLockedHit,
    marginReleased,
    bellRingNonce,
    isReturning,
    returnDurationMs,
    returnLeverPulling,
    ribbonLift,
    activeTypebar,
    impressions,
  } = snapshot;

  const fontMetric = TYPEWRITER_FONTS[config.fontId];
  const halfLinePx = fontMetric.lineHeightPx / 2;
  const printableWidthPx = config.totalColumns * fontMetric.charWidthPx;
  const paperWidthPx = printableWidthPx + PAPER_PAD_X * 2;
  const totalPaperLinesPx = config.totalHalfLines * halfLinePx;
  const paperHeightPx = PAPER_TOP_PAD + totalPaperLinesPx + PAPER_BOTTOM_PAD;
  const rightEdgePx = PAPER_PAD_X + (config.rightMargin + 1) * fontMetric.charWidthPx;

  const activeRtlRunRef = useRef<HTMLSpanElement | null>(null);
  const [activeRtlWidthPx, setActiveRtlWidthPx] = useState(0);

  // Group impressions by rowHalfLine for clean rendering without iterating empty cells
  const rowsWithImpressions = useMemo(() => {
    const grouped = new Map<
      number,
      Array<{ col: number; list: NonNullable<ReturnType<typeof impressions.get>> }>
    >();
    impressions.forEach((list, key) => {
      const [rStr, cStr] = key.split(':');
      const r = Number(rStr);
      const c = Number(cStr);
      const bucket = grouped.get(r);
      if (bucket) {
        bucket.push({ col: c, list });
      } else {
        grouped.set(r, [{ col: c, list }]);
      }
    });
    return grouped;
  }, [impressions]);

  const activeRowCells = rowsWithImpressions.get(rowHalfLine);
  const isCurrentRowRtl = useMemo(() => {
    if (activeRowCells && activeRowCells.length > 0) {
      return activeRowCells.some((cell) =>
        cell.list.some((imp) => imp.dir === 'rtl' || ARABIC_CHAR_RE.test(imp.char))
      );
    }
    return config.writingDirection === 'rtl';
  }, [activeRowCells, config.writingDirection]);

  useLayoutEffect(() => {
    if (!isCurrentRowRtl) {
      setActiveRtlWidthPx(0);
      return;
    }
    const el = activeRtlRunRef.current;
    setActiveRtlWidthPx(el ? el.getBoundingClientRect().width : 0);
  }, [isCurrentRowRtl, impressions, rowHalfLine, col, config.fontId, config.writingDirection]);

  // Center of active strike point stays locked to stage X=50% (the fixed V-guide strike point)
  const carriageOffsetFromCenter = isCurrentRowRtl
    ? -(rightEdgePx - activeRtlWidthPx)
    : -(PAPER_PAD_X + (col + 0.5) * fontMetric.charWidthPx);
  const paperShiftY = -(PAPER_TOP_PAD + rowHalfLine * halfLinePx);

  const basketAngles = useMemo(() => {
    return Array.from({ length: TOTAL_BASKET_BARS }, (_, i) => {
      const norm = i / (TOTAL_BASKET_BARS - 1); // 0..1
      return -54 + norm * 108; // -54deg .. +54deg
    });
  }, []);

  const carriageTransition = isReturning
    ? `transform ${returnDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`
    : `transform ${config.timing.escapementStepMs}ms cubic-bezier(0.2, 0.9, 0.3, 1)`;

  const paperTransition = `transform ${config.timing.platenAdvanceMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;

  const ribbonTranslateY = ribbonLift
    ? config.ribbonColor === 'red'
      ? -17
      : -10
    : 0;

  return (
    <div
      ref={stageRef}
      className="relative h-full w-full flex-1 select-none overflow-hidden bg-[#171513]"
      onClick={onFocusTyping}
    >
      {/* Subtle warm desk lamp vignette behind carriage */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 75% 65% at 50% 42%, rgba(255, 240, 210, 0.07) 0%, rgba(18, 16, 14, 0.72) 78%)',
        }}
      />

      {/* Fixed Back Chassis Frame + Carriage Rail Track */}
      <div
        className="pointer-events-none absolute inset-x-0 border-y border-white/10 bg-gradient-to-b from-[#2b2e2c] via-[#1c1e1d] to-[#121312]"
        style={{ top: strikeLineOffsetY - 12, height: 68 }}
      />

      {/* Brass Margin Warning Bell mounted on right rear frame */}
      <div
        key={bellRingNonce}
        className="pointer-events-none absolute right-6 z-10 flex items-center gap-2"
        style={{ top: strikeLineOffsetY - 46 }}
        title="Brass Margin Warning Bell"
      >
        <div
          className={`h-7 w-7 rounded-full border border-[#f5d58a]/40 bg-gradient-to-br from-[#e7c578] via-[#b88b32] to-[#6b4d16] shadow-md transition-transform ${
            bellRingNonce > 0 ? 'animate-[bellShake_280ms_ease-out]' : ''
          }`}
        />
      </div>

      {/* MOVING CARRIAGE ASSEMBLY — anchored horizontally at 50% + carriageOffsetFromCenter */}
      <div
        className="absolute left-0 top-0 h-full will-change-transform"
        style={{
          left: '50%',
          width: paperWidthPx + 148,
          transform: `translate3d(${carriageOffsetFromCenter - 74}px, 0, 0)`,
          transition: carriageTransition,
        }}
      >
        {/* Chrome Carriage Return Lever (Left Cheek, Clickable) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            typewriterEngine.carriageReturn('Lever');
            onFocusTyping();
          }}
          title="Throw Carriage Return Lever (Enter)"
          className="group absolute left-1 z-30 flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          style={{
            top: strikeLineOffsetY - 76,
            transform: returnLeverPulling
              ? 'rotate(-14deg) translate(10px, 6px)'
              : 'rotate(0deg) translate(0px, 0px)',
            transition: 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <div className="h-3.5 w-16 rounded-l-full border border-white/40 bg-gradient-to-b from-[#f3f4f6] via-[#b5bbc2] to-[#747b84] shadow-md group-hover:brightness-110" />
          <div className="h-7 w-2.5 -ml-0.5 rounded-sm border border-white/30 bg-gradient-to-r from-[#d4d8dd] to-[#7e858d]" />
        </button>

        {/* Left Platen Knob (rotates on paper feed) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            typewriterEngine.feedPaper(2);
            onFocusTyping();
          }}
          title="Turn Platen Knob (+1 Line Feed)"
          className="absolute left-3 z-20 flex h-12 w-10 items-center justify-center rounded-l-md border border-white/20 bg-gradient-to-b from-[#45484c] via-[#26282b] to-[#151618] shadow-lg hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          style={{ top: strikeLineOffsetY - 22 }}
        >
          <div
            className="h-9 w-5 rounded-sm border border-white/15 bg-gradient-to-b from-[#2f3135] via-[#1c1d20] to-[#111214]"
            style={{
              transform: `rotate(${platenAngleDeg}deg)`,
              transition: paperTransition,
            }}
          >
            <div className="mx-auto mt-1 h-1.5 w-3 rounded-full bg-white/20" />
          </div>
        </button>

        {/* Right Platen Knob */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            typewriterEngine.feedPaper(-2);
            onFocusTyping();
          }}
          title="Reverse Platen Knob (-1 Line)"
          className="absolute right-3 z-20 flex h-12 w-10 items-center justify-center rounded-r-md border border-white/20 bg-gradient-to-b from-[#45484c] via-[#26282b] to-[#151618] shadow-lg hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          style={{ top: strikeLineOffsetY - 22 }}
        >
          <div
            className="h-9 w-5 rounded-sm border border-white/15 bg-gradient-to-b from-[#2f3135] via-[#1c1d20] to-[#111214]"
            style={{
              transform: `rotate(${platenAngleDeg}deg)`,
              transition: paperTransition,
            }}
          >
            <div className="mx-auto mt-1 h-1.5 w-3 rounded-full bg-white/20" />
          </div>
        </button>

        {/* Carriage Side Cheeks + Vulcanized Platen Roller */}
        <div
          className="absolute z-10 flex items-center"
          style={{
            left: 52,
            width: paperWidthPx + 44,
            top: strikeLineOffsetY - 26,
            height: 52,
          }}
        >
          <div className="h-14 w-5 rounded-l border border-white/15 bg-gradient-to-b from-[#555b56] to-[#2c312d] shadow-md" />
          <div className="platen-roller h-12 flex-1 border-y border-black/80 shadow-[inset_0_4px_10px_rgba(255,255,255,0.08),0_10px_20px_rgba(0,0,0,0.6)]" />
          <div className="h-14 w-5 rounded-r border border-white/15 bg-gradient-to-b from-[#555b56] to-[#2c312d] shadow-md" />
        </div>

        {/* PAPER VIEWPORT CLIP ABOVE PLATEN + ONTO PLATEN FACE */}
        <div
          className="pointer-events-none absolute z-20 overflow-hidden"
          style={{
            left: 74,
            width: paperWidthPx,
            top: 0,
            height: strikeLineOffsetY + 22,
          }}
        >
          {/* THE COTTON-RAG BOND PAPER SHEET */}
          <div
            className="cotton-paper relative mx-auto shadow-[0_12px_36px_rgba(0,0,0,0.55)] will-change-transform"
            style={{
              width: paperWidthPx,
              height: paperHeightPx,
              top: strikeLineOffsetY - fontMetric.lineHeightPx * 0.72,
              transform: `translate3d(0, ${paperShiftY}px, 0)`,
              transition: paperTransition,
              fontFamily: fontMetric.cssFamily,
              fontSize: fontMetric.fontSizePx,
            }}
          >
            {/* Faint horizontal paper-edge curvature shadow near platen */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-6"
              style={{
                background: 'linear-gradient(180deg, rgba(160,145,120,0.09) 0%, transparent 100%)',
              }}
            />

            {/* Subtle margin guide ticks at top of sheet */}
            <div
              className="pointer-events-none absolute top-4 h-3 border-l border-[#a89f8d]/40"
              style={{ left: PAPER_PAD_X + config.leftMargin * fontMetric.charWidthPx }}
            />
            <div
              className="pointer-events-none absolute top-4 h-3 border-l border-[#b91c1c]/35"
              style={{ left: PAPER_PAD_X + config.rightMargin * fontMetric.charWidthPx }}
            />

            {/* Printed Character Impressions (connected RTL shaping for Arabic poetry, fixed-pitch cell overstrike for LTR) */}
            {Array.from(rowsWithImpressions.entries()).map(([rHalf, cells]) => {
              const isRtlRow = cells.some((cell) =>
                cell.list.some((imp) => imp.dir === 'rtl' || ARABIC_CHAR_RE.test(imp.char))
              );

              if (isRtlRow) {
                const cellMap = new Map(cells.map((c) => [c.col, c.list[c.list.length - 1]]));
                const maxRowCol = Math.max(...cells.map((c) => c.col), config.rightMargin);
                const minCellCol = Math.min(...cells.map((c) => c.col));
                const endCol =
                  rHalf === rowHalfLine && config.writingDirection === 'rtl'
                    ? Math.min(minCellCol, col + 1)
                    : minCellCol;

                const runs: Array<{
                  text: string;
                  color: 'black' | 'red';
                  opacity: number;
                  spread: number;
                }> = [];

                for (let c = maxRowCol; c >= endCol; c -= 1) {
                  const imp = cellMap.get(c);
                  const ch = imp ? imp.char : ' ';
                  const color = imp ? imp.color : runs[runs.length - 1]?.color ?? config.ribbonColor;
                  const opacity = imp ? imp.inkOpacity : 0.92 * config.ribbonFreshness;
                  const spread = imp ? imp.inkSpreadPx : 0.16;

                  const prevRun = runs[runs.length - 1];
                  if (prevRun && prevRun.color === color) {
                    prevRun.text += ch;
                  } else {
                    runs.push({ text: ch, color, opacity, spread });
                  }
                }

                const arabicCssFamily =
                  config.fontId === 'amiri' || config.fontId === 'ruqaa'
                    ? fontMetric.cssFamily
                    : TYPEWRITER_FONTS.amiri.cssFamily;
                const arabicFontSize =
                  config.fontId === 'amiri' || config.fontId === 'ruqaa'
                    ? fontMetric.fontSizePx
                    : 21;
                const arabicLineHeight = Math.max(fontMetric.lineHeightPx, 30);

                return (
                  <div
                    key={rHalf}
                    dir="rtl"
                    className="arabic-poetry-run pointer-events-none absolute text-right"
                    style={{
                      top: PAPER_TOP_PAD + rHalf * halfLinePx,
                      right: paperWidthPx - rightEdgePx,
                      height: arabicLineHeight,
                      lineHeight: `${arabicLineHeight}px`,
                      fontFamily: arabicCssFamily,
                      fontSize: arabicFontSize,
                      whiteSpace: 'pre',
                    }}
                  >
                    <span ref={rHalf === rowHalfLine ? activeRtlRunRef : undefined}>
                      {runs.map((run, idx) => {
                        const inkColor = run.color === 'red' ? '#a61c1c' : '#1b1917';
                        return (
                          <span
                            key={idx}
                            style={{
                              color: inkColor,
                              opacity: run.opacity,
                              textShadow: `0 0 ${run.spread}px ${inkColor}`,
                            }}
                          >
                            {run.text}
                          </span>
                        );
                      })}
                    </span>
                  </div>
                );
              }

              return (
                <div
                  key={rHalf}
                  className="absolute left-0 right-0"
                  style={{
                    top: PAPER_TOP_PAD + rHalf * halfLinePx,
                    height: fontMetric.lineHeightPx,
                    lineHeight: `${fontMetric.lineHeightPx}px`,
                  }}
                >
                  {cells.map(({ col: cIdx, list }) => (
                    <span
                      key={`${rHalf}:${cIdx}`}
                      className="absolute top-0 inline-block text-center"
                      style={{
                        left: PAPER_PAD_X + cIdx * fontMetric.charWidthPx,
                        width: fontMetric.charWidthPx,
                        height: fontMetric.lineHeightPx,
                      }}
                    >
                      {list.map((imp) => {
                        const inkColor = imp.color === 'red' ? '#a61c1c' : '#1b1917';
                        return (
                          <span
                            key={imp.id}
                            className="absolute inset-0 inline-block leading-none"
                            style={{
                              color: inkColor,
                              opacity: imp.inkOpacity,
                              lineHeight: `${fontMetric.lineHeightPx}px`,
                              transform: `translate(${imp.offsetX}px, ${imp.offsetY}px) rotate(${imp.rotationDeg}deg)`,
                              textShadow: `0 0 ${imp.inkSpreadPx}px ${inkColor}`,
                            }}
                          >
                            {imp.char}
                          </span>
                        );
                      })}
                    </span>
                  ))}
                </div>
              );
            })}

            {/* Measure leading spaces when active RTL row has no printed glyphs yet */}
            {isCurrentRowRtl && !activeRowCells && col < config.rightMargin && (
              <div
                dir="rtl"
                className="arabic-poetry-run pointer-events-none absolute text-right"
                style={{
                  top: PAPER_TOP_PAD + rowHalfLine * halfLinePx,
                  right: paperWidthPx - rightEdgePx,
                  height: Math.max(fontMetric.lineHeightPx, 30),
                  lineHeight: `${Math.max(fontMetric.lineHeightPx, 30)}px`,
                  fontFamily:
                    config.fontId === 'amiri' || config.fontId === 'ruqaa'
                      ? fontMetric.cssFamily
                      : TYPEWRITER_FONTS.amiri.cssFamily,
                  fontSize:
                    config.fontId === 'amiri' || config.fontId === 'ruqaa'
                      ? fontMetric.fontSizePx
                      : 21,
                  whiteSpace: 'pre',
                }}
              >
                <span ref={activeRtlRunRef}>
                  {' '.repeat(Math.max(0, config.rightMargin - col))}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Paper Bail Chrome Rod & Pinch Rollers */}
        <div
          className="pointer-events-none absolute z-30 flex items-center justify-between"
          style={{
            left: 68,
            width: paperWidthPx + 12,
            top: strikeLineOffsetY - 38,
          }}
        >
          <div className="h-1.5 w-full rounded-full border border-white/30 bg-gradient-to-b from-[#eef0f3] via-[#a7adb5] to-[#636970] shadow" />
          <div className="absolute left-16 h-3.5 w-6 rounded-sm border border-white/15 bg-[#1d1e20]" />
          <div className="absolute right-16 h-3.5 w-6 rounded-sm border border-white/15 bg-[#1d1e20]" />
        </div>

        {/* Graduated Carriage Margin Scale (0..74) + Left/Bell/Right Margin Flags */}
        <div
          className="pointer-events-none absolute z-30 flex items-center border-y border-white/25 bg-gradient-to-b from-[#c8ccd1] via-[#9ea4ac] to-[#7c828a] text-[9px] font-mono-ui text-[#18191b] shadow"
          style={{
            left: 74,
            width: paperWidthPx,
            top: strikeLineOffsetY + 20,
            height: 15,
          }}
        >
          {/* Left Margin Flag */}
          <div
            className="absolute -top-1 h-4 w-1.5 rounded-t-sm bg-[#27272a] shadow"
            style={{ left: PAPER_PAD_X + config.leftMargin * fontMetric.charWidthPx - 3 }}
            title={`Left Margin: Col ${config.leftMargin}`}
          />
          {/* Bell Warning Tick */}
          <div
            className="absolute top-0 h-full w-0.5 bg-[#b45309]"
            style={{
              left:
                PAPER_PAD_X +
                (config.rightMargin - config.bellWarningOffset) * fontMetric.charWidthPx,
            }}
          />
          {/* Right Margin Flag */}
          <div
            className={`absolute -top-1 h-4 w-1.5 rounded-t-sm shadow ${
              marginLockedHit ? 'bg-[#dc2626]' : 'bg-[#991b1b]'
            }`}
            style={{ left: PAPER_PAD_X + config.rightMargin * fontMetric.charWidthPx - 3 }}
            title={`Right Margin: Col ${config.rightMargin}`}
          />
          {/* Graduated scale numerals every 10 columns */}
          {Array.from({ length: 8 }, (_, idx) => {
            const colNum = idx * 10;
            if (colNum >= config.totalColumns) return null;
            return (
              <span
                key={colNum}
                className="absolute -translate-x-1/2 leading-none font-semibold"
                style={{ left: PAPER_PAD_X + colNum * fontMetric.charWidthPx }}
              >
                {colNum}
              </span>
            );
          })}
        </div>
      </div>

      {/* FIXED PRINTING POINT: INK RIBBON, V-TYPE GUIDE & TYPEBAR BASKET */}
      {/* Bicolour Ink Ribbon (Black top half / Red bottom half) */}
      <div
        className="pointer-events-none absolute left-1/2 z-20 -translate-x-1/2"
        style={{ top: strikeLineOffsetY + 10, width: 220 }}
      >
        {/* Left & Right Ribbon Spool Guides */}
        <div
          className="relative mx-auto h-5 w-44 overflow-hidden rounded-[2px] border border-black/40 shadow-md will-change-transform"
          style={{
            transform: `translate3d(0, ${ribbonTranslateY}px, 0)`,
            transition: `transform ${Math.max(18, config.timing.typebarTravelMs)}ms cubic-bezier(0.16, 1, 0.3, 1)`,
          }}
        >
          <div className="h-1/2 w-full bg-[#191816]" />
          <div className="h-1/2 w-full bg-[#991b1b]" />
        </div>
      </div>

      {/* Chrome Center Type Guide ('V' alignment fork) — marks exact strike cell */}
      <div
        className="pointer-events-none absolute left-1/2 z-30 -translate-x-1/2"
        style={{ top: strikeLineOffsetY + 11 }}
      >
        <svg width="28" height="24" viewBox="0 0 28 24" className="drop-shadow">
          <path
            d="M2 2 L11 19 L11 23 L17 23 L17 19 L26 2 L21 2 L14 14 L7 2 Z"
            fill="url(#chromeGuide)"
            stroke="#3f4348"
            strokeWidth="0.75"
          />
          <defs>
            <linearGradient id="chromeGuide" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f4f4f5" />
              <stop offset="50%" stopColor="#a1a1aa" />
              <stop offset="100%" stopColor="#52525b" />
            </linearGradient>
          </defs>
        </svg>
        {/* Subtle platen strike-point bracket with vertical alignment hairline */}
        <div
          className={`mx-auto -mt-8 flex h-6 w-3 items-center justify-center rounded-[1px] border transition-colors ${
            marginLockedHit
              ? 'border-[#ef4444] bg-[#ef4444]/15'
              : 'border-[#c89b3c]/60 bg-[#c89b3c]/10'
          }`}
        >
          <span
            className={`h-3.5 w-[1.5px] ${
              marginLockedHit ? 'bg-[#ef4444]' : 'bg-[#c89b3c]/75'
            }`}
          />
        </div>
      </div>

      {/* Lower Cast-Iron Chassis Apron + Semicircular Typebar Basket */}
      <div
        className="crinkle-enamel pointer-events-none absolute inset-x-0 bottom-0 z-20 border-t border-white/15 shadow-[0_-8px_24px_rgba(0,0,0,0.6)]"
        style={{ top: strikeLineOffsetY + 35 }}
      >
        {/* Open Typebar Basket Recess */}
        <div
          className={`relative mx-auto mt-0.5 w-[min(380px,92vw)] overflow-hidden rounded-b-[190px] border-x border-b border-black/60 bg-gradient-to-b from-[#111312] via-[#1a1c1b] to-[#232624] shadow-[inset_0_8px_18px_rgba(0,0,0,0.85)] ${
            isVeryCompactHeight
              ? 'h-9'
              : isCompactHeight
                ? 'h-12'
                : isNarrowScreen
                  ? 'h-24'
                  : 'h-28'
          }`}
        >
          {/* Resting 44 Typebars in Semicircular Basket */}
          {basketAngles.map((angleDeg, idx) => {
            const isActive = activeTypebar?.basketSlot === idx;
            const currentAngle = isActive ? 0 : angleDeg;
            const liftY = isActive
              ? activeTypebar.phase === 'impact'
                ? -64
                : activeTypebar.phase === 'rising'
                  ? -52
                  : -18
              : 0;
            const scaleY = isActive && activeTypebar.phase !== 'returning' ? 1.25 : 1;

            return (
              <div
                key={idx}
                className="absolute bottom-1 left-1/2 origin-bottom"
                style={{
                  width: 3,
                  height: 76,
                  marginLeft: -1.5,
                  transform: `rotate(${currentAngle}deg) translateY(${liftY}px) scaleY(${scaleY})`,
                  transition: `transform ${
                    isActive
                      ? config.timing.typebarTravelMs
                      : config.timing.typebarReturnMs
                  }ms cubic-bezier(0.16, 1, 0.3, 1)`,
                  zIndex: isActive ? 30 : 10,
                }}
              >
                <div
                  className={`h-full w-full rounded-t-sm ${
                    isActive
                      ? 'bg-gradient-to-t from-[#9ca3af] via-[#f4f4f5] to-[#ffffff] shadow-[0_0_8px_rgba(255,255,255,0.45)]'
                      : 'bg-gradient-to-t from-[#3f4448] to-[#7c838a] opacity-75'
                  }`}
                />
                {/* Typebar Slug Head */}
                <div
                  className={`-ml-[2px] -mt-1 h-2.5 w-[7px] rounded-[1px] ${
                    isActive ? 'bg-[#e4e4e7]' : 'bg-[#52585e]'
                  }`}
                />
              </div>
            );
          })}

          {/* Typebar Basket Rest Cushion */}
          <div className="absolute inset-x-10 bottom-1 h-3 rounded-full border border-white/10 bg-[#2a1f1c] shadow-inner" />
        </div>

        {/* Brand Nameplate centered under the basket */}
        {!isVeryCompactHeight && (
          <div className="mt-1 flex items-center justify-center gap-3 text-[11px] tracking-[0.22em] text-[#d6d0c4]/75 uppercase">
            <span className="h-px w-8 sm:w-10 bg-white/15" />
            <span className="font-display font-medium tracking-[0.18em]">Precisa 1954</span>
            <span className="h-px w-8 sm:w-10 bg-white/15" />
          </div>
        )}
      </div>

      {/* Margin Stop Warning Indicator (top-left so it never overlaps nameplate on phones) */}
      {(marginLockedHit ||
        (config.writingDirection === 'rtl'
          ? col <= config.leftMargin + config.bellWarningOffset
          : col >= config.rightMargin - config.bellWarningOffset)) && (
        <div
          className="pointer-events-none absolute left-4 top-3 z-30 flex items-center gap-1.5 text-xs font-medium sm:left-6 sm:top-4"
          aria-live="polite"
        >
          {marginLockedHit ? (
            <span className="text-[#fca5a5]">Margin Stop Locked — Return or M.REL</span>
          ) : marginReleased ? (
            <span className="text-[#fcd34d]">Margin Released</span>
          ) : (
            <span className="text-[#d6b36a]">
              {config.writingDirection === 'rtl'
                ? 'Approaching Left Margin'
                : 'Approaching Right Margin'}
            </span>
          )}
        </div>
      )}

      {/* Inline keyframe for brass bell shake */}
      <style>{`
        @keyframes bellShake {
          0%, 100% { transform: rotate(0deg); }
          20% { transform: rotate(-9deg); }
          45% { transform: rotate(8deg); }
          70% { transform: rotate(-5deg); }
        }
      `}</style>
    </div>
  );
};
