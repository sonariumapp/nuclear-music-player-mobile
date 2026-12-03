import { useLocation, useNavigate } from '@tanstack/react-router';
import {
  Check,
  ChevronDown,
  Disc,
  Download,
  FolderDown,
  Heart,
  Home,
  ListMusic,
  Loader2,
  MicVocal,
  Moon,
  Music2,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Send,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Trash2,
  Zap,
} from 'lucide-react';
import { parseBlob } from 'music-metadata';
import { FC, useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { pickArtwork, type RepeatMode, type Track } from '@nuclearplayer/model';
import { MarqueeText } from '@nuclearplayer/ui';

import { useCoreSetting } from '../hooks/useCoreSetting';
import { useCurrentQueueItem } from '../hooks/useCurrentQueueItem';
import { useQueue } from '../hooks/useQueue';
import { useStreamVerification } from '../hooks/useStreamVerification';
import { useTrackActions } from '../hooks/useTrackActions';
import { haptic } from '../services/androidMediaBridge';
import {
  getActiveLyricLine,
  shuffleRemainingQueue,
  useMobileEnhancementsStore,
} from '../services/mobileEnhancements';
import { useP2pSyncStore } from '../services/p2pSync';
import { playbackManager } from '../services/playback';
import { resolveAllProviderCandidates } from '../services/streamingHost';
import { isOfflineBypassed } from '../services/streamResolution/offlineBypass';

import '../services/vibeCardGenerator';

import { getTrackDownloadKey, useDownloadStore } from '../stores/downloadStore';
import { useQueueStore } from '../stores/queue/queueStore';
import { useSoundStore } from '../stores/soundStore';
import { useUpdaterStore } from '../stores/updaterStore';
import { AudioDspPanel } from './AudioDspPanel';
import { LiveLyricTicker } from './LiveLyricTicker';

const formatSeconds = (sec: number): string => {
  if (!Number.isFinite(sec) || sec < 0) {
    return '0:00';
  }
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const EqualizerBars: FC<{ playing: boolean }> = ({ playing }) => (
  <span className="inline-flex h-3 items-end gap-[2px]" aria-hidden="true">
    {[0, 0.2, 0.4].map((delay, i) => (
      <span
        key={i}
        className="nuclear-eq-bar w-[2.5px] rounded-full bg-current"
        style={{
          height: '100%',
          animationDelay: `${delay}s`,
          animationPlayState: playing ? 'running' : 'paused',
          transform: playing ? undefined : 'scaleY(0.35)',
        }}
      />
    ))}
  </span>
);

export const MobileAndroidShell: FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const currentItem = useCurrentQueueItem();
  const streamVerification = useStreamVerification();
  const { items: queueItems, currentIndex } = useQueue();
  const goToNext = useQueueStore((s) => s.goToNext);
  const goToPrevious = useQueueStore((s) => s.goToPrevious);
  const goToId = useQueueStore((s) => s.goToId);
  const clearQueue = useQueueStore((s) => s.clearQueue);

  const { status, seek: position, duration } = useSoundStore();
  const isPlaying = status === 'playing';

  const [shuffleEnabled, setShuffleEnabled] =
    useCoreSetting<boolean>('playback.shuffle');
  const [repeatMode, setRepeatMode] =
    useCoreSetting<RepeatMode>('playback.repeat');

  const trackActions = useTrackActions();
  const downloadedItems = useDownloadStore((s) => s.items);
  const downloadingKeys = useDownloadStore((s) => s.downloadingKeys);
  const batchProgress = useDownloadStore((s) => s.batchProgress);
  const downloadTrack = useDownloadStore((s) => s.downloadTrack);
  const downloadTracks = useDownloadStore((s) => s.downloadTracks);
  const removeDownload = useDownloadStore((s) => s.removeDownload);
  const clearAllDownloads = useDownloadStore((s) => s.clearAllDownloads);

  const {
    nowPlayingOpen,
    nowPlayingTab,
    sleepEndAt,
    oledBlackMode,
    playbackSpeed,
    syncedLyrics,
    plainLyrics,
    lyricsLoading,
    artworkPlayerTheme,
    dominantColor,
    setNowPlayingOpen,
    setArtworkPlayerTheme,
    setNowPlayingTab,
    cycleSleepTimer,
  } = useMobileEnhancementsStore();

  const p2pPeerAddress = useP2pSyncStore((s) => s.peerAddress);
  const remoteState = useP2pSyncStore((s) => s.remoteState);
  const sendHandoffToPeer = useP2pSyncStore((s) => s.sendHandoffToPeer);
  const pullHandoffFromPeer = useP2pSyncStore((s) => s.pullHandoffFromPeer);
  const sendRemoteControl = useP2pSyncStore((s) => s.sendRemoteControl);
  const isUpdateAvailable = useUpdaterStore((s) => s.isUpdateAvailable);
  const updateInfo = useUpdaterStore((s) => s.updateInfo);
  const isUpdateDownloading = useUpdaterStore((s) => s.isDownloading);
  const updateProgress = useUpdaterStore((s) => s.downloadProgress);
  const downloadUpdate = useUpdaterStore((s) => s.downloadUpdate);

  const offlineDrawerOpen = useMobileEnhancementsStore(
    (s) => s.offlineDrawerOpen,
  );
  const setOfflineDrawerOpen = useMobileEnhancementsStore(
    (s) => s.setOfflineDrawerOpen,
  );
  const streamPickerOpen = useMobileEnhancementsStore(
    (s) => s.mobileStreamPickerOpen,
  );
  const setStreamPickerOpen = useMobileEnhancementsStore(
    (s) => s.setMobileStreamPickerOpen,
  );
  const [searchingAllStreams, setSearchingAllStreams] = useState(false);
  const [heartBurstKey, setHeartBurstKey] = useState(0);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [sleepRemainingMin, setSleepRemainingMin] = useState<number | null>(
    null,
  );
  const localAudioInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const activeLyricRef = useRef<HTMLButtonElement | null>(null);
  const lastArtTapRef = useRef<number>(0);
  const autoSearchedStreamItemRef = useRef<string | null>(null);
  const pendingScrubRef = useRef<number | null>(null);

  const commitSeekScrub = useCallback(() => {
    const target = pendingScrubRef.current;
    if (target === null) {
      return;
    }
    pendingScrubRef.current = null;
    setScrubTime(null);
    useSoundStore.getState().seekTo(target);
  }, []);

  useEffect(() => {
    pendingScrubRef.current = null;
    setScrubTime(null);
  }, [currentItem?.id]);

  useEffect(() => {
    const key = 'nuclear.mobile.permissionsPrompted.v1';
    if (localStorage.getItem(key)) {
      return;
    }
    const android = window.NuclearAndroid;
    if (!android) {
      return;
    }
    localStorage.setItem(key, '1');
    const needsBattery =
      android.isIgnoringBatteryOptimizations &&
      !android.isIgnoringBatteryOptimizations();
    if (needsBattery) {
      toast('Allow background playback and saving', {
        description:
          'Disable battery optimizations for uninterrupted playback, and allow storage/media access when prompted so downloads can be saved.',
        action: {
          label: 'Allow',
          onClick: () => android.requestIgnoreBatteryOptimizations?.(),
        },
        duration: 12000,
      });
    } else {
      toast('Background playback and saving', {
        description:
          'If Android asks for notification or media/storage access, allow it so playback and downloads work reliably.',
        duration: 8000,
      });
    }
  }, []);

  useEffect(() => {
    // Android WebView applies the OS font scale (e.g. 1.3x) as text zoom,
    // which shows up in computed font sizes. Probe with a fixed 100px font
    // so the device scale below can compensate instead of compounding.
    const readSystemFontScale = (): number => {
      if (typeof document === 'undefined' || typeof window === 'undefined') {
        return 1;
      }
      try {
        const probe = document.createElement('span');
        probe.style.cssText =
          'position:absolute;visibility:hidden;white-space:pre;font-size:100px;line-height:0;';
        document.body.appendChild(probe);
        const size = parseFloat(window.getComputedStyle(probe).fontSize) || 100;
        probe.remove();
        return size / 100;
      } catch {
        return 1;
      }
    };
    const applyDeviceScale = () => {
      const w = Math.min(window.innerWidth, window.innerHeight);
      const h = Math.max(window.innerWidth, window.innerHeight);
      // Base 390x844 phone = 16px. Scale gently for small phones and tablets.
      const widthScale = Math.max(0.92, Math.min(1.18, w / 390));
      // Cap the combined text growth (device scale x system font scale) at
      // 1.3x so a large system font setting doesn't additionally inflate the
      // layout and overflow the top bar.
      const fontScale = Math.min(Math.max(1, readSystemFontScale()), 1.3);
      const scale = Math.max(0.85, Math.min(widthScale, 1.3 / fontScale));
      document.documentElement.style.fontSize = `${(16 * scale).toFixed(2)}px`;
      document.documentElement.style.setProperty(
        '--app-device-scale',
        String(scale),
      );
      document.documentElement.dataset.deviceClass =
        w >= 700 ? 'tablet' : h < 700 ? 'small-phone' : 'phone';
    };
    applyDeviceScale();
    window.addEventListener('resize', applyDeviceScale);
    window.addEventListener('orientationchange', applyDeviceScale);
    return () => {
      window.removeEventListener('resize', applyDeviceScale);
      window.removeEventListener('orientationchange', applyDeviceScale);
    };
  }, []);

  // Touch gesture state for Mini-Player & Full-Screen Sheet
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const sheetTouchStartRef = useRef<{ x: number; y: number } | null>(null);

  const track = currentItem?.track;
  const coverUrl = track
    ? (pickArtwork(track.artwork, 'thumbnail', 512)?.url ??
      pickArtwork(track.album?.artwork, 'thumbnail', 512)?.url)
    : undefined;
  const miniCoverUrl = track
    ? (pickArtwork(track.artwork, 'thumbnail', 64)?.url ??
      pickArtwork(track.album?.artwork, 'thumbnail', 64)?.url ??
      coverUrl)
    : undefined;
  const artistName =
    track?.artists?.map((a) => a.name).join(', ') || 'Unknown Artist';
  const dlKey = track ? getTrackDownloadKey(track) : '';
  const isTrackDownloaded = Boolean(dlKey && downloadedItems[dlKey]);
  const isTrackDownloading = Boolean(dlKey && downloadingKeys[dlKey]);
  const isTrackFavorite = track ? trackActions.isFavorite(track) : false;

  const handleToggleShuffle = () => {
    haptic('light');
    setShuffleEnabled(!shuffleEnabled);
  };

  const handleToggleRepeat = () => {
    haptic('light');
    const modes: RepeatMode[] = ['off', 'all', 'one'];
    const idx = modes.indexOf(repeatMode ?? 'off');
    setRepeatMode(modes[(idx + 1) % modes.length]);
  };

  // Seek-skip (10s back/forward): position is read from the store at press
  // time because the hook value can lag one render behind during playback.
  // seekTo already clamps to [0, duration].
  const SKIP_SECONDS = 10;
  const handleSeekSkip = (deltaSeconds: number) => {
    haptic('light');
    const { seek: pos } = useSoundStore.getState();
    useSoundStore.getState().seekTo(pos + deltaSeconds);
  };

  const handleCycleSleepTimer = () => {
    haptic('light');
    cycleSleepTimer();
  };

  useEffect(() => {
    if (!sleepEndAt) {
      setSleepRemainingMin(null);
      return;
    }
    const tick = () => {
      const leftMs = sleepEndAt - Date.now();
      setSleepRemainingMin(
        leftMs > 0 ? Math.max(1, Math.ceil(leftMs / 60_000)) : null,
      );
    };
    tick();
    const id = window.setInterval(tick, 10_000);
    return () => window.clearInterval(id);
  }, [sleepEndAt]);

  // Import local device audio files (.mp3, .flac, .m4a, .wav, .ogg) directly into queue!
  const handleLocalAudioFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) {
      return;
    }
    const localTracks: Track[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const blobUrl = URL.createObjectURL(file);
      const baseName = file.name.replace(/\.[^.]+$/, '');
      let title = baseName;
      let artist = 'Local Audio';
      let album: string | undefined;
      let durationMs: number | undefined;
      let artworkUrl: string | undefined;

      try {
        const metadata = await parseBlob(file);
        const common = metadata.common;
        title = common.title?.trim() || title;
        artist = common.artist?.trim() || common.artists?.[0]?.trim() || artist;
        album = common.album?.trim();
        if (metadata.format.duration) {
          durationMs = Math.round(metadata.format.duration * 1000);
        }
        const picture = common.picture?.[0];
        if (picture?.data) {
          const picBlob = new Blob([new Uint8Array(picture.data)], {
            type: picture.format || 'image/jpeg',
          });
          artworkUrl = URL.createObjectURL(picBlob);
        }
      } catch {
        // Fall back to filename parsing
      }

      if (title === baseName && baseName.includes(' - ')) {
        const [artistPart, titlePart] = baseName.split(' - ', 2);
        artist = artist === 'Local Audio' ? artistPart.trim() : artist;
        title = titlePart.trim() || title;
      }

      localTracks.push({
        title: title.trim(),
        artists: [
          {
            name: artist.trim(),
            roles: [],
            source: { provider: 'local', id: `local-artist-${i}-${artist}` },
          },
        ],
        album: album
          ? {
              title: album,
              source: { provider: 'local', id: `local-album-${album}` },
            }
          : undefined,
        durationMs,
        artwork: artworkUrl
          ? {
              items: [{ url: artworkUrl, purpose: 'cover' as const }],
            }
          : undefined,
        source: { provider: 'local', id: blobUrl },
        streamCandidates: [
          {
            id: blobUrl,
            title: title.trim(),
            durationMs,
            failed: false,
            lastResolvedAtIso: new Date(Date.now() + 86400000).toISOString(),
            source: { provider: 'local', id: blobUrl },
            stream: {
              url: blobUrl,
              protocol: 'file',
              durationMs,
              source: { provider: 'local', id: blobUrl },
            },
          },
        ],
      });
    }
    useQueueStore.getState().addToQueue(localTracks);
    playbackManager.play();
    toast.success(`Added ${localTracks.length} local audio file(s) to queue`);
  };

  const handleImportBackup = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      if (Array.isArray(json.queue) && json.queue.length > 0) {
        const tracks = json.queue.map((i: { track?: Track }) => i.track ?? i);
        useQueueStore.getState().addToQueue(tracks);
        toast.success(`Imported ${tracks.length} tracks from backup`);
      } else if (Array.isArray(json.items)) {
        const tracks = json.items.map((i: { track?: Track }) => i.track ?? i);
        useQueueStore.getState().addToQueue(tracks);
        toast.success(`Imported ${tracks.length} tracks into queue`);
      } else {
        toast.info('Backup file read');
      }
    } catch {
      toast.error('Invalid backup JSON file');
    }
  };

  // Active synced line: shared engine helper (binary search with the same
  // 0.25s lead-in the floating ticker uses), so the sheet and the ticker
  // always agree on which line the listener hears.
  const activeLyricIndex = getActiveLyricLine(syncedLyrics, position).index;

  useEffect(() => {
    if (nowPlayingOpen && nowPlayingTab === 'lyrics' && activeLyricIndex >= 0) {
      activeLyricRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeLyricIndex, nowPlayingOpen, nowPlayingTab]);

  const handleSearchAllStreams = async (silentEmpty = false) => {
    if (!track || !currentItem || searchingAllStreams) {
      return;
    }
    setSearchingAllStreams(true);
    try {
      const all = await resolveAllProviderCandidates(track);
      if (all.length === 0) {
        if (!silentEmpty) {
          toast.info('No additional streams found across sources');
        }
      } else {
        const existing = track.streamCandidates ?? [];
        const seen = new Set(
          existing.map((c) => `${c.source?.provider ?? 'default'}:${c.id}`),
        );
        const extras = all.filter(
          (c) => !seen.has(`${c.source?.provider ?? 'default'}:${c.id}`),
        );
        const combined = [...existing, ...extras];
        useQueueStore.getState().updateItemState(currentItem.id, {
          track: { ...track, streamCandidates: combined },
        });
        if (!silentEmpty) {
          toast.success(
            `Found ${combined.length} stream${combined.length === 1 ? '' : 's'} across sources`,
          );
        }
      }
    } finally {
      setSearchingAllStreams(false);
    }
  };

  useEffect(() => {
    if (
      streamPickerOpen &&
      currentItem &&
      track &&
      (track.streamCandidates?.length ?? 0) <= 1 &&
      !searchingAllStreams &&
      autoSearchedStreamItemRef.current !== currentItem.id
    ) {
      autoSearchedStreamItemRef.current = currentItem.id;
      void handleSearchAllStreams(true);
    }
  }, [streamPickerOpen, currentItem?.id]);

  const handleArtTap = () => {
    const now = Date.now();
    if (now - lastArtTapRef.current < 320 && track) {
      lastArtTapRef.current = 0;
      haptic('medium');
      if (!isTrackFavorite) {
        trackActions.toggleFavorite(track);
      }
      setHeartBurstKey((k) => k + 1);
    } else {
      lastArtTapRef.current = now;
    }
  };

  const progressPercent =
    duration > 0 ? Math.min(100, (position / duration) * 100) : 0;

  return (
    <>
      <input
        ref={localAudioInputRef}
        type="file"
        accept="audio/*,.mp3,.flac,.m4a,.wav,.ogg"
        multiple
        className="hidden"
        onChange={(e) => handleLocalAudioFiles(e.target.files)}
      />
      <input
        ref={backupInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => void handleImportBackup(e.target.files?.[0])}
      />

      {/* Swipeable Android Mini-Player + Bottom Navigation Bar */}
      <div
        className="border-border z-20 flex w-full max-w-full min-w-0 shrink-0 flex-col overflow-hidden border-t"
        style={{
          backgroundColor: oledBlackMode ? '#000000' : 'var(--muted)',
        }}
      >
        {/* App Update Banner (when a newer release is published on GitHub) */}
        {isUpdateAvailable && (
          <div className="border-border/50 bg-primary/15 flex items-center justify-between gap-2 border-b px-3 py-1.5 text-xs">
            <div className="min-w-0 flex-1 truncate font-bold">
              ✨ Update v{updateInfo?.version ?? 'new'} available
            </div>
            <button
              disabled={isUpdateDownloading}
              onClick={() => {
                haptic('medium');
                void downloadUpdate();
              }}
              className="bg-primary text-primary-foreground flex min-h-[44px] shrink-0 items-center gap-1 rounded-full px-3 text-[11px] font-extrabold shadow transition active:scale-95 disabled:opacity-60"
            >
              <Download size={12} />
              <span>
                {isUpdateDownloading
                  ? `Downloading ${updateProgress}%...`
                  : 'Install Update'}
              </span>
            </button>
          </div>
        )}
        {/* Live PC Remote Control Bar (shows when PC is playing & phone is idle) */}
        {remoteState?.isPlaying && !isPlaying && (
          <div className="border-border/40 flex items-center justify-between gap-2 border-b bg-emerald-500/10 px-4 py-2 text-xs">
            <div className="min-w-0 flex-1">
              <MarqueeText className="font-semibold text-emerald-300">
                {`💻 ${remoteState.deviceName}: ${remoteState.title || 'Playing'}`}
              </MarqueeText>
              {remoteState.artist && (
                <div className="truncate text-[11px] opacity-70">
                  {remoteState.artist}
                </div>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                onClick={() => {
                  haptic('light');
                  void sendRemoteControl('previous');
                }}
                className="relative flex size-8 items-center justify-center rounded-full bg-white/10 after:absolute after:-inset-1.5 after:rounded-full after:content-[''] active:scale-95"
                aria-label="PC Previous"
              >
                <SkipBack size={14} />
              </button>
              <button
                onClick={() => {
                  haptic('medium');
                  void sendRemoteControl('toggle');
                }}
                className="relative flex size-8 items-center justify-center rounded-full bg-emerald-500 text-black after:absolute after:-inset-1.5 after:rounded-full after:content-[''] active:scale-95"
                aria-label="PC Play/Pause"
              >
                <Pause size={14} />
              </button>
              <button
                onClick={() => {
                  haptic('light');
                  void sendRemoteControl('next');
                }}
                className="relative flex size-8 items-center justify-center rounded-full bg-white/10 after:absolute after:-inset-1.5 after:rounded-full after:content-[''] active:scale-95"
                aria-label="PC Next"
              >
                <SkipForward size={14} />
              </button>
              <button
                onClick={() => {
                  haptic('medium');
                  void pullHandoffFromPeer(false);
                }}
                className="flex min-h-[44px] items-center rounded-full bg-white/10 px-3 text-[11px] font-semibold active:scale-95"
              >
                Here
              </button>
            </div>
          </div>
        )}
        <LiveLyricTicker variant="mobile" />
        {track && (
          <div
            className="relative flex cursor-pointer items-center gap-3 px-4 py-2.5 select-none"
            style={{
              backgroundColor: oledBlackMode ? '#000000' : 'var(--muted)',
            }}
            onTouchStart={(e) => {
              const t = e.touches[0];
              touchStartRef.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchEnd={(e) => {
              if (!touchStartRef.current) {
                return;
              }
              const t = e.changedTouches[0];
              const dx = t.clientX - touchStartRef.current.x;
              const dy = t.clientY - touchStartRef.current.y;
              touchStartRef.current = null;
              if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
                haptic('medium');
                if (dx < 0) {
                  goToNext();
                } else {
                  goToPrevious();
                }
              } else if (dy < -40) {
                haptic('light');
                setNowPlayingOpen(true);
              }
            }}
            onClick={() => {
              haptic('light');
              setNowPlayingOpen(true);
            }}
          >
            {/* Progress line along top of Mini-Player */}
            <div className="bg-foreground/10 absolute top-0 right-0 left-0 h-[2px]">
              <div
                className="bg-primary h-full transition-[width] duration-150"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {/* No shadow on the mini cover: invisible at 44px, pure
                decoration, one less composited layer. */}
            <div className="bg-background/60 relative size-11 shrink-0 overflow-hidden rounded-[6px]">
              {miniCoverUrl ? (
                <img
                  src={miniCoverUrl}
                  alt=""
                  decoding="async"
                  className="size-full object-cover"
                />
              ) : (
                <div className="flex size-full items-center justify-center">
                  <Music2 size={18} className="opacity-60" />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 py-0.5">
              <button
                className="block w-full min-w-0 text-left"
                onClick={(e) => {
                  e.stopPropagation();
                  const album = track.album;
                  if (
                    album?.source?.provider &&
                    album?.source?.id &&
                    album.source.provider !== 'local'
                  ) {
                    void navigate({
                      to: '/album/$providerId/$albumId',
                      params: {
                        providerId: album.source.provider,
                        albumId: album.source.id,
                      },
                    });
                  } else if (album?.title) {
                    void navigate({
                      to: '/search',
                      search: { q: album.title },
                    });
                  } else {
                    setNowPlayingOpen(true);
                  }
                }}
              >
                <MarqueeText
                  className="min-w-0 text-[13px] leading-tight font-semibold"
                  data-testid="mobile-mini-player-title"
                >
                  {track.title}
                </MarqueeText>
              </button>
              <div className="mt-0.5 flex items-center gap-1.5 text-[12px] leading-tight opacity-65">
                <button
                  className="min-w-0 truncate text-left hover:underline"
                  onClick={(e) => {
                    e.stopPropagation();
                    const artistSource = track.artists?.[0]?.source;
                    if (
                      artistSource?.provider &&
                      artistSource?.id &&
                      artistSource.provider !== 'local'
                    ) {
                      void navigate({
                        to: '/artist/$providerId/$artistId',
                        params: {
                          providerId: artistSource.provider,
                          artistId: artistSource.id,
                        },
                      });
                    } else if (artistName) {
                      void navigate({
                        to: '/search',
                        search: { q: artistName },
                      });
                    }
                  }}
                >
                  {artistName}
                </button>
                {isTrackDownloaded && (
                  <span className="shrink-0 text-[10px] font-medium text-emerald-400">
                    • Offline
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                className="relative flex size-10 items-center justify-center rounded-full transition-transform after:absolute after:-inset-1 after:rounded-full after:content-[''] active:scale-90"
                onClick={(e) => {
                  e.stopPropagation();
                  haptic('medium');
                  playbackManager.toggle();
                }}
                aria-label="Play or Pause"
              >
                {isPlaying ? (
                  <Pause size={22} fill="currentColor" strokeWidth={0} />
                ) : (
                  <Play size={22} fill="currentColor" strokeWidth={0} />
                )}
              </button>

              <button
                className="relative flex size-10 items-center justify-center rounded-full opacity-80 transition-transform after:absolute after:-inset-1 after:rounded-full after:content-[''] active:scale-90"
                onClick={(e) => {
                  e.stopPropagation();
                  haptic('medium');
                  goToNext();
                }}
                aria-label="Next track"
              >
                <SkipForward size={20} fill="currentColor" strokeWidth={0} />
              </button>
            </div>
          </div>
        )}

        {/* Bottom Navigation Bar */}
        <nav className="border-border/30 grid min-h-[56px] grid-cols-4 items-center border-t px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] text-[11px]">
          <button
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors active:scale-95 ${
              location.pathname.startsWith('/dashboard')
                ? 'text-primary'
                : 'text-foreground/60'
            }`}
            onClick={() => {
              haptic('light');
              setNowPlayingOpen(false);
              setOfflineDrawerOpen(false);
              void navigate({ to: '/dashboard' });
            }}
          >
            <Home
              size={22}
              strokeWidth={location.pathname.startsWith('/dashboard') ? 2.4 : 2}
            />
            <span className="text-[11px] leading-none font-medium">Home</span>
          </button>

          <button
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors active:scale-95 ${
              location.pathname.startsWith('/playlists') &&
              !nowPlayingOpen &&
              !offlineDrawerOpen
                ? 'text-primary'
                : 'text-foreground/60'
            }`}
            onClick={() => {
              haptic('light');
              setNowPlayingOpen(false);
              setOfflineDrawerOpen(false);
              void navigate({ to: '/playlists' });
            }}
          >
            <ListMusic
              size={22}
              strokeWidth={
                location.pathname.startsWith('/playlists') &&
                !nowPlayingOpen &&
                !offlineDrawerOpen
                  ? 2.4
                  : 2
              }
            />
            <span className="text-[11px] leading-none font-medium">
              Playlists
            </span>
          </button>

          <button
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors active:scale-95 ${
              nowPlayingOpen && nowPlayingTab === 'dsp'
                ? 'text-primary'
                : 'text-foreground/60'
            }`}
            onClick={() => {
              haptic('light');
              setOfflineDrawerOpen(false);
              setNowPlayingTab('dsp');
              setNowPlayingOpen(true);
            }}
          >
            <Sliders
              size={22}
              strokeWidth={nowPlayingOpen && nowPlayingTab === 'dsp' ? 2.4 : 2}
            />
            <span className="text-[11px] leading-none font-medium">EQ</span>
          </button>

          <button
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors active:scale-95 ${
              offlineDrawerOpen ? 'text-primary' : 'text-foreground/60'
            }`}
            onClick={() => {
              haptic('light');
              setNowPlayingOpen(false);
              setOfflineDrawerOpen(!offlineDrawerOpen);
            }}
          >
            <FolderDown size={22} strokeWidth={offlineDrawerOpen ? 2.4 : 2} />
            <span className="text-[11px] leading-none font-medium">
              Downloads
            </span>
          </button>
        </nav>
      </div>

      {/* Downloads / Offline Drawer */}
      {offlineDrawerOpen && (
        <div
          className="animate-in slide-in-from-bottom-6 fixed inset-0 z-50 flex flex-col overflow-hidden pt-[max(0.5rem,env(safe-area-inset-top))] duration-200"
          style={{
            backgroundColor: oledBlackMode ? '#000000' : 'var(--background)',
            color: 'var(--foreground)',
          }}
        >
          <div className="border-border flex items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <FolderDown size={19} />
              <span className="text-base font-extrabold">Downloads</span>
            </div>
            <button
              className="flex min-h-[44px] items-center rounded-md border px-3 text-xs font-bold active:scale-95"
              onClick={() => {
                haptic('light');
                setOfflineDrawerOpen(false);
              }}
            >
              Close
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {window.NuclearAndroid?.isIgnoringBatteryOptimizations &&
              !window.NuclearAndroid.isIgnoringBatteryOptimizations() && (
                <button
                  onClick={() => {
                    haptic('medium');
                    window.NuclearAndroid?.requestIgnoreBatteryOptimizations?.();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2.5 text-left text-xs text-amber-200 transition active:scale-95"
                >
                  <div>
                    <div className="font-extrabold">
                      Fix background playback stopping
                    </div>
                    <div className="text-[11px] opacity-85">
                      Allow unrestricted battery so Android does not freeze
                      playback when the screen is off.
                    </div>
                  </div>
                  <Zap size={18} className="shrink-0 text-amber-400" />
                </button>
              )}

            <div className="grid grid-cols-2 gap-2">
              <button
                className="border-border surface-card flex min-h-[44px] items-center justify-center gap-2 rounded-lg border p-2.5 text-xs font-bold"
                onClick={() => localAudioInputRef.current?.click()}
              >
                <Disc size={16} />
                <span>Play local files</span>
              </button>
              <button
                className="border-border surface-card flex min-h-[44px] items-center justify-center gap-2 rounded-lg border p-2.5 text-xs font-bold"
                onClick={() =>
                  void downloadTracks(queueItems.map((i) => i.track))
                }
              >
                <Download size={16} />
                <span>Download queue</span>
              </button>
            </div>

            {/* Downloaded Songs List */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">
                  Downloaded songs ({Object.keys(downloadedItems).length})
                </h3>
                {Object.keys(downloadedItems).length > 0 && (
                  <button
                    onClick={() => {
                      haptic('medium');
                      void clearAllDownloads();
                    }}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-3 text-[11px] font-bold text-rose-400 active:scale-95"
                  >
                    <Trash2 size={12} /> Clear All
                  </button>
                )}
              </div>

              {/* In-progress strip. downloadStore exposes per-track download
                  state as a boolean key map with no percent field, so progress
                  shows as a count; batchProgress gives completed/total while a
                  batch runs. Failures surface as toasts from the store, which
                  is why there is no failed state here to render. */}
              {Object.keys(downloadingKeys).length > 0 && (
                <div className="border-border/60 mb-2 flex items-center gap-2 rounded-lg border px-3 py-2.5 text-[11px] font-semibold">
                  <Loader2 size={13} className="animate-spin" />
                  <span>
                    {batchProgress
                      ? `Downloading ${batchProgress.completed}/${batchProgress.total}...`
                      : `Downloading ${Object.keys(downloadingKeys).length} song${Object.keys(downloadingKeys).length === 1 ? '' : 's'}...`}
                  </span>
                </div>
              )}

              {Object.values(downloadedItems).length === 0 ? (
                <div className="border-border flex flex-col items-center gap-2 rounded-xl border border-dashed p-6 text-center">
                  <FolderDown size={28} className="opacity-40" />
                  <div className="text-xs font-bold">Nothing offline yet</div>
                  <p className="text-[11px] opacity-70">
                    Tap the download button on any song, playlist, or the
                    Mini-Player to save songs for 100% offline playback.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {Object.values(downloadedItems).map((item) => {
                    // The store keys downloads by first artist only, so the
                    // synthetic track must reproduce that (item.artist is the
                    // joined display string) or removeDownload computes a
                    // different key and silently does nothing.
                    const firstArtist =
                      item.artist.split(',')[0]?.trim() || item.artist;
                    const synthTrack: Track = {
                      title: item.title,
                      artists: [
                        {
                          name: firstArtist,
                          roles: [],
                          source: { provider: 'offline', id: item.key },
                        },
                      ],
                      durationMs: item.durationMs,
                      source: { provider: 'offline', id: item.key },
                    };
                    return (
                      <div
                        key={item.key}
                        className="border-border flex min-h-[52px] items-center gap-3 rounded-xl border px-3 py-2"
                      >
                        {/* Artwork placeholder: DownloadedTrackInfo has no
                            artwork field, so the store would need a schema
                            change to show real covers here. */}
                        <div className="bg-muted flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-[6px]">
                          <Music2 size={18} className="opacity-60" />
                        </div>
                        <button
                          className="min-w-0 flex-1 text-left"
                          onClick={() => {
                            haptic('light');
                            useQueueStore.getState().clearQueue();
                            useQueueStore.getState().addToQueue([synthTrack]);
                            playbackManager.play();
                            setOfflineDrawerOpen(false);
                          }}
                        >
                          <div className="truncate text-xs font-bold">
                            {item.title}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] opacity-70">
                            <span className="truncate">
                              {item.artist} • {item.container?.toUpperCase()}
                            </span>
                            {item.durationMs ? (
                              <span className="shrink-0 tabular-nums">
                                {formatSeconds(item.durationMs / 1000)}
                              </span>
                            ) : null}
                          </div>
                        </button>
                        <button
                          className="relative flex size-9 shrink-0 items-center justify-center rounded-full opacity-70 after:absolute after:-inset-1.5 after:rounded-full after:content-[''] hover:opacity-100 active:scale-90 active:opacity-100"
                          onClick={() => void removeDownload(synthTrack)}
                          aria-label="Remove download"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Now Playing Sheet */}
      {nowPlayingOpen && (
        <div
          className="animate-in slide-in-from-bottom-6 fixed inset-0 z-50 flex flex-col overflow-hidden pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(3.5rem,env(safe-area-inset-bottom))] duration-200 select-none"
          style={{
            backgroundImage:
              !oledBlackMode && artworkPlayerTheme
                ? `radial-gradient(circle at 50% 18%, ${dominantColor}66 0%, var(--background) 75%)`
                : undefined,
            backgroundColor: oledBlackMode ? '#000000' : 'var(--background)',
            color: oledBlackMode ? '#ffffff' : 'var(--foreground)',
          }}
        >
          {/* Drag Handle + Header */}
          <div
            className="flex flex-col items-center pt-2 pb-1"
            onTouchStart={(e) => {
              const t = e.touches[0];
              sheetTouchStartRef.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchEnd={(e) => {
              if (!sheetTouchStartRef.current) {
                return;
              }
              const dy =
                e.changedTouches[0].clientY - sheetTouchStartRef.current.y;
              sheetTouchStartRef.current = null;
              if (dy > 45) {
                haptic('light');
                setNowPlayingOpen(false);
              }
            }}
          >
            <div className="h-1 w-9 rounded-full bg-current/25" />
          </div>

          <div className="mx-auto flex w-full max-w-[560px] items-center justify-between px-4 pb-3">
            <button
              className="relative flex size-10 items-center justify-center rounded-full text-current/80 transition after:absolute after:-inset-1 after:rounded-full after:content-[''] active:scale-90 active:bg-white/10"
              onClick={() => {
                haptic('light');
                setNowPlayingOpen(false);
              }}
              aria-label="Dismiss Now Playing"
            >
              <ChevronDown size={24} />
            </button>

            {/* No backdrop blur here: a persistent blur on the always-visible
                header pill is pure decoration (R-10 dose) and a constant GPU
                cost in Android WebView; the darker tint keeps contrast. */}
            {/* Segmented control: the container uses surface-muted (var(--muted)
                + var(--muted-foreground)) instead of the old bg-black/30, which
                turned into a dark slab under light palettes like sonarium-dawn
                and swallowed the near-black labels. flex-1 on the row gives the
                three segments equal, stable widths so the Queue count badge
                never reflows the strip. */}
            <div
              className="surface-muted mx-2 flex min-w-0 flex-1 items-center rounded-full p-1"
              role="tablist"
              aria-label="Now playing sections"
            >
              {(
                [
                  ['player', 'Player'],
                  ['lyrics', 'Lyrics'],
                  ['queue', 'Queue'],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  role="tab"
                  aria-selected={nowPlayingTab === tabKey}
                  className={`flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-full text-[13px] font-semibold transition ${
                    nowPlayingTab === tabKey
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : ''
                  }`}
                  onClick={() => {
                    haptic('light');
                    setNowPlayingTab(tabKey);
                  }}
                >
                  {label}
                  {tabKey === 'queue' && queueItems.length > 0 ? (
                    <span className="ml-1 text-[11px] opacity-70">
                      {queueItems.length}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>

            <button
              className={`relative flex h-10 min-w-10 items-center justify-center gap-1 rounded-full px-2 text-[12px] font-medium transition after:absolute after:-inset-1 after:rounded-full after:content-[''] active:scale-90 ${
                sleepRemainingMin
                  ? 'bg-primary/90 text-primary-foreground'
                  : 'text-current/80 active:bg-white/10'
              }`}
              onClick={handleCycleSleepTimer}
              title="Sleep Timer"
              aria-label="Sleep Timer"
            >
              <Moon size={18} />
              {sleepRemainingMin ? <span>{sleepRemainingMin}m</span> : null}
            </button>
          </div>

          {/* TAB 1: NOW PLAYING */}
          {nowPlayingTab === 'player' && (
            <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col justify-between overflow-y-auto px-[clamp(16px,5vw,28px)] py-3">
              {/* Album Art (Double-tap to favorite, Swipe left/right to skip, Swipe down to close) */}
              <div
                className="flex flex-col items-center pt-2"
                onTouchStart={(e) => {
                  const t = e.touches[0];
                  sheetTouchStartRef.current = { x: t.clientX, y: t.clientY };
                }}
                onTouchEnd={(e) => {
                  if (!sheetTouchStartRef.current) {
                    return;
                  }
                  const t = e.changedTouches[0];
                  const dx = t.clientX - sheetTouchStartRef.current.x;
                  const dy = t.clientY - sheetTouchStartRef.current.y;
                  sheetTouchStartRef.current = null;
                  if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy)) {
                    haptic('medium');
                    if (dx < 0) {
                      goToNext();
                    } else {
                      goToPrevious();
                    }
                  } else if (dy > 80 && Math.abs(dy) > Math.abs(dx)) {
                    haptic('light');
                    setNowPlayingOpen(false);
                  }
                }}
              >
                <div className="relative w-full max-w-[min(78vw,42vh,400px)] sm:max-w-[min(60vw,42vh,440px)]">
                  <div
                    onClick={handleArtTap}
                    className={`relative aspect-square w-full overflow-hidden rounded-xl shadow-[0_16px_40px_-12px_rgba(0,0,0,0.55)] transition-transform duration-300 ${isPlaying ? 'scale-100' : 'scale-[0.97]'}`}
                  >
                    <div className="size-full">
                      {coverUrl ? (
                        <img
                          src={coverUrl}
                          alt=""
                          className="size-full object-cover"
                        />
                      ) : (
                        <div className="bg-muted flex size-full items-center justify-center">
                          <Music2 size={64} className="opacity-40" />
                        </div>
                      )}
                    </div>
                    {heartBurstKey > 0 && (
                      <div
                        key={heartBurstKey}
                        className="nuclear-heart-burst pointer-events-none absolute inset-0 flex items-center justify-center"
                      >
                        <Heart
                          size={76}
                          fill="#f43f5e"
                          className="text-rose-500 drop-shadow-lg"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Status / Stream */}
                <div className="mt-4 flex w-full max-w-[min(78vw,42vh,400px)] flex-wrap items-center justify-center gap-1.5 text-[11px] font-medium sm:max-w-[min(60vw,42vh,440px)]">
                  {track && currentItem && (
                    <button
                      onClick={() => {
                        haptic('light');
                        setStreamPickerOpen(true);
                      }}
                      className="flex min-h-[44px] items-center rounded-full bg-white/10 px-3 text-current/90 transition active:scale-95"
                    >
                      Source:{' '}
                      {isTrackDownloaded &&
                      !isOfflineBypassed(currentItem.id) &&
                      (track.streamCandidates?.length ?? 0) === 0
                        ? 'Offline'
                        : `${track.streamCandidates?.length ?? 0}`}
                    </button>
                  )}
                  {streamVerification.isVisible && (
                    <button
                      type="button"
                      disabled={
                        streamVerification.isBusy ||
                        streamVerification.isDisabled ||
                        streamVerification.status === 'loading'
                      }
                      onClick={() => {
                        haptic('medium');
                        if (streamVerification.status === 'verifiedByUser') {
                          void streamVerification.onUnverify();
                        } else {
                          void streamVerification.onVerify();
                        }
                      }}
                      className={`flex min-h-[44px] items-center rounded-full px-3 transition active:scale-95 disabled:opacity-50 ${
                        streamVerification.status === 'verifiedByUser' ||
                        streamVerification.status === 'verified'
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : streamVerification.status === 'weaklyVerified'
                            ? 'bg-amber-500/20 text-amber-200'
                            : 'bg-white/10 text-current/90'
                      }`}
                    >
                      {streamVerification.isBusy
                        ? 'Saving...'
                        : streamVerification.status === 'verifiedByUser'
                          ? 'Verified'
                          : streamVerification.status === 'verified'
                            ? 'Verified • Tap to confirm'
                            : streamVerification.status === 'weaklyVerified'
                              ? 'Weak match • Verify'
                              : 'Verify'}
                    </button>
                  )}
                  {isTrackDownloaded && (
                    <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-emerald-300">
                      Offline
                    </span>
                  )}
                  {playbackSpeed !== 1 && (
                    <span className="rounded-full bg-purple-500/15 px-3 py-1 text-purple-300">
                      {playbackSpeed}x
                    </span>
                  )}
                </div>
              </div>

              {/* Title, Artist & Quick Actions */}
              <div className="mt-5 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <button
                      className="block w-full text-left"
                      onClick={() => {
                        const album = track?.album;
                        if (album?.source?.provider && album?.source?.id) {
                          setNowPlayingOpen(false);
                          void navigate({
                            to: '/album/$providerId/$albumId',
                            params: {
                              providerId: album.source.provider,
                              albumId: album.source.id,
                            },
                          });
                        }
                      }}
                    >
                      <MarqueeText
                        as="h2"
                        className="text-[clamp(20px,5.2vw,26px)] leading-tight font-bold tracking-tight"
                        data-testid="mobile-now-playing-title"
                      >
                        {track?.title ?? 'No Track Playing'}
                      </MarqueeText>
                    </button>
                    <button
                      className="mt-1 block w-full truncate text-left text-[clamp(13px,3.6vw,15px)] text-current/70 hover:underline"
                      onClick={() => {
                        const artistSource = track?.artists?.[0]?.source;
                        if (artistSource?.provider && artistSource?.id) {
                          setNowPlayingOpen(false);
                          void navigate({
                            to: '/artist/$providerId/$artistId',
                            params: {
                              providerId: artistSource.provider,
                              artistId: artistSource.id,
                            },
                          });
                        } else if (artistName) {
                          setNowPlayingOpen(false);
                          void navigate({
                            to: '/search',
                            search: { q: artistName },
                          });
                        }
                      }}
                    >
                      {artistName}
                    </button>
                  </div>

                  {track && (
                    <div className="flex shrink-0 items-center gap-0 pt-0.5">
                      {p2pPeerAddress.trim() && (
                        <button
                          className="flex size-9 items-center justify-center rounded-full text-current/75 transition active:scale-90 active:bg-white/10 min-[380px]:size-10"
                          onClick={() => {
                            haptic('medium');
                            void sendHandoffToPeer();
                          }}
                          aria-label="Handoff to PC"
                          title="Handoff Playback to Paired Device"
                        >
                          <Send size={19} />
                        </button>
                      )}
                      <button
                        className="flex size-9 items-center justify-center rounded-full transition active:scale-90 active:bg-white/10 min-[380px]:size-10"
                        onClick={() => {
                          haptic('medium');
                          trackActions.toggleFavorite(track);
                          if (!isTrackFavorite) {
                            setHeartBurstKey((k) => k + 1);
                          }
                        }}
                        aria-label="Favorite"
                      >
                        <Heart
                          size={20}
                          fill={isTrackFavorite ? 'currentColor' : 'none'}
                          className={
                            isTrackFavorite
                              ? 'text-rose-500'
                              : 'text-current/75'
                          }
                        />
                      </button>
                      {track.source.provider !== 'local' && (
                        <button
                          className="flex size-9 items-center justify-center rounded-full text-current/75 transition active:scale-90 active:bg-white/10 min-[380px]:size-10"
                          onClick={() => {
                            haptic('light');
                            if (isTrackDownloading) {
                              return;
                            }
                            if (isTrackDownloaded) {
                              void removeDownload(track);
                            } else {
                              void downloadTrack(track);
                            }
                          }}
                          aria-label="Download"
                        >
                          {isTrackDownloading ? (
                            <Loader2 size={19} className="animate-spin" />
                          ) : isTrackDownloaded ? (
                            <Check size={19} className="text-emerald-400" />
                          ) : (
                            <Download size={19} />
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Seek Slider with 10s skip buttons flanking it. They sit
                    next to the timeline they act on so their purpose reads
                    without labels, and the transport row below stays five
                    buttons: a seventh 44px target cannot fit a 360px phone.
                    10s is the standard seek-skip step in music apps.
                    The after: pseudo widens each 36px button to a 48px touch
                    field, the same hit-area pattern as the transport row
                    (R-03). */}
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <button
                      className="relative flex size-9 shrink-0 items-center justify-center rounded-full text-current/80 transition after:absolute after:-inset-1.5 after:rounded-full after:content-[''] active:scale-90 active:bg-white/10"
                      onClick={() => handleSeekSkip(-SKIP_SECONDS)}
                      aria-label={`Skip back ${SKIP_SECONDS} seconds`}
                    >
                      <span className="relative">
                        <RotateCcw size={21} />
                        <span className="absolute inset-0 flex items-center justify-center text-[8px] leading-none font-bold">
                          {SKIP_SECONDS}
                        </span>
                      </span>
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={duration > 0 ? duration : 100}
                      step={0.5}
                      value={scrubTime ?? position}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        pendingScrubRef.current = val;
                        setScrubTime(val);
                      }}
                      onPointerUp={commitSeekScrub}
                      onPointerCancel={commitSeekScrub}
                      onMouseUp={commitSeekScrub}
                      onTouchEnd={commitSeekScrub}
                      onTouchCancel={commitSeekScrub}
                      onKeyUp={commitSeekScrub}
                      onBlur={commitSeekScrub}
                      // The after: pseudo widens the touch field of this 4px
                      // track to ~28px vertically; same hit-area pattern as
                      // the transport buttons, which keeps the thin look while
                      // meeting a usable touch target (R-03). The track, fill
                      // and thumb come from .seek-slider in global.css; the
                      // component feeds the played percentage inline.
                      className="seek-slider relative min-w-0 flex-1 cursor-pointer after:absolute after:inset-x-0 after:-inset-y-3 after:content-['']"
                      style={
                        {
                          '--seek-progress': `${
                            duration > 0 ? (position / duration) * 100 : 0
                          }%`,
                        } as React.CSSProperties
                      }
                    />
                    <button
                      className="relative flex size-9 shrink-0 items-center justify-center rounded-full text-current/80 transition after:absolute after:-inset-1.5 after:rounded-full after:content-[''] active:scale-90 active:bg-white/10"
                      onClick={() => handleSeekSkip(SKIP_SECONDS)}
                      aria-label={`Skip forward ${SKIP_SECONDS} seconds`}
                    >
                      <span className="relative">
                        <RotateCw size={21} />
                        <span className="absolute inset-0 flex items-center justify-center text-[8px] leading-none font-bold">
                          {SKIP_SECONDS}
                        </span>
                      </span>
                    </button>
                  </div>
                  <div className="mt-1 flex justify-between text-[11px] text-current/60 tabular-nums">
                    <span>{formatSeconds(scrubTime ?? position)}</span>
                    <span>{formatSeconds(duration)}</span>
                  </div>
                </div>

                {/* Primary Playback Transport Controls */}
                <div className="flex items-center justify-between px-1 pb-1">
                  <button
                    className={`flex size-10 items-center justify-center rounded-full transition active:scale-90 ${
                      shuffleEnabled ? 'text-primary' : 'text-current/60'
                    }`}
                    onClick={handleToggleShuffle}
                    aria-label="Shuffle"
                  >
                    <Shuffle size={20} />
                  </button>

                  <button
                    className="flex size-11 items-center justify-center rounded-full text-current transition active:scale-90 min-[380px]:size-12"
                    onClick={() => {
                      haptic('medium');
                      if (position > 3) {
                        useSoundStore.getState().seekTo(0);
                      } else {
                        goToPrevious();
                      }
                    }}
                    aria-label="Previous"
                  >
                    <SkipBack size={26} fill="currentColor" strokeWidth={0} />
                  </button>

                  <button
                    className="flex size-[clamp(56px,16vw,68px)] items-center justify-center rounded-full bg-white text-black shadow-lg transition active:scale-95"
                    onClick={() => {
                      haptic('medium');
                      playbackManager.toggle();
                    }}
                    aria-label="Play/Pause"
                  >
                    {isPlaying ? (
                      <Pause size={28} fill="currentColor" strokeWidth={0} />
                    ) : (
                      <Play
                        size={28}
                        fill="currentColor"
                        strokeWidth={0}
                        className="ml-0.5"
                      />
                    )}
                  </button>

                  <button
                    className="flex size-11 items-center justify-center rounded-full text-current transition active:scale-90 min-[380px]:size-12"
                    onClick={() => {
                      haptic('medium');
                      goToNext();
                    }}
                    aria-label="Next"
                  >
                    <SkipForward
                      size={26}
                      fill="currentColor"
                      strokeWidth={0}
                    />
                  </button>

                  <button
                    className={`flex size-10 items-center justify-center rounded-full transition active:scale-90 ${
                      repeatMode && repeatMode !== 'off'
                        ? 'text-primary'
                        : 'text-current/60'
                    }`}
                    onClick={handleToggleRepeat}
                    aria-label="Repeat"
                  >
                    {repeatMode === 'one' ? (
                      <Repeat1 size={20} />
                    ) : (
                      <Repeat size={20} />
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SYNCED LYRICS (LRCLIB WITH TAP-TO-SEEK) */}
          {nowPlayingTab === 'lyrics' && (
            <div className="mx-auto w-full max-w-[560px] flex-1 overflow-y-auto px-[clamp(16px,5vw,24px)] py-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-[11px] opacity-65">
                  Tap any line to seek
                </span>
              </div>
              {lyricsLoading ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 opacity-75">
                  <span className="text-sm">Fetching synced lyrics...</span>
                </div>
              ) : syncedLyrics.length > 0 ? (
                <div className="space-y-5 py-10 pb-24">
                  {syncedLyrics.map((line, idx) => {
                    const isActive = idx === activeLyricIndex;
                    const isPast = idx < activeLyricIndex;
                    return (
                      <button
                        key={`${line.timeSec}-${idx}`}
                        ref={isActive ? activeLyricRef : undefined}
                        onClick={() => {
                          haptic('light');
                          useSoundStore.getState().seekTo(line.timeSec);
                          playbackManager.play();
                        }}
                        className={`flex min-h-[44px] w-full items-center px-2 text-left transition-all duration-300 ${
                          isActive
                            ? 'text-foreground text-[1.65rem] leading-snug font-extrabold opacity-100'
                            : isPast
                              ? 'text-muted-foreground text-xl leading-snug font-semibold opacity-40'
                              : 'text-muted-foreground text-xl leading-snug font-semibold opacity-70 hover:opacity-100'
                        }`}
                      >
                        {line.text}
                      </button>
                    );
                  })}
                </div>
              ) : plainLyrics ? (
                <pre className="font-sans text-lg leading-relaxed whitespace-pre-wrap opacity-90">
                  {plainLyrics}
                </pre>
              ) : (
                <div className="flex h-full flex-col items-center justify-center text-center opacity-70">
                  <MicVocal size={42} className="mb-2 opacity-50" />
                  <p className="text-sm font-bold">
                    No synced lyrics found for this track
                  </p>
                  <p className="text-xs opacity-75">
                    Play a song to pull synced lyrics automatically.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: EQUALIZER, SPEED/PITCH & SPONSORBLOCK */}
          {nowPlayingTab === 'dsp' && (
            <div className="mx-auto w-full max-w-[560px] flex-1 overflow-y-auto px-[clamp(16px,5vw,24px)] py-3">
              <label className="mb-3 flex items-center justify-between rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs font-semibold">
                <span>Use artwork colors for player theme</span>
                <input
                  type="checkbox"
                  checked={artworkPlayerTheme}
                  onChange={(e) => setArtworkPlayerTheme(e.target.checked)}
                />
              </label>
              <AudioDspPanel showMobileOnlyControls />
            </div>
          )}

          {/* TAB 4: UP NEXT QUEUE */}
          {nowPlayingTab === 'queue' && (
            <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col overflow-hidden px-[clamp(16px,5vw,24px)] py-2">
              <div className="mb-2 flex items-center justify-between gap-1.5">
                <button
                  className="flex h-11 items-center gap-1 rounded-lg bg-black/25 px-3 text-xs font-bold active:scale-95"
                  onClick={() => {
                    haptic('light');
                    shuffleRemainingQueue();
                  }}
                >
                  <Shuffle size={13} /> Shuffle
                </button>
                <button
                  className="flex h-11 items-center gap-1 rounded-lg bg-black/25 px-3 text-xs font-bold active:scale-95"
                  onClick={() =>
                    void downloadTracks(queueItems.map((i) => i.track))
                  }
                >
                  <Download size={13} /> Save ({queueItems.length})
                </button>
                <button
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-lg bg-black/25 px-3 text-xs font-bold active:scale-95"
                  onClick={clearQueue}
                  aria-label="Clear queue"
                >
                  <Trash2 size={13} />
                </button>
              </div>

              <div className="flex-1 space-y-1.5 overflow-y-auto pb-4">
                {queueItems.map((item, idx) => {
                  const isCurrent = idx === currentIndex;
                  const key = getTrackDownloadKey(item.track);
                  const isDl = Boolean(downloadedItems[key]);
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        goToId(item.id);
                        playbackManager.play();
                      }}
                      className={`flex min-h-[52px] cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 transition-colors ${
                        isCurrent
                          ? 'bg-white/15 font-semibold'
                          : 'active:bg-white/5'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 truncate text-[14px]">
                          {isCurrent ? (
                            <span className="text-primary shrink-0">
                              <EqualizerBars playing={isPlaying} />
                            </span>
                          ) : (
                            <span className="w-4 shrink-0 text-center text-[12px] text-current/45 tabular-nums">
                              {idx + 1}
                            </span>
                          )}
                          <span
                            className={`truncate ${isCurrent ? 'text-primary' : ''}`}
                          >
                            {item.track.title}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate pl-6 text-[12px] text-current/60">
                          {item.track.artists?.map((a) => a.name).join(', ')}
                        </div>
                      </div>
                      <div className="ml-3 flex shrink-0 items-center gap-1.5 text-[11px]">
                        {isDl && (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                            Offline
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* No stream verification footer here: the desktop queue panel
                  renders ConnectedStreamVerification, but its loading state is
                  an indefinite skeleton when the lookup cannot resolve
                  (offline, no verification service), and its popover help is a
                  desktop pattern. The player tab chip is the same hook with
                  the same verify/unverify actions in shell styling. */}
            </div>
          )}
        </div>
      )}

      {/* Multi-Source Stream Switcher Sheet */}
      {streamPickerOpen && track && currentItem && (
        <div
          // Dim only, no backdrop blur: the blur re-renders every frame
          // while the sheet animates over it and adds nothing the 60% black
          // dim does not already do.
          className="fixed inset-0 z-[60] flex flex-col justify-end bg-black/60"
          onClick={() => setStreamPickerOpen(false)}
        >
          <div
            className="animate-in slide-in-from-bottom-6 border-border flex max-h-[75dvh] flex-col rounded-t-2xl border-t pb-[max(1rem,env(safe-area-inset-bottom))] duration-200"
            style={{
              backgroundColor: oledBlackMode ? '#09090b' : 'var(--background)',
              color: 'var(--foreground)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-border flex items-center justify-between border-b px-4 py-3">
              <div className="min-w-0 flex-1 pr-2">
                <div className="text-sm font-extrabold">
                  🔀 Switch Audio Stream
                </div>
                <div className="truncate text-[11px] opacity-70">
                  {track.title} • {artistName}
                </div>
              </div>
              <button
                onClick={() => setStreamPickerOpen(false)}
                className="flex min-h-[44px] items-center rounded-md border px-3 text-xs font-bold active:scale-95"
              >
                Close
              </button>
            </div>

            <div className="px-4 pt-3">
              <button
                disabled={searchingAllStreams}
                onClick={() => {
                  haptic('medium');
                  void handleSearchAllStreams(false);
                }}
                className="bg-primary text-primary-foreground flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-extrabold shadow transition active:scale-95 disabled:opacity-60"
              >
                {searchingAllStreams ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <RefreshCw size={14} />
                )}
                <span>
                  {searchingAllStreams
                    ? 'Searching all streaming sources...'
                    : 'Search All Streaming Sources'}
                </span>
              </button>
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto p-4">
              {isTrackDownloaded && !isOfflineBypassed(currentItem.id) && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/20 px-3 py-2.5 text-left">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-emerald-200">
                      ▶ Playing Offline Download (Local File)
                    </div>
                    <div className="mt-0.5 text-[10px] text-emerald-100/80">
                      Playing from local cache. Select an online stream below to
                      switch.
                    </div>
                  </div>
                  <Check size={16} className="shrink-0 text-emerald-300" />
                </div>
              )}
              {(track.streamCandidates ?? []).length === 0 ? (
                <div className="rounded-xl border border-dashed p-6 text-center text-xs opacity-70">
                  {searchingAllStreams
                    ? 'Searching all streaming sources...'
                    : 'No cached stream candidates yet. Tap Search All Streaming Sources above!'}
                </div>
              ) : (
                (track.streamCandidates ?? []).map((cand, idx) => {
                  const isActive =
                    idx === 0 &&
                    !cand.failed &&
                    !(isTrackDownloaded && !isOfflineBypassed(currentItem.id));
                  const providerLabel =
                    cand.source?.provider?.replace(/^nuclear:/, '') || 'stream';
                  return (
                    // min-h-11 keeps single-line candidate rows at the 44px
                    // tap minimum (R-03).
                    <button
                      key={`${cand.source?.provider ?? 'p'}-${cand.id}-${idx}`}
                      onClick={() => {
                        haptic('medium');
                        useQueueStore
                          .getState()
                          .selectCandidate(currentItem.id, cand.id);
                        playbackManager.play();
                        setStreamPickerOpen(false);
                        toast.success(
                          `🔀 Switched stream: ${cand.title || cand.id}`,
                        );
                      }}
                      className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition active:scale-[0.98] ${
                        isActive
                          ? 'bg-primary text-primary-foreground border-transparent font-bold shadow'
                          : 'border-border bg-black/15'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold">
                          {isActive ? '▶ ' : ''}
                          {cand.title || cand.id}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] opacity-75">
                          <span className="rounded bg-black/25 px-1.5 py-0.5 font-mono uppercase">
                            {providerLabel}
                          </span>
                          {cand.durationMs ? (
                            <span className="font-mono">
                              {formatSeconds(cand.durationMs / 1000)}
                            </span>
                          ) : null}
                          {cand.failed && (
                            <span className="text-rose-400">• Failed</span>
                          )}
                        </div>
                      </div>
                      {isActive && <Check size={16} className="shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
