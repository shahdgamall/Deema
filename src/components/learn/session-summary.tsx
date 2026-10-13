"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Play } from "lucide-react";
import type { FocusSession } from "@/domain/types";
import { cooldownElapsed, pickEncouragement } from "@/domain/learning/encouragement";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { lastShownAt, markShown } from "@/lib/encouragement-state";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { EncouragementBanner } from "@/components/learn/encouragement-banner";

/**
 * Compact post-session summary mounted fresh per session (keyed by session
 * id), so initial useState values act as the reset — no sync effect.
 * Timer completion alone never completes the learning task.
 */
export function SessionSummary({ session, sessionCount }: { session: FocusSession; sessionCount: number }) {
  const {
    tasks, learningTasks, updateSessionLearning, recordLearningProgress,
    toggleTaskComplete, createTimer, startTimer, preferences,
  } = useApp();
  const { t, num } = useT();
  const [actual, setActual] = useState(session.rangeAfter ?? "");
  const [note, setNote] = useState(session.note ?? "");
  const [saved, setSaved] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [last] = useState<number | null>(() => lastShownAt("subtle"));
  const [nowMs] = useState(() => Date.now());
  const router = useRouter();

  const lt = session.learningTaskId ? learningTasks.find((x) => x.id === session.learningTaskId) : undefined;
  const linkedTask = session.taskId ? tasks.find((x) => x.id === session.taskId) : undefined;
  const ltByTask = session.taskId ? learningTasks.find((x) => x.taskId === session.taskId) : undefined;
  const effectiveLt = lt ?? ltByTask;

  const encourageEnabled = preferences.encouragementEnabled ?? true;
  const pick = pickEncouragement("session_complete", { sessionCount, taskCount: 0, daysSinceLastStudy: 0 });
  const showEncourage =
    encourageEnabled && !dismissed && pick != null && cooldownElapsed(last, nowMs, pick.tone);
  const message = pick ? (t.learn.encourage as Record<string, string>)[pick.key] : undefined;

  const save = () => {
    updateSessionLearning(session.id, { rangeAfter: actual || undefined, note: note || undefined });
    if (effectiveLt && actual) recordLearningProgress(effectiveLt.id, { actualRange: actual });
    if (pick) markShown(pick.tone);
    setSaved(true);
  };

  const focusAgain = () => {
    const timer = createTimer({
      taskId: session.taskId,
      learningTaskId: session.learningTaskId,
      projectId: session.projectId,
      resourceId: session.resourceId,
    });
    startTimer(timer.id);
    router.push(`/focus/session/${timer.id}`);
  };

  return (
    <div className="flex w-full flex-col gap-2 rounded-xl border bg-card p-3 text-card-foreground">
      <div className="flex items-center justify-between">
        <p className="font-display text-sm font-bold">{t.focus.summaryTitle}</p>
        <p className="text-xs tabular-nums text-muted-foreground">
          {num(Math.round(session.elapsedSec / 60))} {t.learn.minAbbr} · {session.status === "completed" ? t.tasks.completed : t.tasks.sessionPartial}
        </p>
      </div>
      {showEncourage && message && (
        <EncouragementBanner
          message={message}
          tone={pick.tone}
          onClose={() => setDismissed(true)}
        />
      )}
      <div className="flex flex-col gap-1.5">
        <Input
          value={actual}
          onChange={(e) => { setActual(e.target.value); setSaved(false); }}
          placeholder={t.focus.summaryActualPh}
          aria-label={t.focus.summaryActual}
          dir="auto"
          className="h-9"
        />
        <Textarea
          value={note}
          onChange={(e) => { setNote(e.target.value); setSaved(false); }}
          placeholder={t.focus.summaryNotePh}
          aria-label={t.focus.summaryNotePh}
          rows={2}
          dir="auto"
        />
      </div>
      {saved && <p className="text-xs text-primary" role="status">{t.focus.summarySaved}</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="accent" onClick={save}><Check size={14} /> {t.focus.summarySave}</Button>
        {linkedTask && linkedTask.status !== "completed" && (
          <Button size="sm" variant="outline" onClick={() => toggleTaskComplete(linkedTask.id)}>
            {t.focus.summaryCompleteTask}
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={focusAgain}><Play size={14} /> {t.focus.summaryContinue}</Button>
      </div>
    </div>
  );
}
