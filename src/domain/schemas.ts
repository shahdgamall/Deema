import { z } from "zod";

const weekday = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
]);

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");

export const habitSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  description: z.string().max(500).optional(),
  icon: z.string().max(12).optional(),
  category: z.string().max(40).optional(),
  activeDays: z.array(weekday).max(7),
  startDate: dateKey,
  endDate: dateKey.optional(),
  requiredForStreak: z.boolean(),
});

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(140),
  description: z.string().max(2000).optional(),
  status: z.enum(["todo", "in_progress", "completed"]),
  priority: z.enum(["low", "medium", "high"]),
  dueDate: dateKey.optional(),
  dueTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Expected HH:mm")
    .optional(),
  category: z.string().max(40).optional(),
  tags: z.array(z.string().max(24)).max(12),
});

export const noteSchema = z.object({
  content: z.string().trim().min(1, "Note cannot be empty").max(5000),
});

export const preferencesSchema = z.object({
  theme: z.enum(["light", "dark", "system"]),
  locale: z.enum(["ar", "en"]),
  digits: z.enum(["latn", "arab"]),
  sidebarCollapsed: z.boolean(),
  tasksView: z.enum(["list", "board"]),
  sessionBg: z.enum(["daily", "random", "custom"]),
  focusDurationSec: z.number().int().min(60).max(4 * 3600),
  shortBreakSec: z.number().int().min(30).max(3600),
  longBreakSec: z.number().int().min(60).max(7200),
  longBreakInterval: z.number().int().min(2).max(12),
  soundEnabled: z.boolean(),
  notificationsEnabled: z.boolean(),
});

export type HabitInput = z.infer<typeof habitSchema>;
export type TaskInput = z.infer<typeof taskSchema>;
export type NoteInput = z.infer<typeof noteSchema>;
