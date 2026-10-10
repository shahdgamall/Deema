"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import { Download, Monitor, Moon, Sun, Trash2, Upload } from "lucide-react";
import { preferencesSchema } from "@/domain/schemas";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { exportAppState, importAppState } from "@/lib/store/storage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { t } = useT();
  const {
    preferences, updatePreferences, habits, updateHabit,
    tasks, notes, sessions, timers, completions, seedVersion,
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
      setNumError(t.errors.checkForm);
      return;
    }
    const parsed = preferencesSchema.safeParse({ ...preferences, [key]: Math.round(mins * 60) });
    if (!parsed.success) {
      setNumError(t.errors.checkForm);
      return;
    }
    setNumError(null);
    updatePreferences({ [key]: Math.round(mins * 60) });
  };

  const doExport = () => {
    const json = exportAppState({ version: 1, seedVersion, habits, completions, tasks, notes, timers, sessions, preferences });
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `deema-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const doImport = () => {
    const next = importAppState(importText);
    if (!next) {
      setImportError(t.errors.checkForm);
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
          {t.settings.saveError}
        </p>
      )}

      <Card>
        <CardHeader><CardTitle>{t.settings.appearance}</CardTitle></CardHeader>
        <CardContent className="flex gap-2">
          {([
            ["light", t.settings.light, Sun],
            ["dark", t.settings.dark, Moon],
            ["system", t.settings.system, Monitor],
          ] as const).map(([v, label, Icon]) => (
            <button
              key={v}
              onClick={() => { setTheme(v); updatePreferences({ theme: v }); }}
              aria-pressed={theme === v}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-bold ${theme === v ? "border-primary bg-primary text-primary-foreground" : "hover:bg-secondary"}`}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t.settings.language}</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex gap-2">
            {([
              ["ar", t.settings.arabic],
              ["en", t.settings.english],
            ] as const).map(([v, label]) => (
              <button
                key={v}
                onClick={() => updatePreferences({ locale: v })}
                aria-pressed={preferences.locale === v}
                className={`flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-bold ${preferences.locale === v ? "border-primary bg-primary text-primary-foreground" : "hover:bg-secondary"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div>
            <Label>{t.settings.digits}</Label>
            <div className="mt-1 flex gap-2">
              {([
                ["arab", t.settings.digitsArab],
                ["latn", t.settings.digitsLatin],
              ] as const).map(([v, label]) => (
                <button
                  key={v}
                  onClick={() => updatePreferences({ digits: v })}
                  aria-pressed={preferences.digits === v}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold ${preferences.digits === v ? "border-primary bg-primary text-primary-foreground" : "hover:bg-secondary"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t.settings.focusPrefs}</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="set-focus">{t.settings.focusMin}</Label>
              <Input id="set-focus" type="number" min={1} max={240} defaultValue={Math.round(preferences.focusDurationSec / 60)} onBlur={(e) => setNum("focusDurationSec", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="set-short">{t.settings.shortMin}</Label>
              <Input id="set-short" type="number" min={1} max={60} defaultValue={Math.round(preferences.shortBreakSec / 60)} onBlur={(e) => setNum("shortBreakSec", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="set-long">{t.settings.longMin}</Label>
              <Input id="set-long" type="number" min={1} max={120} defaultValue={Math.round(preferences.longBreakSec / 60)} onBlur={(e) => setNum("longBreakSec", e.target.value)} />
            </div>
          </div>
          <FieldError message={numError ?? undefined} />
          <div>
            <Label htmlFor="set-interval">{t.settings.longEvery}</Label>
            <Input id="set-interval" type="number" min={2} max={12} value={preferences.longBreakInterval} onChange={(e) => updatePreferences({ longBreakInterval: Math.min(12, Math.max(2, Number(e.target.value) || 4)) })} className="max-w-28" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={preferences.soundEnabled} onChange={(e) => updatePreferences({ soundEnabled: e.target.checked })} className="h-4 w-4 accent-primary" />
            {t.settings.sound}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={preferences.notificationsEnabled} onChange={async (e) => {
              const on = e.target.checked;
              if (on && "Notification" in window && Notification.permission === "default") {
                try { await Notification.requestPermission(); } catch { /* denied */ }
              }
              updatePreferences({ notificationsEnabled: on });
            }} className="h-4 w-4 accent-primary" />
            {t.settings.notif}
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t.settings.habitsStreak}</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t.settings.streakRules} <strong className="text-foreground">{t.settings.streakRules2}</strong>{t.settings.streakRules3}
          </p>
          {habits.length === 0 && <p className="text-xs text-muted-foreground">{t.settings.noHabitsSetup}</p>}
          {habits.filter((h) => h.status === "active").map((h) => (
            <label key={h.id} className="flex items-center gap-2 rounded-lg border px-3 py-2">
              <input type="checkbox" checked={h.requiredForStreak} onChange={(e) => updateHabit(h.id, { requiredForStreak: e.target.checked })} className="h-4 w-4 accent-primary" />
              <span dir="auto" className="flex-1 font-semibold">{h.name}</span>
              <Badge tone={h.requiredForStreak ? "success" : "muted"}>{h.requiredForStreak ? t.common.required : t.common.optional}</Badge>
            </label>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t.settings.dataTitle}</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t.settings.dataMsg} <strong className="text-foreground">{t.settings.dataMsg2}</strong> {t.settings.dataMsg3} <code>dailyos.v1</code>{t.settings.dataMsg4}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={doExport}><Download size={14} className="rtl:-scale-x-100" /> {t.settings.exportJson}</Button>
            <Button variant="destructive" size="sm" onClick={() => setConfirmReset(true)}><Trash2 size={14} /> {t.settings.resetAll}</Button>
          </div>
          <div>
            <Label htmlFor="import-box">{t.settings.importLabel}</Label>
            <textarea id="import-box" value={importText} onChange={(e) => setImportText(e.target.value)} rows={4} placeholder={`${t.settings.importPh} {"version":1,…} ${t.settings.here}`} className="mt-1 w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs" dir="ltr" />
            <div className="mt-2 flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={doImport} disabled={!importText.trim()}><Upload size={14} className="rtl:-scale-x-100" /> {t.settings.importBtn}</Button>
              {importOk && <span className="text-xs text-primary" role="status">{t.settings.importOk}</span>}
            </div>
            <FieldError message={importError ?? undefined} />
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title={t.settings.resetTitle}
        message={t.settings.resetMsg}
        confirmLabel={t.settings.resetConfirm}
        onConfirm={resetAll}
      />
    </div>
  );
}
