import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { LayoutGrid, Loader2, ShieldAlert, SlidersHorizontal, Users } from 'lucide-react';
import { AcademicDoodleBackground } from './components/AcademicDoodleBackground';
import { ConnectionGate } from './components/ConnectionGate';
import { ConnectionSettingsModal } from './components/ConnectionSettingsModal';
import { EmptyClassOnboarding } from './components/EmptyClassOnboarding';
import { HeaderBar } from './components/HeaderBar';
import { NewClassModal } from './components/NewClassModal';
import { TabClassroomRoster } from './components/TabClassroomRoster';
import { TabSeatingRules } from './components/TabSeatingRules';
import { TabSeatingStudio } from './components/TabSeatingStudio';
import {
  benchcraftApi,
  clearStoredCredentials,
  getStoredCredentials,
  getStoredTheme,
  saveStoredCredentials,
  saveStoredTheme,
} from './services/api';
import {
  ApiCredentials,
  BootstrapData,
  ClassItem,
  ConstraintItem,
  RuleType,
  SeatingPlanItem,
  StudentItem,
  SyncStatus,
  WorkspaceTab,
} from './types';

const TABS: Array<{ id: WorkspaceTab; label: string; icon: typeof Users }> = [
  { id: 'classroom', label: 'Classroom & Roster', icon: Users },
  { id: 'rules', label: 'Seating Rules', icon: SlidersHorizontal },
  { id: 'studio', label: 'Seating Plan Studio', icon: LayoutGrid },
];

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getStoredTheme());
  const [credentials, setCredentials] = useState<ApiCredentials | null>(() =>
    getStoredCredentials()
  );
  const [bootstrapping, setBootstrapping] = useState<boolean>(() => Boolean(getStoredCredentials()));
  const [bootError, setBootError] = useState<string | null>(null);

  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [constraints, setConstraints] = useState<ConstraintItem[]>([]);
  const [history, setHistory] = useState<SeatingPlanItem[]>([]);

  const [activeClassId, setActiveClassId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('classroom');
  const [draftAssignmentsByClass, setDraftAssignmentsByClass] = useState<
    Record<string, Record<string, string>>
  >({});

  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newClassModalOpen, setNewClassModalOpen] = useState(false);

  const lastFailedActionRef = useRef<(() => Promise<void>) | null>(null);

  // Apply Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveStoredTheme(theme);
  }, [theme]);

  const toggleTheme = useCallback(
    (e?: React.MouseEvent<HTMLButtonElement>) => {
      const nextTheme: 'light' | 'dark' = theme === 'dark' ? 'light' : 'dark';
      const root = document.documentElement;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const docWithVT = document as Document & {
        startViewTransition?: (callback: () => void) => {
          ready: Promise<void>;
          finished: Promise<void>;
        };
      };

      if (!docWithVT.startViewTransition || reducedMotion || !e?.currentTarget) {
        root.classList.add('theme-fallback-transition');
        setTheme(nextTheme);
        window.setTimeout(() => {
          root.classList.remove('theme-fallback-transition');
        }, 520);
        return;
      }

      const rect = e.currentTarget.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      root.classList.add('theme-transitioning');

      const transition = docWithVT.startViewTransition(() => {
        flushSync(() => {
          setTheme(nextTheme);
        });
        root.classList.toggle('dark', nextTheme === 'dark');
        saveStoredTheme(nextTheme);
      });

      transition.ready
        .then(() => {
          root.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 520,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            }
          );
        })
        .catch(() => {});

      transition.finished
        .catch(() => {})
        .finally(() => {
          root.classList.remove('theme-transitioning');
        });
    },
    [theme]
  );

  const applyBootstrapData = useCallback((data: BootstrapData) => {
    setClasses(data.classes);
    setStudents(data.students);
    setConstraints(data.constraints);
    setHistory(data.history);
    setActiveClassId((prev) => {
      if (prev && data.classes.some((c) => c.class_id === prev)) return prev;
      return data.classes[0]?.class_id || null;
    });
  }, []);

  const loadWorkspace = useCallback(
    async (creds: ApiCredentials) => {
      setBootstrapping(true);
      setBootError(null);
      try {
        await benchcraftApi.ping(creds.url, creds.token);
        const data = await benchcraftApi.bootstrap(creds.url, creds.token);
        applyBootstrapData(data);
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        setBootError(err instanceof Error ? err.message : 'Failed to load workspace.');
      } finally {
        setBootstrapping(false);
      }
    },
    [applyBootstrapData]
  );

  // Initial launch bootstrap if credentials exist
  useEffect(() => {
    if (credentials) {
      void loadWorkspace(credentials);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGateConnect = async (nextCreds: ApiCredentials) => {
    await benchcraftApi.ping(nextCreds.url, nextCreds.token);
    const data = await benchcraftApi.bootstrap(nextCreds.url, nextCreds.token);
    saveStoredCredentials(nextCreds);
    setCredentials(nextCreds);
    setBootError(null);
    applyBootstrapData(data);
    setSyncStatus('synced');
    setSyncError(null);
  };

  const handleUpdateCredentials = async (nextCreds: ApiCredentials) => {
    await benchcraftApi.ping(nextCreds.url, nextCreds.token);
    const data = await benchcraftApi.bootstrap(nextCreds.url, nextCreds.token);
    saveStoredCredentials(nextCreds);
    setCredentials(nextCreds);
    applyBootstrapData(data);
    setSyncStatus('synced');
    setSyncError(null);
  };

  const handleDisconnect = () => {
    clearStoredCredentials();
    setCredentials(null);
    setClasses([]);
    setStudents([]);
    setConstraints([]);
    setHistory([]);
    setActiveClassId(null);
    setDraftAssignmentsByClass({});
    setBootError(null);
    lastFailedActionRef.current = null;
  };

  const runSyncedAction = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    setSyncStatus('saving');
    setSyncError(null);
    const wrapped = async () => {
      await fn();
    };
    try {
      const result = await fn();
      setSyncStatus('synced');
      lastFailedActionRef.current = null;
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sync error occurred.';
      setSyncStatus('error');
      setSyncError(msg);
      lastFailedActionRef.current = wrapped;
      throw err;
    }
  }, []);

  const handleRetrySync = () => {
    if (lastFailedActionRef.current) {
      void runSyncedAction(lastFailedActionRef.current).catch(() => {});
    } else if (credentials) {
      void loadWorkspace(credentials);
    }
  };

  // Class CRUD handlers
  const handleCreateClass = async (
    name: string,
    rows = 4,
    benchBlocks: number[] = [2, 2, 2]
  ) => {
    if (!credentials) return;
    const saved = await runSyncedAction(() =>
      benchcraftApi.saveClass(credentials.url, credentials.token, {
        class_name: name,
        rows,
        bench_blocks: benchBlocks,
        disabled_seats: [],
      })
    );
    setClasses((prev) => [...prev, saved]);
    setActiveClassId(saved.class_id);
  };

  const handleRenameClass = async (classId: string, newName: string) => {
    if (!credentials) return;
    const existing = classes.find((c) => c.class_id === classId);
    if (!existing) return;
    const saved = await runSyncedAction(() =>
      benchcraftApi.saveClass(credentials.url, credentials.token, {
        class_id: existing.class_id,
        class_name: newName,
        rows: existing.rows,
        bench_blocks: existing.bench_blocks,
        disabled_seats: existing.disabled_seats,
      })
    );
    setClasses((prev) => prev.map((c) => (c.class_id === classId ? saved : c)));
  };

  const handleDeleteClass = async (classId: string) => {
    if (!credentials) return;
    await runSyncedAction(() =>
      benchcraftApi.deleteClass(credentials.url, credentials.token, classId)
    );
    setClasses((prev) => {
      const next = prev.filter((c) => c.class_id !== classId);
      if (activeClassId === classId) {
        setActiveClassId(next[0]?.class_id || null);
      }
      return next;
    });
    setStudents((prev) => prev.filter((s) => s.class_id !== classId));
    setConstraints((prev) => prev.filter((c) => c.class_id !== classId));
    setHistory((prev) => prev.filter((h) => h.class_id !== classId));
    setDraftAssignmentsByClass((prev) => {
      const next = { ...prev };
      delete next[classId];
      return next;
    });
  };

  const handleSaveClassLayout = async (payload: {
    class_id: string;
    class_name: string;
    rows: number;
    bench_blocks: number[];
    disabled_seats: string[];
  }) => {
    if (!credentials) return;
    const saved = await runSyncedAction(() =>
      benchcraftApi.saveClass(credentials.url, credentials.token, payload)
    );
    setClasses((prev) => prev.map((c) => (c.class_id === saved.class_id ? saved : c)));
  };

  // Student CRUD handlers
  const handleUpsertStudents = async (
    items: Array<{ student_id?: string; student_name: string; pinned_seat?: string }>
  ) => {
    if (!credentials || !activeClassId) return;
    const upserted = await runSyncedAction(() =>
      benchcraftApi.upsertStudents(credentials.url, credentials.token, {
        class_id: activeClassId,
        students: items,
      })
    );
    setStudents((prev) => {
      const map = new Map(prev.map((s) => [s.student_id, s]));
      for (const s of upserted) {
        map.set(s.student_id, s);
      }
      return Array.from(map.values());
    });
  };

  const handleDeleteStudents = async (studentIds: string[]) => {
    if (!credentials || !activeClassId || studentIds.length === 0) return;
    const deletedSet = new Set(studentIds);

    await runSyncedAction(async () => {
      await benchcraftApi.deleteStudent(
        credentials.url,
        credentials.token,
        studentIds.length === 1 ? { student_id: studentIds[0] } : { student_ids: studentIds }
      );

      // Automatic backend & local constraint cleanup for constraints referencing deleted students
      const affected = constraints.filter(
        (c) =>
          c.class_id === activeClassId &&
          c.student_ids.some((id) => deletedSet.has(id))
      );

      const updatedMap = new Map<string, ConstraintItem | null>();
      for (const c of affected) {
        const remainingIds = c.student_ids.filter((id) => !deletedSet.has(id));
        if (remainingIds.length < 2) {
          await benchcraftApi.deleteConstraint(
            credentials.url,
            credentials.token,
            c.constraint_id
          );
          updatedMap.set(c.constraint_id, null);
        } else {
          const saved = await benchcraftApi.saveConstraint(credentials.url, credentials.token, {
            constraint_id: c.constraint_id,
            class_id: c.class_id,
            rule_type: c.rule_type,
            student_ids: remainingIds,
          });
          updatedMap.set(c.constraint_id, saved);
        }
      }

      setConstraints((prev) =>
        prev
          .map((c) => (updatedMap.has(c.constraint_id) ? updatedMap.get(c.constraint_id)! : c))
          .filter((c): c is ConstraintItem => c !== null)
      );
    });

    setStudents((prev) => prev.filter((s) => !deletedSet.has(s.student_id)));
    setDraftAssignmentsByClass((prev) => {
      const curr = prev[activeClassId];
      if (!curr) return prev;
      const cleaned: Record<string, string> = {};
      for (const [seatKey, sid] of Object.entries(curr)) {
        if (!deletedSet.has(sid)) cleaned[seatKey] = sid;
      }
      return { ...prev, [activeClassId]: cleaned };
    });
  };

  // Constraint CRUD handlers
  const handleSaveConstraint = async (payload: {
    class_id: string;
    rule_type: RuleType;
    student_ids: string[];
  }) => {
    if (!credentials) return;
    const saved = await runSyncedAction(() =>
      benchcraftApi.saveConstraint(credentials.url, credentials.token, payload)
    );
    setConstraints((prev) => [...prev, saved]);
  };

  const handleDeleteConstraint = async (constraintId: string) => {
    if (!credentials) return;
    await runSyncedAction(() =>
      benchcraftApi.deleteConstraint(credentials.url, credentials.token, constraintId)
    );
    setConstraints((prev) => prev.filter((c) => c.constraint_id !== constraintId));
  };

  // Seating Plan History handlers
  const handleSaveSeatingPlan = async (payload: {
    class_id: string;
    label: string;
    assignments: Record<string, string>;
  }) => {
    if (!credentials) return;
    const saved = await runSyncedAction(() =>
      benchcraftApi.saveSeatingPlan(credentials.url, credentials.token, payload)
    );
    setHistory((prev) => [saved, ...prev]);
  };

  const handleDeleteSeatingPlan = async (planId: string) => {
    if (!credentials) return;
    await runSyncedAction(() =>
      benchcraftApi.deleteSeatingPlan(credentials.url, credentials.token, planId)
    );
    setHistory((prev) => prev.filter((p) => p.plan_id !== planId));
  };

  // Active class scoped slices
  const activeClass = useMemo(
    () => classes.find((c) => c.class_id === activeClassId) || null,
    [classes, activeClassId]
  );

  const classStudents = useMemo(
    () => (activeClassId ? students.filter((s) => s.class_id === activeClassId) : []),
    [students, activeClassId]
  );

  const classConstraints = useMemo(
    () => (activeClassId ? constraints.filter((c) => c.class_id === activeClassId) : []),
    [constraints, activeClassId]
  );

  const classHistory = useMemo(
    () => (activeClassId ? history.filter((h) => h.class_id === activeClassId) : []),
    [history, activeClassId]
  );

  const activeAssignments = useMemo(
    () => (activeClassId ? draftAssignmentsByClass[activeClassId] || {} : {}),
    [draftAssignmentsByClass, activeClassId]
  );

  const handleAssignmentsChange = useCallback(
    (next: Record<string, string>) => {
      if (!activeClassId) return;
      setDraftAssignmentsByClass((prev) => ({
        ...prev,
        [activeClassId]: next,
      }));
    },
    [activeClassId]
  );

  // Render Connection Gate if not authenticated
  if (!credentials) {
    return (
      <MotionConfig reducedMotion="user">
        <ConnectionGate
          onConnect={handleGateConnect}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </MotionConfig>
    );
  }

  // Initial bootstrap loading / error state
  if (bootstrapping) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] px-4">
          <Loader2 className="w-8 h-8 animate-spin text-[#2563EB] mb-3" />
          <p className="text-sm font-semibold">Loading your Classroom Sheet...</p>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
            Verifying connection and syncing classes
          </p>
        </div>
      </MotionConfig>
    );
  }

  if (bootError) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="relative min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] px-4">
          <AcademicDoodleBackground />
          <div className="relative z-10 max-w-md w-full bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-6 shadow-md">
            <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-center justify-center text-[#DC2626] dark:text-red-400 mb-4">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <h1 className="text-lg font-bold mb-1">Unable to connect to Classroom Sheet</h1>
            <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed mb-5">
              {bootError}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void loadWorkspace(credentials)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white"
              >
                Retry Connection
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#334155] hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Edit Credentials
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                className="px-4 py-2 text-xs font-medium text-[#DC2626] dark:text-red-400 hover:underline"
              >
                Disconnect
              </button>
            </div>
          </div>

          <ConnectionSettingsModal
            isOpen={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            credentials={credentials}
            onUpdateCredentials={handleUpdateCredentials}
          />
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC]">
        <AcademicDoodleBackground />

        <HeaderBar
          classes={classes}
          activeClassId={activeClassId}
          onSelectClass={(id) => setActiveClassId(id)}
          onOpenNewClassModal={() => setNewClassModalOpen(true)}
          onRenameClass={handleRenameClass}
          onDeleteClass={handleDeleteClass}
          syncStatus={syncStatus}
          syncError={syncError}
          onRetrySync={handleRetrySync}
          onOpenSettings={() => setSettingsOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
          onDisconnect={handleDisconnect}
        />

        <main className="relative z-10 flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 pt-8 pb-12 min-h-[calc(100vh-4rem)] print:p-0 print:min-h-0 print:max-w-none">
          {!activeClass ? (
            <EmptyClassOnboarding onCreateClass={handleCreateClass} />
          ) : (
            <div className="space-y-6 print:space-y-0">
              {/* 3-Tab Workspace Navigation with layoutId gliding pill */}
              <div className="flex flex-wrap items-center justify-between gap-4 print:hidden no-print">
                <nav
                  aria-label="Workspace tabs"
                  className="inline-flex items-center p-1.5 rounded-xl bg-white/95 dark:bg-slate-800/95 backdrop-blur-[2px] border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-x-auto max-w-full"
                >
                  {TABS.map((tab) => {
                    const isActive = activeTab === tab.id;
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`relative flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isActive
                            ? 'text-white'
                            : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="activeTabPill"
                            transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                            className="absolute inset-0 rounded-lg bg-[#2563EB] shadow-xs"
                          />
                        )}
                        <Icon className="w-4 h-4 relative z-10" />
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </nav>

                <div className="hidden sm:flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                  <span className="font-semibold text-[#0F172A] dark:text-slate-200">
                    {activeClass.class_name}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{classStudents.length} students</span>
                  <span aria-hidden="true">·</span>
                  <span>{classConstraints.length} rules</span>
                </div>
              </div>

              {/* Active Tab Panel */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${activeClass.class_id}-${activeTab}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                >
                  {activeTab === 'classroom' && (
                    <TabClassroomRoster
                      activeClass={activeClass}
                      students={classStudents}
                      constraints={classConstraints}
                      onSaveClassLayout={handleSaveClassLayout}
                      onUpsertStudents={handleUpsertStudents}
                      onDeleteStudents={handleDeleteStudents}
                    />
                  )}

                  {activeTab === 'rules' && (
                    <TabSeatingRules
                      activeClass={activeClass}
                      students={classStudents}
                      constraints={classConstraints}
                      onSaveConstraint={handleSaveConstraint}
                      onDeleteConstraint={handleDeleteConstraint}
                    />
                  )}

                  {activeTab === 'studio' && (
                    <TabSeatingStudio
                      activeClass={activeClass}
                      students={classStudents}
                      constraints={classConstraints}
                      history={classHistory}
                      assignments={activeAssignments}
                      onAssignmentsChange={handleAssignmentsChange}
                      onSavePlan={handleSaveSeatingPlan}
                      onDeletePlan={handleDeleteSeatingPlan}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          )}
        </main>

        <ConnectionSettingsModal
          isOpen={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          credentials={credentials}
          onUpdateCredentials={handleUpdateCredentials}
        />

        <NewClassModal
          isOpen={newClassModalOpen}
          onClose={() => setNewClassModalOpen(false)}
          onCreateClass={handleCreateClass}
        />
      </div>
    </MotionConfig>
  );
}
