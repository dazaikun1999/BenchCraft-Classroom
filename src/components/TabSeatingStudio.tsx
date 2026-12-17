import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  Check,
  Clock,
  Download,
  FileDown,
  History,
  Info,
  LayoutGrid,
  Loader2,
  MapPin,
  Maximize2,
  Minimize2,
  Printer,
  Save,
  Shuffle,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  buildClusterGroups,
  buildSeatGrid,
  evaluatePlanViolations,
  formatSeatLabel,
  makeSeatKey,
  prevalidateSeating,
  solveSeatingPlan,
} from '../engine/seatingSolver';
import { ClassItem, ConstraintItem, SeatingPlanItem, StudentItem } from '../types';
import { getClusterBadgeStyle } from '../utils/clusterColors';
import { ExportFloorplanSheet } from './ExportFloorplanSheet';

interface TabSeatingStudioProps {
  activeClass: ClassItem;
  students: StudentItem[];
  constraints: ConstraintItem[];
  history: SeatingPlanItem[];
  assignments: Record<string, string>;
  onAssignmentsChange: (next: Record<string, string>) => void;
  onSavePlan: (payload: {
    class_id: string;
    label: string;
    assignments: Record<string, string>;
  }) => Promise<void>;
  onDeletePlan: (planId: string) => Promise<void>;
}

export const TabSeatingStudio: React.FC<TabSeatingStudioProps> = ({
  activeClass,
  students,
  constraints,
  history,
  assignments,
  onAssignmentsChange,
  onSavePlan,
  onDeletePlan,
}) => {
  const [fairnessMemory, setFairnessMemory] = useState(true);
  const [compactZoom, setCompactZoom] = useState(false);
  const [generationEpoch, setGenerationEpoch] = useState(0);
  const [solverError, setSolverError] = useState<string | null>(null);
  const [solving, setSolving] = useState(false);

  // Manual Seat Swap state
  const [selectedSeatKey, setSelectedSeatKey] = useState<string | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<Record<string, string> | null>(null);

  // Save Plan popover/modal state
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [planLabelInput, setPlanLabelInput] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  // Export & Print state
  const [exportingPng, setExportingPng] = useState(false);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfSuccess, setPdfSuccess] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const isInIframe = useMemo(() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  }, []);

  // History Drawer state
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);
  const [loadedPlanLabel, setLoadedPlanLabel] = useState<string>('Current Draft Plan');

  // Clear selection when class changes
  useEffect(() => {
    setSelectedSeatKey(null);
    setUndoSnapshot(null);
    setSolverError(null);
    setLoadedPlanLabel('Current Draft Plan');
  }, [activeClass.class_id]);

  const studentById = useMemo(
    () => new Map(students.map((s) => [s.student_id, s])),
    [students]
  );

  const grid = useMemo(
    () => buildSeatGrid(activeClass.rows, activeClass.bench_blocks, activeClass.disabled_seats),
    [activeClass]
  );

  const { clusterMap } = useMemo(
    () => buildClusterGroups(students, constraints),
    [students, constraints]
  );

  const prevalidationIssues = useMemo(
    () => prevalidateSeating(activeClass, students, constraints, { checkCapacity: true }),
    [activeClass, students, constraints]
  );

  const hasPlan = useMemo(
    () => Object.values(assignments).some((sid) => Boolean(sid) && studentById.has(sid)),
    [assignments, studentById]
  );

  const liveViolations = useMemo(() => {
    if (!hasPlan) return [];
    return evaluatePlanViolations(assignments, activeClass, students, constraints);
  }, [hasPlan, assignments, activeClass, students, constraints]);

  const canGenerate = students.length > 0 && prevalidationIssues.length === 0;
  const blockedTooltip =
    students.length === 0
      ? 'Add students in Classroom & Roster first.'
      : prevalidationIssues.length > 0
        ? prevalidationIssues[0].message
        : undefined;

  const handlePrepareOrReshuffle = () => {
    if (!canGenerate || solving) return;
    setSolverError(null);
    setSelectedSeatKey(null);
    setUndoSnapshot(null);
    setSolving(true);

    // Run solver synchronously inside micro-frame so loading state paints cleanly
    requestAnimationFrame(() => {
      const result = solveSeatingPlan({
        classItem: activeClass,
        students,
        constraints,
        history,
        fairnessMemory,
      });

      setSolving(false);
      if (!result.ok) {
        setSolverError(result.error || 'Could not find a valid seating arrangement.');
        return;
      }

      onAssignmentsChange(result.assignments);
      setLoadedPlanLabel('Generated Seating Plan');
      setGenerationEpoch((e) => e + 1);
    });
  };

  const handleSeatClick = (seatKey: string, isDisabled: boolean) => {
    if (isDisabled || !hasPlan) return;

    if (!selectedSeatKey) {
      // Only start a swap from an occupied seat
      if (assignments[seatKey] && studentById.has(assignments[seatKey])) {
        setSelectedSeatKey(seatKey);
      }
      return;
    }

    if (selectedSeatKey === seatKey) {
      setSelectedSeatKey(null);
      return;
    }

    // Perform smooth swap between selectedSeatKey and seatKey
    const prevSnapshot = { ...assignments };
    const next = { ...assignments };
    const studentA = next[selectedSeatKey];
    const studentB = next[seatKey];

    if (studentB && studentById.has(studentB)) {
      next[selectedSeatKey] = studentB;
    } else {
      delete next[selectedSeatKey];
    }

    if (studentA && studentById.has(studentA)) {
      next[seatKey] = studentA;
    } else {
      delete next[seatKey];
    }

    setUndoSnapshot(prevSnapshot);
    onAssignmentsChange(next);
    setSelectedSeatKey(null);
  };

  const handleUndoSwap = () => {
    if (!undoSnapshot) return;
    onAssignmentsChange(undoSnapshot);
    setUndoSnapshot(null);
    setSelectedSeatKey(null);
  };

  const openSaveModal = () => {
    const defaultLabel = `Week of ${new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    })}`;
    setPlanLabelInput(defaultLabel);
    setSaveModalOpen(true);
  };

  const handleSavePlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = planLabelInput.trim();
    if (!label || savingPlan || !hasPlan) return;
    setSavingPlan(true);
    try {
      await onSavePlan({
        class_id: activeClass.class_id,
        label,
        assignments,
      });
      setLoadedPlanLabel(label);
      setSaveModalOpen(false);
      setSavedToast(`Saved "${label}" to Sheet`);
      setTimeout(() => setSavedToast(null), 2600);
    } finally {
      setSavingPlan(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!exportRef.current || !hasPlan || exportingPng) return;
    setExportingPng(true);
    try {
      const dataUrl = await toPng(exportRef.current, {
        width: 1600,
        pixelRatio: 2,
        backgroundColor: '#FFFFFF',
        cacheBust: true,
      });
      const link = document.createElement('a');
      const safeName = activeClass.class_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      link.download = `${safeName || 'classroom'}-seating-plan.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setExportingPng(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!exportRef.current || !hasPlan || exportingPdf) return;
    setExportingPdf(true);
    setPdfError(null);
    setPdfSuccess(false);
    try {
      const dataUrl = await toPng(exportRef.current, {
        width: 1600,
        pixelRatio: 2,
        backgroundColor: '#FFFFFF',
        cacheBust: true,
      });

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Failed to render classroom graphic for PDF.'));
        image.src = dataUrl;
      });

      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageW = 297;
      const pageH = 210;
      const margin = 10;
      const maxW = pageW - margin * 2;
      const maxH = pageH - margin * 2;
      const ratio = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
      const renderW = img.naturalWidth * ratio;
      const renderH = img.naturalHeight * ratio;
      const x = (pageW - renderW) / 2;
      const y = (pageH - renderH) / 2;

      pdf.addImage(dataUrl, 'PNG', x, y, renderW, renderH, undefined, 'FAST');

      const sanitizeSegment = (val: string, fallback: string) =>
        val
          .trim()
          .replace(/[^a-zA-Z0-9_-]+/g, '_')
          .replace(/^_+|_+$/g, '') || fallback;

      const fileName = `${sanitizeSegment(activeClass.class_name, 'Classroom')}_${sanitizeSegment(
        loadedPlanLabel,
        'Seating_Plan'
      )}.pdf`;
      pdf.save(fileName);
      setPdfSuccess(true);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'PDF generation failed.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleOpenPrintModal = () => {
    if (!hasPlan) return;
    setPdfSuccess(false);
    setPdfError(null);
    setPrintModalOpen(true);
  };

  const handleSystemPrint = () => {
    if (!hasPlan) return;
    window.print();
  };

  const handleLoadHistoryPlan = (plan: SeatingPlanItem) => {
    setUndoSnapshot(null);
    setSelectedSeatKey(null);
    setSolverError(null);
    onAssignmentsChange(plan.assignments || {});
    setLoadedPlanLabel(plan.label);
    setGenerationEpoch((e) => e + 1);
    setHistoryOpen(false);
  };

  const handleDeleteHistoryPlan = async (planId: string) => {
    if (deletingPlanId) return;
    setDeletingPlanId(planId);
    try {
      await onDeletePlan(planId);
    } finally {
      setDeletingPlanId(null);
    }
  };

  const sortedHistory = useMemo(() => {
    return [...history].sort((a, b) => {
      const ta = Date.parse(a.created_at || '');
      const tb = Date.parse(b.created_at || '');
      if (!Number.isNaN(ta) && !Number.isNaN(tb)) return tb - ta;
      return 0;
    });
  }, [history]);

  let seatStaggerCounter = 0;

  return (
    <div className="space-y-5">
      {/* Top Action Toolbar */}
      <section className="bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-4 sm:p-5 shadow-lg print:hidden no-print">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* Primary CTA: Prepare Seating Plan / Reshuffle */}
            <div title={blockedTooltip}>
              <motion.button
                type="button"
                disabled={!canGenerate || solving}
                whileHover={canGenerate && !solving ? { y: -2 } : undefined}
                whileTap={canGenerate && !solving ? { scale: 0.98 } : undefined}
                onClick={handlePrepareOrReshuffle}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-sm transition-colors whitespace-nowrap"
              >
                {solving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : hasPlan ? (
                  <Shuffle className="w-4 h-4" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{hasPlan ? 'Reshuffle' : 'Prepare Seating Plan'}</span>
              </motion.button>
            </div>

            {/* Fairness Memory Toggle */}
            <button
              type="button"
              role="switch"
              aria-checked={fairnessMemory}
              onClick={() => setFairnessMemory((v) => !v)}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-left hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
            >
              <span
                className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                  fairnessMemory ? 'bg-[#2563EB]' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                    fairnessMemory ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#0F172A] dark:text-slate-100 whitespace-nowrap">
                  Fairness Memory
                  <span className="ml-1.5 font-mono text-[11px] font-normal text-[#64748B] dark:text-slate-400 tabular-nums">
                    ({history.length} saved)
                  </span>
                </div>
                <div className="text-[11px] text-[#64748B] dark:text-slate-400 hidden sm:block">
                  Avoid repeat seatmates &amp; rotate front/back
                </div>
              </div>
            </button>
          </div>

          {/* Right Toolbar Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              disabled={!hasPlan}
              whileHover={hasPlan ? { y: -1 } : undefined}
              whileTap={hasPlan ? { scale: 0.98 } : undefined}
              onClick={openSaveModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-200 hover:border-[#2563EB] disabled:opacity-45 transition-colors whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
              <span>Save Plan to Sheet</span>
            </motion.button>

            <motion.button
              type="button"
              disabled={!hasPlan || exportingPng}
              whileHover={hasPlan ? { y: -1 } : undefined}
              whileTap={hasPlan ? { scale: 0.98 } : undefined}
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-200 hover:border-[#2563EB] disabled:opacity-45 transition-colors whitespace-nowrap"
            >
              {exportingPng ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>Download PNG</span>
            </motion.button>

            <motion.button
              type="button"
              disabled={!hasPlan}
              whileHover={hasPlan ? { y: -1 } : undefined}
              whileTap={hasPlan ? { scale: 0.98 } : undefined}
              onClick={handleOpenPrintModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-200 hover:border-[#2563EB] disabled:opacity-45 transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-200 hover:border-[#2563EB] transition-colors whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5" />
              <span>History ({history.length})</span>
            </motion.button>
          </div>
        </div>

        {/* Inline Alerts: Prevalidation Errors / Solver Errors / Saved Toast */}
        {prevalidationIssues.length > 0 && (
          <div className="mt-4 flex items-start gap-2.5 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-[#DC2626] dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{prevalidationIssues[0].message}</span>
          </div>
        )}

        {solverError && (
          <div className="mt-4 flex items-start gap-2.5 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-[#DC2626] dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{solverError}</span>
          </div>
        )}

        {savedToast && (
          <div className="mt-4 flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-[#059669] dark:text-emerald-300 font-medium">
            <Check className="w-4 h-4 shrink-0" />
            <span>{savedToast}</span>
          </div>
        )}

        {/* Manual Swap Violation Banner with Instant Undo Swap */}
        {liveViolations.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-[#D97706] dark:text-amber-300">
            <div className="flex items-start gap-2.5 flex-1 min-w-[240px]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-semibold">
                  Manual seat adjustment breaks {liveViolations.length} seating rule(s):
                </div>
                {liveViolations.map((v, i) => (
                  <div key={`${v.constraintId}-${i}`}>{v.message}</div>
                ))}
              </div>
            </div>
            {undoSnapshot && (
              <button
                type="button"
                onClick={handleUndoSwap}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D97706] hover:bg-amber-700 text-white font-semibold text-xs transition-colors shrink-0"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo Swap</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Classroom Floorplan Canvas */}
      <section className="bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-4 sm:p-6 shadow-lg print:hidden no-print">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B] dark:text-slate-400">
            <span className="font-semibold text-[#0F172A] dark:text-slate-200">
              {loadedPlanLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {grid.activeSeats.length} active seats · {students.length} students
            </span>
            {hasPlan && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#2563EB] dark:text-blue-400 font-medium">
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  {selectedSeatKey
                    ? `Selected ${formatSeatLabel(selectedSeatKey)}: click another seat to swap`
                    : 'Click any occupied seat to swap'}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {undoSnapshot && liveViolations.length === 0 && (
              <button
                type="button"
                onClick={handleUndoSwap}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo Swap</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCompactZoom((z) => !z)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-200 hover:border-[#2563EB] transition-colors whitespace-nowrap"
            >
              {compactZoom ? (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Standard Zoom</span>
                </>
              ) : (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Compact Zoom</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Horizontally scrollable canvas wrapper */}
        <div className="overflow-x-auto pb-2">
          <div className="min-w-fit mx-auto">
            {/* Whiteboard / Teacher Desk Banner */}
            <div className="max-w-2xl mx-auto mb-6 py-2.5 px-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] text-center text-xs font-bold tracking-widest text-[#64748B] dark:text-slate-300">
              WHITEBOARD / TEACHER DESK
            </div>

            {!hasPlan ? (
              <div className="py-16 px-6 text-center rounded-2xl border border-dashed border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC]/60 dark:bg-[#0F172A]/40 max-w-2xl mx-auto">
                <LayoutGrid className="w-9 h-9 mx-auto text-[#64748B] dark:text-slate-500 mb-3" />
                <h3 className="text-base font-bold text-[#0F172A] dark:text-slate-100">
                  Ready to build your seating arrangement
                </h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1.5 max-w-md mx-auto leading-relaxed">
                  Click <strong>Prepare Seating Plan</strong> above to compute a constraint-satisfying layout respecting your bench blocks, anchor pins, and Keep Together / Separate rules, or load a past plan from History.
                </p>
              </div>
            ) : (
              <div className={compactZoom ? 'space-y-2.5' : 'space-y-3.5'}>
                {Array.from({ length: activeClass.rows }).map((_, rIdx) => (
                  <div key={rIdx} className="flex items-center justify-center gap-3">
                    <span className="w-8 text-right font-mono text-[11px] font-semibold tabular-nums text-[#64748B] dark:text-slate-500 shrink-0">
                      R{rIdx + 1}
                    </span>

                    <div className={compactZoom ? 'flex items-stretch gap-3' : 'flex items-stretch gap-4'}>
                      {activeClass.bench_blocks.map((seatCount, bIdx) => (
                        <React.Fragment key={bIdx}>
                          <div
                            className={`flex items-stretch rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] ${
                              compactZoom ? 'gap-1.5 p-1.5' : 'gap-2 p-2'
                            }`}
                          >
                            {Array.from({ length: seatCount }).map((__, sIdx) => {
                              const key = makeSeatKey(rIdx, bIdx, sIdx);
                              const isDisabled = activeClass.disabled_seats.includes(key);
                              const studentId = assignments[key];
                              const student = studentId ? studentById.get(studentId) : undefined;
                              const isSelected = selectedSeatKey === key;
                              const groupNum = student
                                ? clusterMap[student.student_id]
                                : undefined;
                              const groupStyle = groupNum ? getClusterBadgeStyle(groupNum) : null;

                              const cardSizeClass = compactZoom
                                ? 'w-[102px] h-[62px] px-2 py-1.5'
                                : 'w-[132px] h-[76px] px-2.5 py-2';

                              if (isDisabled) {
                                return (
                                  <div
                                    key={key}
                                    className={`${cardSizeClass} rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900/50 flex items-center justify-center text-[10px] font-mono text-slate-400 dark:text-slate-600`}
                                  >
                                    Disabled
                                  </div>
                                );
                              }

                              if (!student) {
                                const canDropHere = Boolean(selectedSeatKey);
                                return (
                                  <button
                                    key={key}
                                    type="button"
                                    onClick={() => handleSeatClick(key, false)}
                                    disabled={!canDropHere}
                                    className={`${cardSizeClass} rounded-lg border flex flex-col items-center justify-center text-[11px] font-mono transition-colors ${
                                      canDropHere
                                        ? 'border-blue-300 dark:border-blue-700 bg-blue-50/40 dark:bg-blue-950/30 text-[#2563EB] dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/60 cursor-pointer'
                                        : 'border-[#E2E8F0] dark:border-[#334155] bg-white/60 dark:bg-[#1E293B]/40 text-slate-400 dark:text-slate-500 cursor-default'
                                    }`}
                                  >
                                    <span>{canDropHere ? 'Move Here' : 'Open'}</span>
                                    <span className="text-[9px] opacity-75">
                                      B{bIdx + 1}·S{sIdx + 1}
                                    </span>
                                  </button>
                                );
                              }

                              const staggerDelay = Math.min(seatStaggerCounter++ * 0.015, 0.45);

                              return (
                                <motion.button
                                  key={`${generationEpoch}-${key}-${student.student_id}`}
                                  layout
                                  type="button"
                                  initial={{ opacity: 0, y: 6, scale: 0.96 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  whileHover={{ y: -2 }}
                                  whileTap={{ scale: 0.98 }}
                                  transition={{
                                    layout: { type: 'spring', stiffness: 420, damping: 32 },
                                    opacity: { duration: 0.18, delay: staggerDelay },
                                    y: { duration: 0.18, delay: staggerDelay },
                                  }}
                                  onClick={() => handleSeatClick(key, false)}
                                  className={`${cardSizeClass} rounded-lg text-left flex flex-col justify-between transition-shadow cursor-pointer ${
                                    isSelected
                                      ? 'bg-blue-50/90 dark:bg-blue-950/60 border-2 border-[#2563EB] ring-4 ring-[#2563EB]/20 shadow-md'
                                      : 'bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] shadow-2xs hover:shadow-md hover:border-slate-300 dark:hover:border-slate-500'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1 w-full">
                                    <span className="text-[10px] font-mono text-[#64748B] dark:text-slate-400 tabular-nums">
                                      B{bIdx + 1}·S{sIdx + 1}
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0">
                                      {student.pinned_seat === key && (
                                        <span
                                          title="Anchor Pinned"
                                          className="text-[#D97706] dark:text-amber-400"
                                        >
                                          <MapPin className="w-3 h-3" />
                                        </span>
                                      )}
                                      {groupStyle && (
                                        <span
                                          className={`px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold border ${groupStyle.badgeClass}`}
                                        >
                                          {groupStyle.label}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div
                                    className={`font-bold text-[#0F172A] dark:text-[#F8FAFC] leading-tight line-clamp-2 ${
                                      compactZoom ? 'text-[11px]' : 'text-xs'
                                    }`}
                                  >
                                    {student.student_name}
                                  </div>
                                </motion.button>
                              );
                            })}
                          </div>

                          {bIdx < activeClass.bench_blocks.length - 1 && (
                            <div
                              aria-hidden="true"
                              className="w-3.5 border-x border-dashed border-slate-300/80 dark:border-slate-700/80 flex items-center justify-center"
                            >
                              <span className="text-[9px] font-mono uppercase tracking-widest text-slate-400 dark:text-slate-600 -rotate-90 whitespace-nowrap">
                                Aisle
                              </span>
                            </div>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Off-screen 1600px Daylight Export Wrapper for html-to-image + Print-only Sheet */}
      {hasPlan && (
        <>
          <div
            aria-hidden="true"
            className="fixed -left-[9999px] top-0 pointer-events-none print:hidden no-print"
          >
            <ExportFloorplanSheet
              ref={exportRef}
              classItem={activeClass}
              students={students}
              assignments={assignments}
              clusterMap={clusterMap}
              planLabel={loadedPlanLabel}
            />
          </div>

          <div className="hidden print:block print-only-sheet">
            <ExportFloorplanSheet
              classItem={activeClass}
              students={students}
              assignments={assignments}
              clusterMap={clusterMap}
              planLabel={loadedPlanLabel}
              printMode
            />
          </div>
        </>
      )}

      {/* Print & A4 Landscape PDF Modal */}
      <AnimatePresence>
        {printModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 print:hidden no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPrintModalOpen(false)}
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32, duration: 0.22 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="print-pdf-modal-title"
              className="relative z-10 w-full max-w-md bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl shadow-xl p-6"
            >
              <div className="flex items-center justify-between mb-3">
                <h3
                  id="print-pdf-modal-title"
                  className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]"
                >
                  Print or Save A4 PDF
                </h3>
                <button
                  type="button"
                  onClick={() => setPrintModalOpen(false)}
                  aria-label="Close print and PDF modal"
                  className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Print Summary */}
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] space-y-2 text-xs mb-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B] dark:text-slate-400">Class Name</span>
                  <span className="font-semibold text-[#0F172A] dark:text-slate-100 truncate max-w-[220px]">
                    {activeClass.class_name}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B] dark:text-slate-400">Plan Label</span>
                  <span className="font-semibold text-[#0F172A] dark:text-slate-100 truncate max-w-[220px]">
                    {loadedPlanLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B] dark:text-slate-400">Student Count</span>
                  <span className="font-mono font-semibold tabular-nums text-[#0F172A] dark:text-slate-100">
                    {students.length} students
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B] dark:text-slate-400">Page Format</span>
                  <span className="font-mono font-semibold text-[#0F172A] dark:text-slate-100">
                    A4 Landscape (Daylight)
                  </span>
                </div>
              </div>

              {pdfSuccess && (
                <div className="mb-4 flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-[#059669] dark:text-emerald-300 font-medium">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>A4 PDF downloaded cleanly.</span>
                </div>
              )}

              {pdfError && (
                <div className="mb-4 flex items-start gap-2 p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-[#DC2626] dark:text-red-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{pdfError}</span>
                </div>
              )}

              <div className="space-y-2.5">
                <motion.button
                  type="button"
                  disabled={exportingPdf}
                  whileHover={exportingPdf ? undefined : { y: -1 }}
                  whileTap={exportingPdf ? undefined : { scale: 0.98 }}
                  onClick={handleDownloadPdf}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-blue-700 disabled:opacity-65 text-white text-xs font-semibold shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {exportingPdf ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Generating A4 PDF...</span>
                    </>
                  ) : (
                    <>
                      <FileDown className="w-4 h-4" />
                      <span>Download A4 PDF</span>
                    </>
                  )}
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleSystemPrint}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#2563EB] text-[#0F172A] dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Open System Print Dialog</span>
                </motion.button>
              </div>

              {isInIframe && (
                <div className="mt-4 flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-[#D97706] dark:text-amber-300 leading-relaxed">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Embedded preview windows restrict native OS print popups. Use{' '}
                    <strong>Download A4 PDF</strong> above, or open the deployed app in a dedicated browser tab to print directly.
                  </span>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Save Plan Modal */}
      <AnimatePresence>
        {saveModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 print:hidden no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSaveModalOpen(false)}
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32, duration: 0.22 }}
              role="dialog"
              aria-modal="true"
              className="relative z-10 w-full max-w-sm bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl shadow-xl p-6"
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  Save Seating Plan
                </h3>
                <button
                  type="button"
                  onClick={() => setSaveModalOpen(false)}
                  aria-label="Close save modal"
                  className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-[#64748B] dark:text-slate-400 mb-4">
                Save this arrangement to your Google Sheet history so Fairness Memory can rotate seatmates next time.
              </p>

              <form onSubmit={handleSavePlanSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#0F172A] dark:text-slate-200 mb-1.5">
                    Plan Label
                  </label>
                  <input
                    type="text"
                    autoFocus
                    required
                    placeholder="e.g. Week of Dec 18"
                    value={planLabelInput}
                    onChange={(e) => setPlanLabelInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:border-[#2563EB]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSaveModalOpen(false)}
                    className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <motion.button
                    type="submit"
                    disabled={savingPlan || !planLabelInput.trim()}
                    whileTap={{ scale: 0.98 }}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-50 text-white flex items-center gap-1.5"
                  >
                    {savingPlan && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save to Sheet</span>
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* History Slide-Over Drawer */}
      <AnimatePresence>
        {historyOpen && (
          <div className="fixed inset-0 z-50 flex justify-end print:hidden no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setHistoryOpen(false)}
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 34, duration: 0.22 }}
              className="relative z-10 w-full max-w-md bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border-l border-[#E2E8F0] dark:border-[#334155] shadow-2xl flex flex-col h-full"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] dark:border-[#334155]">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    Seating Plan History
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    {activeClass.class_name} · {sortedHistory.length} saved plan(s)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  aria-label="Close history drawer"
                  className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {sortedHistory.length === 0 ? (
                  <div className="py-12 px-4 text-center rounded-xl border border-dashed border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A]">
                    <Clock className="w-8 h-8 mx-auto text-[#64748B] dark:text-slate-500 mb-2" />
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-slate-200">
                      No saved history yet
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                      Generate a seating plan and click Save Plan to Sheet to record it here.
                    </p>
                  </div>
                ) : (
                  sortedHistory.map((plan) => {
                    const assignedCount = Object.values(plan.assignments || {}).filter(Boolean).length;
                    const createdLabel = plan.created_at
                      ? new Date(plan.created_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : 'Saved';

                    return (
                      <div
                        key={plan.plan_id}
                        className="p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                            {plan.label}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-400 mt-1 tabular-nums">
                            <Calendar className="w-3.5 h-3.5" />
                            <span>{createdLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{assignedCount} seated</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLoadHistoryPlan(plan)}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white transition-colors"
                          >
                            Load
                          </button>
                          <button
                            type="button"
                            disabled={deletingPlanId === plan.plan_id}
                            onClick={() => handleDeleteHistoryPlan(plan.plan_id)}
                            aria-label={`Delete ${plan.label}`}
                            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#DC2626] dark:text-slate-400 dark:hover:text-red-400 hover:bg-white dark:hover:bg-slate-800 transition-colors"
                          >
                            {deletingPlanId === plan.plan_id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
