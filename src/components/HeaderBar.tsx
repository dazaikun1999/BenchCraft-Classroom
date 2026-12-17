import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Grid2X2Check,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { ClassItem, SyncStatus } from '../types';
import { ThemeToggleButton } from './ThemeToggleButton';

interface HeaderBarProps {
  classes: ClassItem[];
  activeClassId: string | null;
  onSelectClass: (classId: string) => void;
  onOpenNewClassModal: () => void;
  onRenameClass: (classId: string, newName: string) => Promise<void>;
  onDeleteClass: (classId: string) => Promise<void>;
  syncStatus: SyncStatus;
  syncError: string | null;
  onRetrySync: () => void;
  onOpenSettings: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onDisconnect: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  classes,
  activeClassId,
  onSelectClass,
  onOpenNewClassModal,
  onRenameClass,
  onDeleteClass,
  syncStatus,
  syncError,
  onRetrySync,
  onOpenSettings,
  theme,
  onToggleTheme,
  onDisconnect,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const activeClass = classes.find((c) => c.class_id === activeClassId) || null;

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
        setRenamingId(null);
        setConfirmDeleteId(null);
      }
    };
    if (dropdownOpen) {
      document.addEventListener('mousedown', onOutside);
    }
    return () => document.removeEventListener('mousedown', onOutside);
  }, [dropdownOpen]);

  const handleRenameSubmit = async (classId: string) => {
    const trimmed = renameText.trim();
    if (!trimmed || busyAction) return;
    setBusyAction(true);
    try {
      await onRenameClass(classId, trimmed);
      setRenamingId(null);
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteConfirm = async (classId: string) => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      await onDeleteClass(classId);
      setConfirmDeleteId(null);
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] dark:border-[#334155] bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-sm print:hidden no-print">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Left: BenchCraft logo + Class Switcher Dropdown */}
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center text-white shadow-xs">
              <Grid2X2Check className="w-4 h-4" />
            </div>
            <span className="text-base sm:text-lg font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap">
              BenchCraft
            </span>
          </div>

          <div className="h-5 w-px bg-[#E2E8F0] dark:bg-[#334155] hidden sm:block" />

          <div className="relative" ref={dropdownRef}>
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => setDropdownOpen((o) => !o)}
              aria-expanded={dropdownOpen}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-slate-300 dark:hover:border-slate-600 text-sm font-medium text-[#0F172A] dark:text-slate-100 transition-colors max-w-[180px] sm:max-w-[260px]"
            >
              <span className="truncate">
                {activeClass ? activeClass.class_name : 'Select or Create Class'}
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 text-[#64748B] dark:text-slate-400 transition-transform ${
                  dropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </motion.button>

            <AnimatePresence>
              {dropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 30, duration: 0.2 }}
                  className="absolute left-0 mt-2 w-72 sm:w-80 rounded-xl bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] shadow-xl p-2 z-40"
                >
                  <div className="max-h-64 overflow-y-auto space-y-1">
                    {classes.length === 0 ? (
                      <div className="px-3 py-2.5 text-xs text-[#64748B] dark:text-slate-400">
                        No classes yet. Create your first class below.
                      </div>
                    ) : (
                      classes.map((cls) => {
                        const isSelected = cls.class_id === activeClassId;
                        const isRenaming = renamingId === cls.class_id;
                        const isConfirmDelete = confirmDeleteId === cls.class_id;

                        if (isRenaming) {
                          return (
                            <div
                              key={cls.class_id}
                              className="flex items-center gap-1.5 p-1.5 rounded-lg bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155]"
                            >
                              <input
                                type="text"
                                autoFocus
                                value={renameText}
                                onChange={(e) => setRenameText(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleRenameSubmit(cls.class_id);
                                  if (e.key === 'Escape') setRenamingId(null);
                                }}
                                className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-white focus:outline-none focus:border-[#2563EB]"
                              />
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => handleRenameSubmit(cls.class_id)}
                                aria-label="Save class name"
                                className="p-1.5 rounded bg-[#2563EB] text-white hover:bg-blue-700"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenamingId(null)}
                                aria-label="Cancel rename"
                                className="p-1.5 rounded text-[#64748B] hover:bg-slate-200 dark:hover:bg-slate-700"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        }

                        if (isConfirmDelete) {
                          return (
                            <div
                              key={cls.class_id}
                              className="flex items-center justify-between gap-2 p-2 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs"
                            >
                              <span className="text-[#DC2626] dark:text-red-300 font-medium truncate">
                                Delete &ldquo;{cls.class_name}&rdquo;?
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => handleDeleteConfirm(cls.class_id)}
                                  className="px-2 py-1 rounded bg-[#DC2626] text-white font-medium hover:bg-red-700"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 rounded text-[#64748B] dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={cls.class_id}
                            className={`group flex items-center justify-between gap-1 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                              isSelected
                                ? 'bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-300 font-semibold'
                                : 'text-[#0F172A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onSelectClass(cls.class_id);
                                setDropdownOpen(false);
                              }}
                              className="flex-1 text-left truncate"
                            >
                              {cls.class_name}
                            </button>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setRenamingId(cls.class_id);
                                  setRenameText(cls.class_name);
                                  setConfirmDeleteId(null);
                                }}
                                aria-label={`Rename ${cls.class_name}`}
                                className="p-1 rounded text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmDeleteId(cls.class_id);
                                  setRenamingId(null);
                                }}
                                aria-label={`Delete ${cls.class_name}`}
                                className="p-1 rounded text-[#64748B] dark:text-slate-400 hover:text-[#DC2626] dark:hover:text-red-400 hover:bg-white dark:hover:bg-slate-700 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="mt-2 pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        onOpenNewClassModal();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>New Class</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right: Sync Status Pill, Connection Settings, Dark Mode Toggle, Disconnect */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {syncStatus === 'synced' && (
            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 text-[#059669] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80 whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Synced</span>
            </div>
          )}

          {syncStatus === 'saving' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-300 border border-blue-200 dark:border-blue-800/80 whitespace-nowrap">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span className="hidden sm:inline">Saving...</span>
            </div>
          )}

          {syncStatus === 'error' && (
            <div
              title={syncError || 'Sync failed'}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-50 dark:bg-red-950/50 text-[#DC2626] dark:text-red-300 border border-red-200 dark:border-red-800 whitespace-nowrap"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Sync Error</span>
              <button
                type="button"
                onClick={onRetrySync}
                className="ml-1 inline-flex items-center gap-1 underline hover:no-underline font-semibold"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Retry</span>
              </button>
            </div>
          )}

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            onClick={onOpenSettings}
            title="Connection Settings"
            aria-label="Connection Settings"
            className="p-2 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[#64748B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white transition-colors"
          >
            <Settings className="w-4 h-4" />
          </motion.button>

          <ThemeToggleButton theme={theme} onToggleTheme={onToggleTheme} />

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            onClick={onDisconnect}
            title="Disconnect from Classroom Sheet"
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-medium text-[#64748B] dark:text-slate-300 hover:text-[#DC2626] dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-900/70 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Disconnect</span>
          </motion.button>
        </div>
      </div>
    </header>
  );
};
