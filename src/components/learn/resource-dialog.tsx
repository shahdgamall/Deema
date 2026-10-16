"use client";

import { useState } from "react";
import { learningResourceSchema } from "@/domain/schemas";
import type { LearningResourceType } from "@/domain/types";
import { formatClock, parseBulkLines, tidyVideoTitle, type PlaylistVideo } from "@/domain/learning/youtube";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { firstFormError } from "@/i18n/validation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/empty-state";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

interface Preview {
  title: string;
  videos: PlaylistVideo[];
  source?: string;
  total?: number;
}

const STUDY_FACTOR = 1.5;

/** Study minutes for a video: real length × note-taking factor, min 1. */
function videoEstMin(durationSec: number | undefined, fallback: number, factor: number): number {
  if (durationSec != null && durationSec > 0) return Math.max(1, Math.ceil((durationSec / 60) * factor));
  return Math.max(1, fallback);
}

/**
 * Mounted fresh on every open, so initial useState values act as the reset.
 * Playlist fetch tries the fast feed first, then the full page (with real
 * durations). When fetching fails, bulk paste keeps every video one line
 * away — never video-by-video dialogs, never fabricated metadata.
 */
export function ResourceDialog({ open, onClose, projectId }: { open: boolean; onClose: () => void; projectId: string }) {
  const { addLearningResource, addLearningUnit } = useApp();
  const { t, num } = useT();
  const [title, setTitle] = useState("");
  const [type, setType] = useState<LearningResourceType>("pdf");
  const [url, setUrl] = useState("");
  const [est, setEst] = useState("60");
  const [perVideo, setPerVideo] = useState("20");
  const [factor, setFactor] = useState("1.5");
  const [minPerPage, setMinPerPage] = useState("2");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [bulk, setBulk] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isPlaylist = type === "youtube_playlist";
  const isVideo = type === "youtube_video" || isPlaylist;
  const isBook = type === "pdf" || type === "manual";
  const factorNum = Math.min(3, Math.max(1, Number(factor) || STUDY_FACTOR));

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
        setTitle((prev) => prev || data.title || data.videoId);
        setFetchError(null);
        return;
      }
      setPreview({ title: data.title ?? "", videos: data.videos ?? [], source: data.source, total: data.total });
      if (data.videos?.length === 0) setFetchError(t.learn.ytEmpty);
      // Prefill editable names, tidied; long channel-suffixed titles stay fixable.
      const init: Record<string, string> = {};
      for (const v of data.videos ?? []) init[v.videoId] = tidyVideoTitle(v.title);
      setNames(init);
      setTitle((prev) => prev || data.title || "");
    } catch {
      setFetchError(t.learn.ytError);
    } finally {
      setFetching(false);
    }
  };

  const createUnits = (resourceId: string, items: { title: string; url?: string; durationSec?: number }[], fallbackEach: number, baseOrder: number) => {
    items.forEach((v, i) => {
      addLearningUnit(projectId, resourceId, {
        title: v.title.slice(0, 140),
        kind: "video",
        order: baseOrder + i,
        startSec: 0,
        endSec: v.durationSec,
        durationSec: v.durationSec,
        url: v.url,
        estMin: videoEstMin(v.durationSec, fallbackEach, factorNum),
      });
    });
  };

  const submitPreview = () => {
    if (!preview || preview.videos.length === 0) return;
    const each = Math.max(1, Number(perVideo) || 20);
    const parsed = learningResourceSchema.safeParse({
      type,
      title: title || preview.title || url,
      url: url || undefined,
      totalVideos: preview.videos.length,
      studyEstimateMin: preview.videos.reduce((a, v) => a + videoEstMin(v.durationSec, each, factorNum), 0),
      studyFactor: factorNum,
    });
    if (!parsed.success) {
      setError(firstFormError(parsed.error.issues, t, { title: t.learn.titleLabel }));
      return;
    }
    const resource = addLearningResource(projectId, parsed.data);
    createUnits(
      resource.id,
      preview.videos.map((v) => ({ title: names[v.videoId] ?? tidyVideoTitle(v.title), url: v.url, durationSec: v.durationSec })),
      each,
      0,
    );
    onClose();
  };

  const submitBulk = async () => {
    const { lines, bad } = parseBulkLines(bulk);
    if (lines.length === 0) {
      setBulkMsg(bad.length > 0 ? `${num(bad.length)} ${t.learn.ytBulkBad}` : null);
      return;
    }
    setBulkBusy(true);
    try {
      // Resolve titles only for lines that lack one.
      const missing = [...new Set(lines.filter((l) => !l.title).map((l) => l.url))];
      const resolved = new Map<string, string>();
      if (missing.length > 0) {
        const res = await fetch("/api/youtube", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ urls: missing }),
        });
        const data = await res.json();
        for (const item of data.items ?? []) {
          if (item.videoId && item.title) resolved.set(item.videoId, item.title);
        }
      }
      const name = title || (isPlaylist ? url : "") || "YouTube";
      const parsed = learningResourceSchema.safeParse({
        type: isPlaylist ? "youtube_playlist" : "youtube_video",
        title: name.slice(0, 140),
        url: url || undefined,
        totalVideos: lines.length,
        studyEstimateMin: Math.max(lines.length, lines.reduce((a, l) => a + videoEstMin(l.durationSec, Number(perVideo) || 20, factorNum), 0)),
        studyFactor: factorNum,
      });
      if (!parsed.success) {
        setError(firstFormError(parsed.error.issues, t, { title: t.learn.titleLabel }));
        return;
      }
      const resource = addLearningResource(projectId, parsed.data);
      createUnits(
        resource.id,
        lines.map((l) => ({
          title: l.title ?? (resolved.get(l.videoId) ? tidyVideoTitle(resolved.get(l.videoId)!) : l.videoId),
          url: l.url,
          durationSec: l.durationSec,
        })),
        Number(perVideo) || 20,
        0,
      );
      const done = `${num(lines.length)} ${t.learn.ytBulkAdded}`;
      setBulkMsg(bad.length > 0 ? `${done} · ${num(bad.length)} ${t.learn.ytBulkBad}` : done);
      onClose();
    } finally {
      setBulkBusy(false);
    }
  };

  const submit = () => {
    if (isPlaylist && preview && preview.videos.length > 0) {
      submitPreview();
      return;
    }
    const parsed = learningResourceSchema.safeParse({
      type,
      title,
      url: url || undefined,
      studyEstimateMin: Number(est),
      ...(isVideo ? { studyFactor: factorNum } : {}),
      ...(isBook ? { minPerPage: Math.min(30, Math.max(0.25, Number(minPerPage) || 2)) } : {}),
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
            onChange={(v) => { setType(v as LearningResourceType); setPreview(null); setFetchError(null); setBulkMsg(null); }}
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
              {preview.title} · {num(preview.videos.length)}{preview.total != null && preview.total > preview.videos.length ? ` / ${num(preview.total)}` : ""} {t.learn.ytVideos}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {preview.total != null && preview.total > preview.videos.length
                ? t.learn.ytPartialNote
                : preview.source === "page" ? t.learn.ytFullNote : t.learn.ytLimitedNote}
            </p>
            <ul className="flex max-h-44 flex-col gap-1 overflow-y-auto">
              {preview.videos.map((v) => (
                <li key={v.videoId} className="flex items-center gap-1.5">
                  <Input
                    value={names[v.videoId] ?? v.title}
                    onChange={(e) => setNames((p) => ({ ...p, [v.videoId]: e.target.value }))}
                    aria-label={v.title}
                    dir="auto"
                    className="h-8 min-w-0 flex-1 text-xs"
                  />
                  {v.durationSec != null && (
                    <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground" dir="ltr">{formatClock(v.durationSec)}</span>
                  )}
                </li>
              ))}
            </ul>
            {preview.videos.some((v) => v.durationSec == null) && (
              <div>
                <Label htmlFor="lres-pervideo">{t.learn.ytEstPerVideo}</Label>
                <Input id="lres-pervideo" type="number" min={1} value={perVideo} onChange={(e) => setPerVideo(e.target.value)} className="max-w-28" />
              </div>
            )}
          </div>
        )}
        {isVideo && (
          <div className="flex flex-col gap-1 rounded-lg border p-2">
            <Label htmlFor="lres-bulk">{t.learn.ytBulkLabel}</Label>
            <Textarea
              id="lres-bulk"
              value={bulk}
              onChange={(e) => setBulk(e.target.value)}
              placeholder={t.learn.ytBulkPh}
              rows={3}
              dir="ltr"
              className="text-xs"
            />
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={submitBulk} disabled={bulkBusy || !bulk.trim()}>
                {t.learn.ytBulkAdd}
              </Button>
              {bulkMsg && <span className="text-[11px] text-muted-foreground" role="status">{bulkMsg}</span>}
            </div>
          </div>
        )}
        <div>
          <Label htmlFor="lres-title">{t.learn.titleLabel}</Label>
          <Input id="lres-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.learn.resourceTitlePh} autoFocus />
        </div>
        {isVideo && (
          <div>
            <Label htmlFor="lres-factor">{t.learn.ytFactor}</Label>
            <Input id="lres-factor" type="number" min={1} max={3} step={0.25} value={factor} onChange={(e) => setFactor(e.target.value)} className="max-w-28" dir="ltr" />
          </div>
        )}
        {isBook && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="lres-est">{t.learn.estLabel}</Label>
              <Input id="lres-est" type="number" min={1} value={est} onChange={(e) => setEst(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="lres-mpp">{t.learn.ytMinPerPage}</Label>
              <Input id="lres-mpp" type="number" min={0.25} max={30} step={0.25} value={minPerPage} onChange={(e) => setMinPerPage(e.target.value)} dir="ltr" />
            </div>
          </div>
        )}
        {!isVideo && !isBook && (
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
