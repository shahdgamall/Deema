"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import { Download, Monitor, Moon, Sun, Trash2, Upload } from "lucide-react";
import { preferencesSchema } from "@/domain/schemas";
import { useApp } from "@/lib/store/app-store";
import { exportAppState, importAppState } from "@/lib/store/storage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const {
    preferences, updatePreferences, habits, updateHabit,
    tasks, notes, sessions, timers, habits: h2, completions,
    replaceAll, resetAll, saveError,
  } = useApp();
  const [confirmReset, setConfirmReset] = useState(false);
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [importOk, setImportOk] = useState(false);
  const [numError, setNumError] = useState<string | null>(null);

  const setNum = (key: "focusDurationSec" | "shortBreakSec" | "longBreakSec", minutes: string) => {
    const mins = Number(minutes);
    if (!Number.isFinite(mins) || mins <= 0) {
      setNumError("Enter a positive number of minutes.");
      return;
    }
    const parsed = preferencesSchema.safeParse({ ...preferences, [key]: Math.round(mins * 60) });
    if (!parsed.success) {
      setNumError(parsed.error.issues[0]?.message ?? "Invalid duration.");
      return;
    }
    setNumError(null);
    updatePreferences({ [key]: Math.round(mins * 60) });
  };

  const doExport = () => {
    const json = exportAppState({ version: 1, habits, completions, tasks, notes, timers, sessions, preferences });
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dailyos-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const doImport = () => {
    const next = importAppState(importText);
    if (!next) {
      setImportError("Could not parse that file. Expected a DailyOS export (JSON with tasks/habits). Nothing was changed.");
      setImportOk(false);
      return;
    }
    replaceAll(next);
    setImportError(null);
    setImportOk(true);
    setImportText("");
  };

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {saveError && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          Couldn&apos;t save data — browser storage may be full or blocked. Export a backup from below.
        </p>
      )}

      {/* Appearance */}
      <Card>
        <CardHeader><CardTitle>Appearance</CardTitle></CardHeader>
        <CardContent className="flex gap-2">
          {([
            ["light", "Light", Sun],
            ["dark", "Dark", Moon],
            ["system", "System", Monitor],
          ] as const).map(([v, label, Icon]) => (
            <button
              key={v}
              onClick={() => { setTheme(v); updatePreferences({ theme: v }); }}
              aria-pressed={theme === v}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium ${theme === v ? "border-primary bg-primary text-primary-foreground" : "hover:bg-secondary"}`}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </CardContent>
      </Card>

      {/* Focus preferences */}
      <Card>
        <CardHeader><CardTitle>Focus preferences</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="set-focus">Focus (min)</Label>
              <Input id="set-focus" type="number" min={1} max={240} defaultValue={Math.round(preferences.focusDurationSec / 60)} onBlur={(e) => setNum("focusDurationSec", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="set-short">Short break (min)</Label>
              <Input id="set-short" type="number" min={1} max={60} defaultValue={Math.round(preferences.shortBreakSec / 60)} onBlur={(e) => setNum("shortBreakSec", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="set-long">Long break (min)</Label>
              <Input id="set-long" type="number" min={1} max={120} defaultValue={Math.round(preferences.longBreakSec / 60)} onBlur={(e) => setNum("longBreakSec", e.target.value)} />
            </div>
          </div>
          <FieldError message={numError ?? undefined} />
          <div>
            <Label htmlFor="set-interval">Long break every N focus sessions</Label>
            <Input id="set-interval" type="number" min={2} max={12} value={preferences.longBreakInterval} onChange={(e) => updatePreferences({ longBreakInterval: Math.min(12, Math.max(2, Number(e.target.value) || 4)) })} className="max-w-28" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={preferences.soundEnabled} onChange={(e) => updatePreferences({ soundEnabled: e.target.checked })} className="h-4 w-4 accent-[#2c5745]" />
            Completion sound (subtle, respects reduced-motion/silent settings)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={preferences.notificationsEnabled} onChange={async (e) => {
              const on = e.target.checked;
              if (on && "Notification" in window && Notification.permission === "default") {
                try { await Notification.requestPermission(); } catch { /* denied */ }
              }
              updatePreferences({ notificationsEnabled: on });
            }} className="h-4 w-4 accent-[#2c5745]" />
            Browser notification when a timer completes (asks permission first)
          </label>
        </CardContent>
      </Card>

      {/* Streak */}
      <Card>
        <CardHeader><CardTitle>Habits & streak</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm">
          <p className="text-xs text-muted-foreground">
            A day counts only when <strong>every required habit scheduled that day</strong> is completed.
            Optional habits never affect the streak. Days with no required habits scheduled are skipped, never penalized.
            The streak is computed from history — completing or undoing a habit recalculates it instantly.
            Days before a habit&apos;s start date don&apos;t count against you. All dates use your device&apos;s local calendar.
          </p>
          {h2.length === 0 && <p className="text-xs text-muted-foreground">No habits yet — create one from the Habits page.</p>}
          {h2.filter((h) => h.status === "active").map((h) => (
            <label key={h.id} className="flex items-center gap-2 rounded-lg border px-3 py-2">
              <input type="checkbox" checked={h.requiredForStreak} onChange={(e) => updateHabit(h.id, { requiredForStreak: e.target.checked })} className="h-4 w-4 accent-[#2c5745]" />
              <span className="flex-1 font-medium">{h.name}</span>
              <Badge tone={h.requiredForStreak ? "success" : "muted"}>{h.requiredForStreak ? "required" : "optional"}</Badge>
            </label>
          ))}
        </CardContent>
      </Card>

      {/* Data */}
      <Card>
        <CardHeader><CardTitle>Data & storage</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p className="text-xs text-muted-foreground">
            Your data is stored <strong>locally in this browser</strong> (localStorage, key <code>dailyos.v1</code>) and does not sync between devices.
            Export a JSON backup before clearing browser data. Deleting a habit removes its history; deleting a task removes its notes but keeps recorded focus sessions for analytics.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={doExport}><Download size={14} /> Export JSON</Button>
            <Button variant="destructive" size="sm" onClick={() => setConfirmReset(true)}><Trash2 size={14} /> Reset all data</Button>
          </div>
          <div>
            <Label htmlFor="import-box">Import backup (paste export JSON)</Label>
            <textarea id="import-box" value={importText} onChange={(e) => setImportText(e.target.value)} rows={4} placeholder='Paste {"version":1,"tasks":…} here' className="mt-1 w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs" />
            <div className="mt-2 flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={doImport} disabled={!importText.trim()}><Upload size={14} /> Import & replace</Button>
              {importOk && <span className="text-xs text-primary" role="status">Import successful.</span>}
            </div>
            <FieldError message={importError ?? undefined} />
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset all DailyOS data?"
        message="This permanently deletes habits, tasks, notes, timers and analytics on this device. Export a backup first if you want to keep anything."
        confirmLabel="Reset everything"
        onConfirm={resetAll}
      />
    </div>
  );
}
