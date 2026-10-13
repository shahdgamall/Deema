"use client";

import { useState } from "react";
import { learningUnitSchema } from "@/domain/schemas";
import type { LearningUnitKind } from "@/domain/types";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { firstFormError } from "@/i18n/validation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export function UnitDialog({ open, onClose, projectId, resourceId, nextOrder }: { open: boolean; onClose: () => void; projectId: string; resourceId: string; nextOrder: number }) {
  const { addLearningUnit } = useApp();
  const { t } = useT();
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<LearningUnitKind>("chapter");
  const [startPage, setStartPage] = useState("");
  const [endPage, setEndPage] = useState("");
  const [est, setEst] = useState("25");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const parsed = learningUnitSchema.safeParse({
      title,
      kind,
      order: nextOrder,
      startPage: startPage ? Number(startPage) : undefined,
      endPage: endPage ? Number(endPage) : undefined,
      estMin: Number(est),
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
            <Input id="lunit-est" type="number" min={1} value={est} onChange={(e) => setEst(e.target.value)} />
          </div>
        </div>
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
        <FieldError message={error ?? undefined} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>{t.common.cancel}</Button>
          <Button variant="accent" onClick={submit}>{t.common.save}</Button>
        </div>
      </div>
    </Dialog>
  );
}
