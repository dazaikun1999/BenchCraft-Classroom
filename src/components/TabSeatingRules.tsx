import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Link2,
  Loader2,
  Plus,
  Search,
  Split,
  Trash2,
  X,
} from 'lucide-react';
import { prevalidateSeating } from '../engine/seatingSolver';
import { ClassItem, ConstraintItem, RuleType, StudentItem } from '../types';

interface TabSeatingRulesProps {
  activeClass: ClassItem;
  students: StudentItem[];
  constraints: ConstraintItem[];
  onSaveConstraint: (payload: {
    class_id: string;
    rule_type: RuleType;
    student_ids: string[];
  }) => Promise<void>;
  onDeleteConstraint: (constraintId: string) => Promise<void>;
}

export const TabSeatingRules: React.FC<TabSeatingRulesProps> = ({
  activeClass,
  students,
  constraints,
  onSaveConstraint,
  onDeleteConstraint,
}) => {
  const [ruleType, setRuleType] = useState<RuleType>('TOGETHER');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [savingRule, setSavingRule] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const studentById = useMemo(
    () => new Map(students.map((s) => [s.student_id, s])),
    [students]
  );

  const sortedStudents = useMemo(
    () => [...students].sort((a, b) => a.student_name.localeCompare(b.student_name)),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return sortedStudents;
    return sortedStudents.filter((s) => s.student_name.toLowerCase().includes(q));
  }, [sortedStudents, studentSearch]);

  // Run live prevalidation on currently saved rules + room/pins to surface warnings if room edits invalidated an existing rule
  const existingIssues = useMemo(
    () => prevalidateSeating(activeClass, students, constraints, { checkCapacity: false }),
    [activeClass, students, constraints]
  );

  const brokenConstraintIds = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const iss of existingIssues) {
      for (const cid of iss.constraintIds) {
        if (!map.has(cid)) map.set(cid, []);
        map.get(cid)!.push(iss.message);
      }
    }
    return map;
  }, [existingIssues]);

  const togetherRules = useMemo(
    () => constraints.filter((c) => c.rule_type === 'TOGETHER'),
    [constraints]
  );
  const separateRules = useMemo(
    () => constraints.filter((c) => c.rule_type === 'SEPARATE'),
    [constraints]
  );

  const toggleStudentSelection = (id: string) => {
    setValidationError(null);
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (selectedStudentIds.length < 2) {
      setValidationError('Select at least 2 students to create a seating rule.');
      return;
    }

    // Check if an identical rule already exists
    const sortedCandidate = [...selectedStudentIds].sort().join('|');
    const duplicate = constraints.find(
      (c) =>
        c.rule_type === ruleType &&
        [...c.student_ids].sort().join('|') === sortedCandidate
    );
    if (duplicate) {
      setValidationError('An identical rule for these students already exists.');
      return;
    }

    // Foolproof Prevalidation Engine before saving
    const candidateRule: ConstraintItem = {
      constraint_id: '__candidate__',
      class_id: activeClass.class_id,
      rule_type: ruleType,
      student_ids: selectedStudentIds,
      created_at: new Date().toISOString(),
    };

    const issues = prevalidateSeating(
      activeClass,
      students,
      [...constraints, candidateRule],
      { checkCapacity: false }
    );

    if (issues.length > 0) {
      // Prioritize issues caused by the candidate rule, or surface the blocking issue
      const candidateIssue =
        issues.find((i) => i.constraintIds.includes('__candidate__')) || issues[0];
      setValidationError(candidateIssue.message);
      return;
    }

    setSavingRule(true);
    try {
      await onSaveConstraint({
        class_id: activeClass.class_id,
        rule_type: ruleType,
        student_ids: selectedStudentIds,
      });
      setSelectedStudentIds([]);
      setStudentSearch('');
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Failed to save rule.');
    } finally {
      setSavingRule(false);
    }
  };

  const handleDeleteRule = async (constraintId: string) => {
    if (deletingId) return;
    setDeletingId(constraintId);
    try {
      await onDeleteConstraint(constraintId);
    } finally {
      setDeletingId(null);
    }
  };

  const renderRuleList = (rules: ConstraintItem[], type: RuleType) => {
    const isTogether = type === 'TOGETHER';
    if (rules.length === 0) {
      return (
        <div className="py-10 px-4 text-center rounded-xl border border-dashed border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC]/60 dark:bg-[#0F172A]/40">
          <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            No {isTogether ? 'Keep Together' : 'Keep Separate'} rules configured yet.
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-2.5">
        {rules.map((rule) => {
          const warnings = brokenConstraintIds.get(rule.constraint_id) || [];
          const hasWarning = warnings.length > 0;

          return (
            <div
              key={rule.constraint_id}
              className={`p-3.5 rounded-xl border transition-colors ${
                hasWarning
                  ? 'border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/25'
                  : 'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {rule.student_ids.map((id) => {
                    const name = studentById.get(id)?.student_name || 'Removed Student';
                    return (
                      <span
                        key={id}
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${
                          isTogether
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-[#059669] dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            : 'bg-red-50 dark:bg-red-950/50 text-[#DC2626] dark:text-red-300 border-red-200 dark:border-red-900'
                        }`}
                      >
                        {name}
                      </span>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={deletingId === rule.constraint_id}
                  onClick={() => handleDeleteRule(rule.constraint_id)}
                  aria-label="Delete rule"
                  className="p-1.5 rounded-lg text-[#64748B] dark:text-slate-400 hover:text-[#DC2626] dark:hover:text-red-400 hover:bg-white dark:hover:bg-slate-800 transition-colors shrink-0"
                >
                  {deletingId === rule.constraint_id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {hasWarning && (
                <div className="mt-2.5 flex items-start gap-2 text-xs text-[#D97706] dark:text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{warnings[0]}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Rule Builder Card */}
      <section className="bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 sm:p-6 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
              Rule Builder
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Select 2 or more students and choose whether they must sit side-by-side on the same bench or never sit orthogonally adjacent.
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155]">
            <button
              type="button"
              onClick={() => {
                setRuleType('TOGETHER');
                setValidationError(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                ruleType === 'TOGETHER'
                  ? 'bg-[#059669] text-white shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Keep Together</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRuleType('SEPARATE');
                setValidationError(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                ruleType === 'SEPARATE'
                  ? 'bg-[#DC2626] text-white shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              <Split className="w-3.5 h-3.5" />
              <span>Keep Separate</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleAddRule} className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                placeholder="Filter students to select..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-100 placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            {selectedStudentIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedStudentIds([]);
                  setValidationError(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear ({selectedStudentIds.length})</span>
              </button>
            )}

            <motion.button
              type="submit"
              disabled={savingRule || selectedStudentIds.length < 2}
              whileHover={selectedStudentIds.length >= 2 ? { y: -1 } : undefined}
              whileTap={selectedStudentIds.length >= 2 ? { scale: 0.98 } : undefined}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg text-white shadow-xs disabled:opacity-50 transition-colors ${
                ruleType === 'TOGETHER'
                  ? 'bg-[#059669] hover:bg-emerald-700'
                  : 'bg-[#DC2626] hover:bg-red-700'
              }`}
            >
              {savingRule ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>Add {ruleType === 'TOGETHER' ? 'Keep Together' : 'Keep Separate'} Rule</span>
            </motion.button>
          </div>

          {validationError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-[#DC2626] dark:text-red-300 leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Student Multi-Select Chips */}
          {students.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] text-xs text-[#64748B] dark:text-slate-400">
              Add students in the Classroom &amp; Roster tab before creating seating rules.
            </div>
          ) : (
            <div className="flex flex-wrap gap-2 max-h-44 overflow-y-auto p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155]">
              {filteredStudents.map((s) => {
                const selected = selectedStudentIds.includes(s.student_id);
                return (
                  <button
                    key={s.student_id}
                    type="button"
                    onClick={() => toggleStudentSelection(s.student_id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                      selected
                        ? ruleType === 'TOGETHER'
                          ? 'bg-[#059669] text-white border-[#059669]'
                          : 'bg-[#DC2626] text-white border-[#DC2626]'
                        : 'bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-200 border-[#E2E8F0] dark:border-[#334155] hover:border-slate-400 dark:hover:border-slate-500'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3" />}
                    <span>{s.student_name}</span>
                  </button>
                );
              })}
              {filteredStudents.length === 0 && (
                <span className="text-xs text-[#64748B] dark:text-slate-400">
                  No students match &ldquo;{studentSearch}&rdquo;.
                </span>
              )}
            </div>
          )}
        </form>
      </section>

      {/* Side-by-Side Keep Together & Keep Separate Panels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        <section className="bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 sm:p-6 shadow-lg">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-[#059669] dark:text-emerald-400">
                <Link2 className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Keep Together
              </h3>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#64748B] dark:text-slate-400">
              {togetherRules.length} rule(s)
            </span>
          </div>
          {renderRuleList(togetherRules, 'TOGETHER')}
        </section>

        <section className="bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 sm:p-6 shadow-lg">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 flex items-center justify-center text-[#DC2626] dark:text-red-400">
                <Split className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Keep Separate
              </h3>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#64748B] dark:text-slate-400">
              {separateRules.length} rule(s)
            </span>
          </div>
          {renderRuleList(separateRules, 'SEPARATE')}
        </section>
      </div>
    </div>
  );
};
