/** DailyOS domain model — single source of truth for all entities. */

import { defaultZikrState, type ZikrState } from "./zikr";

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday

export type HabitStatus = "active" | "archived";

export type AzkarKind = "morning" | "evening";

/** Dedicated reader pages linked from a habit (mushaf-style, like azkar). */
export type ReaderKind = "kahf" | "zikr";

export interface Habit {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  category?: string;
  /** Weekdays on which the habit is scheduled. Empty = every day. */
  activeDays: Weekday[];
  /** Local calendar date YYYY-MM-DD on which the habit becomes schedulable. */
  startDate: string;
  endDate?: string;
  requiredForStreak: boolean;
  /** Links the habit to the Hisn-Muslim reader (morning/evening azkar). */
  azkarKind?: AzkarKind;
  /** Links the habit to a dedicated reader page (e.g. Al-Kahf mushaf). */
  readerKind?: ReaderKind;
  status: HabitStatus;
  createdAt: number;
  updatedAt: number;
}

export type HabitCompletionStatus = "completed" | "missed";

export interface HabitCompletion {
  id: string;
  habitId: string;
  /** Local calendar date YYYY-MM-DD. Unique per (habitId, localDate). */
  localDate: string;
  status: HabitCompletionStatus;
  completedAt?: number;
  updatedAt: number;
}

export type TaskStatus = "todo" | "in_progress" | "completed";
export type TaskPriority = "low" | "medium" | "high";

export interface Task {
  id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  category?: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}

export interface TaskNote {
  id: string;
  taskId: string;
  content: string;
  /** Optional learning scope — notes stay reachable after tasks complete. */
  projectId?: string;
  resourceId?: string;
  unitId?: string;
  page?: number;
  atSec?: number;
  createdAt: number;
  updatedAt: number;
}

export type LearningProjectStatus =
  | "not_started"
  | "active"
  | "paused"
  | "completed"
  | "archived";

export type LearningResourceType =
  | "youtube_playlist"
  | "youtube_video"
  | "pdf"
  | "manual";

export type LearningResourceStatus = "not_started" | "in_progress" | "completed";

export type LearningUnitKind = "chapter" | "video" | "pages" | "section";

export type LearningStrategy = "focus_one" | "alternate" | "mixed" | "deadline";

export interface LearningProject {
  id: string;
  title: string;
  description?: string;
  category?: string;
  status: LearningProjectStatus;
  /** Weekdays available for study. Empty = every day. */
  studyDays: Weekday[];
  /** Realistic daily budget in minutes. */
  dailyBudgetMin: number;
  targetDate?: string; // YYYY-MM-DD
  strategy: LearningStrategy;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
  archivedAt?: number;
}

export interface LearningResource {
  id: string;
  projectId: string;
  type: LearningResourceType;
  title: string;
  url?: string;
  /** IndexedDB blob key for uploaded PDFs (never in localStorage JSON). */
  fileId?: string;
  totalPages?: number;
  totalVideos?: number;
  /** Known playback length in seconds (YouTube), where available. */
  playbackSec?: number;
  /** Study-time multiplier over raw video length (pauses, notes). Default 1.5. */
  studyFactor?: number;
  /** Minutes per page for books (overrides the derived pace). */
  minPerPage?: number;
  /** Estimated study minutes for the whole resource (includes notes/pauses). */
  studyEstimateMin: number;
  status: LearningResourceStatus;
  lastStudiedAt?: number;
  /** Resume positions. */
  positionPage?: number;
  positionSec?: number;
  createdAt: number;
  updatedAt: number;
}

export interface LearningUnit {
  id: string;
  projectId: string;
  resourceId: string;
  title: string;
  kind: LearningUnitKind;
  order: number;
  startPage?: number;
  endPage?: number;
  startSec?: number;
  endSec?: number;
  /** Full video length in seconds (slices use startSec/endSec). */
  durationSec?: number;
  /** Direct link (e.g. watch URL) for instant opening. */
  url?: string;
  /** Resume cursor from a previous partial session (sec or page). */
  progressSec?: number;
  progressPage?: number;
  estMin: number;
  completedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface LearningTask {
  id: string;
  /** Link to the existing Deema task — title/due/status live there. */
  taskId: string;
  projectId: string;
  resourceId: string;
  unitIds: string[];
  plannedMin: number;
  plannedRange?: string;
  actualRange?: string;
  /** Content slice for this task (first-to-last slice bounds). */
  startSec?: number;
  endSec?: number;
  startPage?: number;
  endPage?: number;
  /** Local date key YYYY-MM-DD the task is scheduled for. */
  scheduledDate: string;
  createdAt: number;
  updatedAt: number;
}

export type TimerMode = "focus" | "short_break" | "long_break";
export type TimerStatus = "idle" | "running" | "paused" | "completed";

export interface FocusTimer {
  id: string;
  taskId?: string;
  /** Optional learning context carried through to FocusSession records. */
  learningTaskId?: string;
  projectId?: string;
  resourceId?: string;
  mode: TimerMode;
  configuredDurationSec: number;
  /** Remaining seconds captured at pause time. Ignored while running. */
  remainingSec: number;
  status: TimerStatus;
  startedAt?: number;
  endsAt?: number;
  /** Accumulated running seconds excluding paused time. */
  elapsedActiveSec: number;
  /** Epoch ms of last resume; used to accrue elapsed time on pause/complete. */
  lastResumedAt?: number;
  cycleCount: number;
  createdAt: number;
  updatedAt: number;
}

export type FocusSessionStatus = "completed" | "partial";

export interface FocusSession {
  id: string;
  timerId: string;
  taskId?: string;
  mode: TimerMode;
  startedAt: number;
  endedAt: number;
  elapsedSec: number;
  status: FocusSessionStatus;
  /** Optional learning context — one record, never duplicated. */
  learningTaskId?: string;
  projectId?: string;
  resourceId?: string;
  unitId?: string;
  rangeBefore?: string;
  rangeAfter?: string;
  note?: string;
}

export interface Quote {
  id: string;
  arabicText: string;
  englishTranslation?: string;
  scholar: string;
  source: string;
  verified: boolean;
  category?: string;
}

export type ThemePreference = "light" | "dark" | "system" | "playful";

export type Locale = "ar" | "en";

export type DigitShape = "latn" | "arab";

export type TasksView = "list" | "board";

export type SessionBg = "daily" | "random" | "custom";

export interface UserPreferences {
  theme: ThemePreference;
  locale: Locale;
  digits: DigitShape;
  sidebarCollapsed: boolean;
  tasksView: TasksView;
  sessionBg: SessionBg;
  focusDurationSec: number;
  shortBreakSec: number;
  longBreakSec: number;
  longBreakInterval: number;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  encouragementEnabled: boolean;
}

export interface AppState {
  version: 1;
  /** Seed migrations applied (azkar defaults = 1, kahf = 2, zikr = 3). Never reset by UI actions. */
  seedVersion: number;
  habits: Habit[];
  completions: HabitCompletion[];
  tasks: Task[];
  notes: TaskNote[];
  timers: FocusTimer[];
  sessions: FocusSession[];
  learningProjects: LearningProject[];
  learningResources: LearningResource[];
  learningUnits: LearningUnit[];
  learningTasks: LearningTask[];
  /** Tasbih counters: selected zikr + per-zikr saved counts. */
  zikr: ZikrState;
  preferences: UserPreferences;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: "system",
  locale: "ar",
  digits: "arab",
  sidebarCollapsed: false,
  tasksView: "board",
  sessionBg: "daily",
  focusDurationSec: 25 * 60,
  shortBreakSec: 5 * 60,
  longBreakSec: 15 * 60,
  longBreakInterval: 4,
  soundEnabled: false,
  notificationsEnabled: false,
  encouragementEnabled: true,
};

export function defaultAppState(): AppState {
  return {
    version: 1,
    seedVersion: 0,
    habits: [],
    completions: [],
    tasks: [],
    notes: [],
    timers: [],
    sessions: [],
    learningProjects: [],
    learningResources: [],
    learningUnits: [],
    learningTasks: [],
    zikr: defaultZikrState(),
    preferences: { ...DEFAULT_PREFERENCES },
  };
}
