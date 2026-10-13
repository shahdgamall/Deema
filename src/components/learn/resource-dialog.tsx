"use client";

import { useState } from "react";
import { learningResourceSchema } from "@/domain/schemas";
import type { LearningResourceType } from "@/domain/types";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { firstFormError } from "@/i18n/validation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export function ResourceDialog({ open, onClose, projectId }: { open: boolean; onClose: () => void; projectId: string }) {
  const { addLearningResource } = useApp();
  const { t } = useT();
  const [title, setTitle] = useState("");
  const [type, setType] = useState<LearningResourceType>("pdf");
  const [url, setUrl] = useState("");
  const [est, setEst] = useState("60");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const parsed = learningResourceSchema.safeParse({
      type,
      title,
      url: url || undefined,
      studyEstimateMin: Number(est),
    });
    if (!parsed.success) {
      setError(firstFormError(parsed.error.issues, t, { title: t.learn.titleLabel }));
      return;
    }
    addLearningResource(projectId, parsed.data);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} title={t.learn.addResource}>
      <div className="flex flex-col gap-3">
        <div>
          <Label htmlFor="lres-title">{t.learn.titleLabel}</Label>
          <Input id="lres-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.learn.resourceTitlePh} autoFocus />
        </div>
        <div>
          <Label>{t.learn.typeLabel}</Label>
          <Select
            value={type}
            onChange={(v) => setType(v as LearningResourceType)}
            label={t.learn.typeLabel}
            options={[
              { value: "pdf", label: t.learn.tyPdf },
              { value: "youtube_playlist", label: t.learn.tyPlaylist },
              { value: "youtube_video", label: t.learn.tyVideo },
              { value: "manual", label: t.learn.tyManual },
            ]}
          />
        </div>
        <div>
          <Label htmlFor="lres-url">{t.learn.urlLabel}</Label>
          <Input id="lres-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder={t.learn.urlPh} dir="ltr" />
        </div>
        <div>
          <Label htmlFor="lres-est">{t.learn.estLabel}</Label>
          <Input id="lres-est" type="number" min={1} value={est} onChange={(e) => setEst(e.target.value)} />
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
