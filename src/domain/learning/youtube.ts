/** Pure YouTube URL + RSS helpers (no network, no React). */

export interface PlaylistVideo {
  videoId: string;
  title: string;
  url: string;
  /** Playback length in seconds (page scrape only; RSS has none). */
  durationSec?: number;
}

/** Extract a playlist ID (?list=) or video ID from common YouTube URL shapes. */
export function parseYouTubeUrl(input: string): { playlistId?: string; videoId?: string } {
  const raw = input.trim();
  if (!raw) return {};
  let url: URL | null = null;
  try {
    url = new URL(raw);
  } catch {
    // Bare IDs: PL... playlist id or 11-char video id.
    if (/^PL[\w-]{16,}$/.test(raw)) return { playlistId: raw };
    if (/^[\w-]{11}$/.test(raw)) return { videoId: raw };
    return {};
  }
  const list = url.searchParams.get("list");
  const v = url.searchParams.get("v");
  const out: { playlistId?: string; videoId?: string } = {};
  if (list) out.playlistId = list;
  if (v) out.videoId = v;
  const parts = url.pathname.split("/").filter(Boolean);
  if (!v && (url.hostname.includes("youtu.be") || parts[0] === "shorts" || parts[0] === "embed") && parts.length > 0) {
    const last = parts[parts.length - 1];
    if (last && /^[\w-]{11}$/.test(last)) out.videoId = last;
  }
  return out;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/** Minimal RSS parsing — no XML dependency for a handful of fields. */
export function parsePlaylistRss(xml: string): { title: string; videos: PlaylistVideo[] } {
  const feedTitle = decodeEntities(xml.match(/<feed[\s>][\s\S]*?<title>([\s\S]*?)<\/title>/)?.[1]?.trim() ?? "");
  const videos: PlaylistVideo[] = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const body = m[1];
    const videoId = body.match(/<yt:videoId>([\s\S]*?)<\/yt:videoId>/)?.[1]?.trim();
    const title = decodeEntities(body.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() ?? "");
    if (videoId) videos.push({ videoId, title: title || videoId, url: `https://www.youtube.com/watch?v=${videoId}` });
  }
  return { title: feedTitle, videos };
}

/** "12:34" / "1:02:03" → seconds. Null when unparseable. */
export function parseLengthText(s: string): number | null {
  const parts = s.trim().split(":").map((p) => Number(p));
  if (parts.length < 2 || parts.length > 3 || parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0]! * 60 + parts[1]!;
  return parts[0]! * 3600 + parts[1]! * 60 + parts[2]!;
}

/** mm:ss / h:mm:ss display for a second count. */
export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(r).padStart(2, "0")}`;
}

/** Append a start-at timestamp to a watch URL (leaves other URLs intact). */
export function watchUrlAt(base: string, sec: number): string {
  const t = Math.max(0, Math.floor(sec));
  try {
    const u = new URL(base);
    if (!/(^|\.)(youtube\.com|youtu\.be)$/.test(u.hostname)) return base;
    u.searchParams.set("t", `${t}s`);
    return u.toString();
  } catch {
    return base;
  }
}
/** Parse "mm:ss" / "h:mm:ss" / plain minutes → seconds. Null when unparseable. */
export function parseDurationInput(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  if (t.includes(":")) return parseLengthText(t);
  const mins = Number(t);
  if (!Number.isFinite(mins) || mins <= 0) return null;
  return Math.round(mins * 60);
}

/**
 * Extract the balanced `ytInitialData = {...}` JSON from a YouTube page.
 * A brace scanner (string-aware) is used instead of a lazy regex so nested
 * `};` sequences can't cut the payload short.
 */
export function extractInitialData(html: string): unknown | null {
  const key = "var ytInitialData = ";
  const start = html.indexOf(key);
  if (start < 0) return null;
  let i = start + key.length;
  while (i < html.length && /\s/.test(html[i]!)) i++;
  if (html[i] !== "{") return null;
  let depth = 0;
  let inStr: string | null = null;
  let esc = false;
  for (let j = i; j < html.length; j++) {
    const c = html[j]!;
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === inStr) inStr = null;
    } else if (c === '"' || c === "'") {
      inStr = c;
    } else if (c === "{") {
      depth++;
    } else if (c === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(i, j + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

interface VideoRenderer {
  videoId?: string;
  title?: { runs?: { text?: string }[] };
  lengthText?: { simpleText?: string };
  lengthSeconds?: string;
}

function rendererToVideo(r: VideoRenderer): PlaylistVideo | null {
  if (!r.videoId || !/^[\w-]{11}$/.test(r.videoId)) return null;
  const title = r.title?.runs?.map((x) => x.text ?? "").join("") || r.videoId;
  const rawLen = r.lengthText?.simpleText ?? r.lengthSeconds ?? "";
  const durationSec = rawLen !== "" ? (/^\d+$/.test(rawLen) ? Number(rawLen) : parseLengthText(rawLen)) ?? undefined : undefined;
  return {
    videoId: r.videoId,
    title,
    url: `https://www.youtube.com/watch?v=${r.videoId}`,
    ...(durationSec != null ? { durationSec } : {}),
  };
}

/**
 * Walk `ytInitialData` for playlist/watch-page video renderers.
 * Handles playlistVideoListRenderer (playlist page), richGridRenderer and
 * plain videoRenderer lists; dedupes by videoId, order preserved.
 */
export function extractPlaylistFromData(data: unknown): { title: string; videos: PlaylistVideo[] } {
  const videos: PlaylistVideo[] = [];
  const seen = new Set<string>();
  let title = "";
  const push = (r: VideoRenderer) => {
    const v = rendererToVideo(r);
    if (v && !seen.has(v.videoId)) {
      seen.add(v.videoId);
      videos.push(v);
    }
  };
  const walk = (node: unknown, depth: number) => {
    if (node == null || depth > 40) return;
    if (Array.isArray(node)) {
      for (const x of node) walk(x, depth + 1);
      return;
    }
    if (typeof node !== "object") return;
    const o = node as Record<string, unknown>;
    const plr = o.playlistVideoRenderer as VideoRenderer | undefined;
    if (plr?.videoId) push(plr);
    const vr = o.videoRenderer as VideoRenderer | undefined;
    if (vr?.videoId) push(vr);
    const gvr = o.gridVideoRenderer as VideoRenderer | undefined;
    if (gvr?.videoId) push(gvr);
    if (!title) {
      const header = o.playlistHeaderRenderer as { title?: { simpleText?: string; runs?: { text?: string }[] } } | undefined;
      if (header?.title) {
        title = header.title.simpleText ?? header.title.runs?.map((x) => x.text ?? "").join("") ?? "";
      }
    }
    for (const v of Object.values(o)) walk(v, depth + 1);
  };
  walk(data, 0);
  return { title, videos };
}

/** Playlist title + videos straight from page HTML (null when unusable). */
export function extractPlaylistFromHtml(html: string): { title: string; videos: PlaylistVideo[] } | null {
  const data = extractInitialData(html);
  if (!data) return null;
  const out = extractPlaylistFromData(data);
  return out.videos.length > 0 ? out : null;
}

/** Total video count from the playlist header ("50 videos"), if present. */
export function extractPlaylistTotal(data: unknown): number | null {
  let total: number | null = null;
  const walk = (node: unknown, depth: number): void => {
    if (node == null || depth > 40 || total != null) return;
    if (Array.isArray(node)) {
      for (const x of node) walk(x, depth + 1);
      return;
    }
    if (typeof node !== "object") return;
    const o = node as Record<string, unknown>;
    const header = o.playlistHeaderRenderer as
      | { stats?: { runs?: { text?: string }[] }[]; briefStats?: { runs?: { text?: string }[] }[] }
      | undefined;
    if (header) {
      const text = [...(header.stats ?? []), ...(header.briefStats ?? [])]
        .flatMap((s) => s.runs ?? [])
        .map((r) => r.text ?? "")
        .join("");
      const m = text.replace(/,/g, "").match(/(\d+)\s*\S*/);
      if (m) {
        const n = Number(m[1]);
        if (Number.isFinite(n) && n > 0) total = n;
      }
    }
    for (const v of Object.values(o)) walk(v, depth + 1);
  };
  walk(data, 0);
  return total;
}

function continuationTokenIn(obj: Record<string, unknown>): string | null {
  const conts = obj.continuations as { nextContinuationData?: { continuation?: string }; reloadContinuationData?: { continuation?: string } }[] | undefined;
  if (Array.isArray(conts)) {
    for (const c of conts) {
      const t = c.nextContinuationData?.continuation ?? c.reloadContinuationData?.continuation;
      if (typeof t === "string" && t) return t;
    }
  }
  const endpoint = (obj.continuationItemRenderer as { continuationEndpoint?: { continuationCommand?: { token?: string } } } | undefined)
    ?.continuationEndpoint?.continuationCommand?.token;
  return typeof endpoint === "string" && endpoint ? endpoint : null;
}

/** Continuation token for the rest of a playlist, if the page has more. */
export function extractContinuationToken(data: unknown): string | null {
  let found: string | null = null;
  const walk = (node: unknown, depth: number): void => {
    if (node == null || depth > 40 || found) return;
    if (Array.isArray(node)) {
      for (const x of node) walk(x, depth + 1);
      return;
    }
    if (typeof node !== "object") return;
    const o = node as Record<string, unknown>;
    if (o.playlistVideoListRenderer && typeof o.playlistVideoListRenderer === "object") {
      found = continuationTokenIn(o.playlistVideoListRenderer as Record<string, unknown>);
      if (found) return;
    }
    for (const v of Object.values(o)) walk(v, depth + 1);
  };
  walk(data, 0);
  return found;
}

export interface ContinuationPage {
  videos: PlaylistVideo[];
  token: string | null;
}

/** Items + next token from a browse-continuation response. */
export function parseContinuationItems(json: unknown): ContinuationPage {
  const videos: PlaylistVideo[] = [];
  let token: string | null = null;
  const actions = (json as { onResponseReceivedActions?: unknown })?.onResponseReceivedActions;
  if (!Array.isArray(actions)) return { videos, token };
  for (const a of actions) {
    const append = (a as { appendContinuationItemsAction?: { continuationItems?: unknown[] } })?.appendContinuationItemsAction;
    if (!append || !Array.isArray(append.continuationItems)) continue;
    for (const item of append.continuationItems) {
      if (typeof item !== "object" || item === null) continue;
      const o = item as Record<string, unknown>;
      const r = (o.playlistVideoRenderer ?? o.videoRenderer ?? o.gridVideoRenderer) as VideoRenderer | undefined;
      if (r?.videoId) {
        const v = rendererToVideo(r);
        if (v && !videos.some((x) => x.videoId === v.videoId)) videos.push(v);
      }
      token = token ?? continuationTokenIn(o);
    }
  }
  if (!token) token = extractContinuationToken(json);
  return { videos, token };
}

/** InnerTube web-client credentials embedded in a YouTube page. */
export function extractInnerTube(html: string): { key: string; version: string } | null {
  const key = html.match(/"INNERTUBE_API_KEY"\s*:\s*"([^"]+)"/)?.[1];
  if (!key) return null;
  const version = html.match(/"INNERTUBE_CLIENT_VERSION"\s*:\s*"([^"]+)"/)?.[1] ?? "2.20240101.00.00";
  return { key, version };
}

/** Tidy an imported video title: drop channel suffixes and hashtag trails. */
export function tidyVideoTitle(title: string): string {
  let t = title.replace(/\s+/g, " ").trim();
  const pipe = t.lastIndexOf(" | ");
  if (pipe > 0) t = t.slice(0, pipe).trim();
  t = t.replace(/(?:\s+#[\p{L}\p{N}_-]+)+\s*$/u, "").trim();
  if (t.length > 80) t = `${t.slice(0, 79).trimEnd()}…`;
  return t;
}

export interface BulkLine {
  videoId: string;
  url: string;
  title?: string;
  durationSec?: number;
}

/**
 * Parse a bulk-paste textarea: one video per line,
 * `URL | optional title | optional duration (mm:ss or minutes)`.
 * Lines without a recognizable video link are reported, never guessed.
 */
export function parseBulkLines(text: string): { lines: BulkLine[]; bad: string[] } {
  const lines: BulkLine[] = [];
  const bad: string[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const [urlPart = "", titlePart = "", durPart = ""] = line.split("|").map((p) => p.trim());
    const { videoId } = parseYouTubeUrl(urlPart);
    if (!videoId) {
      bad.push(line);
      continue;
    }
    const durationSec = durPart ? (parseDurationInput(durPart) ?? undefined) : undefined;
    lines.push({
      videoId,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      ...(titlePart ? { title: titlePart } : {}),
      ...(durationSec != null ? { durationSec } : {}),
    });
  }
  return { lines, bad };
}
