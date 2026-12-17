import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Grid2X2Plus, Loader2 } from 'lucide-react';
import { CLASSROOM_PRESETS, ClassBlueprintPicker } from './ClassBlueprintPicker';

interface EmptyClassOnboardingProps {
  onCreateClass: (name: string, rows: number, benchBlocks: number[]) => Promise<void>;
}

export const EmptyClassOnboarding: React.FC<EmptyClassOnboardingProps> = ({
  onCreateClass,
}) => {
  const [name, setName] = useState('');
  const [selectedOption, setSelectedOption] = useState<'standard' | 'lecture' | 'lab' | 'custom'>(
    'standard'
  );
  const [customRows, setCustomRows] = useState(5);
  const [customBlocks, setCustomBlocks] = useState<number[]>([2, 3, 2]);
  const [creating, setCreating] = useState(false);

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
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-4 sm:py-8">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl shadow-lg p-8"
      >
        <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-[#2563EB] dark:text-blue-400 mb-5">
          <Grid2X2Plus className="w-5 h-5" />
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] mb-2 text-balance">
          Create your first classroom
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400 leading-relaxed mb-6">
          Your Google Sheet is connected and ready. Name your first class and pick a starting bench layout (you can customize rows, aisles, and roster details anytime).
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="first-class-name"
              className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5"
            >
              Class Name
            </label>
            <input
              id="first-class-name"
              type="text"
              required
              placeholder="e.g. Grade 7 Science: Room 204"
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

          <motion.button
            type="submit"
            disabled={creating || !name.trim()}
            whileHover={creating ? undefined : { y: -1 }}
            whileTap={creating ? undefined : { scale: 0.98 }}
            className="w-full py-2.5 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {creating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating Class...</span>
              </>
            ) : (
              <>
                <span>Create Class Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </motion.button>
        </form>
      </motion.div>
    </div>
  );
};
