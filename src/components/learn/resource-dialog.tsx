"use client";

import { useState } from "react";
import { learningResourceSchema } from "@/domain/schemas";
import type { LearningResourceType } from "@/domain/types";
import type { PlaylistVideo } from "@/domain/learning/youtube";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { firstFormError } from "@/i18n/validation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

interface Preview {
  title: string;
  videos: PlaylistVideo[];
}

/**
 * Mounted fresh on every open, so initial useState values act as the reset.
 * Playlist import uses the free public feed (recent videos, no durations) —
 * per-video study estimates stay user-adjustable, the rest can be added
 * manually. Failures always offer the manual path, never fake metadata.
 */
export function ResourceDialog({ open, onClose, projectId }: { open: boolean; onClose: () => void; projectId: string }) {
  const { addLearningResource, addLearningUnit } = useApp();
  const { t, num } = useT();
  const [title, setTitle] = useState("");
  const [type, setType] = useState<LearningResourceType>("pdf");
  const [url, setUrl] = useState("");
  const [est, setEst] = useState("60");
  const [perVideo, setPerVideo] = useState("20");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isPlaylist = type === "youtube_playlist";

  const fetchPlaylist = async () => {
    setFetching(true);
    setFetchError(null);
    setPreview(null);
    try {
      const res = await fetch(`/api/youtube?url=${encodeURIComponent(url)}`);
      const data = await res.json();
      if (!res.ok || data.error) {
        setFetchError(data.error === "empty-or-private" ? t.learn.ytEmpty : t.learn.ytError);
        return;
      }
      if (data.kind === "video") {
        setTitle((prev) => prev || data.videoId);
        setFetchError(null);
        return;
      }
      setPreview({ title: data.title ?? "", videos: data.videos ?? [] });
      if (data.videos?.length === 0) setFetchError(t.learn.ytEmpty);
      setTitle((prev) => prev || data.title || "");
    } catch {
      setFetchError(t.learn.ytError);
    } finally {
      setFetching(false);
    }
  };

  const submit = () => {
    if (isPlaylist && preview && preview.videos.length > 0) {
      const parsed = learningResourceSchema.safeParse({
        type,
        title: title || preview.title || url,
        url: url || undefined,
        totalVideos: preview.videos.length,
        studyEstimateMin: Math.max(1, Number(perVideo) || 20) * preview.videos.length,
      });
      if (!parsed.success) {
        setError(firstFormError(parsed.error.issues, t, { title: t.learn.titleLabel }));
        return;
      }
      const resource = addLearningResource(projectId, parsed.data);
      const each = Math.max(1, Number(perVideo) || 20);
      preview.videos.forEach((v, i) => {
        addLearningUnit(projectId, resource.id, {
          title: v.title,
          kind: "video",
          order: i,
          estMin: each,
        });
      });
      onClose();
      return;
    }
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
    const resource = addLearningResource(projectId, parsed.data);
    if (type === "youtube_video" && url) {
      addLearningUnit(projectId, resource.id, { title: parsed.data.title, kind: "video", order: 0, estMin: Number(est) });
    }
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} title={t.learn.addResource}>
      <div className="flex flex-col gap-3">
        <div>
          <Label>{t.learn.typeLabel}</Label>
          <Select
            value={type}
            onChange={(v) => { setType(v as LearningResourceType); setPreview(null); setFetchError(null); }}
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
          <div className="flex gap-2">
            <Input id="lres-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder={t.learn.urlPh} dir="ltr" className="flex-1" />
            {isPlaylist && (
              <Button variant="outline" onClick={fetchPlaylist} disabled={fetching || !url.trim()}>
                {fetching ? t.learn.ytFetching : t.learn.ytFetch}
              </Button>
            )}
          </div>
        </div>
        {fetchError && <FieldError message={fetchError} />}
        {isPlaylist && preview && preview.videos.length > 0 && (
          <div className="flex flex-col gap-1 rounded-lg border p-2">
            <p className="text-xs font-bold" dir="auto">
              {preview.title} · {num(preview.videos.length)} {t.learn.ytVideos}
            </p>
            <p className="text-[11px] text-muted-foreground">{t.learn.ytLimitedNote}</p>
            <ul className="max-h-36 overflow-y-auto text-xs">
              {preview.videos.slice(0, 15).map((v) => (
                <li key={v.videoId} className="truncate py-0.5" dir="auto">· {v.title}</li>
              ))}
            </ul>
            <div>
              <Label htmlFor="lres-pervideo">{t.learn.ytEstPerVideo}</Label>
              <Input id="lres-pervideo" type="number" min={1} value={perVideo} onChange={(e) => setPerVideo(e.target.value)} className="max-w-28" />
            </div>
          </div>
        )}
        <div>
          <Label htmlFor="lres-title">{t.learn.titleLabel}</Label>
          <Input id="lres-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.learn.resourceTitlePh} autoFocus />
        </div>
        {!isPlaylist && (
          <div>
            <Label htmlFor="lres-est">{t.learn.estLabel}</Label>
            <Input id="lres-est" type="number" min={1} value={est} onChange={(e) => setEst(e.target.value)} />
          </div>
        )}
        <FieldError message={error ?? undefined} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>{t.common.cancel}</Button>
          <Button variant="accent" onClick={submit} disabled={isPlaylist && !preview && !title}>{t.common.save}</Button>
        </div>
      </div>
    </Dialog>
  );
}
