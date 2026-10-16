"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { uid } from "@/lib/utils";
import { todayKey } from "@/domain/dates";
import { ensureAzkarSeeded } from "@/domain/azkar";
import { ensureKahfSeeded } from "@/domain/kahf";
import { clampDurationSec, elapsedActiveSecOf, shouldKeepPartial } from "@/domain/timers";
import { withStoppedPosition } from "@/domain/learning/progress";
import { ensureZikrSeeded, resetZikr, selectZikr, tapZikr } from "@/domain/zikr";
import { nextModeAfter } from "@/domain/timers";
import { defaultAppState } from "@/domain/types";
import type {
  AppState,
  FocusSession,
  FocusTimer,
  Habit,
  HabitCompletion,
  LearningProject,
  LearningResource,
  LearningTask,
  LearningUnit,
  Task,
  TaskNote,
  TimerMode,
  UserPreferences,
} from "@/domain/types";
import type {
  HabitInput,
  LearningProjectInput,
  LearningResourceInput,
  LearningUnitInput,
  TaskInput,
} from "@/domain/schemas";
import {
  clearAppState,
  importAppState,
  loadAppState,
  saveAppState,
} from "./storage";

interface AppStore extends AppState {
  ready: boolean;
  saveError: boolean;
  // tasks
  addTask: (input: TaskInput) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  toggleTaskComplete: (id: string) => void;
  deleteTask: (id: string) => void;
  // notes
  addNote: (taskId: string, content: string, scope?: { projectId?: string; resourceId?: string; unitId?: string; page?: number; atSec?: number }) => TaskNote;
  updateNote: (id: string, content: string) => void;
  deleteNote: (id: string) => void;
  // learning
  addLearningProject: (input: LearningProjectInput) => LearningProject;
  updateLearningProject: (id: string, patch: Partial<LearningProject>) => void;
  deleteLearningProject: (id: string) => void;
  addLearningResource: (projectId: string, input: LearningResourceInput) => LearningResource;
  updateLearningResource: (id: string, patch: Partial<LearningResource>) => void;
  deleteLearningResource: (id: string) => void;
  addLearningUnit: (projectId: string, resourceId: string, input: LearningUnitInput) => LearningUnit;
  updateLearningUnit: (id: string, patch: Partial<LearningUnit>) => void;
  deleteLearningUnit: (id: string) => void;
  toggleLearningUnitComplete: (id: string) => void;
  createLearningTask: (opts: { title: string; projectId: string; resourceId: string; unitIds: string[]; plannedMin: number; scheduledDate: string; plannedRange?: string; startSec?: number; endSec?: number; startPage?: number; endPage?: number }) => LearningTask;
  updateLearningTask: (id: string, patch: Partial<LearningTask>) => void;
  deleteLearningTask: (id: string) => void;
  rescheduleLearningTask: (id: string, scheduledDate: string) => void;
  recordLearningProgress: (id: string, progress: { actualRange?: string; completedUnitIds?: string[]; positionPage?: number; positionSec?: number; stoppedSec?: number; stoppedPage?: number }) => void;
  attachLearningToTimer: (timerId: string, ctx: { learningTaskId?: string; projectId?: string; resourceId?: string }) => void;
  updateSessionLearning: (sessionId: string, patch: { rangeAfter?: string; note?: string; unitId?: string; resourceId?: string; projectId?: string; learningTaskId?: string }) => void;
  // habits
  addHabit: (input: HabitInput) => Habit;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  archiveHabit: (id: string) => void;
  deleteHabit: (id: string) => void;
  toggleHabitDate: (habitId: string, localDate: string) => void;
  // timers
  createTimer: (opts?: { taskId?: string; mode?: TimerMode; learningTaskId?: string; projectId?: string; resourceId?: string; durationSec?: number }) => FocusTimer;
  startTimer: (id: string) => void;
  pauseTimer: (id: string) => void;
  resumeTimer: (id: string) => void;
  resetTimer: (id: string) => void;
  skipTimer: (id: string) => void;
  stopTimer: (id: string, opts?: { completeTask?: boolean }) => void;
  removeTimer: (id: string) => void;
  assignTimerTask: (timerId: string, taskId?: string) => void;
  // prefs + data
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  replaceAll: (state: AppState) => boolean;
  resetAll: () => void;
  // zikr counter (tasbih)
  tapZikr: (text: string) => void;
  resetZikrCount: (text: string) => void;
  selectZikr: (text: string) => void;
}

const Ctx = createContext<AppStore | null>(null);

function durationFor(mode: TimerMode, prefs: UserPreferences): number {
  if (mode === "focus") return prefs.focusDurationSec;
  if (mode === "short_break") return prefs.shortBreakSec;
  return prefs.longBreakSec;
}

export function AppProvider({ children }: { children: ReactNode }) {
  // Start with defaults (SSR-safe); hydrate from localStorage on mount.
  const [state, setState] = useState<AppState>(() => defaultAppState());
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const stateRef = useRef(state);

  // Keep the ref in sync without touching it during render.
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // One-time hydration from browser storage (plus one-time seed habits).
  // Intentional client hydration from an external system, not derived state.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const loaded = ensureZikrSeeded(ensureKahfSeeded(ensureAzkarSeeded(loadAppState())));
    stateRef.current = loaded;
    setState(loaded);
    setReady(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Persist on change (skip first render; client-only).
  const first = useRef(true);
  useEffect(() => {
    if (!ready) return;
    if (first.current) {
      first.current = false;
      return;
    }
    const ok = saveAppState(stateRef.current);
    setSaveError(!ok);
  }, [state, ready]);

  // Cross-tab sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === "dailyos.v1" && e.newValue) {
        const next = importAppState(e.newValue);
        if (next) setState(next);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Timer completion engine: runs every second only while a timer is active.
  const hasRunning = state.timers.some((t) => t.status === "running");
  useEffect(() => {
    if (!hasRunning) return;
    const iv = window.setInterval(() => {
      const now = Date.now();
      setState((prev) => {
        const due = prev.timers.filter(
          (t) => t.status === "running" && t.endsAt != null && t.endsAt <= now,
        );
        if (due.length === 0) return prev;
        const seen = new Set(prev.sessions.map((s) => `${s.timerId}:${s.startedAt}`));
        const sessions: FocusSession[] = [...prev.sessions];
        const timers = prev.timers.map((t) => {
          const isDue = due.some((d) => d.id === t.id);
          if (!isDue) return t;
          const elapsed = t.elapsedActiveSec +
            (t.lastResumedAt != null ? Math.floor((now - t.lastResumedAt) / 1000) : 0);
          const startedAt = t.startedAt ?? now;
          const key = `${t.id}:${startedAt}`;
          if (!seen.has(key)) {
            seen.add(key);
            sessions.push({
              id: uid("sess"),
              timerId: t.id,
              taskId: t.taskId,
              mode: t.mode,
              startedAt,
              endedAt: now,
              elapsedSec: Math.max(0, elapsed),
              status: t.mode === "focus" ? "completed" : "completed",
              learningTaskId: t.learningTaskId,
              projectId: t.projectId,
              resourceId: t.resourceId,
            });
          }
          const nextMode = nextModeAfter(t.mode, t.cycleCount, prev.preferences.longBreakInterval);
          const cycleCount = t.mode === "focus" ? t.cycleCount + 1 : t.cycleCount;
          return {
            ...t,
            mode: nextMode,
            status: "completed" as const,
            remainingSec: durationFor(nextMode, prev.preferences),
            configuredDurationSec: durationFor(nextMode, prev.preferences),
            startedAt: undefined,
            endsAt: undefined,
            elapsedActiveSec: 0,
            lastResumedAt: undefined,
            cycleCount,
            updatedAt: now,
          };
        });
        return { ...prev, timers, sessions };
      });
    }, 1000);
    return () => window.clearInterval(iv);
  }, [hasRunning]);

  const patch = useCallback((fn: (s: AppState) => AppState) => setState((p) => fn(p)), []);

  const store: AppStore = useMemo(() => {
    const now = () => Date.now();
    return {
      ...state,
      ready,
      saveError,

      addTask: (input) => {
        const task: Task = {
          id: uid("task"),
          title: input.title,
          description: input.description || undefined,
          status: input.status ?? "todo",
          priority: input.priority ?? "medium",
          dueDate: input.dueDate || undefined,
          dueTime: input.dueTime || undefined,
          category: input.category || undefined,
          tags: input.tags ?? [],
          createdAt: now(),
          updatedAt: now(),
        };
        patch((s) => ({ ...s, tasks: [task, ...s.tasks] }));
        return task;
      },
      updateTask: (id, p) =>
        patch((s) => ({
          ...s,
          tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...p, updatedAt: now() } : t)),
        })),
      toggleTaskComplete: (id) =>
        patch((s) => ({
          ...s,
          tasks: s.tasks.map((t) => {
            if (t.id !== id) return t;
            const completed = t.status !== "completed";
            return {
              ...t,
              status: completed ? ("completed" as const) : ("todo" as const),
              completedAt: completed ? now() : undefined,
              updatedAt: now(),
            };
          }),
        })),
      deleteTask: (id) =>
        // Notes belong to the task and go with it; focus sessions are kept
        // for analytics even after the task is gone.
        patch((s) => ({
          ...s,
          tasks: s.tasks.filter((t) => t.id !== id),
          notes: s.notes.filter((n) => n.taskId !== id),
        })),

      addNote: (taskId, content, scope) => {
        const note: TaskNote = { id: uid("note"), taskId, content, ...scope, createdAt: now(), updatedAt: now() };
        patch((s) => ({ ...s, notes: [note, ...s.notes] }));
        return note;
      },
      updateNote: (id, content) =>
        patch((s) => ({
          ...s,
          notes: s.notes.map((n) => (n.id === id ? { ...n, content, updatedAt: now() } : n)),
        })),
      deleteNote: (id) => patch((s) => ({ ...s, notes: s.notes.filter((n) => n.id !== id) })),

      addHabit: (input) => {
        const habit: Habit = {
          id: uid("habit"),
          name: input.name,
          description: input.description || undefined,
          icon: input.icon || undefined,
          category: input.category || undefined,
          activeDays: [...input.activeDays],
          startDate: input.startDate || todayKey(),
          endDate: input.endDate || undefined,
          requiredForStreak: input.requiredForStreak,
          status: "active",
          createdAt: now(),
          updatedAt: now(),
        };
        patch((s) => ({ ...s, habits: [...s.habits, habit] }));
        return habit;
      },
      updateHabit: (id, p) =>
        patch((s) => ({
          ...s,
          habits: s.habits.map((h) => (h.id === id ? { ...h, ...p, updatedAt: now() } : h)),
        })),
      archiveHabit: (id) =>
        patch((s) => ({
          ...s,
          habits: s.habits.map((h) =>
            h.id === id ? { ...h, status: "archived" as const, updatedAt: now() } : h,
          ),
        })),
      deleteHabit: (id) =>
        patch((s) => ({
          ...s,
          habits: s.habits.filter((h) => h.id !== id),
          completions: s.completions.filter((c) => c.habitId !== id),
        })),
      toggleHabitDate: (habitId, localDate) =>
        patch((s) => {
          const existing = s.completions.find(
            (c) => c.habitId === habitId && c.localDate === localDate,
          );
          if (existing?.status === "completed") {
            return {
              ...s,
              completions: s.completions.filter((c) => c.id !== existing.id),
            };
          }
          const rec: HabitCompletion = {
            id: uid("hc"),
            habitId,
            localDate,
            status: "completed",
            completedAt: now(),
            updatedAt: now(),
          };
          return {
            ...s,
            completions: [
              ...s.completions.filter(
                (c) => !(c.habitId === habitId && c.localDate === localDate),
              ),
              rec,
            ],
          };
        }),

      createTimer: (opts) => {
        const mode = opts?.mode ?? "focus";
        const dur = opts?.durationSec != null
          ? clampDurationSec(opts.durationSec)
          : durationFor(mode, stateRef.current.preferences);
        const timer: FocusTimer = {
          id: uid("timer"),
          taskId: opts?.taskId,
          learningTaskId: opts?.learningTaskId,
          projectId: opts?.projectId,
          resourceId: opts?.resourceId,
          mode,
          configuredDurationSec: dur,
          remainingSec: dur,
          status: "idle",
          elapsedActiveSec: 0,
          cycleCount: 0,
          createdAt: now(),
          updatedAt: now(),
        };
        patch((s) => ({ ...s, timers: [...s.timers, timer] }));
        return timer;
      },
      startTimer: (id) =>
        patch((s) => ({
          ...s,
          timers: s.timers.map((t) => {
            if (t.id !== id || t.status === "running") return t;
            const total = t.status === "paused" ? t.remainingSec : t.configuredDurationSec;
            const tnow = now();
            return {
              ...t,
              status: "running" as const,
              startedAt: t.startedAt ?? tnow,
              endsAt: tnow + total * 1000,
              lastResumedAt: tnow,
              remainingSec: total,
              updatedAt: tnow,
            };
          }),
        })),
      pauseTimer: (id) =>
        patch((s) => ({
          ...s,
          timers: s.timers.map((t) => {
            if (t.id !== id || t.status !== "running") return t;
            const tnow = now();
            const remaining = t.endsAt != null ? Math.max(0, Math.round((t.endsAt - tnow) / 1000)) : t.remainingSec;
            const elapsed = t.elapsedActiveSec +
              (t.lastResumedAt != null ? Math.max(0, Math.floor((tnow - t.lastResumedAt) / 1000)) : 0);
            return { ...t, status: "paused" as const, remainingSec: remaining, elapsedActiveSec: elapsed, lastResumedAt: undefined, endsAt: undefined, updatedAt: tnow };
          }),
        })),
      resumeTimer: (id) =>
        patch((s) => ({
          ...s,
          timers: s.timers.map((t) => {
            if (t.id !== id || t.status !== "paused") return t;
            const tnow = now();
            return { ...t, status: "running" as const, endsAt: tnow + t.remainingSec * 1000, lastResumedAt: tnow, updatedAt: tnow };
          }),
        })),
      resetTimer: (id) =>
        patch((s) => ({
          ...s,
          timers: s.timers.map((t) =>
            t.id === id
              ? { ...t, status: "idle" as const, remainingSec: t.configuredDurationSec, startedAt: undefined, endsAt: undefined, elapsedActiveSec: 0, lastResumedAt: undefined, updatedAt: now() }
              : t,
          ),
        })),
      skipTimer: (id) =>
        patch((s) => {
          const t = s.timers.find((x) => x.id === id);
          if (!t) return s;
          const tnow = now();
          const elapsed = t.elapsedActiveSec +
            (t.status === "running" && t.lastResumedAt != null ? Math.max(0, Math.floor((tnow - t.lastResumedAt) / 1000)) : 0);
          // Record partial focus work (>= 60s) per retention policy.
          const sessions: FocusSession[] = [...s.sessions];
          if (t.mode === "focus" && elapsed >= 60 && t.startedAt != null) {
            sessions.push({ id: uid("sess"), timerId: t.id, taskId: t.taskId, mode: t.mode, startedAt: t.startedAt, endedAt: tnow, elapsedSec: elapsed, status: "partial", learningTaskId: t.learningTaskId, projectId: t.projectId, resourceId: t.resourceId });
          }
          const nextMode = nextModeAfter(t.mode, t.cycleCount, s.preferences.longBreakInterval);
          const cycleCount = t.mode === "focus" ? t.cycleCount + 1 : t.cycleCount;
          const dur = durationFor(nextMode, s.preferences);
          return {
            ...s,
            sessions,
            timers: s.timers.map((x) =>
              x.id === id ? { ...x, mode: nextMode, status: "idle" as const, configuredDurationSec: dur, remainingSec: dur, startedAt: undefined, endsAt: undefined, elapsedActiveSec: 0, lastResumedAt: undefined, cycleCount, updatedAt: tnow } : x,
            ),
          };
        }),
      stopTimer: (id, opts) =>
        // End early and keep the time: records a partial session for real
        // focus work (>= 60s), then parks the timer idle in the same mode.
        // Optionally completes the linked task in the same gesture.
        patch((s) => {
          const t = s.timers.find((x) => x.id === id);
          if (!t || t.status === "idle") return s;
          const tnow = now();
          const elapsed = elapsedActiveSecOf(t, tnow);
          const sessions: FocusSession[] = [...s.sessions];
          if (shouldKeepPartial(t, tnow) && t.startedAt != null) {
            sessions.push({ id: uid("sess"), timerId: t.id, taskId: t.taskId, mode: t.mode, startedAt: t.startedAt, endedAt: tnow, elapsedSec: elapsed, status: "partial" as const, learningTaskId: t.learningTaskId, projectId: t.projectId, resourceId: t.resourceId });
          }
          const tasks = opts?.completeTask && t.taskId
            ? s.tasks.map((x) => (x.id === t.taskId && x.status !== "completed"
                ? { ...x, status: "completed" as const, completedAt: tnow, updatedAt: tnow }
                : x))
            : s.tasks;
          return {
            ...s,
            sessions,
            tasks,
            timers: s.timers.map((x) =>
              x.id === id ? { ...x, status: "idle" as const, remainingSec: x.configuredDurationSec, startedAt: undefined, endsAt: undefined, elapsedActiveSec: 0, lastResumedAt: undefined, updatedAt: tnow } : x,
            ),
          };
        }),
      removeTimer: (id) =>
        patch((s) => {
          const t = s.timers.find((x) => x.id === id);
          // Preserve real work: if removed mid-focus with >= 60s elapsed, log partial.
          if (t && t.mode === "focus" && t.startedAt != null) {
            const tnow = now();
            const elapsed = t.elapsedActiveSec +
              (t.status === "running" && t.lastResumedAt != null ? Math.max(0, Math.floor((tnow - t.lastResumedAt) / 1000)) : 0);
            if (elapsed >= 60) {
              return {
                ...s,
                timers: s.timers.filter((x) => x.id !== id),
                sessions: [...s.sessions, { id: uid("sess"), timerId: t.id, taskId: t.taskId, mode: t.mode, startedAt: t.startedAt, endedAt: tnow, elapsedSec: elapsed, status: "partial" as const, learningTaskId: t.learningTaskId, projectId: t.projectId, resourceId: t.resourceId }],
              };
            }
          }
          return { ...s, timers: s.timers.filter((x) => x.id !== id) };
        }),
      assignTimerTask: (timerId, taskId) =>
        patch((s) => ({
          ...s,
          timers: s.timers.map((x) => (x.id === timerId ? { ...x, taskId, updatedAt: now() } : x)),
        })),
      attachLearningToTimer: (timerId, ctx) =>
        patch((s) => ({
          ...s,
          timers: s.timers.map((x) => (x.id === timerId ? { ...x, ...ctx, updatedAt: now() } : x)),
        })),
      updateSessionLearning: (sessionId, p) =>
        patch((s) => ({
          ...s,
          sessions: s.sessions.map((x) => (x.id === sessionId ? { ...x, ...p } : x)),
        })),

      addLearningProject: (input) => {
        const project: LearningProject = {
          id: uid("lproj"),
          title: input.title,
          description: input.description || undefined,
          category: input.category || undefined,
          status: input.status ?? "active",
          studyDays: [...input.studyDays],
          dailyBudgetMin: input.dailyBudgetMin,
          targetDate: input.targetDate || undefined,
          strategy: input.strategy ?? "focus_one",
          createdAt: now(),
          updatedAt: now(),
        };
        patch((s) => ({ ...s, learningProjects: [project, ...s.learningProjects] }));
        return project;
      },
      updateLearningProject: (id, p) =>
        patch((s) => ({
          ...s,
          learningProjects: s.learningProjects.map((x) => (x.id === id ? { ...x, ...p, updatedAt: now() } : x)),
        })),
      deleteLearningProject: (id) =>
        // Keep focus sessions for analytics; remove generated tasks + notes with it.
        patch((s) => {
          const ltIds = new Set(s.learningTasks.filter((t) => t.projectId === id).map((t) => t.id));
          const taskIds = new Set(s.learningTasks.filter((t) => t.projectId === id).map((t) => t.taskId));
          return {
            ...s,
            learningProjects: s.learningProjects.filter((x) => x.id !== id),
            learningResources: s.learningResources.filter((x) => x.projectId !== id),
            learningUnits: s.learningUnits.filter((x) => x.projectId !== id),
            learningTasks: s.learningTasks.filter((x) => x.projectId !== id),
            tasks: s.tasks.filter((t) => !taskIds.has(t.id)),
            notes: s.notes.filter((n) => !taskIds.has(n.taskId)),
            timers: s.timers.map((t) =>
              t.projectId === id || (t.learningTaskId && ltIds.has(t.learningTaskId))
                ? { ...t, learningTaskId: undefined, projectId: undefined, resourceId: undefined }
                : t,
            ),
          };
        }),

      addLearningResource: (projectId, input) => {
        const resource: LearningResource = {
          id: uid("lres"),
          projectId,
          type: input.type,
          title: input.title,
          url: input.url || undefined,
          totalPages: input.totalPages,
          totalVideos: input.totalVideos,
          playbackSec: input.playbackSec,
          studyFactor: input.studyFactor,
          minPerPage: input.minPerPage,
          studyEstimateMin: input.studyEstimateMin,
          status: "not_started",
          createdAt: now(),
          updatedAt: now(),
        };
        patch((s) => ({ ...s, learningResources: [resource, ...s.learningResources] }));
        return resource;
      },
      updateLearningResource: (id, p) =>
        patch((s) => ({
          ...s,
          learningResources: s.learningResources.map((x) => (x.id === id ? { ...x, ...p, updatedAt: now() } : x)),
        })),
      deleteLearningResource: (id) =>
        patch((s) => {
          const taskIds = new Set(s.learningTasks.filter((t) => t.resourceId === id).map((t) => t.taskId));
          return {
            ...s,
            learningResources: s.learningResources.filter((x) => x.id !== id),
            learningUnits: s.learningUnits.filter((x) => x.resourceId !== id),
            learningTasks: s.learningTasks.filter((x) => x.resourceId !== id),
            tasks: s.tasks.filter((t) => !taskIds.has(t.id)),
            notes: s.notes.filter((n) => !taskIds.has(n.taskId)),
          };
        }),

      addLearningUnit: (projectId, resourceId, input) => {
        const unit: LearningUnit = {
          id: uid("lunit"),
          projectId,
          resourceId,
          title: input.title,
          kind: input.kind,
          order: input.order,
          startPage: input.startPage,
          endPage: input.endPage,
          startSec: input.startSec,
          endSec: input.endSec,
          durationSec: input.durationSec,
          url: input.url || undefined,
          progressSec: input.progressSec,
          progressPage: input.progressPage,
          estMin: input.estMin,
          createdAt: now(),
          updatedAt: now(),
        };
        patch((s) => ({ ...s, learningUnits: [...s.learningUnits, unit] }));
        return unit;
      },
      updateLearningUnit: (id, p) =>
        patch((s) => ({
          ...s,
          learningUnits: s.learningUnits.map((x) => (x.id === id ? { ...x, ...p, updatedAt: now() } : x)),
        })),
      deleteLearningUnit: (id) =>
        patch((s) => ({
          ...s,
          learningUnits: s.learningUnits.filter((x) => x.id !== id),
          learningTasks: s.learningTasks.map((t) =>
            t.unitIds.includes(id) ? { ...t, unitIds: t.unitIds.filter((u) => u !== id), updatedAt: now() } : t,
          ),
        })),
      toggleLearningUnitComplete: (id) =>
        patch((s) => {
          const unit = s.learningUnits.find((x) => x.id === id);
          if (!unit) return s;
          const completed = !unit.completedAt;
          const tnow = now();
          return {
            ...s,
            learningUnits: s.learningUnits.map((x) =>
              x.id === id ? { ...x, completedAt: completed ? tnow : undefined, updatedAt: tnow } : x,
            ),
            learningResources: s.learningResources.map((r) =>
              r.id === unit.resourceId
                ? {
                    ...r,
                    lastStudiedAt: completed ? tnow : r.lastStudiedAt,
                    status: "in_progress" as const,
                    updatedAt: tnow,
                  }
                : r,
            ),
          };
        }),

      createLearningTask: (opts) => {
        const task: Task = {
          id: uid("task"),
          title: opts.title,
          status: "todo",
          priority: "medium",
          category: "Learning",
          tags: ["learning"],
          dueDate: opts.scheduledDate,
          createdAt: now(),
          updatedAt: now(),
        };
        const lt: LearningTask = {
          id: uid("ltask"),
          taskId: task.id,
          projectId: opts.projectId,
          resourceId: opts.resourceId,
          unitIds: [...opts.unitIds],
          plannedMin: opts.plannedMin,
          plannedRange: opts.plannedRange,
          startSec: opts.startSec,
          endSec: opts.endSec,
          startPage: opts.startPage,
          endPage: opts.endPage,
          scheduledDate: opts.scheduledDate,
          createdAt: now(),
          updatedAt: now(),
        };
        patch((s) => ({ ...s, tasks: [task, ...s.tasks], learningTasks: [lt, ...s.learningTasks] }));
        return lt;
      },
      updateLearningTask: (id, p) =>
        patch((s) => ({
          ...s,
          learningTasks: s.learningTasks.map((x) => (x.id === id ? { ...x, ...p, updatedAt: now() } : x)),
        })),
      deleteLearningTask: (id) =>
        patch((s) => {
          const lt = s.learningTasks.find((x) => x.id === id);
          return {
            ...s,
            learningTasks: s.learningTasks.filter((x) => x.id !== id),
            tasks: lt ? s.tasks.filter((t) => t.id !== lt.taskId) : s.tasks,
            notes: lt ? s.notes.filter((n) => n.taskId !== lt.taskId) : s.notes,
          };
        }),
      rescheduleLearningTask: (id, scheduledDate) =>
        patch((s) => {
          const lt = s.learningTasks.find((x) => x.id === id);
          if (!lt) return s;
          const tnow = now();
          return {
            ...s,
            learningTasks: s.learningTasks.map((x) => (x.id === id ? { ...x, scheduledDate, updatedAt: tnow } : x)),
            tasks: s.tasks.map((t) => (t.id === lt.taskId ? { ...t, dueDate: scheduledDate, updatedAt: tnow } : t)),
          };
        }),
      recordLearningProgress: (id, progress) =>
        patch((s) => {
          const lt = s.learningTasks.find((x) => x.id === id);
          if (!lt) return s;
          const tnow = now();
          const completed = new Set(progress.completedUnitIds ?? []);
          // "Stopped at" lands on the first unfinished unit: tomorrow resumes there.
          const stopTarget = s.learningUnits.find(
            (u) => lt.unitIds.includes(u.id) && !completed.has(u.id) && u.completedAt == null,
          );
          const stoppedUnit = stopTarget
            ? (progress.stoppedSec != null || progress.stoppedPage != null
                ? withStoppedPosition(stopTarget, { sec: progress.stoppedSec, page: progress.stoppedPage })
                : stopTarget)
            : undefined;
          return {
            ...s,
            learningTasks: s.learningTasks.map((x) =>
              x.id === id
                ? { ...x, actualRange: progress.actualRange ?? x.actualRange, updatedAt: tnow }
                : x,
            ),
            learningUnits: s.learningUnits.map((u) => {
              if (completed.has(u.id) && !u.completedAt) return { ...u, completedAt: tnow, updatedAt: tnow };
              if (stoppedUnit && u.id === stoppedUnit.id) return { ...stoppedUnit, updatedAt: tnow };
              return u;
            }),
            learningResources:
              progress.positionPage != null || progress.positionSec != null
                ? s.learningResources.map((r) =>
                    r.id === lt.resourceId
                      ? {
                          ...r,
                          positionPage: progress.positionPage ?? r.positionPage,
                          positionSec: progress.positionSec ?? r.positionSec,
                          lastStudiedAt: tnow,
                          status: "in_progress" as const,
                          updatedAt: tnow,
                        }
                      : r,
                  )
                : s.learningResources.map((r) =>
                    r.id === lt.resourceId ? { ...r, lastStudiedAt: tnow, updatedAt: tnow } : r,
                  ),
          };
        }),

      updatePreferences: (p) => patch((s) => ({ ...s, preferences: { ...s.preferences, ...p } })),
      tapZikr: (text) => patch((s) => ({ ...s, zikr: tapZikr(s.zikr, text) })),
      resetZikrCount: (text) => patch((s) => ({ ...s, zikr: resetZikr(s.zikr, text) })),
      selectZikr: (text) => patch((s) => ({ ...s, zikr: selectZikr(s.zikr, text) })),
      replaceAll: (next) => {
        setState({ ...next, version: 1 });
        return true;
      },
      resetAll: () => {
        clearAppState();
        setState(ensureZikrSeeded(ensureKahfSeeded(ensureAzkarSeeded(defaultAppState()))));
      },
    };
  }, [state, ready, saveError, patch]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useApp(): AppStore {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}

/** Ticking clock for countdown displays. Only mounted by components that need it. */
export function useNow(intervalMs = 1000, active = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const iv = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(iv);
  }, [intervalMs, active]);
  return now;
}
