/** Pure YouTube URL + RSS helpers (no network, no React). */

export interface PlaylistVideo {
  videoId: string;
  title: string;
  url: string;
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
