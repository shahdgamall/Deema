"use client";

import { useState } from "react";
import { learningUnitSchema } from "@/domain/schemas";
import type { LearningUnitKind } from "@/domain/types";
import { formatClock, parseDurationInput } from "@/domain/learning/youtube";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { firstFormError } from "@/i18n/validation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export function UnitDialog({ open, onClose, projectId, resourceId, nextOrder }: { open: boolean; onClose: () => void; projectId: string; resourceId: string; nextOrder: number }) {
  const { addLearningUnit, learningResources } = useApp();
  const { t, num } = useT();
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<LearningUnitKind>("chapter");
  const [startPage, setStartPage] = useState("");
  const [endPage, setEndPage] = useState("");
  const [duration, setDuration] = useState("");
  const [est, setEst] = useState("25");
  const [estTouched, setEstTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resource = learningResources.find((r) => r.id === resourceId);
  const isVideo = kind === "video";
  const durationSec = duration.trim() ? (parseDurationInput(duration) ?? undefined) : undefined;

  // Suggest the estimate from real length/pace until the user overrides it.
  const suggested = (() => {
    if (estTouched) return null;
    if (isVideo && durationSec != null) {
      const f = Math.min(3, Math.max(1, resource?.studyFactor ?? 1.5));
      return Math.max(1, Math.ceil((durationSec / 60) * f));
    }
    const sp = Number(startPage);
    const ep = Number(endPage);
    if (!isVideo && sp > 0 && ep >= sp) {
      const pace = resource?.minPerPage ?? 2;
      return Math.max(1, Math.ceil((ep - sp + 1) * pace));
    }
    return null;
  })();

  const submit = () => {
    const parsed = learningUnitSchema.safeParse({
      title,
      kind,
      order: nextOrder,
      startPage: startPage ? Number(startPage) : undefined,
      endPage: endPage ? Number(endPage) : undefined,
      startSec: 0,
      endSec: durationSec,
      durationSec,
      estMin: Number(suggested ?? est),
    });
    if (!parsed.success) {
      setError(firstFormError(parsed.error.issues, t, { title: t.learn.titleLabel }));
      return;
    }
    addLearningUnit(projectId, resourceId, parsed.data);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} title={t.learn.addUnit}>
      <div className="flex flex-col gap-3">
        <div>
          <Label htmlFor="lunit-title">{t.learn.titleLabel}</Label>
          <Input id="lunit-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.learn.unitTitlePh} autoFocus />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>{t.learn.kindLabel}</Label>
            <Select
              value={kind}
              onChange={(v) => setKind(v as LearningUnitKind)}
              label={t.learn.kindLabel}
              options={[
                { value: "chapter", label: t.learn.kindChapter },
                { value: "section", label: t.learn.kindSection },
                { value: "pages", label: t.learn.kindPages },
                { value: "video", label: t.learn.kindVideo },
              ]}
            />
          </div>
          <div>
            <Label htmlFor="lunit-est">{t.learn.estMin}</Label>
            <Input
              id="lunit-est"
              type="number"
              min={1}
              value={suggested ?? est}
              onChange={(e) => { setEst(e.target.value); setEstTouched(true); }}
            />
            {suggested != null && (
              <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                {durationSec != null ? formatClock(durationSec) : `${num(endPage)}–${num(startPage)}`} → {num(suggested)} {t.learn.minAbbr}
              </p>
            )}
          </div>
        </div>
        {isVideo ? (
          <div>
            <Label htmlFor="lunit-dur">{t.learn.unitDurLabel}</Label>
            <Input id="lunit-dur" value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="12:34" dir="ltr" />
            {duration.trim() && durationSec == null && (
              <p className="mt-0.5 text-[11px] text-destructive">{t.errors.invalid}</p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="lunit-sp">Start page</Label>
              <Input id="lunit-sp" type="number" min={1} value={startPage} onChange={(e) => setStartPage(e.target.value)} dir="ltr" />
            </div>
            <div>
              <Label htmlFor="lunit-ep">End page</Label>
              <Input id="lunit-ep" type="number" min={1} value={endPage} onChange={(e) => setEndPage(e.target.value)} dir="ltr" />
            </div>
          </div>
        )}
        <FieldError message={error ?? undefined} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>{t.common.cancel}</Button>
          <Button variant="accent" onClick={submit}>{t.common.save}</Button>
        </div>
      </div>
    </Dialog>
  );
}
