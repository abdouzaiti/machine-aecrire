import React from 'react';
import { X } from 'lucide-react';
import {
  TIMING_PRESETS,
  TYPEWRITER_FONTS,
  type TimingPresetId,
  type TypewriterFontId,
} from '../engine/timingConfig';
import type { TypewriterSnapshot } from '../engine/typewriterEngine';
import { typewriterEngine } from '../engine/typewriterEngine';

interface MechanicsDrawerProps {
  open: boolean;
  onClose: () => void;
  snapshot: TypewriterSnapshot;
}

export const MechanicsDrawer: React.FC<MechanicsDrawerProps> = ({
  open,
  onClose,
  snapshot,
}) => {
  if (!open) return null;

  const { config } = snapshot;
  const { timing } = config;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#1e1c1a] text-[#e7e2d8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        aria-label="Mechanical Calibration"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="font-display text-lg font-medium tracking-tight text-[#f4efe4]">
            Mechanical Calibration
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close calibration drawer"
            className="rounded-md p-2 text-[#a8a296] hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6 text-sm">
          {/* Typography & Pitch */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-[#b5afa2] uppercase">
              Typeface & Pitch
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(TYPEWRITER_FONTS) as TypewriterFontId[]).map((fontId) => {
                const opt = TYPEWRITER_FONTS[fontId];
                const active = config.fontId === fontId;
                return (
                  <button
                    key={fontId}
                    type="button"
                    onClick={() => typewriterEngine.setFont(fontId)}
                    className={`rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                      active
                        ? 'border-[#e7e2d8]/60 bg-[#2e2b27] text-white'
                        : 'border-white/10 bg-[#25221f] text-[#b5afa2] hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-medium" style={{ fontFamily: opt.cssFamily }}>
                      {opt.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#8f897e]">{opt.pitchLabel}</div>
                  </button>
                );
              })}
            </div>

            <div className="pt-2">
              <div className="mb-1.5 text-xs text-[#c8c2b6]">Carriage Direction</div>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#161412] p-1">
                {(
                  [
                    { id: 'ltr', label: 'Left to Right (Latin)' },
                    { id: 'rtl', label: 'Right to Left (عربي)' },
                  ] as const
                ).map((dirOpt) => {
                  const active = config.writingDirection === dirOpt.id;
                  return (
                    <button
                      key={dirOpt.id}
                      type="button"
                      onClick={() => typewriterEngine.setWritingDirection(dirOpt.id)}
                      className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                        active ? 'bg-[#e7e2d8] text-[#181715]' : 'text-[#a8a296] hover:text-white'
                      }`}
                    >
                      {dirOpt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Timing Presets */}
          <section className="space-y-4 border-t border-white/10 pt-6">
            <h3 className="text-xs font-semibold tracking-wide text-[#b5afa2] uppercase">
              Mechanical Action Timing
            </h3>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#161412] p-1">
              {(
                [
                  { id: 'crisp', label: '1954 Crisp' },
                  { id: 'newsroom', label: 'Newsroom' },
                  { id: 'heavy', label: 'Heavy Action' },
                ] as const
              ).map((preset) => {
                const active = timing.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      typewriterEngine.setTimingPreset(
                        preset.id as Exclude<TimingPresetId, 'custom'>
                      )
                    }
                    className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                      active
                        ? 'bg-[#e7e2d8] text-[#181715]'
                        : 'text-[#a8a296] hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="space-y-3.5 pt-1">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#c8c2b6]">Typebar Strike Travel</span>
                  <span className="font-mono-ui text-[#e7e2d8]">
                    {timing.typebarTravelMs} ms
                  </span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={60}
                  step={2}
                  value={timing.typebarTravelMs}
                  onChange={(e) =>
                    typewriterEngine.updateTiming({ typebarTravelMs: Number(e.target.value) })
                  }
                  className="w-full accent-[#c89b3c]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#c8c2b6]">Escapement Step Settle</span>
                  <span className="font-mono-ui text-[#e7e2d8]">
                    {timing.escapementStepMs} ms
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={80}
                  step={2}
                  value={timing.escapementStepMs}
                  onChange={(e) =>
                    typewriterEngine.updateTiming({ escapementStepMs: Number(e.target.value) })
                  }
                  className="w-full accent-[#c89b3c]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#c8c2b6]">Carriage Return Base Throw</span>
                  <span className="font-mono-ui text-[#e7e2d8]">
                    {timing.carriageReturnBaseMs} ms
                  </span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={300}
                  step={10}
                  value={timing.carriageReturnBaseMs}
                  onChange={(e) =>
                    typewriterEngine.updateTiming({
                      carriageReturnBaseMs: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#c89b3c]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#c8c2b6]">Platen Roller Advance</span>
                  <span className="font-mono-ui text-[#e7e2d8]">
                    {timing.platenAdvanceMs} ms
                  </span>
                </div>
                <input
                  type="range"
                  min={90}
                  max={300}
                  step={10}
                  value={timing.platenAdvanceMs}
                  onChange={(e) =>
                    typewriterEngine.updateTiming({ platenAdvanceMs: Number(e.target.value) })
                  }
                  className="w-full accent-[#c89b3c]"
                />
              </div>
            </div>
          </section>

          {/* Carriage Margins & Bell */}
          <section className="space-y-4 border-t border-white/10 pt-6">
            <h3 className="text-xs font-semibold tracking-wide text-[#b5afa2] uppercase">
              Margin Stops & Bell
            </h3>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#c8c2b6]">Left Margin Stop</span>
                <span className="font-mono-ui text-[#e7e2d8]">Col {config.leftMargin}</span>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                step={1}
                value={config.leftMargin}
                onChange={(e) =>
                  typewriterEngine.updateConfig({ leftMargin: Number(e.target.value) })
                }
                className="w-full accent-[#c89b3c]"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#c8c2b6]">Right Margin Stop</span>
                <span className="font-mono-ui text-[#e7e2d8]">Col {config.rightMargin}</span>
              </div>
              <input
                type="range"
                min={40}
                max={72}
                step={1}
                value={config.rightMargin}
                onChange={(e) =>
                  typewriterEngine.updateConfig({ rightMargin: Number(e.target.value) })
                }
                className="w-full accent-[#c89b3c]"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#c8c2b6]">Bell Warning Offset</span>
                <span className="font-mono-ui text-[#e7e2d8]">
                  {config.bellWarningOffset} cols before stop
                </span>
              </div>
              <input
                type="range"
                min={3}
                max={12}
                step={1}
                value={config.bellWarningOffset}
                onChange={(e) =>
                  typewriterEngine.updateConfig({ bellWarningOffset: Number(e.target.value) })
                }
                className="w-full accent-[#c89b3c]"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-[#c8c2b6]">Lock Keys at Right Margin Stop</span>
              <button
                type="button"
                onClick={() =>
                  typewriterEngine.updateConfig({ marginStopLock: !config.marginStopLock })
                }
                className={`rounded-md border px-3 py-1 text-xs font-medium transition-colors ${
                  config.marginStopLock
                    ? 'border-[#e7e2d8]/50 bg-[#e7e2d8] text-[#181715]'
                    : 'border-white/15 bg-transparent text-[#a8a296]'
                }`}
              >
                {config.marginStopLock ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-[#c8c2b6]">Secondary Bell on Carriage Return</span>
              <button
                type="button"
                onClick={() =>
                  typewriterEngine.updateConfig({
                    returnBellEnabled: !config.returnBellEnabled,
                  })
                }
                className={`rounded-md border px-3 py-1 text-xs font-medium transition-colors ${
                  config.returnBellEnabled
                    ? 'border-[#e7e2d8]/50 bg-[#e7e2d8] text-[#181715]'
                    : 'border-white/15 bg-transparent text-[#a8a296]'
                }`}
              >
                {config.returnBellEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          </section>

          {/* Ink & Strike Fidelity */}
          <section className="space-y-4 border-t border-white/10 pt-6">
            <h3 className="text-xs font-semibold tracking-wide text-[#b5afa2] uppercase">
              Ink Ribbon & Impression Variance
            </h3>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#c8c2b6]">Ribbon Ink Richness</span>
                <span className="font-mono-ui text-[#e7e2d8]">
                  {Math.round(config.ribbonFreshness * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.55}
                max={1}
                step={0.01}
                value={config.ribbonFreshness}
                onChange={(e) =>
                  typewriterEngine.updateConfig({ ribbonFreshness: Number(e.target.value) })
                }
                className="w-full accent-[#c89b3c]"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#c8c2b6]">Mechanical Alignment Variance</span>
                <span className="font-mono-ui text-[#e7e2d8]">
                  {Math.round(config.imperfectionLevel * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={config.imperfectionLevel}
                onChange={(e) =>
                  typewriterEngine.updateConfig({ imperfectionLevel: Number(e.target.value) })
                }
                className="w-full accent-[#c89b3c]"
              />
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  typewriterEngine.updateConfig({
                    leftMargin: 6,
                    rightMargin: 66,
                    bellWarningOffset: 6,
                    ribbonFreshness: 0.94,
                    imperfectionLevel: 0.45,
                    marginStopLock: true,
                    returnBellEnabled: true,
                    timing: { ...TIMING_PRESETS.crisp },
                  });
                }}
                className="w-full rounded-lg border border-white/15 py-2 text-xs font-medium text-[#d6d0c4] hover:bg-white/5"
              >
                Restore Factory Calibration
              </button>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
};
