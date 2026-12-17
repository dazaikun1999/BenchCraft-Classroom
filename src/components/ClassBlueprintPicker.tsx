import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, SlidersHorizontal, X } from 'lucide-react';

export interface BlueprintSelection {
  rows: number;
  benchBlocks: number[];
}

export const CLASSROOM_PRESETS = [
  { id: 'standard', label: 'Standard Pairs (4 rows × 2·2·2)', rows: 4, blocks: [2, 2, 2] },
  { id: 'lecture', label: 'Large Lecture (5 rows × 3·3·3)', rows: 5, blocks: [3, 3, 3] },
  { id: 'lab', label: 'Two Wing Lab (4 rows × 4·4)', rows: 4, blocks: [4, 4] },
] as const;

interface ClassBlueprintPickerProps {
  selectedOption: 'standard' | 'lecture' | 'lab' | 'custom';
  onSelectOption: (opt: 'standard' | 'lecture' | 'lab' | 'custom') => void;
  customRows: number;
  onChangeCustomRows: (rows: number) => void;
  customBlocks: number[];
  onChangeCustomBlocks: (blocks: number[]) => void;
}

export const ClassBlueprintPicker: React.FC<ClassBlueprintPickerProps> = ({
  selectedOption,
  onSelectOption,
  customRows,
  onChangeCustomRows,
  customBlocks,
  onChangeCustomBlocks,
}) => {
  const customTotalSeats = customRows * customBlocks.reduce((acc, n) => acc + n, 0);

  return (
    <div>
      <span className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-2">
        Starting Bench Blueprint
      </span>
      <div className="space-y-2">
        {CLASSROOM_PRESETS.map((preset) => {
          const isSelected = selectedOption === preset.id;
          const totalSeats = preset.rows * preset.blocks.reduce((a, b) => a + b, 0);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectOption(preset.id)}
              className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-sm transition-colors flex items-center justify-between gap-2 ${
                isSelected
                  ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-300 font-semibold'
                  : 'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <span>{preset.label}</span>
              <span className="text-xs font-mono tabular-nums opacity-75 shrink-0">
                {totalSeats} seats
              </span>
            </button>
          );
        })}

        {/* 4th Option: Custom Layout */}
        <button
          type="button"
          onClick={() => onSelectOption('custom')}
          className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-sm transition-colors flex items-center justify-between gap-2 ${
            selectedOption === 'custom'
              ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-300 font-semibold'
              : 'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>Custom Layout (Configure rows, benches &amp; aisles)</span>
          </span>
          <span className="text-xs font-mono tabular-nums opacity-75 shrink-0">
            {customTotalSeats} seats
          </span>
        </button>
      </div>

      {/* Inline Custom Layout Configurator */}
      <AnimatePresence initial={false}>
        {selectedOption === 'custom' && (
          <motion.div
            key="custom-layout-configurator"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-3 p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] space-y-4">
              {/* Rows Stepper */}
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                    Rows
                  </span>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                    Front to back depth (1 to 15)
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeCustomRows(Math.max(1, customRows - 1))}
                    disabled={customRows <= 1}
                    aria-label="Decrease custom rows"
                    className="w-7 h-7 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] flex items-center justify-center text-[#0F172A] dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center text-xs font-mono font-semibold tabular-nums text-[#0F172A] dark:text-white">
                    {customRows}
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeCustomRows(Math.min(15, customRows + 1))}
                    disabled={customRows >= 15}
                    aria-label="Increase custom rows"
                    className="w-7 h-7 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] flex items-center justify-center text-[#0F172A] dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Bench Blocks Builder */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div>
                    <span className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                      Bench Blocks
                    </span>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      1 to 6 blocks across, 1 to 6 seats each
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (customBlocks.length < 6) {
                        onChangeCustomBlocks([...customBlocks, 2]);
                      }
                    }}
                    disabled={customBlocks.length >= 6}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-[#2563EB] dark:text-blue-400 hover:border-[#2563EB] disabled:opacity-40 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Block</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {customBlocks.map((seatCount, bIdx) => (
                    <React.Fragment key={bIdx}>
                      <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155]">
                        <span className="text-[11px] font-medium text-[#64748B] dark:text-slate-400 mr-0.5">
                          B{bIdx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onChangeCustomBlocks(
                              customBlocks.map((n, i) => (i === bIdx ? Math.max(1, n - 1) : n))
                            )
                          }
                          disabled={seatCount <= 1}
                          aria-label={`Decrease seats in block ${bIdx + 1}`}
                          className="w-5 h-5 rounded border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                        >
                          <Minus className="w-2.5 h-2.5" />
                        </button>
                        <span className="w-6 text-center text-[11px] font-mono font-semibold tabular-nums text-[#0F172A] dark:text-white">
                          {seatCount}s
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onChangeCustomBlocks(
                              customBlocks.map((n, i) => (i === bIdx ? Math.min(6, n + 1) : n))
                            )
                          }
                          disabled={seatCount >= 6}
                          aria-label={`Increase seats in block ${bIdx + 1}`}
                          className="w-5 h-5 rounded border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                        >
                          <Plus className="w-2.5 h-2.5" />
                        </button>
                        {customBlocks.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              onChangeCustomBlocks(customBlocks.filter((_, i) => i !== bIdx))
                            }
                            aria-label={`Remove block ${bIdx + 1}`}
                            className="ml-0.5 p-0.5 rounded text-[#64748B] hover:text-[#DC2626] dark:text-slate-400 dark:hover:text-red-400"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      {bIdx < customBlocks.length - 1 && (
                        <span className="text-[10px] font-medium text-[#64748B] dark:text-slate-500 px-0.5">
                          Aisle
                        </span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {/* Live Mini Schematic Preview */}
              <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                    Live Schematic Preview
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold tabular-nums bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                    {customTotalSeats} seats
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-x-auto">
                  <div className="min-w-fit flex flex-col items-center gap-1">
                    <div className="w-full max-w-[180px] h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 mb-1" />
                    {Array.from({ length: customRows }).map((_, rIdx) => (
                      <div key={rIdx} className="flex items-center justify-center gap-1.5">
                        {customBlocks.map((seatCount, bIdx) => (
                          <React.Fragment key={bIdx}>
                            <div className="flex items-center gap-0.5 px-1 py-0.5 rounded bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0]/80 dark:border-[#334155]/80">
                              {Array.from({ length: seatCount }).map((__, sIdx) => (
                                <span
                                  key={sIdx}
                                  className="w-2.5 h-2 rounded-[2px] bg-[#2563EB]/75 dark:bg-blue-400/80"
                                />
                              ))}
                            </div>
                            {bIdx < customBlocks.length - 1 && (
                              <span
                                aria-hidden="true"
                                className="w-1 h-2.5 border-x border-dashed border-slate-300 dark:border-slate-700"
                              />
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
