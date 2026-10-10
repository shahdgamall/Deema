/** DailyOS domain model — single source of truth for all entities. */

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday

export type HabitStatus = "active" | "archived";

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
  createdAt: number;
  updatedAt: number;
}

export type TimerMode = "focus" | "short_break" | "long_break";
export type TimerStatus = "idle" | "running" | "paused" | "completed";

export interface FocusTimer {
  id: string;
  taskId?: string;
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

export type ThemePreference = "light" | "dark" | "system";

export type Locale = "ar" | "en";

export type DigitShape = "latn" | "arab";

export interface UserPreferences {
  theme: ThemePreference;
  locale: Locale;
  digits: DigitShape;
  sidebarCollapsed: boolean;
  focusDurationSec: number;
  shortBreakSec: number;
  longBreakSec: number;
  longBreakInterval: number;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
}

export interface AppState {
  version: 1;
  habits: Habit[];
  completions: HabitCompletion[];
  tasks: Task[];
  notes: TaskNote[];
  timers: FocusTimer[];
  sessions: FocusSession[];
  preferences: UserPreferences;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: "system",
  locale: "ar",
  digits: "arab",
  sidebarCollapsed: false,
  focusDurationSec: 25 * 60,
  shortBreakSec: 5 * 60,
  longBreakSec: 15 * 60,
  longBreakInterval: 4,
  soundEnabled: false,
  notificationsEnabled: false,
};

export function defaultAppState(): AppState {
  return {
    version: 1,
    habits: [],
    completions: [],
    tasks: [],
    notes: [],
    timers: [],
    sessions: [],
    preferences: { ...DEFAULT_PREFERENCES },
  };
}
