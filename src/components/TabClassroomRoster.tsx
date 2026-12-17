import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  FileSpreadsheet,
  Loader2,
  MapPin,
  Minus,
  Pencil,
  PinOff,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  buildSeatGrid,
  formatSeatLabel,
  makeSeatKey,
  validatePinPlacement,
} from '../engine/seatingSolver';
import { ClassItem, ConstraintItem, StudentItem } from '../types';

interface TabClassroomRosterProps {
  activeClass: ClassItem;
  students: StudentItem[];
  constraints: ConstraintItem[];
  onSaveClassLayout: (payload: {
    class_id: string;
    class_name: string;
    rows: number;
    bench_blocks: number[];
    disabled_seats: string[];
  }) => Promise<void>;
  onUpsertStudents: (
    students: Array<{ student_id?: string; student_name: string; pinned_seat?: string }>
  ) => Promise<void>;
  onDeleteStudents: (studentIds: string[]) => Promise<void>;
}

export const TabClassroomRoster: React.FC<TabClassroomRosterProps> = ({
  activeClass,
  students,
  constraints,
  onSaveClassLayout,
  onUpsertStudents,
  onDeleteStudents,
}) => {
  // Room Topology draft state
  const [rows, setRows] = useState(activeClass.rows);
  const [benchBlocks, setBenchBlocks] = useState<number[]>(activeClass.bench_blocks);
  const [disabledSeats, setDisabledSeats] = useState<string[]>(activeClass.disabled_seats);
  const [savingLayout, setSavingLayout] = useState(false);
  const [layoutSavedToast, setLayoutSavedToast] = useState(false);

  // Sync draft when activeClass changes
  useEffect(() => {
    setRows(activeClass.rows);
    setBenchBlocks(activeClass.bench_blocks);
    setDisabledSeats(activeClass.disabled_seats);
  }, [activeClass]);

  const hasUnsavedLayout = useMemo(() => {
    if (rows !== activeClass.rows) return true;
    if (benchBlocks.length !== activeClass.bench_blocks.length) return true;
    if (benchBlocks.some((v, i) => v !== activeClass.bench_blocks[i])) return true;
    const a = [...disabledSeats].sort();
    const b = [...activeClass.disabled_seats].sort();
    if (a.length !== b.length) return true;
    return a.some((v, i) => v !== b[i]);
  }, [rows, benchBlocks, disabledSeats, activeClass]);

  // Filter disabled seats that still fall within current grid bounds
  const cleanDisabledSeats = useMemo(() => {
    return disabledSeats.filter((key) => {
      const m = /^r(\d+)_b(\d+)_s(\d+)$/.exec(key);
      if (!m) return false;
      const r = Number(m[1]);
      const b = Number(m[2]);
      const s = Number(m[3]);
      return r >= 0 && r < rows && b >= 0 && b < benchBlocks.length && s >= 0 && s < benchBlocks[b];
    });
  }, [disabledSeats, rows, benchBlocks]);

  const grid = useMemo(
    () => buildSeatGrid(rows, benchBlocks, cleanDisabledSeats),
    [rows, benchBlocks, cleanDisabledSeats]
  );

  const pinnedBySeat = useMemo(() => {
    const map = new Map<string, StudentItem>();
    for (const s of students) {
      if (s.pinned_seat) map.set(s.pinned_seat, s);
    }
    return map;
  }, [students]);

  const disabledPinConflicts = useMemo(() => {
    const disabledSet = new Set(cleanDisabledSeats);
    return students.filter((s) => {
      if (!s.pinned_seat) return false;
      if (disabledSet.has(s.pinned_seat)) return true;
      return !grid.seatByKey.has(s.pinned_seat);
    });
  }, [students, cleanDisabledSeats, grid]);

  const handleToggleSeat = (key: string) => {
    setDisabledSeats((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSaveLayout = async () => {
    if (savingLayout) return;
    setSavingLayout(true);
    try {
      await onSaveClassLayout({
        class_id: activeClass.class_id,
        class_name: activeClass.class_name,
        rows,
        bench_blocks: benchBlocks,
        disabled_seats: cleanDisabledSeats,
      });
      setLayoutSavedToast(true);
      setTimeout(() => setLayoutSavedToast(false), 2000);
    } finally {
      setSavingLayout(false);
    }
  };

  // Roster state
  const [quickName, setQuickName] = useState('');
  const [addingSingle, setAddingSingle] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [deletingBusy, setDeletingBusy] = useState(false);

  // Bulk import modal state
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [importingBulk, setImportingBulk] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Anchor Pin modal state
  const [pinTargetStudent, setPinTargetStudent] = useState<StudentItem | null>(null);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  useEffect(() => {
    // Prune selected IDs that no longer exist
    setSelectedIds((prev) => {
      const valid = new Set(students.map((s) => s.student_id));
      const next = new Set<string>();
      for (const id of prev) {
        if (valid.has(id)) next.add(id);
      }
      return next;
    });
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? students.filter((s) => s.student_name.toLowerCase().includes(q))
      : students;
    return [...list].sort((a, b) => a.student_name.localeCompare(b.student_name));
  }, [students, searchQuery]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setRosterError(null);
    const trimmed = quickName.trim();
    if (!trimmed || addingSingle) return;

    const exists = students.some(
      (s) => s.student_name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setRosterError(`"${trimmed}" is already in this class roster.`);
      return;
    }

    setAddingSingle(true);
    try {
      await onUpsertStudents([{ student_name: trimmed, pinned_seat: '' }]);
      setQuickName('');
    } catch (err) {
      setRosterError(err instanceof Error ? err.message : 'Failed to add student.');
    } finally {
      setAddingSingle(false);
    }
  };

  const handleRenameSave = async (student: StudentItem) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      setEditingStudentId(null);
      return;
    }
    if (trimmed === student.student_name) {
      setEditingStudentId(null);
      return;
    }
    const duplicate = students.some(
      (s) =>
        s.student_id !== student.student_id &&
        s.student_name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setRosterError(`Another student is already named "${trimmed}".`);
      return;
    }

    setRosterError(null);
    try {
      await onUpsertStudents([
        {
          student_id: student.student_id,
          student_name: trimmed,
          pinned_seat: student.pinned_seat || '',
        },
      ]);
      setEditingStudentId(null);
    } catch (err) {
      setRosterError(err instanceof Error ? err.message : 'Rename failed.');
    }
  };

  const handleDeleteOne = async (studentId: string) => {
    if (deletingBusy) return;
    setDeletingBusy(true);
    setRosterError(null);
    try {
      await onDeleteStudents([studentId]);
    } catch (err) {
      setRosterError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0 || deletingBusy) return;
    setDeletingBusy(true);
    setRosterError(null);
    try {
      await onDeleteStudents(Array.from(selectedIds));
      setSelectedIds(new Set());
    } catch (err) {
      setRosterError(err instanceof Error ? err.message : 'Bulk delete failed.');
    } finally {
      setDeletingBusy(false);
    }
  };

  // Parse bulk names (supports newline or comma separated)
  const bulkPreview = useMemo(() => {
    const existingLower = new Set(students.map((s) => s.student_name.toLowerCase()));
    const rawTokens = bulkText
      .split(/[\n,]+/)
      .map((t) => t.replace(/^["']|["']$/g, '').trim());

    const toAdd: string[] = [];
    const seenInBatch = new Set<string>();
    let emptyLines = 0;
    const duplicates: string[] = [];

    for (const token of rawTokens) {
      if (!token) {
        emptyLines++;
        continue;
      }
      const lower = token.toLowerCase();
      if (existingLower.has(lower) || seenInBatch.has(lower)) {
        duplicates.push(token);
        continue;
      }
      seenInBatch.add(lower);
      toAdd.push(token);
    }

    return { toAdd, duplicates, emptyLines };
  }, [bulkText, students]);

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      // Strip potential header row if it's literally "name" or "student_name"
      const lines = content.split(/\r?\n/);
      const filtered = lines.filter((line, idx) => {
        if (idx === 0) {
          const norm = line.trim().toLowerCase().replace(/["']/g, '');
          if (norm === 'name' || norm === 'student' || norm === 'student_name' || norm === 'student name') {
            return false;
          }
        }
        return true;
      });
      setBulkText((prev) => (prev.trim() ? `${prev.trim()}\n${filtered.join('\n')}` : filtered.join('\n')));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleBulkImportSubmit = async () => {
    if (bulkPreview.toAdd.length === 0 || importingBulk) return;
    setImportingBulk(true);
    try {
      await onUpsertStudents(
        bulkPreview.toAdd.map((name) => ({ student_name: name, pinned_seat: '' }))
      );
      setBulkText('');
      setBulkOpen(false);
    } finally {
      setImportingBulk(false);
    }
  };

  const handleSelectPinSeat = async (seatKey: string) => {
    if (!pinTargetStudent || pinBusy) return;
    setPinError(null);

    if (seatKey) {
      const conflict = validatePinPlacement(
        pinTargetStudent.student_id,
        seatKey,
        students,
        constraints,
        activeClass
      );
      if (conflict) {
        setPinError(conflict.message);
        return;
      }
    }

    setPinBusy(true);
    try {
      await onUpsertStudents([
        {
          student_id: pinTargetStudent.student_id,
          student_name: pinTargetStudent.student_name,
          pinned_seat: seatKey,
        },
      ]);
      setPinTargetStudent(null);
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Failed to save anchor pin.');
    } finally {
      setPinBusy(false);
    }
  };

  const capacityShort = grid.activeSeats.length < students.length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Column 1: Room Topology Builder */}
      <section className="lg:col-span-6 bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 sm:p-6 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
              Room Topology Builder
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Configure rows, bench blocks separated by walking aisles, and disabled floor slots.
            </p>
          </div>

          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums border ${
              capacityShort
                ? 'bg-red-50 dark:bg-red-950/40 text-[#DC2626] dark:text-red-300 border-red-200 dark:border-red-900'
                : 'bg-emerald-50 dark:bg-emerald-950/40 text-[#059669] dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
            }`}
          >
            <span>Active Seats: {grid.activeSeats.length}</span>
            <span aria-hidden="true">|</span>
            <span>Students: {students.length}</span>
          </div>
        </div>

        {/* Rows & Bench Blocks Controls */}
        <div className="space-y-4 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-4 p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155]">
            <div>
              <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                Rows
              </span>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Front to back depth (1–15)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRows((r) => Math.max(1, r - 1))}
                disabled={rows <= 1}
                aria-label="Decrease rows"
                className="w-8 h-8 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] flex items-center justify-center text-[#0F172A] dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="number"
                min={1}
                max={15}
                value={rows}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(15, Number(e.target.value) || 1));
                  setRows(val);
                }}
                aria-label="Number of rows"
                className="w-14 text-center py-1.5 text-sm font-mono font-semibold tabular-nums rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-white focus:outline-none focus:border-[#2563EB]"
              />
              <button
                type="button"
                onClick={() => setRows((r) => Math.min(15, r + 1))}
                disabled={rows >= 15}
                aria-label="Increase rows"
                className="w-8 h-8 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] flex items-center justify-center text-[#0F172A] dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155]">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                  Bench Blocks &amp; Walking Aisles
                </span>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  1–6 blocks across, 1–6 seats per bench block
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setBenchBlocks((prev) => (prev.length < 6 ? [...prev, 2] : prev))
                }
                disabled={benchBlocks.length >= 6}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-[#2563EB] dark:text-blue-400 hover:border-[#2563EB] disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Block</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {benchBlocks.map((seatCount, bIdx) => (
                <React.Fragment key={bIdx}>
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155]">
                    <span className="text-xs font-medium text-[#64748B] dark:text-slate-400 mr-1">
                      B{bIdx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setBenchBlocks((prev) =>
                          prev.map((n, i) => (i === bIdx ? Math.max(1, n - 1) : n))
                        )
                      }
                      disabled={seatCount <= 1}
                      aria-label={`Decrease seats in block ${bIdx + 1}`}
                      className="w-6 h-6 rounded border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-center text-xs hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-7 text-center text-xs font-mono font-semibold tabular-nums text-[#0F172A] dark:text-white">
                      {seatCount}s
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setBenchBlocks((prev) =>
                          prev.map((n, i) => (i === bIdx ? Math.min(6, n + 1) : n))
                        )
                      }
                      disabled={seatCount >= 6}
                      aria-label={`Increase seats in block ${bIdx + 1}`}
                      className="w-6 h-6 rounded border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-center text-xs hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    {benchBlocks.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setBenchBlocks((prev) => prev.filter((_, i) => i !== bIdx))
                        }
                        aria-label={`Remove block ${bIdx + 1}`}
                        className="ml-1 p-1 rounded text-[#64748B] hover:text-[#DC2626] dark:text-slate-400 dark:hover:text-red-400"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  {bIdx < benchBlocks.length - 1 && (
                    <span className="text-[11px] font-medium text-[#64748B] dark:text-slate-500 px-1">
                      Aisle
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>

        {/* Interactive Miniature Room Grid Preview */}
        <div className="mb-5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-semibold text-[#0F172A] dark:text-slate-200">
              Interactive Room Grid Preview
            </span>
            <span className="text-xs text-[#64748B] dark:text-slate-400">
              Click any seat to toggle Active / Disabled
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] overflow-x-auto">
            <div className="min-w-fit">
              <div className="mb-3 py-1.5 px-3 rounded-md bg-slate-200/75 dark:bg-slate-800 text-center text-[11px] font-semibold tracking-wider text-[#64748B] dark:text-slate-300">
                WHITEBOARD / TEACHER DESK
              </div>

              <div className="space-y-2">
                {Array.from({ length: rows }).map((_, rIdx) => (
                  <div key={rIdx} className="flex items-center gap-2 justify-center">
                    <span className="w-6 text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-500 text-right shrink-0">
                      R{rIdx + 1}
                    </span>

                    <div className="flex items-center gap-3">
                      {benchBlocks.map((seatCount, bIdx) => (
                        <React.Fragment key={bIdx}>
                          <div className="flex items-center gap-1 p-1 rounded-lg bg-white/80 dark:bg-[#1E293B]/70 border border-[#E2E8F0] dark:border-[#334155]">
                            {Array.from({ length: seatCount }).map((__, sIdx) => {
                              const key = makeSeatKey(rIdx, bIdx, sIdx);
                              const isDisabled = cleanDisabledSeats.includes(key);
                              const pinnedStudent = pinnedBySeat.get(key);

                              return (
                                <motion.button
                                  key={key}
                                  type="button"
                                  whileTap={{ scale: 0.92 }}
                                  onClick={() => handleToggleSeat(key)}
                                  title={
                                    pinnedStudent
                                      ? `${formatSeatLabel(key)}: Pinned to ${pinnedStudent.student_name}`
                                      : `${formatSeatLabel(key)} (${isDisabled ? 'Disabled' : 'Active'})`
                                  }
                                  className={`w-8 h-8 rounded-md text-[10px] font-mono font-medium flex items-center justify-center transition-colors relative ${
                                    isDisabled
                                      ? 'border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900/50 text-slate-400 dark:text-slate-600'
                                      : pinnedStudent
                                        ? 'border border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/40 text-[#D97706] dark:text-amber-300'
                                        : 'border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-200 hover:border-[#2563EB] hover:bg-blue-50/50 dark:hover:bg-blue-950/40'
                                  }`}
                                >
                                  {isDisabled ? (
                                    <X className="w-3 h-3" />
                                  ) : pinnedStudent ? (
                                    <MapPin className="w-3.5 h-3.5" />
                                  ) : (
                                    <span>{sIdx + 1}</span>
                                  )}
                                </motion.button>
                              );
                            })}
                          </div>
                          {bIdx < benchBlocks.length - 1 && (
                            <div
                              aria-hidden="true"
                              className="w-2.5 h-7 border-x border-dashed border-slate-300/80 dark:border-slate-700/80"
                            />
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {disabledPinConflicts.length > 0 && (
          <div className="mb-4 flex items-start gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-[#D97706] dark:text-amber-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Pinned student(s) on disabled or removed seats:{' '}
              {disabledPinConflicts
                .map((s) => `${s.student_name} (${formatSeatLabel(s.pinned_seat)})`)
                .join(', ')}
              . Re-enable those seats or update their Anchor Pin before solving.
            </span>
          </div>
        )}

        {/* Save Room Layout Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
          <div className="text-xs text-[#64748B] dark:text-slate-400">
            {layoutSavedToast ? (
              <span className="inline-flex items-center gap-1.5 text-[#059669] dark:text-emerald-400 font-medium">
                <Check className="w-3.5 h-3.5" />
                Room layout saved to Sheet
              </span>
            ) : hasUnsavedLayout ? (
              <span className="text-[#D97706] dark:text-amber-400 font-medium">
                Unsaved layout changes
              </span>
            ) : (
              <span>Layout synced with classroom sheet</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {hasUnsavedLayout && (
              <button
                type="button"
                onClick={() => {
                  setRows(activeClass.rows);
                  setBenchBlocks(activeClass.bench_blocks);
                  setDisabledSeats(activeClass.disabled_seats);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
            <motion.button
              type="button"
              disabled={savingLayout || !hasUnsavedLayout}
              whileHover={!savingLayout && hasUnsavedLayout ? { y: -1 } : undefined}
              whileTap={!savingLayout && hasUnsavedLayout ? { scale: 0.98 } : undefined}
              onClick={handleSaveLayout}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-50 text-white shadow-xs transition-colors"
            >
              {savingLayout ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>Save Room Layout</span>
            </motion.button>
          </div>
        </div>
      </section>

      {/* Column 2: Student Roster Manager */}
      <section className="lg:col-span-6 bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 sm:p-6 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
              Student Roster Manager
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
              {students.length} enrolled · {students.filter((s) => s.pinned_seat).length} anchor pinned
            </p>
          </div>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setBulkOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-200 hover:border-[#2563EB] transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
            <span>Bulk Paste / CSV Import</span>
          </motion.button>
        </div>

        {/* Quick Single Add */}
        <form onSubmit={handleQuickAdd} className="flex items-center gap-2 mb-4">
          <div className="relative flex-1">
            <UserPlus className="w-4 h-4 text-[#64748B] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Add student name and press Enter..."
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
              disabled={addingSingle}
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-100 placeholder:text-[#64748B]/70 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:border-[#2563EB]"
            />
          </div>
          <motion.button
            type="submit"
            disabled={addingSingle || !quickName.trim()}
            whileTap={addingSingle ? undefined : { scale: 0.98 }}
            className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-50 text-white flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            {addingSingle ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>Add</span>
          </motion.button>
        </form>

        {rosterError && (
          <div className="mb-3 flex items-start gap-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-[#DC2626] dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="flex-1">{rosterError}</span>
            <button
              type="button"
              onClick={() => setRosterError(null)}
              aria-label="Dismiss error"
              className="p-0.5 hover:opacity-75"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Search & Bulk Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              placeholder="Search roster..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-100 placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          {filteredStudents.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const allFilteredSelected = filteredStudents.every((s) =>
                    selectedIds.has(s.student_id)
                  );
                  if (allFilteredSelected) {
                    setSelectedIds((prev) => {
                      const next = new Set(prev);
                      filteredStudents.forEach((s) => next.delete(s.student_id));
                      return next;
                    });
                  } else {
                    setSelectedIds((prev) => {
                      const next = new Set(prev);
                      filteredStudents.forEach((s) => next.add(s.student_id));
                      return next;
                    });
                  }
                }}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                {filteredStudents.every((s) => selectedIds.has(s.student_id))
                  ? 'Unselect All'
                  : 'Select All'}
              </button>

              {selectedIds.size > 0 && (
                <button
                  type="button"
                  disabled={deletingBusy}
                  onClick={handleDeleteSelected}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#DC2626] hover:bg-red-700 text-white disabled:opacity-50 transition-colors"
                >
                  {deletingBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>Delete Selected ({selectedIds.size})</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Student List */}
        {students.length === 0 ? (
          <div className="py-12 px-4 text-center rounded-xl border border-dashed border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC]/60 dark:bg-[#0F172A]/40">
            <Users className="w-8 h-8 mx-auto text-[#64748B] dark:text-slate-500 mb-2.5" />
            <p className="text-sm font-semibold text-[#0F172A] dark:text-slate-200">
              No students enrolled yet
            </p>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
              Add students individually above or paste a class list using Bulk Paste / CSV Import.
            </p>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#64748B] dark:text-slate-400">
            No students match &ldquo;{searchQuery}&rdquo;.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155] border border-[#E2E8F0] dark:border-[#334155] rounded-xl max-h-[460px] overflow-y-auto">
            {filteredStudents.map((student) => {
              const isSelected = selectedIds.has(student.student_id);
              const isEditing = editingStudentId === student.student_id;

              return (
                <div
                  key={student.student_id}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 transition-colors ${
                    isSelected
                      ? 'bg-blue-50/50 dark:bg-blue-950/25'
                      : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() =>
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(student.student_id)) next.delete(student.student_id);
                          else next.add(student.student_id);
                          return next;
                        })
                      }
                      aria-label={`Select ${student.student_name}`}
                      className="w-4 h-4 rounded border-[#E2E8F0] dark:border-[#334155] text-[#2563EB] focus:ring-[#2563EB] shrink-0"
                    />

                    {isEditing ? (
                      <div className="flex items-center gap-1.5 flex-1">
                        <input
                          type="text"
                          autoFocus
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleRenameSave(student);
                            if (e.key === 'Escape') setEditingStudentId(null);
                          }}
                          className="flex-1 min-w-0 px-2 py-1 text-sm rounded border border-[#2563EB] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameSave(student)}
                          aria-label="Save name"
                          className="p-1 rounded bg-[#2563EB] text-white"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingStudentId(null)}
                          aria-label="Cancel edit"
                          className="p-1 rounded text-[#64748B] hover:bg-slate-200 dark:hover:bg-slate-700"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className="text-sm font-medium text-[#0F172A] dark:text-slate-100 truncate">
                          {student.student_name}
                        </span>
                        {student.pinned_seat && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-amber-50 dark:bg-amber-950/50 text-[#D97706] dark:text-amber-300 border border-amber-200 dark:border-amber-800 shrink-0">
                            <MapPin className="w-3 h-3" />
                            <span>{formatSeatLabel(student.pinned_seat)}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setPinError(null);
                          setPinTargetStudent(student);
                        }}
                        title={
                          student.pinned_seat
                            ? `Change Anchor Pin (${formatSeatLabel(student.pinned_seat)})`
                            : 'Pin student to a fixed seat'
                        }
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors ${
                          student.pinned_seat
                            ? 'text-[#D97706] dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70'
                            : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">
                          {student.pinned_seat ? 'Pinned' : 'Pin'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingStudentId(student.student_id);
                          setEditingName(student.student_name);
                        }}
                        aria-label={`Rename ${student.student_name}`}
                        className="p-1.5 rounded-md text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={deletingBusy}
                        onClick={() => handleDeleteOne(student.student_id)}
                        aria-label={`Delete ${student.student_name}`}
                        className="p-1.5 rounded-md text-[#64748B] dark:text-slate-400 hover:text-[#DC2626] dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bulk Paste / CSV Import Modal */}
      <AnimatePresence>
        {bulkOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setBulkOpen(false)}
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32, duration: 0.22 }}
              role="dialog"
              aria-modal="true"
              className="relative z-10 w-full max-w-lg bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl shadow-xl p-6"
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  Bulk Paste / CSV Import
                </h3>
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  aria-label="Close bulk import"
                  className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-[#64748B] dark:text-slate-400 mb-3">
                Paste student names separated by new lines or commas, or upload a <code className="font-mono">.csv</code> file. Existing roster names and empty lines are filtered automatically.
              </p>

              <div className="mb-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv,text/plain"
                  onChange={handleCsvUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-200 hover:border-[#2563EB] transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choose .csv file</span>
                </button>
              </div>

              <textarea
                rows={7}
                placeholder={'Maya Lin\nLiam Patel\nSofia Morales, Noah Chen'}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                className="w-full p-3 text-sm rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-100 placeholder:text-[#64748B]/70 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:border-[#2563EB]"
              />

              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs tabular-nums">
                <span className="font-semibold text-[#059669] dark:text-emerald-400">
                  {bulkPreview.toAdd.length} ready to add
                </span>
                {bulkPreview.duplicates.length > 0 && (
                  <span className="text-[#D97706] dark:text-amber-400">
                    · {bulkPreview.duplicates.length} duplicate(s) skipped
                  </span>
                )}
                {bulkPreview.emptyLines > 0 && (
                  <span className="text-[#64748B] dark:text-slate-400">
                    · {bulkPreview.emptyLines} empty token(s) ignored
                  </span>
                )}
              </div>

              <div className="mt-5 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <motion.button
                  type="button"
                  disabled={importingBulk || bulkPreview.toAdd.length === 0}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleBulkImportSubmit}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-50 text-white flex items-center gap-1.5"
                >
                  {importingBulk && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Import {bulkPreview.toAdd.length} Student(s)</span>
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Anchor Pin Seat Picker Modal */}
      <AnimatePresence>
        {pinTargetStudent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPinTargetStudent(null)}
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32, duration: 0.22 }}
              role="dialog"
              aria-modal="true"
              className="relative z-10 w-full max-w-2xl bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl shadow-xl p-6 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    Anchor Pin for {pinTargetStudent.student_name}
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                    Select an open active seat from the saved room blueprint. Disabled seats, occupied pins, and conflicting seats are prevented.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPinTargetStudent(null)}
                  aria-label="Close pin picker"
                  className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {hasUnsavedLayout && (
                <div className="mb-3 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-[#D97706] dark:text-amber-300">
                  Note: You have unsaved room layout edits. This picker uses your currently saved room blueprint.
                </div>
              )}

              {pinError && (
                <div className="mb-3 flex items-start gap-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-[#DC2626] dark:text-red-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{pinError}</span>
                </div>
              )}

              <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] overflow-x-auto">
                <div className="min-w-fit">
                  <div className="mb-3 py-1.5 px-3 rounded-md bg-slate-200/75 dark:bg-slate-800 text-center text-[11px] font-semibold tracking-wider text-[#64748B] dark:text-slate-300">
                    WHITEBOARD / TEACHER DESK
                  </div>

                  <div className="space-y-2">
                    {Array.from({ length: activeClass.rows }).map((_, rIdx) => (
                      <div key={rIdx} className="flex items-center gap-2 justify-center">
                        <span className="w-6 text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-500 text-right shrink-0">
                          R{rIdx + 1}
                        </span>
                        <div className="flex items-center gap-3">
                          {activeClass.bench_blocks.map((seatCount, bIdx) => (
                            <React.Fragment key={bIdx}>
                              <div className="flex items-center gap-1 p-1 rounded-lg bg-white/80 dark:bg-[#1E293B]/80 border border-[#E2E8F0] dark:border-[#334155]">
                                {Array.from({ length: seatCount }).map((__, sIdx) => {
                                  const key = makeSeatKey(rIdx, bIdx, sIdx);
                                  const isDisabled = activeClass.disabled_seats.includes(key);
                                  const isCurrentPin = pinTargetStudent.pinned_seat === key;
                                  const occupant = students.find(
                                    (s) =>
                                      s.student_id !== pinTargetStudent.student_id &&
                                      s.pinned_seat === key
                                  );
                                  const conflict =
                                    !isDisabled && !occupant
                                      ? validatePinPlacement(
                                          pinTargetStudent.student_id,
                                          key,
                                          students,
                                          constraints,
                                          activeClass
                                        )
                                      : null;

                                  const blocked = isDisabled || Boolean(occupant) || Boolean(conflict);

                                  return (
                                    <button
                                      key={key}
                                      type="button"
                                      disabled={pinBusy || isDisabled || Boolean(occupant)}
                                      onClick={() => handleSelectPinSeat(key)}
                                      title={
                                        isDisabled
                                          ? 'Disabled seat'
                                          : occupant
                                            ? `Occupied by ${occupant.student_name}`
                                            : conflict
                                              ? conflict.message
                                              : `Pin to ${formatSeatLabel(key)}`
                                      }
                                      className={`w-10 h-10 rounded-lg text-[11px] font-mono font-semibold flex flex-col items-center justify-center transition-colors ${
                                        isCurrentPin
                                          ? 'bg-[#D97706] text-white border border-amber-500 shadow-xs'
                                          : isDisabled
                                            ? 'border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900/60 text-slate-400 cursor-not-allowed'
                                            : occupant
                                              ? 'bg-slate-200 dark:bg-slate-800 text-[#64748B] dark:text-slate-400 border border-slate-300 dark:border-slate-700 cursor-not-allowed'
                                              : blocked
                                                ? 'bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-[#DC2626] dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50'
                                                : 'bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-[#0F172A] dark:text-slate-200 hover:border-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/50'
                                      }`}
                                    >
                                      {isDisabled ? (
                                        <X className="w-3.5 h-3.5" />
                                      ) : occupant ? (
                                        <span className="truncate max-w-[34px] text-[9px] font-sans">
                                          {occupant.student_name.split(' ')[0]}
                                        </span>
                                      ) : (
                                        <span>S{sIdx + 1}</span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                              {bIdx < activeClass.bench_blocks.length - 1 && (
                                <div className="w-2 h-8 border-x border-dashed border-slate-300/80 dark:border-slate-700/80" />
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                {pinTargetStudent.pinned_seat ? (
                  <button
                    type="button"
                    disabled={pinBusy}
                    onClick={() => handleSelectPinSeat('')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-[#D97706] dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70 transition-colors"
                  >
                    <PinOff className="w-3.5 h-3.5" />
                    <span>Clear Pin</span>
                  </button>
                ) : (
                  <span className="text-xs text-[#64748B] dark:text-slate-400">
                    Click an open seat to pin immediately
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setPinTargetStudent(null)}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
