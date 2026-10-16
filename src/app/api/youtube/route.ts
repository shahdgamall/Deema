import { NextRequest } from "next/server";
import { extractPlaylistFromHtml, parsePlaylistRss, parseYouTubeUrl } from "@/domain/learning/youtube";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

async function oEmbedTitle(watchUrl: string): Promise<string | null> {
  try {
    const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`, {
      headers: { "User-Agent": UA },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string };
    return typeof data.title === "string" && data.title.trim() ? data.title.trim() : null;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const input = request.nextUrl.searchParams.get("url") ?? request.nextUrl.searchParams.get("playlistId") ?? "";
  const { playlistId, videoId } = parseYouTubeUrl(input);
  if (!playlistId) {
    if (videoId) {
      const url = `https://www.youtube.com/watch?v=${videoId}`;
      const title = await oEmbedTitle(url);
      return Response.json({ kind: "video", videoId, url, ...(title ? { title } : {}) });
    }
    return Response.json({ error: "no-playlist-id" }, { status: 400 });
  }

  // 1) Free public feed — fast, but only recent items and no durations.
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`, {
      headers: { "User-Agent": "DeemaLearningHub/1.0" },
      next: { revalidate: 3600 },
    });
    if (res.ok) {
      const xml = await res.text();
      if (xml.includes("<entry")) {
        const { title, videos } = parsePlaylistRss(xml);
        if (videos.length > 0) {
          return Response.json({ kind: "playlist", playlistId, title, videos, source: "rss", limited: true });
        }
      }
    }
  } catch {
    // fall through to the page scrape
  }

  // 2) Playlist page scrape — full ordering plus real durations, still keyless.
  try {
    const res = await fetch(`https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`, {
      headers: {
        "User-Agent": UA,
        "Accept-Language": "en-US,en;q=0.9",
        Cookie: "CONSENT=YES+1",
      },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return Response.json({ error: "fetch-failed", status: res.status }, { status: 502 });
    const html = await res.text();
    const parsed = extractPlaylistFromHtml(html);
    if (!parsed) return Response.json({ error: "empty-or-private" }, { status: 404 });
    return Response.json({
      kind: "playlist",
      playlistId,
      title: parsed.title,
      videos: parsed.videos,
      source: "page",
      limited: false,
    });
  } catch {
    return Response.json({ error: "network" }, { status: 502 });
  }
}

/**
 * Bulk title lookup for pasted video links: `{ urls: string[] }` →
 * `{ items: [{ url, videoId|null, title|null }] }`. oEmbed is free and
 * keyless; anything unresolvable keeps a null title (never fabricated).
 */
export async function POST(request: NextRequest) {
  let urls: unknown;
  try {
    urls = (await request.json()).urls;
  } catch {
    return Response.json({ error: "bad-json" }, { status: 400 });
  }
  if (!Array.isArray(urls) || urls.length > 100) {
    return Response.json({ error: "bad-urls" }, { status: 400 });
  }
  const items = await Promise.all(
    urls.map(async (u) => {
      const raw = typeof u === "string" ? u : "";
      const { videoId } = parseYouTubeUrl(raw);
      if (!videoId) return { url: raw, videoId: null, title: null };
      const watch = `https://www.youtube.com/watch?v=${videoId}`;
      return { url: watch, videoId, title: await oEmbedTitle(watch) };
    }),
  );
  return Response.json({ items });
}
