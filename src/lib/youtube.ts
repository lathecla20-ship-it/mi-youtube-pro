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
  updatedAt: string;
  thumbnail: string;
  url: string;
  views: number;
  likes: number;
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

export async function fetchChannelVideos(channel: ChannelConfig): Promise<VideoItem[]> {
  const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channel.id}`;
  const res = await fetch(feedUrl, {
    cache: "no-store",
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    },
  });

  if (!res.ok) return [];
  const xml = await res.text();
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/gi) || [];

  return entries.map((entry) => {
    const videoId = matchTag(entry, "yt:videoId");
    const title = matchTag(entry, "title");
    const publishedAt = matchTag(entry, "published");
    const updatedAt = matchTag(entry, "updated");
    const description = matchTag(entry, "media:description");

    const linkMatch = entry.match(/<link[^>]+href="([^"]+)"/i);
    const url = linkMatch ? linkMatch[1] : `https://www.youtube.com/watch?v=${videoId}`;

    const viewsMatch = entry.match(/views="(\d+)"/i);
    const views = viewsMatch ? parseInt(viewsMatch[1], 10) : 0;

    const likesMatch = entry.match(/count="(\d+)"/i);
    const likes = likesMatch ? parseInt(likesMatch[1], 10) : 0;

    const isShort = url.includes("/shorts/") || /#shorts?\b/i.test(title);
    const thumbnail = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

    return {
      id: videoId,
      title,
      description,
      publishedAt,
      updatedAt,
      thumbnail,
      url,
      views,
      likes,
      isShort,
      isLive: false,
      channelId: channel.id,
      channelSlug: channel.slug,
      channelName: channel.name,
    };
  }).filter((v) => Boolean(v.id));
}

export async function checkChannelLive(channel: ChannelConfig): Promise<LiveStreamInfo | null> {
  try {
    const liveUrl = `https://www.youtube.com/channel/${channel.id}/live`;
    const res = await fetch(liveUrl, {
      cache: "no-store",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
    });
    if (!res.ok) return null;
    const html = await res.text();

    const isLiveNow =
      html.includes('"isLiveNow":true') ||
      (html.includes('"isLive":true') && html.includes('"liveBroadcastDetails"'));

    if (!isLiveNow) return null;

    const canonicalMatch = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})"/);
    const videoIdMatch = canonicalMatch || html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
    if (!videoIdMatch) return null;

    const videoId = videoIdMatch[1];
    const titleMatch = html.match(/<meta name="title" content="([^"]+)"/) || html.match(/<title>(.*?) - YouTube<\/title>/);
    const title = titleMatch ? decodeXml(titleMatch[1]) : `Transmisión en vivo — ${channel.name}`;

    return {
      channelId: channel.id,
      channelSlug: channel.slug,
      channelName: channel.name,
      videoId,
      title,
      thumbnail: `https://i.ytimg.com/vi/${videoId}/maxresdefault_live.jpg`,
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
    if (live) {
      liveStreams.push(live);
      const existing = videos.find((v) => v.id === live.videoId);
      if (existing) {
        existing.isLive = true;
      } else {
        videos.unshift({
          id: live.videoId,
          title: live.title,
          description: `Transmisión en vivo ahora mismo en ${channel.name}.`,
          publishedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          thumbnail: `https://i.ytimg.com/vi/${live.videoId}/hqdefault.jpg`,
          url: live.url,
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
      isLive: Boolean(live),
      liveVideoId: live ? live.videoId : null,
      videoCount: videos.length,
    };
  });

  // Sort: live first, then newest publishedAt descending
  allVideos.sort((a, b) => {
    if (a.isLive && !b.isLive) return -1;
    if (!a.isLive && b.isLive) return 1;
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });

  return {
    channels,
    videos: allVideos,
    liveStreams,
    syncedAt: new Date().toISOString(),
  };
}
