import React from 'react';
import { Download, FileText, Play, Printer, X } from 'lucide-react';
import { TYPEWRITER_FONTS } from '../engine/timingConfig';
import type { TypewriterSnapshot } from '../engine/typewriterEngine';
import { typewriterEngine } from '../engine/typewriterEngine';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  snapshot: TypewriterSnapshot;
}

const SAMPLE_TEST_PARAGRAPH =
  'November 14, 1954.\n\nThe brass escapement clicks cleanly along the rail while each steel typebar lifts the bicolour ribbon against cotton bond paper. When the margin bell chimes six spaces before the stop, the carriage lever returns the sheet to the left margin in one crisp sweep.';

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

export const ExportModal: React.FC<ExportModalProps> = ({ open, onClose, snapshot }) => {
  if (!open) return null;

  const { config, impressions } = snapshot;
  const fontMetric = TYPEWRITER_FONTS[config.fontId];

  const handleDownloadTxt = () => {
    const text = typewriterEngine.getPlainText();
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'precisa-1954-manuscript.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = () => {
    const scale = 2;
    const padX = 76;
    const padTop = 84;
    const padBottom = 84;
    const halfLinePx = fontMetric.lineHeightPx / 2;
    const width = Math.ceil(config.totalColumns * fontMetric.charWidthPx + padX * 2);

    let maxRow = 20;
    impressions.forEach((_, key) => {
      const r = Number(key.split(':')[0]);
      if (r > maxRow) maxRow = r;
    });
    const height = Math.max(980, Math.ceil(padTop + (maxRow + 4) * halfLinePx + padBottom));

    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(scale, scale);

    // Cotton bond paper base
    ctx.fillStyle = '#f6f1e6';
    ctx.fillRect(0, 0, width, height);

    // Subtle paper grain
    for (let i = 0; i < 3200; i += 1) {
      const gx = (i * 197) % width;
      const gy = (i * 313) % height;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(110, 95, 74, 0.035)' : 'rgba(255,255,255,0.22)';
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }

    ctx.textBaseline = 'middle';

    const rowsMap = new Map<
      number,
      Array<{ col: number; list: NonNullable<ReturnType<typeof impressions.get>> }>
    >();
    impressions.forEach((list, key) => {
      const [rStr, cStr] = key.split(':');
      const r = Number(rStr);
      const c = Number(cStr);
      const bucket = rowsMap.get(r);
      if (bucket) bucket.push({ col: c, list });
      else rowsMap.set(r, [{ col: c, list }]);
    });

    const rightEdgePx = padX + (config.rightMargin + 1) * fontMetric.charWidthPx;

    rowsMap.forEach((cells, r) => {
      const isRtlRow = cells.some((cell) =>
        cell.list.some((imp) => imp.dir === 'rtl' || ARABIC_CHAR_RE.test(imp.char))
      );

      if (isRtlRow) {
        const cellMap = new Map(cells.map((c) => [c.col, c.list[c.list.length - 1]]));
        const maxRowCol = Math.max(...cells.map((c) => c.col), config.rightMargin);
        const minRowCol = Math.min(...cells.map((c) => c.col));

        const arabicCssFamily =
          config.fontId === 'amiri' || config.fontId === 'ruqaa'
            ? fontMetric.cssFamily
            : TYPEWRITER_FONTS.amiri.cssFamily;
        const arabicFontSize =
          config.fontId === 'amiri' || config.fontId === 'ruqaa' ? fontMetric.fontSizePx : 21;

        ctx.save();
        ctx.font = `${arabicFontSize}px ${arabicCssFamily}`;
        ctx.direction = 'rtl';
        ctx.textAlign = 'right';

        const runs: Array<{
          text: string;
          color: 'black' | 'red';
          opacity: number;
          spread: number;
        }> = [];
        for (let c = maxRowCol; c >= minRowCol; c -= 1) {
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

        const cy = padTop + r * halfLinePx + Math.max(fontMetric.lineHeightPx, 30) * 0.5;
        let cursorX = rightEdgePx;
        for (const run of runs) {
          const inkHex = run.color === 'red' ? '#a61c1c' : '#1b1917';
          ctx.globalAlpha = run.opacity;
          ctx.fillStyle = inkHex;
          ctx.shadowColor = inkHex;
          ctx.shadowBlur = run.spread * 1.4;
          ctx.fillText(run.text, cursorX, cy);
          cursorX -= ctx.measureText(run.text).width;
        }
        ctx.restore();
        return;
      }

      ctx.font = `${fontMetric.fontSizePx}px ${fontMetric.cssFamily}`;
      ctx.direction = 'ltr';
      ctx.textAlign = 'center';

      for (const { col: c, list } of cells) {
        const cx = padX + (c + 0.5) * fontMetric.charWidthPx;
        const cy = padTop + r * halfLinePx + fontMetric.lineHeightPx * 0.5;

        for (const imp of list) {
          ctx.save();
          ctx.translate(cx + imp.offsetX, cy + imp.offsetY);
          ctx.rotate((imp.rotationDeg * Math.PI) / 180);
          const inkHex = imp.color === 'red' ? '#a61c1c' : '#1b1917';
          ctx.globalAlpha = imp.inkOpacity;
          ctx.fillStyle = inkHex;
          ctx.shadowColor = inkHex;
          ctx.shadowBlur = imp.inkSpreadPx * 1.4;
          ctx.fillText(imp.char, 0, 0);
          ctx.restore();
        }
      }
    });

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'precisa-1954-sheet.png';
    a.click();
  };

  const handlePrint = () => {
    window.print();
  };

  const handleRunSample = () => {
    onClose();
    typewriterEngine.newSheet();
    window.setTimeout(() => {
      typewriterEngine.startAutoType(SAMPLE_TEST_PARAGRAPH);
    }, 260);
  };

  const plainText = typewriterEngine.getPlainText();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#1e1c1a] text-[#e7e2d8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Manuscript Export and Demonstration"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="font-display text-lg font-medium text-[#f4efe4]">
            Manuscript Sheet & Export
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="rounded-md p-2 text-[#a8a296] hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Plain-paper preview */}
          <div className="cotton-paper min-h-[220px] max-h-[340px] overflow-y-auto rounded-lg border border-black/20 p-6 text-[#1b1917] shadow-inner">
            {plainText.trim().length > 0 ? (
              <pre
                dir="auto"
                className="arabic-poetry-run whitespace-pre-wrap break-words text-sm leading-relaxed"
                style={{ fontFamily: fontMetric.cssFamily }}
              >
                {plainText}
              </pre>
            ) : (
              <p
                className="text-sm text-[#6b6254]"
                style={{ fontFamily: fontMetric.cssFamily }}
              >
                The sheet is blank. Type on your keyboard, or run the mechanical paragraph test
                below to hear and observe the full typebar, ribbon, bell, and carriage return cycle.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="flex items-center justify-center gap-2 rounded-lg bg-[#e7e2d8] px-4 py-2.5 text-xs font-semibold text-[#181715] hover:bg-white"
            >
              <Download className="h-4 w-4" />
              Download Sheet PNG
            </button>

            <button
              type="button"
              onClick={handleDownloadTxt}
              className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#25221f] px-4 py-2.5 text-xs font-medium text-[#e7e2d8] hover:bg-[#302c28]"
            >
              <FileText className="h-4 w-4" />
              Download Plain Text (.txt)
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#25221f] px-4 py-2.5 text-xs font-medium text-[#e7e2d8] hover:bg-[#302c28]"
            >
              <Printer className="h-4 w-4" />
              Print Manuscript
            </button>

            <button
              type="button"
              onClick={handleRunSample}
              className="flex items-center justify-center gap-2 rounded-lg border border-[#c89b3c]/50 bg-[#2d261a] px-4 py-2.5 text-xs font-medium text-[#f5d58a] hover:bg-[#3a3120]"
            >
              <Play className="h-4 w-4" />
              Run Paragraph Test
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
