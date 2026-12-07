'use client';

// ============================================================
// OKEKARAOKE — Offline Downloaded Songs Panel
// Shared between Home (Search tab when offline) and Mine -> OFFLINE
// Uses IndexedDB downloaded MP4s with real video-frame thumbnails,
// local Preview player modal, and instant Reserve to Mini TV.
// ============================================================

import { useState, useEffect, useCallback, useMemo, useRef, memo } from 'react';
import {
  Play,
  Pause,
  Plus,
  Trash2,
  Loader2,
  HardDrive,
  Search,
  X,
  Download,
  Music2,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import {
  getDownloadedSongs,
  deleteDownloadedSong,
  clearAllDownloads,
  getStorageUsage,
  createSongMediaUrl,
  DOWNLOADS_CHANGED_EVENT,
  type DownloadedSong,
} from '@/lib/utils/offlineStorage';
import { addSongToHistory } from '@/lib/utils/songHistory';
import { AudioVisualizer } from '@/components/tv/AudioVisualizer';
import { OfflineSongThumbnail } from './OfflineSongThumbnail';
import type { Song } from '@/lib/types';

type DownloadLayoutMode = 'list' | 'grid-3' | 'grid-4' | 'grid-5' | 'grid-6';

function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

interface OfflineDownloadCardProps {
  song: DownloadedSong;
  isReserving: boolean;
  onPlayOffline: (song: DownloadedSong) => void;
  onReserve: (song: DownloadedSong) => void;
  onDelete: (id: string) => void;
  layoutMode?: DownloadLayoutMode;
}

const OfflineDownloadCard = memo(function OfflineDownloadCard({
  song,
  isReserving,
  onPlayOffline,
  onReserve,
  onDelete,
  layoutMode = 'grid-3',
}: OfflineDownloadCardProps) {
  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '4.2 MB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // ─── 1. LIST VIEW (Horizontal) ─────────────────────────
  if (layoutMode === 'list') {
    return (
      <div
        className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-900/90 border border-zinc-800/80 hover:border-teal-500/40 transition-all shadow-sm group"
        style={{ contentVisibility: 'auto', containIntrinsicSize: '0 64px' }}
      >
        <div
          onClick={() => onPlayOffline(song)}
          className="relative aspect-video w-20 sm:w-24 rounded-lg overflow-hidden bg-zinc-950 shrink-0 border border-zinc-800 flex items-center justify-center cursor-pointer group/thumb"
          title="Tap to preview video locally"
        >
          <OfflineSongThumbnail song={song} layoutMode="list" />
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity z-20">
            <Play size={12} fill="currentColor" className="text-teal-400" />
          </div>
          <span className="absolute bottom-0.5 right-0.5 px-1 py-0.2 rounded bg-black/80 text-[7px] font-mono font-bold text-teal-300 z-20">
            {formatFileSize(song.file_size_bytes)}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-bold text-white text-xs truncate leading-tight" title={song.title}>
            {song.title}
          </p>
          <p className="text-[10px] text-zinc-400 truncate mt-0.5" title={song.artist}>
            {song.artist}
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[8px] font-mono text-zinc-500">
            <span className="px-1 py-0.2 rounded bg-teal-500/10 text-teal-400 border border-teal-500/20 font-bold">
              OFFLINE MP4
            </span>
            {song.code && song.code !== 'YT' && <span>#{song.code}</span>}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => onPlayOffline(song)}
            className="w-7 h-7 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-teal-300 border border-teal-500/30 flex items-center justify-center active:scale-95 transition-all"
            title="Preview offline"
            aria-label="Preview offline"
          >
            <Play size={11} fill="currentColor" />
          </button>
          <button
            onClick={() => onReserve(song)}
            disabled={isReserving}
            className="w-7 h-7 rounded-lg bg-teal-400 hover:bg-teal-300 text-black flex items-center justify-center active:scale-95 transition-all disabled:opacity-50"
            title="Reserve & sing on Mini TV"
            aria-label="Reserve song"
          >
            {isReserving ? (
              <Loader2 size={11} className="animate-spin text-black" />
            ) : (
              <Plus size={12} className="stroke-[3]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onDelete(song.id)}
            className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-red-500/10 text-zinc-500 hover:text-red-400 border border-zinc-800 hover:border-red-500/30 flex items-center justify-center active:scale-95 transition-all"
            title="Delete from device"
          >
            <Trash2 size={11} />
          </button>
        </div>
      </div>
    );
  }

  // ─── 2. MICRO GRIDS (grid-5 & grid-6) ──────────────────
  if (layoutMode === 'grid-5' || layoutMode === 'grid-6') {
    return (
      <div
        className="flex flex-col justify-between p-1 rounded-lg bg-zinc-900/90 border border-zinc-800/80 hover:border-teal-500/40 shadow-sm relative group overflow-hidden transition-all"
        style={{ contentVisibility: 'auto', containIntrinsicSize: '0 110px' }}
      >
        <div
          onClick={() => onPlayOffline(song)}
          className="relative aspect-video w-full rounded overflow-hidden bg-zinc-950 shrink-0 border border-zinc-800/80 flex items-center justify-center cursor-pointer group/thumb"
          title="Tap to preview"
        >
          <OfflineSongThumbnail song={song} layoutMode={layoutMode} />

          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity z-20">
            <Play size={9} fill="currentColor" className="text-teal-400" />
          </div>

          <div className="absolute top-0.5 right-0.5 z-20" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(song.id);
              }}
              className="w-3.5 h-3.5 rounded bg-zinc-950/90 text-zinc-400 hover:text-red-400 flex items-center justify-center shadow"
              title="Delete"
            >
              <Trash2 size={7.5} />
            </button>
          </div>

          <span className="absolute bottom-0.5 left-0.5 px-0.5 py-0.2 rounded bg-black/80 text-[6px] font-mono text-teal-300 z-20">
            {formatFileSize(song.file_size_bytes)}
          </span>
        </div>

        <div className="mt-0.5 min-w-0">
          <p className="font-bold text-white text-[7.5px] leading-tight truncate" title={song.title}>
            {song.title}
          </p>
          <p className="text-[6.5px] text-zinc-400 truncate mt-0.5" title={song.artist}>
            {song.artist}
          </p>
        </div>

        <div className="mt-1 grid grid-cols-2 gap-0.5">
          <button
            onClick={() => onPlayOffline(song)}
            className="h-4.5 rounded bg-zinc-800 hover:bg-zinc-700 text-teal-300 flex items-center justify-center active:scale-95 transition-all"
            title="Preview"
          >
            <Play size={7} fill="currentColor" />
          </button>
          <button
            onClick={() => onReserve(song)}
            disabled={isReserving}
            className="h-4.5 rounded bg-teal-400 hover:bg-teal-300 text-black flex items-center justify-center font-bold active:scale-95 transition-all disabled:opacity-50"
            title="Reserve"
          >
            {isReserving ? <Loader2 size={7} className="animate-spin text-black" /> : <Plus size={7.5} className="stroke-[3]" />}
          </button>
        </div>
      </div>
    );
  }

  // ─── 3. COMPACT GRID (grid-4) ──────────────────────────
  if (layoutMode === 'grid-4') {
    return (
      <div
        className="flex flex-col justify-between p-1.5 rounded-xl bg-zinc-900/90 border border-zinc-800/80 hover:border-teal-500/40 shadow-sm relative group overflow-hidden transition-all"
        style={{ contentVisibility: 'auto', containIntrinsicSize: '0 135px' }}
      >
        <div
          onClick={() => onPlayOffline(song)}
          className="relative aspect-video w-full rounded-md overflow-hidden bg-zinc-950 shrink-0 border border-zinc-800/80 flex items-center justify-center cursor-pointer group/thumb"
          title="Tap to preview video locally"
        >
          <OfflineSongThumbnail song={song} layoutMode="grid-4" />

          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity z-20">
            <Play size={10} fill="currentColor" className="text-teal-400" />
          </div>

          <div className="absolute top-0.5 right-0.5 z-20" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(song.id);
              }}
              className="w-4.5 h-4.5 rounded bg-zinc-950/90 text-zinc-400 hover:text-red-400 flex items-center justify-center shadow"
              title="Delete"
            >
              <Trash2 size={9} />
            </button>
          </div>

          <div className="absolute top-0.5 left-0.5 px-1 py-0.2 rounded bg-teal-500/90 text-[6.5px] font-extrabold text-black uppercase tracking-wider z-20">
            MP4
          </div>

          <span className="absolute bottom-0.5 left-0.5 px-1 py-0.2 rounded bg-zinc-950/90 text-[6.5px] font-mono text-teal-300 z-20">
            {formatFileSize(song.file_size_bytes)}
          </span>
        </div>

        <div className="mt-1 min-w-0">
          <p className="font-bold text-white text-[9px] leading-tight truncate" title={song.title}>
            {song.title}
          </p>
          <p className="text-[8px] text-zinc-400 truncate mt-0.5" title={song.artist}>
            {song.artist}
          </p>
        </div>

        <div className="mt-1 grid grid-cols-2 gap-1">
          <button
            onClick={() => onPlayOffline(song)}
            className="h-5.5 rounded-md flex items-center justify-center bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-teal-300"
            title="Preview"
            aria-label="Preview"
          >
            <Play size={8} fill="currentColor" />
          </button>
          <button
            onClick={() => onReserve(song)}
            disabled={isReserving}
            className="h-5.5 rounded-md flex items-center justify-center bg-teal-400 hover:bg-teal-300 active:scale-95 text-black disabled:opacity-50"
            title="Reserve"
            aria-label="Reserve"
          >
            {isReserving ? <Loader2 size={8} className="animate-spin text-black" /> : <Plus size={8} className="stroke-[3]" />}
          </button>
        </div>
      </div>
    );
  }

  // ─── 4. STANDARD GRID (grid-3) ─────────────────────────
  return (
    <div
      className="flex flex-col justify-between p-1.5 rounded-xl bg-zinc-900/90 border border-zinc-800/80 hover:border-teal-500/40 shadow-sm relative group overflow-hidden transition-all"
      style={{ contentVisibility: 'auto', containIntrinsicSize: '0 160px' }}
    >
      <div
        onClick={() => onPlayOffline(song)}
        className="relative aspect-video w-full rounded-md sm:rounded-lg overflow-hidden bg-zinc-950 shrink-0 border border-zinc-800/80 flex items-center justify-center cursor-pointer group/thumb"
        title="Tap to preview video locally"
      >
        <OfflineSongThumbnail song={song} layoutMode="grid-3" />

        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity z-20">
          <div className="w-6 h-6 rounded-full bg-teal-400 text-black flex items-center justify-center shadow-lg">
            <Play size={11} fill="currentColor" className="ml-0.5" />
          </div>
        </div>

        <div className="absolute top-1 right-1 z-10" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(song.id);
            }}
            className="w-5 h-5 rounded bg-zinc-950/90 border border-white/10 flex items-center justify-center text-zinc-400 hover:text-red-400 active:scale-90 transition-transform shadow-sm"
            title="Delete from phone storage"
            aria-label={`Delete ${song.title} from device`}
          >
            <Trash2 size={10} />
          </button>
        </div>

        <div className="absolute top-1 left-1 px-1.5 py-0.2 rounded bg-teal-500/90 text-[7px] font-extrabold text-black uppercase tracking-wider flex items-center gap-1 shadow-sm">
          <span className="w-1 h-1 rounded-full bg-black animate-pulse" />
          <span>OFFLINE MP4</span>
        </div>

        <div className="absolute bottom-1 left-1 right-1 flex items-center justify-between text-[7px] font-mono font-bold text-zinc-300">
          <span className="px-1 py-0.2 rounded bg-zinc-950/90 border border-teal-500/30 text-teal-300">
            {formatFileSize(song.file_size_bytes)}
          </span>
          {song.code && song.code !== 'YT' && (
            <span className="px-1 py-0.2 rounded bg-zinc-950/90 border border-white/10 text-zinc-300">
              #{song.code}
            </span>
          )}
        </div>
      </div>

      <div className="mt-1 min-w-0 flex-1 flex flex-col justify-between">
        <div>
          <p className="font-bold text-white text-[10px] leading-tight line-clamp-1 truncate" title={song.title}>
            {song.title}
          </p>
          <p className="text-[9px] text-zinc-400 truncate mt-0.5" title={song.artist}>
            {song.artist}
          </p>
        </div>
      </div>

      <div className="mt-1.5 grid grid-cols-2 gap-1">
        <button
          onClick={() => onPlayOffline(song)}
          className="h-6.5 rounded-md sm:rounded-lg flex items-center justify-center bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-teal-300 border border-teal-500/40 transition-all shadow-sm"
          title="Preview video locally on device (Verify offline playback)"
          aria-label="Preview video locally on device"
        >
          <Play size={10} fill="currentColor" />
        </button>

        <button
          onClick={() => onReserve(song)}
          disabled={isReserving}
          className="h-6.5 rounded-md sm:rounded-lg flex items-center justify-center bg-teal-400 hover:bg-teal-300 active:scale-95 text-black transition-all disabled:opacity-50 shadow-sm"
          title="Reserve to queue & play on Mini TV"
          aria-label="Reserve song"
        >
          {isReserving ? (
            <Loader2 size={11} className="animate-spin text-black" />
          ) : (
            <Plus size={11} className="stroke-[3]" />
          )}
        </button>
      </div>
    </div>
  );
});

interface OfflineDownloadsPanelProps {
  roomCode: string;
  sessionId: string;
  guestName?: string;
  onReserved?: (song?: Song, resultData?: any, tempIdToReplace?: string) => void;
  onFocusChange?: (focused: boolean) => void;
}

export function OfflineDownloadsPanel({
  roomCode,
  sessionId,
  guestName,
  onReserved,
  onFocusChange,
}: OfflineDownloadsPanelProps) {
  const [downloadedSongs, setDownloadedSongs] = useState<DownloadedSong[]>([]);
  const [storageUsage, setStorageUsage] = useState<{ count: number; totalBytes: number; formattedSize: string } | null>(null);
  const [downloadQuery, setDownloadQuery] = useState('');
  const [downloadLayout, setDownloadLayout] = useState<DownloadLayoutMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('okekaraoke_downloads_layout');
      if (saved === 'list' || saved === 'grid-3' || saved === 'grid-4' || saved === 'grid-5' || saved === 'grid-6') {
        return saved;
      }
    }
    return 'grid-3';
  });
  const [reservingDownloadId, setReservingDownloadId] = useState<string | null>(null);

  // Offline local preview player modal state
  const [offlinePlayerSong, setOfflinePlayerSong] = useState<DownloadedSong | null>(null);
  const [offlineMediaUrl, setOfflineMediaUrl] = useState<string | null>(null);
  const [offlineIsPlaying, setOfflineIsPlaying] = useState(false);
  const [offlineCurrentTime, setOfflineCurrentTime] = useState(0);
  const [offlineDuration, setOfflineDuration] = useState(0);
  const offlineVideoRef = useRef<HTMLVideoElement>(null);

  const handleSetDownloadLayout = (mode: DownloadLayoutMode) => {
    setDownloadLayout(mode);
    if (typeof window !== 'undefined') {
      localStorage.setItem('okekaraoke_downloads_layout', mode);
    }
  };

  const refreshDownloadedSongs = useCallback(async () => {
    try {
      const [songs, usage] = await Promise.all([
        getDownloadedSongs(),
        getStorageUsage(),
      ]);
      setDownloadedSongs(songs);
      setStorageUsage(usage);
    } catch (err) {
      console.warn('Failed to refresh downloaded songs:', err);
    }
  }, []);

  useEffect(() => {
    refreshDownloadedSongs();
    window.addEventListener(DOWNLOADS_CHANGED_EVENT, refreshDownloadedSongs);
    return () => window.removeEventListener(DOWNLOADS_CHANGED_EVENT, refreshDownloadedSongs);
  }, [refreshDownloadedSongs]);

  const filteredDownloadedSongs = useMemo(() => {
    if (!downloadQuery.trim()) return downloadedSongs;
    const q = downloadQuery.toLowerCase();
    return downloadedSongs.filter(
      (song) =>
        song.title.toLowerCase().includes(q) ||
        song.artist.toLowerCase().includes(q) ||
        (song.code && song.code.toLowerCase().includes(q))
    );
  }, [downloadedSongs, downloadQuery]);

  const handlePlayOffline = useCallback((song: DownloadedSong) => {
    if (offlineMediaUrl) {
      URL.revokeObjectURL(offlineMediaUrl);
    }
    const url = createSongMediaUrl(song);
    setOfflineMediaUrl(url);
    setOfflinePlayerSong(song);
    setOfflineIsPlaying(true);
    setOfflineCurrentTime(0);
  }, [offlineMediaUrl]);

  const handleCloseOfflinePlayer = useCallback(() => {
    if (offlineMediaUrl) {
      URL.revokeObjectURL(offlineMediaUrl);
    }
    setOfflineMediaUrl(null);
    setOfflinePlayerSong(null);
    setOfflineIsPlaying(false);
  }, [offlineMediaUrl]);

  const handleDeleteDownloadedSong = useCallback(async (id: string) => {
    if (offlinePlayerSong?.id === id) {
      handleCloseOfflinePlayer();
    }
    await deleteDownloadedSong(id);
    await refreshDownloadedSongs();
  }, [offlinePlayerSong, handleCloseOfflinePlayer, refreshDownloadedSongs]);

  const handleClearAllDownloads = useCallback(async () => {
    if (typeof window !== 'undefined' && window.confirm('Delete all downloaded songs from device storage to free space?')) {
      handleCloseOfflinePlayer();
      await clearAllDownloads();
      await refreshDownloadedSongs();
    }
  }, [handleCloseOfflinePlayer, refreshDownloadedSongs]);

  // Exact same working reserve flow as Mine -> OFFLINE
  const handleReserveDownloaded = useCallback(async (song: DownloadedSong) => {
    setReservingDownloadId(song.id);
    addSongToHistory(song as unknown as Song, roomCode);

    const offlineId = `offline_${song.id || Date.now()}`;
    // Immediately play the downloaded song on this device Mini TV
    onReserved?.(song as unknown as Song, null, offlineId);
    setReservingDownloadId(null);

    // If offline (Airplane Mode / Wi-Fi off), play locally immediately without network delays
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      console.log('[Offline Mode] Playing downloaded song locally on Mini TV from Home.');
      return;
    }

    // If online, optionally sync with room in background without ever killing local playback
    if (sessionId) {
      try {
        const response = await fetch('/api/queue/reserve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            room_code: roomCode,
            song_code: song.code,
            youtube_video_id: song.youtube_video_id,
            title: song.title,
            artist: song.artist,
            thumbnail_url: song.thumbnail_url,
            guest_session_id: sessionId,
            guest_name: guestName || null,
          }),
        });
        const json = await response.json();
        if (json.success) {
          onReserved?.(song as unknown as Song, json.data, offlineId);
        }
      } catch {
        // Keep playing offline locally on this phone
      }
    }
  }, [sessionId, roomCode, guestName, onReserved]);

  const handleNextOfflineSong = useCallback(() => {
    if (!offlinePlayerSong || downloadedSongs.length <= 1) return;
    const currentIndex = downloadedSongs.findIndex((s) => s.id === offlinePlayerSong.id);
    const nextIndex = (currentIndex + 1) % downloadedSongs.length;
    handlePlayOffline(downloadedSongs[nextIndex]);
  }, [offlinePlayerSong, downloadedSongs, handlePlayOffline]);

  const handlePrevOfflineSong = useCallback(() => {
    if (!offlinePlayerSong || downloadedSongs.length <= 1) return;
    const currentIndex = downloadedSongs.findIndex((s) => s.id === offlinePlayerSong.id);
    const prevIndex = (currentIndex - 1 + downloadedSongs.length) % downloadedSongs.length;
    handlePlayOffline(downloadedSongs[prevIndex]);
  }, [offlinePlayerSong, downloadedSongs, handlePlayOffline]);

  return (
    <div className="flex-1 min-h-0 flex flex-col h-full overflow-hidden">
      {/* ── Compact Downloads Header (Same 1-line row as Mine -> OFFLINE) ── */}
      <div className="shrink-0 px-3 py-2 bg-zinc-950 border-b border-zinc-900">
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Storage usage */}
          <div className="flex items-center gap-1 shrink-0">
            <HardDrive size={11} className="text-teal-400 shrink-0" />
            <span className="text-[10px] font-bold text-white whitespace-nowrap">
              {storageUsage?.formattedSize || '0 MB'}
            </span>
          </div>

          {/* Search input */}
          <div className="relative flex-1 min-w-[70px] flex items-center">
            <Search size={11} className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
            <input
              type="text"
              value={downloadQuery}
              onChange={(e) => setDownloadQuery(e.target.value)}
              onFocus={() => onFocusChange?.(true)}
              onBlur={() => onFocusChange?.(false)}
              placeholder={downloadedSongs.length > 0 ? `Search ${downloadedSongs.length} downloaded...` : 'Empty'}
              disabled={downloadedSongs.length === 0}
              className="w-full pl-6 pr-5 h-7 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-teal-500 text-white text-[10px] placeholder:text-zinc-600 focus:outline-none transition-colors disabled:opacity-40"
            />
            {downloadQuery && (
              <button
                onClick={() => setDownloadQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-zinc-500 hover:text-white"
              >
                <X size={10} />
              </button>
            )}
          </div>

          {/* Layout switcher */}
          <div className="flex items-center gap-0.5 bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 shrink-0">
            {(['list', 'grid-3', 'grid-4', 'grid-5', 'grid-6'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => handleSetDownloadLayout(mode)}
                className={`px-1 sm:px-1.5 py-0.5 rounded text-[8.5px] sm:text-[9px] font-bold transition-all ${
                  downloadLayout === mode
                    ? 'bg-zinc-700 text-white shadow'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {mode === 'list' ? 'List' : mode.replace('grid-', '') + 'x'}
              </button>
            ))}
          </div>

          {/* Clear all downloads */}
          {downloadedSongs.length > 0 && (
            <button
              type="button"
              onClick={handleClearAllDownloads}
              className="h-7 w-7 flex items-center justify-center rounded-lg text-zinc-500 hover:text-red-400 bg-zinc-900 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/30 transition-all active:scale-95 shrink-0"
              title="Delete all downloads"
            >
              <Trash2 size={11} />
            </button>
          )}
        </div>

        {/* Filter count indicator */}
        {downloadQuery.trim() && (
          <p className="text-[9px] text-zinc-500 px-0.5 pt-1">
            {filteredDownloadedSongs.length} of {downloadedSongs.length} match
          </p>
        )}
      </div>

      {/* Scrollable Downloads Grid / List */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 pb-8 overscroll-contain [transform:translateZ(0)] [-webkit-overflow-scrolling:touch]">
        {downloadedSongs.length === 0 ? (
          <div className="text-center py-12 px-4 bg-zinc-900/40 rounded-2xl border border-zinc-800/60 mt-2">
            <div className="w-12 h-12 rounded-full bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center mx-auto mb-3 text-zinc-500">
              <Download size={22} />
            </div>
            <p className="text-zinc-300 font-bold text-xs uppercase tracking-wide">NO DOWNLOADED SONGS YET</p>
            <p className="text-[11px] text-zinc-500 max-w-[260px] mx-auto mt-1 leading-relaxed">
              Connect to Wi-Fi or mobile data and tap the <span className="inline-flex items-center px-1 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-teal-400 text-[10px] font-bold">⬇️</span> button next to any song to download it for offline play!
            </p>
          </div>
        ) : filteredDownloadedSongs.length === 0 ? (
          <div className="text-center py-10 px-4 bg-zinc-900/40 rounded-2xl border border-zinc-800/60 mt-2">
            <Search size={26} className="text-zinc-600 mx-auto mb-2" />
            <p className="text-zinc-300 font-bold text-xs uppercase">No matching downloaded songs</p>
            <p className="text-[11px] text-zinc-500 mt-1 max-w-xs mx-auto">
              No downloaded songs match &quot;{downloadQuery}&quot;
            </p>
            <button
              type="button"
              onClick={() => setDownloadQuery('')}
              className="mt-3 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-teal-300 text-xs font-bold transition-all active:scale-95"
            >
              Clear Search
            </button>
          </div>
        ) : downloadLayout === 'list' ? (
          <div className="flex flex-col gap-1.5" style={{ contain: 'paint layout' }}>
            {filteredDownloadedSongs.map((song) => (
              <OfflineDownloadCard
                key={song.id}
                song={song}
                isReserving={reservingDownloadId === song.id}
                onPlayOffline={handlePlayOffline}
                onReserve={handleReserveDownloaded}
                onDelete={handleDeleteDownloadedSong}
                layoutMode="list"
              />
            ))}
          </div>
        ) : (
          <div
            className={`grid ${
              downloadLayout === 'grid-4'
                ? 'grid-cols-4 gap-1 sm:gap-1.5'
                : downloadLayout === 'grid-5'
                ? 'grid-cols-5 gap-1'
                : downloadLayout === 'grid-6'
                ? 'grid-cols-6 gap-0.5 sm:gap-1'
                : 'grid-cols-3 gap-1.5 sm:gap-2'
            }`}
            style={{ contain: 'paint layout' }}
          >
            {filteredDownloadedSongs.map((song) => (
              <OfflineDownloadCard
                key={song.id}
                song={song}
                isReserving={reservingDownloadId === song.id}
                onPlayOffline={handlePlayOffline}
                onReserve={handleReserveDownloaded}
                onDelete={handleDeleteDownloadedSong}
                layoutMode={downloadLayout}
              />
            ))}
          </div>
        )}
      </div>

      {/* ── OFFLINE KARAOKE PLAYER MODAL (100% OFFLINE / AIRPLANE MODE) ── */}
      {offlinePlayerSong && (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex flex-col p-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-ping shrink-0" />
              <div className="min-w-0">
                <span className="text-[9px] font-extrabold uppercase tracking-widest text-teal-400 block">
                  OFFLINE SOLO PLAYER (AIRPLANE MODE)
                </span>
                <p className="text-sm font-bold text-white truncate leading-tight mt-0.5">
                  {offlinePlayerSong.title}
                </p>
                <p className="text-xs text-zinc-400 truncate">
                  {offlinePlayerSong.artist}
                </p>
              </div>
            </div>

            <button
              onClick={handleCloseOfflinePlayer}
              className="w-8 h-8 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white flex items-center justify-center transition-all active:scale-95 shrink-0"
              title="Close Offline Player"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex-1 my-3 relative rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 flex flex-col items-center justify-center shadow-2xl min-h-0">
            {offlineMediaUrl ? (
              <video
                ref={offlineVideoRef}
                src={offlineMediaUrl}
                poster={offlinePlayerSong.thumbnail_data || offlinePlayerSong.thumbnail_url || undefined}
                controls
                playsInline
                autoPlay={offlineIsPlaying}
                onPlay={() => setOfflineIsPlaying(true)}
                onPause={() => setOfflineIsPlaying(false)}
                onTimeUpdate={(e) => {
                  const video = e.currentTarget;
                  setOfflineCurrentTime(video.currentTime);
                  setOfflineDuration(video.duration || 0);
                }}
                onEnded={handleNextOfflineSong}
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center relative overflow-hidden bg-gradient-to-br from-zinc-950 via-zinc-900 to-black">
                {offlinePlayerSong.thumbnail_url && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={offlinePlayerSong.thumbnail_url}
                    alt={offlinePlayerSong.title}
                    className="absolute inset-0 w-full h-full object-cover opacity-20 blur-sm scale-105"
                  />
                )}
                <div className="relative z-10 flex flex-col items-center">
                  <div className="w-16 h-16 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center mb-3 shadow-xl animate-pulse">
                    <Music2 size={30} className="text-teal-400" />
                  </div>
                  <h3 className="text-lg font-black text-white">{offlinePlayerSong.title}</h3>
                  <p className="text-sm text-zinc-400 mt-1">{offlinePlayerSong.artist}</p>
                  <span className="mt-3 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30 text-[10px] font-mono font-bold tracking-wide">
                    PLAYING FROM DEVICE LOCAL STORAGE
                  </span>
                </div>
              </div>
            )}

            <div className="absolute bottom-0 left-0 right-0 pointer-events-none z-10">
              <AudioVisualizer isPlaying={offlineIsPlaying} barCount={36} height={20} />
            </div>
          </div>

          <div className="shrink-0 p-3 rounded-2xl bg-zinc-900/90 border border-zinc-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrevOfflineSong}
                disabled={downloadedSongs.length <= 1}
                className="w-9 h-9 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center transition-all disabled:opacity-30 active:scale-95"
                title="Previous Downloaded Song"
              >
                <SkipBack size={15} />
              </button>

              <button
                onClick={() => {
                  if (offlineVideoRef.current) {
                    if (offlineIsPlaying) {
                      offlineVideoRef.current.pause();
                      setOfflineIsPlaying(false);
                    } else {
                      offlineVideoRef.current.play();
                      setOfflineIsPlaying(true);
                    }
                  } else {
                    setOfflineIsPlaying(!offlineIsPlaying);
                  }
                }}
                className="w-11 h-11 rounded-xl bg-teal-400 hover:bg-teal-300 text-black flex items-center justify-center transition-all shadow-lg active:scale-95"
                title={offlineIsPlaying ? 'Pause' : 'Play'}
              >
                {offlineIsPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
              </button>

              <button
                onClick={handleNextOfflineSong}
                disabled={downloadedSongs.length <= 1}
                className="w-9 h-9 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center transition-all disabled:opacity-30 active:scale-95"
                title="Next Downloaded Song"
              >
                <SkipForward size={15} />
              </button>
            </div>

            <div className="text-right">
              <span className="text-[11px] font-mono font-bold text-teal-400 block">
                {formatTime(offlineCurrentTime)} / {formatTime(offlineDuration || offlinePlayerSong.duration_seconds || 210)}
              </span>
              <span className="text-[9px] text-zinc-400">
                Song {downloadedSongs.findIndex((s) => s.id === offlinePlayerSong.id) + 1} of {downloadedSongs.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
