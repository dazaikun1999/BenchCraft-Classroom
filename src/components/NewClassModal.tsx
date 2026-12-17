import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Grid2X2Plus, Loader2, X } from 'lucide-react';
import { CLASSROOM_PRESETS, ClassBlueprintPicker } from './ClassBlueprintPicker';

interface NewClassModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateClass: (name: string, rows: number, benchBlocks: number[]) => Promise<void>;
}

export const NewClassModal: React.FC<NewClassModalProps> = ({
  isOpen,
  onClose,
  onCreateClass,
}) => {
  const [name, setName] = useState('');
  const [selectedOption, setSelectedOption] = useState<'standard' | 'lecture' | 'lab' | 'custom'>(
    'standard'
  );
  const [customRows, setCustomRows] = useState(5);
  const [customBlocks, setCustomBlocks] = useState<number[]>([2, 3, 2]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setSelectedOption('standard');
      setCustomRows(5);
      setCustomBlocks([2, 3, 2]);
      setCreating(false);
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || creating) return;

    let rows = 4;
    let blocks: number[] = [2, 2, 2];

    if (selectedOption === 'custom') {
      rows = customRows;
      blocks = customBlocks;
    } else {
      const preset = CLASSROOM_PRESETS.find((p) => p.id === selectedOption);
      if (preset) {
        rows = preset.rows;
        blocks = [...preset.blocks];
      }
    }

    setCreating(true);
    try {
      await onCreateClass(trimmed, rows, blocks);
      onClose();
    } finally {
      setCreating(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 print:hidden no-print">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32, duration: 0.22 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-class-modal-title"
            className="relative z-10 w-full max-w-lg bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl shadow-xl p-6 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-[#2563EB] dark:text-blue-400">
                  <Grid2X2Plus className="w-4 h-4" />
                </div>
                <div>
                  <h2
                    id="new-class-modal-title"
                    className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]"
                  >
                    Create New Classroom
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    Name your class and choose a starting bench blueprint.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close new class modal"
                className="p-1.5 rounded-lg text-[#64748B] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="new-class-name-input"
                  className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5"
                >
                  Class Name
                </label>
                <input
                  id="new-class-name-input"
                  type="text"
                  autoFocus
                  required
                  placeholder="e.g. Period 2 Geometry: Room 108"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={creating}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-100 placeholder:text-[#64748B]/70 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:border-[#2563EB]"
                />
              </div>

              <ClassBlueprintPicker
                selectedOption={selectedOption}
                onSelectOption={setSelectedOption}
                customRows={customRows}
                onChangeCustomRows={setCustomRows}
                customBlocks={customBlocks}
                onChangeCustomBlocks={setCustomBlocks}
              />

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={creating}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <motion.button
                  type="submit"
                  disabled={creating || !name.trim()}
                  whileHover={creating || !name.trim() ? undefined : { y: -1 }}
                  whileTap={creating || !name.trim() ? undefined : { scale: 0.98 }}
                  className="px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white flex items-center gap-2 transition-colors"
                >
                  {creating ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Creating Class...</span>
                    </>
                  ) : (
                    <>
                      <span>Create Class Workspace</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
