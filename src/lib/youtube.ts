export interface ChannelConfig {
  id: string;
  slug: "finanzas" | "ia";
  name: string;
  handle: string;
  url: string;
  category: string;
  accent: string;
  badgeBg: string;
  initials: string;
}

export interface VideoItem {
  id: string;
  title: string;
  description: string;
  publishedAt: string;
  publishedText?: string;
  updatedAt: string;
  thumbnail: string;
  url: string;
  views: number;
  viewsText?: string;
  likes: number;
  duration?: string;
  isShort: boolean;
  isLive: boolean;
  channelId: string;
  channelSlug: "finanzas" | "ia";
  channelName: string;
}

export interface LiveStreamInfo {
  channelId: string;
  channelSlug: "finanzas" | "ia";
  channelName: string;
  videoId: string;
  title: string;
  thumbnail: string;
  url: string;
}

export interface YouTubeSyncResponse {
  channels: (ChannelConfig & {
    isLive: boolean;
    liveVideoId: string | null;
    videoCount: number;
  })[];
  videos: VideoItem[];
  liveStreams: LiveStreamInfo[];
  syncedAt: string;
}

export const CHANNELS: ChannelConfig[] = [
  {
    id: "UCeCGQc8k7pLRs2tJm0CDJ-Q",
    slug: "finanzas",
    name: "Matiascyt Finanzas",
    handle: "@matiascytfinanzas",
    url: "https://www.youtube.com/channel/UCeCGQc8k7pLRs2tJm0CDJ-Q",
    category: "Finanzas",
    accent: "#10b981",
    badgeBg: "rgba(16, 185, 129, 0.14)",
    initials: "MF",
  },
  {
    id: "UCpH3emcCyPjWYnnmKaTui9g",
    slug: "ia",
    name: "Matiascyt IALab",
    handle: "@mtialab",
    url: "https://www.youtube.com/@mtialab",
    category: "Inteligencia Artificial",
    accent: "#8b5cf6",
    badgeBg: "rgba(139, 92, 246, 0.16)",
    initials: "IA",
  },
];

// Last-good in-memory cache so a transient YouTube hiccup never shows 0 videos
let lastGoodResponse: YouTubeSyncResponse | null = null;

function decodeXml(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

function matchTag(xml: string, tag: string): string {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i");
  const m = xml.match(regex);
  return m ? decodeXml(m[1].trim()) : "";
}

function parseViewsFromText(text?: string): number {
  if (!text) return 0;
  const clean = text.toLowerCase().replace(/\./g, "").replace(/,/g, ".");
  const m = clean.match(/([\d.]+)\s*(k|mil|m)?/);
  if (!m) return 0;
  let num = parseFloat(m[1]);
  if (isNaN(num)) return 0;
  if (m[2] === "k" || m[2] === "mil") num *= 1000;
  if (m[2] === "m") num *= 1_000_000;
  return Math.round(num);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function extractText(obj: any): string {
  if (!obj) return "";
  if (typeof obj === "string") return obj;
  if (obj.simpleText) return obj.simpleText;
  if (Array.isArray(obj.runs)) {
    return obj.runs.map((r: any) => r.text || "").join("");
  }
  if (obj.content) return obj.content;
  return "";
}

function collectInnerTubeVideos(
  node: any,
  channel: ChannelConfig,
  forceShort: boolean,
  out: Map<string, VideoItem>
) {
  if (!node || typeof node !== "object") return;

  // Standard videoRenderer
  if (node.videoRenderer && node.videoRenderer.videoId) {
    const v = node.videoRenderer;
    const id = v.videoId as string;
    const title = extractText(v.title) || "Video sin título";
    const viewsText = extractText(v.viewCountText) || extractText(v.shortViewCountText);
    const publishedText = extractText(v.publishedTimeText);
    const duration = extractText(v.lengthText);
    const isLive =
      Boolean(v.badges?.some((b: any) => b?.metadataBadgeRenderer?.style === "BADGE_STYLE_TYPE_LIVE_NOW")) ||
      /en vivo|watching now/i.test(viewsText);

    if (!out.has(id)) {
      out.set(id, {
        id,
        title,
        description: extractText(v.descriptionSnippet) || "",
        publishedAt: "",
        publishedText: publishedText || (isLive ? "En vivo ahora" : ""),
        updatedAt: new Date().toISOString(),
        thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        url: forceShort
          ? `https://www.youtube.com/shorts/${id}`
          : `https://www.youtube.com/watch?v=${id}`,
        views: parseViewsFromText(viewsText),
        viewsText,
        likes: 0,
        duration,
        isShort: forceShort || /#shorts?\b/i.test(title),
        isLive,
        channelId: channel.id,
        channelSlug: channel.slug,
        channelName: channel.name,
      });
    }
    return;
  }

  // Shorts lockup (shortsLockupViewModel)
  if (node.shortsLockupViewModel) {
    const s = node.shortsLockupViewModel;
    const id = s?.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId;
    if (id && !out.has(id)) {
      const title =
        extractText(s?.overlayMetadata?.primaryText) ||
        s?.accessibilityText?.split(",")[0] ||
        "Short";
      const viewsText = extractText(s?.overlayMetadata?.secondaryText);
      out.set(id, {
        id,
        title,
        description: "",
        publishedAt: "",
        publishedText: "Short",
        updatedAt: new Date().toISOString(),
        thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        url: `https://www.youtube.com/shorts/${id}`,
        views: parseViewsFromText(viewsText),
        viewsText,
        likes: 0,
        isShort: true,
        isLive: false,
        channelId: channel.id,
        channelSlug: channel.slug,
        channelName: channel.name,
      });
    }
    return;
  }

  // Modern lockupViewModel (used on newer YouTube channels like Matiascyt IALab)
  if (node.lockupViewModel && node.lockupViewModel.contentId) {
    const l = node.lockupViewModel;
    const id = l.contentId as string;
    if (/^[a-zA-Z0-9_-]{11}$/.test(id) && !out.has(id)) {
      const meta = l?.metadata?.lockupMetadataViewModel;
      const title = extractText(meta?.title) || "Video sin título";
      const rows = meta?.metadata?.contentMetadataViewModel?.metadataRows || [];
      const parts: string[] = [];
      for (const row of rows) {
        for (const p of row?.metadataParts || []) {
          const t = extractText(p?.text);
          if (t) parts.push(t);
        }
      }
      const viewsText = parts.find((p) => /vista|view/i.test(p)) || "";
      const publishedText = parts.find((p) => /hace|ago|vivo|live/i.test(p)) || "";
      const isLive = /en vivo|watching now/i.test(viewsText + " " + publishedText);

      out.set(id, {
        id,
        title,
        description: "",
        publishedAt: "",
        publishedText: publishedText || (isLive ? "En vivo ahora" : ""),
        updatedAt: new Date().toISOString(),
        thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        url: forceShort
          ? `https://www.youtube.com/shorts/${id}`
          : `https://www.youtube.com/watch?v=${id}`,
        views: parseViewsFromText(viewsText),
        viewsText,
        likes: 0,
        isShort: forceShort || /#shorts?\b/i.test(title),
        isLive,
        channelId: channel.id,
        channelSlug: channel.slug,
        channelName: channel.name,
      });
    }
    return;
  }

  // Legacy reelItemRenderer (Shorts)
  if (node.reelItemRenderer && node.reelItemRenderer.videoId) {
    const r = node.reelItemRenderer;
    const id = r.videoId as string;
    if (!out.has(id)) {
      const title = extractText(r.headline) || "Short";
      const viewsText = extractText(r.viewCountText);
      out.set(id, {
        id,
        title,
        description: "",
        publishedAt: "",
        publishedText: "Short",
        updatedAt: new Date().toISOString(),
        thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        url: `https://www.youtube.com/shorts/${id}`,
        views: parseViewsFromText(viewsText),
        viewsText,
        likes: 0,
        isShort: true,
        isLive: false,
        channelId: channel.id,
        channelSlug: channel.slug,
        channelName: channel.name,
      });
    }
    return;
  }

  if (Array.isArray(node)) {
    for (const item of node) {
      collectInnerTubeVideos(item, channel, forceShort, out);
    }
  } else {
    for (const key of Object.keys(node)) {
      collectInnerTubeVideos(node[key], channel, forceShort, out);
    }
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

async function fetchInnerTubeTab(
  channel: ChannelConfig,
  params: string,
  forceShort: boolean
): Promise<Map<string, VideoItem>> {
  const out = new Map<string, VideoItem>();
  try {
    const res = await fetch("https://www.youtube.com/youtubei/v1/browse", {
      method: "POST",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "es-419,es;q=0.9",
        Origin: "https://www.youtube.com",
        Referer: "https://www.youtube.com/",
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: "WEB",
            clientVersion: "2.20241120.01.00",
            hl: "es-419",
            gl: "AR",
          },
        },
        browseId: channel.id,
        params,
      }),
    });

    if (!res.ok) return out;
    const json = await res.json();
    collectInnerTubeVideos(json, channel, forceShort, out);
  } catch {
    // ignore and let other sources fill
  }
  return out;
}

async function fetchChannelRSS(channel: ChannelConfig): Promise<Map<string, VideoItem>> {
  const out = new Map<string, VideoItem>();
  try {
    const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channel.id}`;
    const res = await fetch(feedUrl, {
      cache: "no-store",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "application/xml, text/xml, */*",
      },
    });
    if (!res.ok) return out;
    const xml = await res.text();
    const entries = xml.match(/<entry>[\s\S]*?<\/entry>/gi) || [];

    for (const entry of entries) {
      const videoId = matchTag(entry, "yt:videoId");
      if (!videoId) continue;
      const title = matchTag(entry, "title");
      const publishedAt = matchTag(entry, "published");
      const updatedAt = matchTag(entry, "updated");
      const description = matchTag(entry, "media:description");
      const linkMatch = entry.match(/<link[^>]+href="([^"]+)"/i);
      const url = linkMatch
        ? linkMatch[1]
        : `https://www.youtube.com/watch?v=${videoId}`;
      const viewsMatch = entry.match(/views="(\d+)"/i);
      const views = viewsMatch ? parseInt(viewsMatch[1], 10) : 0;
      const likesMatch = entry.match(/count="(\d+)"/i);
      const likes = likesMatch ? parseInt(likesMatch[1], 10) : 0;
      const isShort = url.includes("/shorts/") || /#shorts?\b/i.test(title);

      out.set(videoId, {
        id: videoId,
        title,
        description,
        publishedAt,
        updatedAt,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        url,
        views,
        likes,
        isShort,
        isLive: false,
        channelId: channel.id,
        channelSlug: channel.slug,
        channelName: channel.name,
      });
    }
  } catch {
    // ignore
  }
  return out;
}

export async function fetchChannelVideos(channel: ChannelConfig): Promise<VideoItem[]> {
  // Fetch Videos tab, Shorts tab, Streams tab via InnerTube + RSS in parallel
  const [videosTab, shortsTab, rssMap] = await Promise.all([
    fetchInnerTubeTab(channel, "EgZ2aWRlb3PyBgQKAjoA", false),
    fetchInnerTubeTab(channel, "EgZzaG9ydHPyBgUKA5oBAA%3D%3D", true),
    fetchChannelRSS(channel),
  ]);

  const merged = new Map<string, VideoItem>();

  // 1. Add InnerTube videos first (preserves newest-first channel order)
  for (const [id, v] of videosTab.entries()) {
    merged.set(id, v);
  }
  // 2. Add InnerTube Shorts
  for (const [id, v] of shortsTab.entries()) {
    if (!merged.has(id)) {
      merged.set(id, v);
    } else {
      const existing = merged.get(id)!;
      existing.isShort = true;
    }
  }
  // 3. Enrich with RSS exact metadata (publishedAt, likes, full description) or add if missing
  for (const [id, rss] of rssMap.entries()) {
    if (merged.has(id)) {
      const existing = merged.get(id)!;
      existing.publishedAt = rss.publishedAt || existing.publishedAt;
      existing.description = rss.description || existing.description;
      existing.likes = rss.likes || existing.likes;
      if (rss.views > existing.views) existing.views = rss.views;
    } else {
      merged.set(id, rss);
    }
  }

  return Array.from(merged.values());
}

export async function checkChannelLive(channel: ChannelConfig): Promise<LiveStreamInfo | null> {
  try {
    const liveUrl = `https://www.youtube.com/channel/${channel.id}/live`;
    const res = await fetch(liveUrl, {
      cache: "no-store",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "es-419,es;q=0.9",
        Cookie: "SOCS=CAESHAgBEhJnd3NfMjAyNDAxMDEtMF9SQzIaAmVzIAEaBgiA_LyaBg",
      },
    });
    if (!res.ok) return null;
    const html = await res.text();

    const isLiveNow =
      html.includes('"isLiveNow":true') ||
      (html.includes('"isLive":true') && html.includes('"liveBroadcastDetails"'));

    if (!isLiveNow) return null;

    const canonicalMatch = html.match(
      /<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})"/
    );
    const videoIdMatch = canonicalMatch || html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
    if (!videoIdMatch) return null;

    const videoId = videoIdMatch[1];
    const titleMatch =
      html.match(/<meta name="title" content="([^"]+)"/) ||
      html.match(/<title>(.*?) - YouTube<\/title>/);
    const title = titleMatch
      ? decodeXml(titleMatch[1])
      : `Transmisión en vivo — ${channel.name}`;

    return {
      channelId: channel.id,
      channelSlug: channel.slug,
      channelName: channel.name,
      videoId,
      title,
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      url: `https://www.youtube.com/watch?v=${videoId}`,
    };
  } catch {
    return null;
  }
}

export async function syncAllChannels(): Promise<YouTubeSyncResponse> {
  const results = await Promise.all(
    CHANNELS.map(async (channel) => {
      const [videos, live] = await Promise.all([
        fetchChannelVideos(channel),
        checkChannelLive(channel),
      ]);
      return { channel, videos, live };
    })
  );

  const liveStreams: LiveStreamInfo[] = [];
  const allVideos: VideoItem[] = [];

  const channels = results.map(({ channel, videos, live }) => {
    // Also detect live videos already flagged by InnerTube
    const innerTubeLive = videos.find((v) => v.isLive);
    const effectiveLive: LiveStreamInfo | null =
      live ||
      (innerTubeLive
        ? {
            channelId: channel.id,
            channelSlug: channel.slug,
            channelName: channel.name,
            videoId: innerTubeLive.id,
            title: innerTubeLive.title,
            thumbnail: innerTubeLive.thumbnail,
            url: innerTubeLive.url,
          }
        : null);

    if (effectiveLive) {
      liveStreams.push(effectiveLive);
      const existing = videos.find((v) => v.id === effectiveLive.videoId);
      if (existing) {
        existing.isLive = true;
      } else {
        videos.unshift({
          id: effectiveLive.videoId,
          title: effectiveLive.title,
          description: `Transmisión en vivo ahora mismo en ${channel.name}.`,
          publishedAt: new Date().toISOString(),
          publishedText: "En vivo ahora",
          updatedAt: new Date().toISOString(),
          thumbnail: `https://i.ytimg.com/vi/${effectiveLive.videoId}/hqdefault.jpg`,
          url: effectiveLive.url,
          views: 0,
          likes: 0,
          isShort: false,
          isLive: true,
          channelId: channel.id,
          channelSlug: channel.slug,
          channelName: channel.name,
        });
      }
    }
    allVideos.push(...videos);
    return {
      ...channel,
      isLive: Boolean(effectiveLive),
      liveVideoId: effectiveLive ? effectiveLive.videoId : null,
      videoCount: videos.length,
    };
  });

  // Sort: live first, then items with exact publishedAt newest-first, keeping InnerTube order for older items
  allVideos.sort((a, b) => {
    if (a.isLive && !b.isLive) return -1;
    if (!a.isLive && b.isLive) return 1;
    const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
    const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
    if (ta && tb) return tb - ta;
    if (ta && !tb) return -1;
    if (!ta && tb) return 1;
    return 0;
  });

  const response: YouTubeSyncResponse = {
    channels,
    videos: allVideos,
    liveStreams,
    syncedAt: new Date().toISOString(),
  };

  if (allVideos.length > 0) {
    lastGoodResponse = response;
    return response;
  }

  // Never return empty if we have a previous good sync
  if (lastGoodResponse) {
    return {
      ...lastGoodResponse,
      syncedAt: new Date().toISOString(),
    };
  }

  return response;
}
