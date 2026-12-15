"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import {
  Search,
  Menu,
  Home,
  Radio,
  Flame,
  RefreshCw,
  ExternalLink,
  Play,
  Eye,
  Clock,
  Check,
  Share2,
  X,
  TrendingUp,
  Sparkles,
  Tv,
  ChevronLeft,
} from "lucide-react";
import type { VideoItem, YouTubeSyncResponse } from "@/lib/youtube";

function formatViews(views: number): string {
  if (!views) return "Nuevo";
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)} M vistas`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1)} K vistas`;
  return `${views} vistas`;
}

function formatRelativeDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "ahora mismo";
  if (mins < 60) return `hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `hace ${days} ${days === 1 ? "día" : "días"}`;
  const months = Math.floor(days / 30);
  if (months < 12) return `hace ${months} ${months === 1 ? "mes" : "meses"}`;
  const years = Math.floor(months / 12);
  return `hace ${years} ${years === 1 ? "año" : "años"}`;
}

function YouTubeLogo() {
  return (
    <div className="flex items-center gap-2 select-none">
      <div className="relative flex items-center justify-center w-9 h-6 rounded-[7px] bg-[#ff0000] shadow-[0_0_18px_rgba(255,0,0,0.45)]">
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white ml-0.5">
          <path d="M8 5v14l11-7z" />
        </svg>
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-[19px] font-bold tracking-tight text-white">
          Mi YouTube
        </span>
        <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-gradient-to-r from-red-600/90 to-violet-600/90 text-white shadow-sm">
          PRO
        </span>
      </div>
    </div>
  );
}

type NavSection = "home" | "live" | "shorts" | "finanzas" | "ia";
type PillFilter = "all" | "finanzas" | "ia" | "videos" | "shorts" | "live" | "popular";

export default function MiYouTubeApp({
  initialData,
}: {
  initialData: YouTubeSyncResponse;
}) {
  const [data, setData] = useState<YouTubeSyncResponse>(initialData);
  const [syncing, setSyncing] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [nav, setNav] = useState<NavSection>("home");
  const [pill, setPill] = useState<PillFilter>("all");
  const [search, setSearch] = useState("");
  const [selectedVideo, setSelectedVideo] = useState<VideoItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [descExpanded, setDescExpanded] = useState(false);

  const refreshFeed = useCallback(async (silent = false) => {
    if (!silent) setSyncing(true);
    try {
      const res = await fetch("/api/youtube", { cache: "no-store" });
      if (res.ok) {
        const json: YouTubeSyncResponse = await res.json();
        setData(json);
      }
    } catch {
      // Keep current data on transient error
    } finally {
      if (!silent) setSyncing(false);
    }
  }, []);

  // Auto-sync every 60 seconds so new uploads & live streams appear automatically
  useEffect(() => {
    const timer = setInterval(() => {
      refreshFeed(true);
    }, 60_000);
    return () => clearInterval(timer);
  }, [refreshFeed]);

  const handleNavChange = (next: NavSection) => {
    setNav(next);
    setSelectedVideo(null);
    if (next === "home") setPill("all");
    if (next === "live") setPill("live");
    if (next === "shorts") setPill("shorts");
    if (next === "finanzas") setPill("finanzas");
    if (next === "ia") setPill("ia");
  };

  const filteredVideos = useMemo(() => {
    let list = [...data.videos];

    if (pill === "finanzas") list = list.filter((v) => v.channelSlug === "finanzas");
    else if (pill === "ia") list = list.filter((v) => v.channelSlug === "ia");
    else if (pill === "shorts") list = list.filter((v) => v.isShort);
    else if (pill === "videos") list = list.filter((v) => !v.isShort);
    else if (pill === "live") list = list.filter((v) => v.isLive);
    else if (pill === "popular") list.sort((a, b) => b.views - a.views);

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.channelName.toLowerCase().includes(q) ||
          v.description.toLowerCase().includes(q)
      );
    }

    return list;
  }, [data.videos, pill, search]);

  const upNextVideos = useMemo(() => {
    if (!selectedVideo) return [];
    return data.videos.filter((v) => v.id !== selectedVideo.id).slice(0, 12);
  }, [data.videos, selectedVideo]);

  const copyVideoLink = async (video: VideoItem) => {
    try {
      await navigator.clipboard.writeText(video.url);
      setCopiedId(video.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  };

  const syncedTimeLabel = useMemo(() => {
    try {
      return new Date(data.syncedAt).toLocaleTimeString("es-AR", {
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "Ahora";
    }
  }, [data.syncedAt]);

  return (
    <div className="min-h-screen bg-[#0b0b0f] text-zinc-100 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 h-16 px-3 sm:px-5 bg-[#0b0b0f]/90 backdrop-blur-xl border-b border-white/[0.07] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            className="p-2 rounded-full hover:bg-white/10 text-zinc-300 transition"
            aria-label="Alternar menú"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            onClick={() => handleNavChange("home")}
            className="focus:outline-none"
          >
            <YouTubeLogo />
          </button>
        </div>

        {/* Search bar */}
        <div className="flex-1 max-w-xl hidden sm:flex items-center">
          <div className="relative w-full flex items-center">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar en Matiascyt Finanzas e IALab..."
              className="w-full h-10 pl-4 pr-20 rounded-full bg-[#14141a] border border-white/10 focus:border-violet-500/70 focus:outline-none text-sm text-zinc-100 placeholder:text-zinc-500 transition"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-12 p-1 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <div className="absolute right-1 h-8 w-10 rounded-full bg-white/[0.06] flex items-center justify-center text-zinc-400">
              <Search className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Right Status & Sync */}
        <div className="flex items-center gap-2 shrink-0">
          {data.liveStreams.length > 0 ? (
            <button
              onClick={() => {
                const live = data.liveStreams[0];
                const found = data.videos.find((v) => v.id === live.videoId);
                if (found) setSelectedVideo(found);
                else handleNavChange("live");
              }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-600/20 border border-red-500/50 text-red-400 text-xs font-semibold hover:bg-red-600/30 transition"
            >
              <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
              EN VIVO ({data.liveStreams.length})
            </button>
          ) : (
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-xs text-zinc-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Sync {syncedTimeLabel}</span>
            </div>
          )}

          <button
            onClick={() => refreshFeed(false)}
            disabled={syncing}
            title="Actualizar videos y estado en vivo ahora"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-medium text-zinc-200 transition disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin text-violet-400" : ""}`} />
            <span className="hidden sm:inline">Actualizar</span>
          </button>
        </div>
      </header>

      {/* Main Body */}
      <div className="flex flex-1 min-h-0">
        {/* Sidebar */}
        <aside
          className={`${
            sidebarOpen ? "w-60 px-3" : "w-0 px-0 overflow-hidden sm:w-[74px] sm:px-2"
          } shrink-0 border-r border-white/[0.06] bg-[#0d0d12] transition-all duration-200 py-4 flex flex-col gap-5`}
        >
          {/* Main Nav */}
          <nav className="flex flex-col gap-1">
            {[
              { id: "home" as NavSection, label: "Inicio", icon: Home },
              {
                id: "live" as NavSection,
                label: "En Vivo",
                icon: Radio,
                badge: data.liveStreams.length > 0 ? `${data.liveStreams.length}` : undefined,
              },
              { id: "shorts" as NavSection, label: "Shorts", icon: Flame },
            ].map((item) => {
              const Icon = item.icon;
              const active = nav === item.id && !selectedVideo;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavChange(item.id)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                    active
                      ? "bg-white/[0.1] text-white"
                      : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100"
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 shrink-0 ${
                      item.id === "live" && data.liveStreams.length > 0
                        ? "text-red-500"
                        : active
                        ? "text-white"
                        : "text-zinc-400"
                    }`}
                  />
                  {sidebarOpen && (
                    <span className="flex-1 text-left truncate">{item.label}</span>
                  )}
                  {sidebarOpen && item.badge && (
                    <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-red-600 text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Channels Section */}
          <div className="border-t border-white/[0.07] pt-4 flex flex-col gap-2">
            {sidebarOpen && (
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Mis 2 Canales
              </p>
            )}
            {data.channels.map((ch) => {
              const active = nav === ch.slug && !selectedVideo;
              return (
                <div key={ch.id} className="flex items-center gap-1">
                  <button
                    onClick={() => handleNavChange(ch.slug)}
                    className={`flex-1 flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-sm transition ${
                      active
                        ? "bg-white/[0.1] text-white"
                        : "text-zinc-300 hover:bg-white/[0.05]"
                    }`}
                  >
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 relative"
                      style={{
                        backgroundColor: ch.badgeBg,
                        color: ch.accent,
                        border: `1px solid ${ch.accent}44`,
                      }}
                    >
                      {ch.initials}
                      {ch.isLive && (
                        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-[#0d0d12]" />
                      )}
                    </div>
                    {sidebarOpen && (
                      <div className="min-w-0 flex-1 text-left">
                        <div className="text-[13px] font-medium truncate">
                          {ch.name}
                        </div>
                        <div className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                          <span>{ch.videoCount} videos</span>
                          {ch.isLive && (
                            <span className="text-red-400 font-semibold">• VIVO</span>
                          )}
                        </div>
                      </div>
                    )}
                  </button>
                  {sidebarOpen && (
                    <a
                      href={ch.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Abrir ${ch.name} en YouTube`}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>

          {/* Auto-Sync Card */}
          {sidebarOpen && (
            <div className="mt-auto p-3 rounded-xl bg-gradient-to-br from-violet-950/40 to-zinc-900/70 border border-violet-500/20">
              <div className="flex items-center gap-2 text-xs font-semibold text-violet-300 mb-1">
                <Sparkles className="w-3.5 h-3.5" />
                Auto-Actualización
              </div>
              <p className="text-[11px] leading-relaxed text-zinc-400">
                Conectado en vivo únicamente a tus 2 canales. Cada video nuevo o
                transmisión en directo aparece automáticamente cada 60s.
              </p>
            </div>
          )}
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 p-4 sm:p-6">
          {/* Mobile Search */}
          <div className="sm:hidden mb-4">
            <div className="relative flex items-center">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar en tus 2 canales..."
                className="w-full h-10 pl-4 pr-10 rounded-full bg-[#14141a] border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500/70"
              />
              <Search className="w-4 h-4 text-zinc-400 absolute right-3.5" />
            </div>
          </div>

          {selectedVideo ? (
            /* WATCH VIEW */
            <div className="max-w-[1440px] mx-auto">
              <button
                onClick={() => {
                  setSelectedVideo(null);
                  setDescExpanded(false);
                }}
                className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white mb-4 transition"
              >
                <ChevronLeft className="w-4 h-4" />
                Volver al feed de mis canales
              </button>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Player Column */}
                <div className="lg:col-span-8">
                  <div className="w-full aspect-video rounded-2xl overflow-hidden bg-black border border-white/10 shadow-2xl">
                    <iframe
                      src={`https://www.youtube.com/embed/${selectedVideo.id}?autoplay=1&rel=0`}
                      title={selectedVideo.title}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  </div>

                  <div className="mt-4">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      {selectedVideo.isLive && (
                        <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-bold uppercase tracking-wider">
                          EN VIVO
                        </span>
                      )}
                      {selectedVideo.isShort && (
                        <span className="px-2 py-0.5 rounded bg-pink-600/20 border border-pink-500/40 text-pink-300 text-[11px] font-semibold">
                          Short
                        </span>
                      )}
                      <span
                        className="px-2.5 py-0.5 rounded-full text-xs font-medium"
                        style={{
                          backgroundColor:
                            selectedVideo.channelSlug === "finanzas"
                              ? "rgba(16, 185, 129, 0.14)"
                              : "rgba(139, 92, 246, 0.16)",
                          color:
                            selectedVideo.channelSlug === "finanzas"
                              ? "#34d399"
                              : "#c4b5fd",
                        }}
                      >
                        {selectedVideo.channelName}
                      </span>
                    </div>

                    <h1 className="text-xl sm:text-2xl font-bold text-white leading-snug">
                      {selectedVideo.title}
                    </h1>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
                      <div className="flex items-center gap-4 text-xs sm:text-sm text-zinc-400">
                        <span className="flex items-center gap-1.5">
                          <Eye className="w-4 h-4" />
                          {formatViews(selectedVideo.views)}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Clock className="w-4 h-4" />
                          {formatRelativeDate(selectedVideo.publishedAt)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => copyVideoLink(selectedVideo)}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.07] hover:bg-white/[0.13] text-xs font-medium text-zinc-100 transition"
                        >
                          {copiedId === selectedVideo.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              Copiado
                            </>
                          ) : (
                            <>
                              <Share2 className="w-3.5 h-3.5" />
                              Compartir
                            </>
                          )}
                        </button>
                        <a
                          href={selectedVideo.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-red-600 hover:bg-red-500 text-xs font-semibold text-white transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Ver en YouTube
                        </a>
                      </div>
                    </div>

                    {selectedVideo.description && (
                      <div className="mt-4 p-4 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-zinc-300">
                        <p
                          className={`whitespace-pre-line leading-relaxed ${
                            descExpanded ? "" : "line-clamp-3"
                          }`}
                        >
                          {selectedVideo.description}
                        </p>
                        {selectedVideo.description.length > 180 && (
                          <button
                            onClick={() => setDescExpanded((v) => !v)}
                            className="mt-2 text-xs font-semibold text-violet-400 hover:text-violet-300"
                          >
                            {descExpanded ? "Mostrar menos" : "Mostrar más"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Up Next Column */}
                <div className="lg:col-span-4 flex flex-col gap-3">
                  <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider">
                    Más de tus canales
                  </h2>
                  <div className="flex flex-col gap-3">
                    {upNextVideos.map((vid) => (
                      <button
                        key={vid.id}
                        onClick={() => {
                          setSelectedVideo(vid);
                          setDescExpanded(false);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="group flex gap-3 text-left p-2 rounded-xl hover:bg-white/[0.05] transition"
                      >
                        <div className="relative w-40 aspect-video rounded-lg overflow-hidden bg-zinc-900 shrink-0">
                          <img
                            src={vid.thumbnail}
                            alt={vid.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                          {vid.isLive && (
                            <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-red-600 text-[10px] font-bold text-white">
                              EN VIVO
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-xs sm:text-sm font-medium text-zinc-100 line-clamp-2 group-hover:text-violet-300 transition">
                            {vid.title}
                          </h3>
                          <p className="mt-1 text-[11px] text-zinc-400 truncate">
                            {vid.channelName}
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            {formatViews(vid.views)} • {formatRelativeDate(vid.publishedAt)}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* FEED VIEW */
            <div className="max-w-[1440px] mx-auto">
              {/* Live Hero Banner (if streaming right now) */}
              {data.liveStreams.length > 0 && (
                <div className="mb-6 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-red-950/70 via-[#1a1018] to-violet-950/50 border border-red-500/35 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center shrink-0">
                      <Tv className="w-5 h-5 text-red-400 animate-pulse" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 text-xs font-bold text-red-400 uppercase tracking-wider">
                        <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                        Transmitiendo en vivo ahora
                      </div>
                      <h2 className="text-base sm:text-lg font-bold text-white mt-0.5">
                        {data.liveStreams[0].title}
                      </h2>
                      <p className="text-xs text-zinc-300">
                        Canal: {data.liveStreams[0].channelName}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const live = data.liveStreams[0];
                      const found = data.videos.find((v) => v.id === live.videoId);
                      if (found) setSelectedVideo(found);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-semibold text-white flex items-center gap-2 shrink-0 shadow-lg shadow-red-600/25 transition"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    Ver en vivo ahora
                  </button>
                </div>
              )}

              {/* Category Pills */}
              <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-5 no-scrollbar">
                {[
                  { id: "all" as PillFilter, label: "Todos" },
                  { id: "finanzas" as PillFilter, label: "Matiascyt Finanzas" },
                  { id: "ia" as PillFilter, label: "Matiascyt IALab" },
                  { id: "videos" as PillFilter, label: "Videos" },
                  { id: "shorts" as PillFilter, label: "Shorts" },
                  { id: "live" as PillFilter, label: "En Vivo" },
                  { id: "popular" as PillFilter, label: "Más vistos" },
                ].map((item) => {
                  const active = pill === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setPill(item.id)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition ${
                        active
                          ? "bg-white text-black font-semibold"
                          : "bg-white/[0.07] text-zinc-300 hover:bg-white/[0.13]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {/* Empty state (e.g., En Vivo when offline) */}
              {filteredVideos.length === 0 ? (
                <div className="py-16 px-6 rounded-2xl bg-white/[0.02] border border-white/[0.06] text-center max-w-lg mx-auto">
                  {pill === "live" ? (
                    <>
                      <Radio className="w-10 h-10 text-zinc-500 mx-auto mb-3" />
                      <h3 className="text-lg font-semibold text-white">
                        No hay transmisiones en vivo ahora
                      </h3>
                      <p className="text-sm text-zinc-400 mt-1.5">
                        Apenas inicies un directo en <strong>Matiascyt Finanzas</strong> o{" "}
                        <strong>Matiascyt IALab</strong>, aparecerá aquí automáticamente.
                      </p>
                      <button
                        onClick={() => refreshFeed(false)}
                        className="mt-4 px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs font-medium text-white transition"
                      >
                        Comprobar ahora
                      </button>
                    </>
                  ) : (
                    <>
                      <TrendingUp className="w-10 h-10 text-zinc-500 mx-auto mb-3" />
                      <h3 className="text-lg font-semibold text-white">
                        No se encontraron videos
                      </h3>
                      <p className="text-sm text-zinc-400 mt-1">
                        Probá limpiando el buscador o seleccionando otro filtro.
                      </p>
                    </>
                  )}
                </div>
              ) : (
                /* Video Grid */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-7">
                  {filteredVideos.map((video) => {
                    const isFinanzas = video.channelSlug === "finanzas";
                    return (
                      <article
                        key={video.id}
                        onClick={() => {
                          setSelectedVideo(video);
                          setDescExpanded(false);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="group cursor-pointer flex flex-col"
                      >
                        {/* Thumbnail */}
                        <div className="relative aspect-video rounded-xl overflow-hidden bg-zinc-900 border border-white/[0.06] group-hover:border-violet-500/40 transition">
                          <img
                            src={video.thumbnail}
                            alt={video.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-300"
                          />
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition flex items-center justify-center">
                            <div className="w-12 h-12 rounded-full bg-red-600/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100 transition shadow-xl">
                              <Play className="w-5 h-5 fill-white ml-0.5" />
                            </div>
                          </div>

                          {video.isLive && (
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-red-600 text-[10px] font-bold uppercase tracking-wider text-white flex items-center gap-1 shadow">
                              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                              EN VIVO
                            </span>
                          )}
                          {video.isShort && !video.isLive && (
                            <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-[10px] font-bold text-pink-300 border border-pink-500/30">
                              SHORTS
                            </span>
                          )}
                        </div>

                        {/* Metadata */}
                        <div className="mt-3 flex gap-3">
                          <div
                            className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5"
                            style={{
                              backgroundColor: isFinanzas
                                ? "rgba(16, 185, 129, 0.14)"
                                : "rgba(139, 92, 246, 0.16)",
                              color: isFinanzas ? "#34d399" : "#c4b5fd",
                              border: `1px solid ${
                                isFinanzas ? "#10b98144" : "#8b5cf644"
                              }`,
                            }}
                          >
                            {isFinanzas ? "MF" : "IA"}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-semibold text-zinc-100 line-clamp-2 leading-snug group-hover:text-white transition">
                              {video.title}
                            </h3>
                            <p className="mt-1 text-xs text-zinc-400 truncate">
                              {video.channelName}
                            </p>
                            <p className="text-xs text-zinc-500">
                              {formatViews(video.views)} •{" "}
                              {formatRelativeDate(video.publishedAt)}
                            </p>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
