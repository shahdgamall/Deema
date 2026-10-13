import { NextRequest } from "next/server";
import { parsePlaylistRss, parseYouTubeUrl } from "@/domain/learning/youtube";

export async function GET(request: NextRequest) {
  const input = request.nextUrl.searchParams.get("url") ?? request.nextUrl.searchParams.get("playlistId") ?? "";
  const { playlistId, videoId } = parseYouTubeUrl(input);
  if (!playlistId) {
    if (videoId) {
      return Response.json({ kind: "video", videoId, url: `https://www.youtube.com/watch?v=${videoId}` });
    }
    return Response.json({ error: "no-playlist-id" }, { status: 400 });
  }
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`, {
      headers: { "User-Agent": "DeemaLearningHub/1.0" },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return Response.json({ error: "fetch-failed", status: res.status }, { status: 502 });
    const xml = await res.text();
    if (!xml.includes("<entry")) return Response.json({ error: "empty-or-private" }, { status: 404 });
    const { title, videos } = parsePlaylistRss(xml);
    return Response.json({
      kind: "playlist",
      playlistId,
      title,
      videos,
      // The public feed only exposes recent items — durations are not
      // available without the credentialed Data API (see docs).
      limited: true,
    });
  } catch {
    return Response.json({ error: "network" }, { status: 502 });
  }
}
