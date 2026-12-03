import { toast } from 'sonner';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { pickArtwork, type Track } from '@nuclearplayer/model';

import { useDownloadStore } from '../stores/downloadStore';
import { useQueueStore } from '../stores/queue/queueStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useSoundStore } from '../stores/soundStore';
import { haptic, initAndroidMediaBridge } from './androidMediaBridge';
import { httpHost } from './httpHost';
import {
  fetchMobileLyrics,
  findCurrentLyricIndex,
  type MobileLrcLine,
} from './mobileLyrics';
import { initP2pSync } from './p2pSync';
import { playbackManager } from './playback';
import { playbackSettings } from './playbackSettings';
import { useSpotifyAccountSyncStore } from './spotifyAccountSync';
import { useWrappedStatsStore } from './wrappedStats';

export type LrcLine = MobileLrcLine;

export const getActiveLyricLine = (
  syncedLyrics: LrcLine[],
  positionSec: number,
): { current: LrcLine | null; next: LrcLine | null; index: number } => {
  // 250ms lead-in so the highlight lands when the ear hears the line.
  const index = findCurrentLyricIndex(syncedLyrics, positionSec, 250);
  if (index === -1) {
    return { current: null, next: syncedLyrics[0] ?? null, index: -1 };
  }
  return {
    current: syncedLyrics[index] ?? null,
    next: syncedLyrics[index + 1] ?? null,
    index,
  };
};

export type NowPlayingTab = 'player' | 'lyrics' | 'dsp' | 'queue';
export type DesktopHubTab = 'spotify' | 'offline' | 'wrapped' | 'p2p' | 'dsp';
export type DashboardShelfLayout = 'grid' | 'carousel';

export const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000] as const;
export const EQ_LABELS = ['60Hz', '230Hz', '910Hz', '3.6kHz', '14kHz'] as const;

export const EQ_PRESETS: Record<
  string,
  [number, number, number, number, number]
> = {
  Flat: [0, 0, 0, 0, 0],
  'Bass Boost': [6, 4, 0, 1, 2],
  Vocal: [-2, 1, 5, 4, 1],
  Acoustic: [2, 1, 2, 3, 2],
  Rock: [5, 3, -1, 3, 5],
  Electronic: [6, 3, 0, 2, 5],
};

export const shuffleRemainingQueue = (): void => {
  const { items, shuffleQueue } = useQueueStore.getState();
  if (items.length <= 1) {
    return;
  }
  shuffleQueue(false);
  toast.info('🔀 Shuffled upcoming queue');
};

type MobileEnhancementsState = {
  nowPlayingOpen: boolean;
  nowPlayingTab: NowPlayingTab;
  desktopHubOpen: boolean;
  desktopHubTab: DesktopHubTab;
  desktopStreamPickerOpen: boolean;
  // Android shell overlays; not persisted so back/navigation state is fresh
  offlineDrawerOpen: boolean;
  mobileStreamPickerOpen: boolean;
  sleepEndAt: number | null;
  oledBlackMode: boolean;
  smartAutoCacheEnabled: boolean;
  playbackSpeed: number;
  preservePitch: boolean;
  bassBoostDb: number;
  loudnessBoostDb: number;
  eqBands: [number, number, number, number, number];
  dominantColor: string;
  artworkPlayerTheme: boolean;
  lyricsTrackItemId: string | null;
  syncedLyrics: LrcLine[];
  plainLyrics: string | null;
  lyricsLoading: boolean;
  sponsorSegments: Array<[number, number]>;
  shakeToSkipEnabled: boolean;
  shakeSensitivity: 'low' | 'medium' | 'high';
  floatingLyricsEnabled: boolean;
  crossfadeSeconds: number;
  silenceTrimEnabled: boolean;
  dashboardShelfLayout: DashboardShelfLayout;

  setNowPlayingOpen: (open: boolean) => void;
  setNowPlayingTab: (tab: NowPlayingTab) => void;
  setDesktopHubOpen: (open: boolean) => void;
  openDesktopHub: (tab?: DesktopHubTab) => void;
  setDesktopStreamPickerOpen: (open: boolean) => void;
  setOfflineDrawerOpen: (open: boolean) => void;
  setMobileStreamPickerOpen: (open: boolean) => void;
  setSleepEndAt: (ts: number | null) => void;
  cycleSleepTimer: () => void;
  setOledBlackMode: (enabled: boolean) => void;
  setArtworkPlayerTheme: (enabled: boolean) => void;
  setSmartAutoCacheEnabled: (enabled: boolean) => void;
  setPlaybackSpeed: (speed: number) => void;
  setPreservePitch: (preserve: boolean) => void;
  setBassBoostDb: (db: number) => void;
  setLoudnessBoostDb: (db: number) => void;
  setEqBand: (index: number, db: number) => void;
  applyEqPreset: (presetName: string) => void;
  resetDsp: () => void;
  setShakeToSkipEnabled: (enabled: boolean) => void;
  setShakeSensitivity: (sens: 'low' | 'medium' | 'high') => void;
  setFloatingLyricsEnabled: (enabled: boolean) => void;
  toggleFloatingLyrics: () => void;
  setCrossfadeSeconds: (sec: number) => void;
  setSilenceTrimEnabled: (enabled: boolean) => void;
  setDashboardShelfLayout: (layout: DashboardShelfLayout) => void;
};

export const useMobileEnhancementsStore = create<MobileEnhancementsState>()(
  persist(
    (set, get) => ({
      nowPlayingOpen: false,
      nowPlayingTab: 'player',
      desktopHubOpen: false,
      desktopHubTab: 'spotify',
      desktopStreamPickerOpen: false,
      offlineDrawerOpen: false,
      mobileStreamPickerOpen: false,
      sleepEndAt: null,
      oledBlackMode: false,
      smartAutoCacheEnabled: false,
      playbackSpeed: 1.0,
      preservePitch: true,
      bassBoostDb: 0,
      loudnessBoostDb: 0,
      eqBands: [0, 0, 0, 0, 0],
      dominantColor: '#7c3aed',
      artworkPlayerTheme: false,
      lyricsTrackItemId: null,
      syncedLyrics: [],
      plainLyrics: null,
      lyricsLoading: false,
      sponsorSegments: [],
      shakeToSkipEnabled: false,
      shakeSensitivity: 'medium',
      floatingLyricsEnabled: true,
      crossfadeSeconds: 0,
      silenceTrimEnabled: false,
      dashboardShelfLayout: 'grid',

      setNowPlayingOpen: (nowPlayingOpen) => set({ nowPlayingOpen }),
      setNowPlayingTab: (nowPlayingTab) => set({ nowPlayingTab }),
      setDesktopHubOpen: (desktopHubOpen) => set({ desktopHubOpen }),
      openDesktopHub: (tab) =>
        set((s) => ({
          desktopHubOpen: true,
          desktopHubTab: tab ?? s.desktopHubTab,
        })),
      setDesktopStreamPickerOpen: (desktopStreamPickerOpen) =>
        set({ desktopStreamPickerOpen }),
      setOfflineDrawerOpen: (offlineDrawerOpen) => set({ offlineDrawerOpen }),
      setMobileStreamPickerOpen: (mobileStreamPickerOpen) =>
        set({ mobileStreamPickerOpen }),
      setSleepEndAt: (sleepEndAt) => set({ sleepEndAt }),
      cycleSleepTimer: () => {
        const presets = [15, 30, 45, 60];
        const currentEnd = get().sleepEndAt;
        if (!currentEnd) {
          const mins = presets[0];
          set({ sleepEndAt: Date.now() + mins * 60_000 });
          toast.info(`🌙 Sleep timer: ${mins} min`);
          return;
        }
        const rem = Math.ceil((currentEnd - Date.now()) / 60_000);
        const next = presets.find((p) => p > rem + 2);
        if (next) {
          set({ sleepEndAt: Date.now() + next * 60_000 });
          toast.info(`🌙 Sleep timer: ${next} min`);
        } else {
          set({ sleepEndAt: null });
          toast.info('🌙 Sleep timer off');
        }
      },
      setOledBlackMode: (oledBlackMode) => set({ oledBlackMode }),
      setArtworkPlayerTheme: (artworkPlayerTheme) =>
        set({ artworkPlayerTheme }),
      setSmartAutoCacheEnabled: (smartAutoCacheEnabled) => {
        set({ smartAutoCacheEnabled });
        void useSettingsStore
          .getState()
          .setValue('core.playback.autoDownloadPlayed', smartAutoCacheEnabled);
      },
      setPlaybackSpeed: (playbackSpeed) => set({ playbackSpeed }),
      setPreservePitch: (preservePitch) => set({ preservePitch }),
      setBassBoostDb: (bassBoostDb) => set({ bassBoostDb }),
      setLoudnessBoostDb: (loudnessBoostDb) => set({ loudnessBoostDb }),
      setEqBand: (index, db) =>
        set((state) => {
          const next = [...state.eqBands] as [
            number,
            number,
            number,
            number,
            number,
          ];
          next[index] = db;
          return { eqBands: next };
        }),
      applyEqPreset: (presetName) => {
        const preset = EQ_PRESETS[presetName];
        if (preset) {
          set({ eqBands: [...preset] });
        }
      },
      resetDsp: () => {
        set({
          playbackSpeed: 1.0,
          preservePitch: true,
          bassBoostDb: 0,
          loudnessBoostDb: 0,
          eqBands: [0, 0, 0, 0, 0],
        });
        void setPreampDb(0);
      },
      setShakeToSkipEnabled: (shakeToSkipEnabled) =>
        set({ shakeToSkipEnabled }),
      setShakeSensitivity: (shakeSensitivity) => set({ shakeSensitivity }),
      setFloatingLyricsEnabled: (floatingLyricsEnabled) =>
        set({ floatingLyricsEnabled }),
      toggleFloatingLyrics: () =>
        set((state) => ({
          floatingLyricsEnabled: !state.floatingLyricsEnabled,
        })),
      setCrossfadeSeconds: (crossfadeSeconds) => set({ crossfadeSeconds }),
      setSilenceTrimEnabled: (silenceTrimEnabled) =>
        set({ silenceTrimEnabled }),
      setDashboardShelfLayout: (dashboardShelfLayout) =>
        set({ dashboardShelfLayout }),
    }),
    {
      name: 'nuclear-mobile-enhancements',
      version: 2,
      migrate: (persistedState: unknown) => ({
        ...(typeof persistedState === 'object' && persistedState !== null
          ? (persistedState as Record<string, unknown>)
          : {}),
        smartAutoCacheEnabled: false,
      }),
      partialize: (state) => ({
        oledBlackMode: state.oledBlackMode,
        smartAutoCacheEnabled: state.smartAutoCacheEnabled,
        playbackSpeed: state.playbackSpeed,
        preservePitch: state.preservePitch,
        bassBoostDb: state.bassBoostDb,
        loudnessBoostDb: state.loudnessBoostDb,
        eqBands: state.eqBands,
        shakeToSkipEnabled: state.shakeToSkipEnabled,
        shakeSensitivity: state.shakeSensitivity,
        floatingLyricsEnabled: state.floatingLyricsEnabled,
        crossfadeSeconds: state.crossfadeSeconds,
        silenceTrimEnabled: state.silenceTrimEnabled,
        dashboardShelfLayout: state.dashboardShelfLayout,
      }),
    },
  ),
);

const rgbToHex = (r: number, g: number, b: number): string => {
  const clamp = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, '0');
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
};

const hslToHex = (h: number, s: number, l: number): string => {
  const sat = s / 100;
  const light = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) =>
    light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(255 * f(0), 255 * f(8), 255 * f(4));
};

const extractColorFromTrack = (track: Track): Promise<string> => {
  return new Promise((resolve) => {
    const url =
      pickArtwork(track.artwork, 'thumbnail', 300)?.url ??
      pickArtwork(track.album?.artwork, 'thumbnail', 300)?.url;

    const fallbackFromTitle = () => {
      const str = `${track.artists?.[0]?.name ?? ''}-${track.title}`;
      let hash = 0;
      for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
      }
      const hue = Math.abs(hash) % 360;
      resolve(hslToHex(hue, 72, 48));
    };

    if (!url) {
      fallbackFromTitle();
      return;
    }

    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          fallbackFromTitle();
          return;
        }
        ctx.drawImage(img, 0, 0, 24, 24);
        const data = ctx.getImageData(0, 0, 24, 24).data;
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (lum > 28 && lum < 235) {
            rSum += r;
            gSum += g;
            bSum += b;
            count++;
          }
        }
        if (count > 0) {
          const r = Math.round(rSum / count);
          const g = Math.round(gSum / count);
          const b = Math.round(bSum / count);
          resolve(rgbToHex(r, g, b));
          return;
        }
      } catch {
        // Cross-origin canvas fallback
      }
      fallbackFromTitle();
    };
    img.onerror = () => fallbackFromTitle();
    img.src = url;
  });
};

let lyricsRequestSeq = 0;
let staleLyricsAbort: AbortController | null = null;

// Exported for the stale-track race test. The lookup itself goes through the
// mobileLyrics engine: nuclear plugin lyrics first, then LRCLIB, NetEase,
// Kugou, Genius and OVH, with the engine's bounded cache and LRCLIB
// cooldown/backoff reused for every caller.
export const fetchLyricsForTrack = async (itemId: string, track: Track) => {
  const reqSeq = ++lyricsRequestSeq;
  useMobileEnhancementsStore.setState({
    lyricsLoading: true,
    lyricsTrackItemId: itemId,
    syncedLyrics: [],
    plainLyrics: null,
  });

  const isStillCurrent = () =>
    reqSeq === lyricsRequestSeq &&
    useQueueStore.getState().getCurrentItem()?.id === itemId;

  // Never let a slow lookup for a previous track land after a new one.
  staleLyricsAbort?.abort();
  const abort = new AbortController();
  staleLyricsAbort = abort;

  try {
    const result = await fetchMobileLyrics({ track, signal: abort.signal });
    if (!isStillCurrent()) {
      return;
    }
    useMobileEnhancementsStore.setState({
      lyricsTrackItemId: itemId,
      syncedLyrics: result?.synced ? result.lines : [],
      plainLyrics: result?.plainText || null,
      lyricsLoading: false,
    });
  } catch {
    // Aborted or every provider failed; only touch state for the current track.
    if (!isStillCurrent()) {
      return;
    }
    useMobileEnhancementsStore.setState({
      lyricsTrackItemId: itemId,
      syncedLyrics: [],
      plainLyrics: null,
      lyricsLoading: false,
    });
  }
};

let sponsorBlockRequestSeq = 0;

const mergeSponsorSegments = (
  segments: Array<[number, number]>,
): Array<[number, number]> => {
  if (segments.length <= 1) {
    return segments;
  }
  const sorted = [...segments].sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const [start, end] = sorted[i];
    if (start <= prev[1] + 1) {
      prev[1] = Math.max(prev[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
};

const fetchSponsorBlockForVideo = async (videoId: string) => {
  const reqSeq = ++sponsorBlockRequestSeq;
  useMobileEnhancementsStore.setState({ sponsorSegments: [] });
  if (!videoId || videoId.length !== 11) {
    return;
  }
  try {
    const cats = encodeURIComponent(
      JSON.stringify([
        'music_offtopic',
        'intro',
        'outro',
        'sponsor',
        'selfpromo',
      ]),
    );
    const resp = await httpHost.fetch(
      `https://sponsor.ajay.app/api/skipSegments?videoID=${encodeURIComponent(videoId)}&categories=${cats}`,
    );
    if (reqSeq !== sponsorBlockRequestSeq) {
      return;
    }
    if (resp.status === 200 && resp.body) {
      const json = JSON.parse(resp.body) as Array<{
        actionType?: string;
        votes?: number;
        segment?: [number, number];
      }>;
      const segments = mergeSponsorSegments(
        json
          .filter(
            (entry) =>
              (!entry.actionType || entry.actionType === 'skip') &&
              (typeof entry.votes !== 'number' || entry.votes >= 1),
          )
          .map((entry) => entry.segment)
          .filter(
            (seg): seg is [number, number] =>
              Array.isArray(seg) &&
              seg.length === 2 &&
              seg[1] > seg[0] &&
              seg[1] - seg[0] >= 1.5,
          ),
      );
      if (reqSeq === sponsorBlockRequestSeq) {
        useMobileEnhancementsStore.setState({ sponsorSegments: segments });
      }
    }
  } catch {
    // Ignore SponsorBlock 404 (no segments for this track)
  }
};

// Web Audio DSP Graph attached to active <audio> element
type DspGraph = {
  ctx: AudioContext;
  source: MediaElementAudioSourceNode;
  preampGain: GainNode;
  bassFilter: BiquadFilterNode;
  eqFilters: BiquadFilterNode[];
  loudnessGain: GainNode;
  masterVolumeGain: GainNode;
  limiter: DynamicsCompressorNode;
  analyser: AnalyserNode;
  cleanupListeners: () => void;
};

const dspGraphs = new WeakMap<HTMLAudioElement, DspGraph>();
let activeDspAudio: HTMLAudioElement | null = null;
let activeDspGraph: DspGraph | null = null;
let activeAnalyser: AnalyserNode | null = null;
let lastClipAt = 0;
let clipPollTimer: number | null = null;

export const PREAMP_MIN_DB = -12;
export const PREAMP_MAX_DB = 12;
export const PREAMP_SETTING_KEY = 'core.dsp.preampDb';

export const getPreampDb = (): number => {
  const value = useSettingsStore.getState().getValue(PREAMP_SETTING_KEY);
  return typeof value === 'number' ? value : 0;
};

// True when the output tap saw a full-scale sample in the last second.
export const wasOutputClipping = (withinMs = 1000): boolean =>
  lastClipAt > 0 && Date.now() - lastClipAt < withinMs;

const isAndroidDevice = () =>
  typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

export const disposeActiveDspGraph = () => {
  if (clipPollTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(clipPollTimer);
    clipPollTimer = null;
  }
  lastClipAt = 0;
  if (!activeDspGraph) {
    activeDspAudio = null;
    activeAnalyser = null;
    return;
  }
  const graph = activeDspGraph;
  activeDspGraph = null;
  activeDspAudio = null;
  activeAnalyser = null;
  try {
    graph.cleanupListeners();
  } catch {
    // ignore listener cleanup errors
  }
  try {
    graph.source.disconnect();
  } catch {
    // ignore already-disconnected source node
  }
  void graph.ctx.close().catch(() => {});
};

export const syncAudioElementDsp = () => {
  const audio = document.querySelector('audio');
  if (!audio || !audio.isConnected) {
    disposeActiveDspGraph();
    return;
  }
  if (activeDspAudio && activeDspAudio !== audio) {
    disposeActiveDspGraph();
  }

  const {
    playbackSpeed,
    preservePitch,
    bassBoostDb,
    loudnessBoostDb,
    eqBands,
    silenceTrimEnabled,
  } = useMobileEnhancementsStore.getState();

  try {
    if (Math.abs(audio.playbackRate - playbackSpeed) > 0.01) {
      audio.playbackRate = playbackSpeed;
    }
    const audioWithPitch = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    if (
      audioWithPitch.preservesPitch !== undefined &&
      audioWithPitch.preservesPitch !== preservePitch
    ) {
      audioWithPitch.preservesPitch = preservePitch;
    }
    if (
      audioWithPitch.webkitPreservesPitch !== undefined &&
      audioWithPitch.webkitPreservesPitch !== preservePitch
    ) {
      audioWithPitch.webkitPreservesPitch = preservePitch;
    }
  } catch {
    // Ignore speed errors
  }

  // Only attach Web Audio when an explicit DSP effect is active.
  // Keeping <audio> off Web Audio by default preserves Android's native hardware audio path
  // (instant track starts, full loudness, and zero resampling distortion).
  const needsGraph =
    bassBoostDb > 0 ||
    loudnessBoostDb > 0 ||
    silenceTrimEnabled ||
    getPreampDb() !== 0 ||
    eqBands.some((gain) => Math.abs(gain) > 0.1);

  let graph = dspGraphs.get(audio);
  if (!graph && needsGraph) {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      // No sampleRate override: the context must run at the device output
      // rate so the element's audio is never resampled by the graph.
      // 'playback' asks for a deeper output buffer, which absorbs the
      // latency jitter of a Bluetooth link once audio routes through the
      // graph (the default interactive buffer underruns more easily there).
      const ctx = new AudioCtx({ latencyHint: 'playback' });
      const source = ctx.createMediaElementSource(audio);

      const preampGain = ctx.createGain();

      const bassFilter = ctx.createBiquadFilter();
      bassFilter.type = 'lowshelf';
      bassFilter.frequency.value = 85;

      const eqFilters = EQ_FREQUENCIES.map((freq, idx) => {
        const filter = ctx.createBiquadFilter();
        filter.type =
          idx === 0
            ? 'lowshelf'
            : idx === EQ_FREQUENCIES.length - 1
              ? 'highshelf'
              : 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.0;
        return filter;
      });

      const loudnessGain = ctx.createGain();
      const masterVolumeGain = ctx.createGain();

      // Safety limiter at the tail: it is what makes pushing preamp/EQ safe.
      // threshold -1 dBFS: ceiling just under full scale; knee 0: hard
      // brickwall behaviour; ratio 20: the node's maximum, near-hard
      // limiting; attack 3 ms: fast enough to catch drum transients;
      // release 250 ms: recovers without audible pumping.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -1;
      limiter.knee.value = 0;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.25;

      // On Android Chromium, HTMLAudioElement.volume already scales pre-WebAudio output;
      // mirroring it again would square volume (v^2) and halve max loudness!
      // Only mirror audio.volume into masterVolumeGain on Desktop (WebKitGTK).
      const syncVol = () => {
        if (isAndroidDevice()) {
          masterVolumeGain.gain.value = 1;
          return;
        }
        const targetVol = audio.muted
          ? 0
          : Math.max(0, Math.min(1, audio.volume));
        masterVolumeGain.gain.setTargetAtTime(targetVol, ctx.currentTime, 0.02);
      };
      syncVol();
      const onAudioPlay = () => {
        if (ctx.state !== 'running') {
          void ctx.resume().catch(() => {});
        }
      };
      audio.addEventListener('volumechange', syncVol);
      audio.addEventListener('play', onAudioPlay);
      audio.addEventListener('playing', onAudioPlay);

      let prevNode: AudioNode = source;
      prevNode.connect(preampGain);
      prevNode = preampGain;
      prevNode.connect(bassFilter);
      prevNode = bassFilter;
      for (const f of eqFilters) {
        prevNode.connect(f);
        prevNode = f;
      }
      prevNode.connect(loudnessGain);
      prevNode = loudnessGain;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;

      prevNode.connect(masterVolumeGain);
      masterVolumeGain.connect(limiter);
      limiter.connect(analyser);
      analyser.connect(ctx.destination);

      // Clip light: poll the post-limiter tap for full-scale samples
      // (>= 0.995). The limiter holds them under 0 dBFS, so a hit means the
      // chain is still being pushed past what it can restore.
      const clipBuf = new Float32Array(analyser.fftSize);
      clipPollTimer = window.setInterval(() => {
        analyser.getFloatTimeDomainData(clipBuf);
        for (let i = 0; i < clipBuf.length; i++) {
          if (Math.abs(clipBuf[i] ?? 0) >= 0.995) {
            lastClipAt = Date.now();
            break;
          }
        }
      }, 250);

      graph = {
        ctx,
        source,
        preampGain,
        bassFilter,
        eqFilters,
        loudnessGain,
        masterVolumeGain,
        limiter,
        analyser,
        cleanupListeners: () => {
          audio.removeEventListener('volumechange', syncVol);
          audio.removeEventListener('play', onAudioPlay);
          audio.removeEventListener('playing', onAudioPlay);
        },
      };
      dspGraphs.set(audio, graph);
      activeDspAudio = audio;
      activeDspGraph = graph;
      activeAnalyser = analyser;
      if (ctx.state !== 'running') {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore if element already attached to another AudioContext
    }
  }

  if (graph) {
    activeAnalyser = graph.analyser;
    if (graph.ctx.state !== 'running' && !audio.paused) {
      void graph.ctx.resume().catch(() => {});
    }
    graph.bassFilter.gain.value = bassBoostDb;
    graph.eqFilters.forEach((filter, idx) => {
      filter.gain.value = eqBands[idx] ?? 0;
    });
    graph.preampGain.gain.value = Math.pow(10, getPreampDb() / 20);
    // Convert dB to linear gain
    graph.loudnessGain.gain.value = Math.pow(10, loudnessBoostDb / 20);
    if (isAndroidDevice()) {
      graph.masterVolumeGain.gain.value = 1;
    } else {
      const targetVol = audio.muted
        ? 0
        : Math.max(0, Math.min(1, audio.volume));
      graph.masterVolumeGain.gain.setTargetAtTime(
        targetVol,
        graph.ctx.currentTime,
        0.02,
      );
    }
  }
};

export const setPreampDb = async (db: number): Promise<void> => {
  const clamped = Math.min(PREAMP_MAX_DB, Math.max(PREAMP_MIN_DB, db));
  await useSettingsStore.getState().setValue(PREAMP_SETTING_KEY, clamped);
  syncAudioElementDsp();
};

const syncMediaSessionMetadata = (track: Track) => {
  if (
    typeof navigator === 'undefined' ||
    !('mediaSession' in navigator) ||
    (typeof window !== 'undefined' &&
      typeof window.NuclearAndroid?.updateMediaSession === 'function')
  ) {
    return;
  }
  try {
    const cover =
      pickArtwork(track.artwork, 'thumbnail', 512)?.url ??
      pickArtwork(track.album?.artwork, 'thumbnail', 512)?.url;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artists?.map((a) => a.name).join(', ') || 'Unknown Artist',
      album: track.album?.title || 'Sonarium',
      artwork: cover
        ? [{ src: cover, sizes: '512x512', type: 'image/jpeg' }]
        : [],
    });

    navigator.mediaSession.setActionHandler('play', () =>
      playbackManager.play(),
    );
    navigator.mediaSession.setActionHandler('pause', () =>
      playbackManager.pause(),
    );
    navigator.mediaSession.setActionHandler('previoustrack', () =>
      useQueueStore.getState().goToPrevious(),
    );
    navigator.mediaSession.setActionHandler('nexttrack', () =>
      useQueueStore.getState().goToNext(),
    );
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (details.seekTime !== undefined) {
        useSoundStore.getState().seekTo(details.seekTime);
      }
    });
  } catch {
    // Ignore unsupported mediaSession actions
  }
};

let initialized = false;
export const initMobileEnhancements = () => {
  if (initialized) {
    return;
  }
  initialized = true;

  initAndroidMediaBridge();
  initP2pSync();

  if (typeof window !== 'undefined') {
    const resumeDspOnGesture = () => {
      if (activeDspGraph && activeDspGraph.ctx.state !== 'running') {
        void activeDspGraph.ctx.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', resumeDspOnGesture, {
      passive: true,
      capture: true,
    });
    window.addEventListener('keydown', resumeDspOnGesture, {
      passive: true,
      capture: true,
    });
    window.addEventListener('touchstart', resumeDspOnGesture, {
      passive: true,
      capture: true,
    });
  }

  // Wire native Android Shake-to-Skip callback
  if (typeof window !== 'undefined') {
    window.__NUCLEAR_SHAKE_SKIP__ = () => {
      if (!useMobileEnhancementsStore.getState().shakeToSkipEnabled) {
        return;
      }
      haptic('heavy');
      useQueueStore.getState().goToNext();
      toast.info('📳 Shake to skip!');
    };
  }

  // Auto-sync public Spotify account playlists shortly after launch
  if (typeof window !== 'undefined') {
    window.setTimeout(() => {
      const sp = useSpotifyAccountSyncStore.getState();
      if (sp.autoSyncOnLaunch && sp.accountInput.trim()) {
        void sp.syncNow(true);
      }
    }, 3500);
  }

  let lastTrackItemId: string | undefined;
  let lastVideoId: string | undefined;
  const skippedSponsorSegments = new Set<string>();
  let lastSponsorSkipAt = 0;
  let lastStatsTickAt = Date.now();
  let trackEffectsTimer: number | null = null;

  const onQueueChanged = () => {
    const currentItem = useQueueStore.getState().getCurrentItem();
    if (!currentItem) {
      if (trackEffectsTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(trackEffectsTimer);
        trackEffectsTimer = null;
      }
      lyricsRequestSeq++;
      sponsorBlockRequestSeq++;
      lastTrackItemId = undefined;
      lastVideoId = undefined;
      skippedSponsorSegments.clear();
      lastSponsorSkipAt = 0;
      useMobileEnhancementsStore.setState({
        sponsorSegments: [],
        lyricsTrackItemId: null,
        syncedLyrics: [],
        plainLyrics: null,
        lyricsLoading: false,
      });
      return;
    }

    const activeCand = currentItem.track.streamCandidates?.find(
      (c) => !c.failed && c.id,
    );

    if (currentItem.id !== lastTrackItemId) {
      lastTrackItemId = currentItem.id;
      lastVideoId = undefined;
      skippedSponsorSegments.clear();
      lastSponsorSkipAt = 0;
      sponsorBlockRequestSeq++;
      lyricsRequestSeq++;
      // Immediately clear previous track's lyrics and SponsorBlock segments so stale data never carries over
      useMobileEnhancementsStore.setState({
        sponsorSegments: [],
        lyricsTrackItemId: currentItem.id,
        syncedLyrics: [],
        plainLyrics: null,
        lyricsLoading: true,
      });

      const targetItemId = currentItem.id;
      const targetTrack = currentItem.track;
      const runTrackEffects = () => {
        if (useQueueStore.getState().getCurrentItem()?.id !== targetItemId) {
          return;
        }
        useWrappedStatsStore.getState().recordTrackPlay(targetTrack);
        void extractColorFromTrack(targetTrack).then((dominantColor) => {
          if (useQueueStore.getState().getCurrentItem()?.id === targetItemId) {
            useMobileEnhancementsStore.setState({ dominantColor });
          }
        });
        void fetchLyricsForTrack(targetItemId, targetTrack);
        syncMediaSessionMetadata(targetTrack);

        const autoDownloadEnabled = Boolean(
          useSettingsStore
            .getState()
            .getValue('core.playback.autoDownloadPlayed'),
        );
        if (autoDownloadEnabled) {
          void useDownloadStore.getState().downloadTrack(targetTrack, true);
        }
      };

      if (typeof window !== 'undefined') {
        if (trackEffectsTimer !== null) {
          window.clearTimeout(trackEffectsTimer);
        }
        // Short debounce avoids firing requests for Track #0 during clearQueue -> addToQueue -> goToIndex
        trackEffectsTimer = window.setTimeout(() => {
          trackEffectsTimer = null;
          runTrackEffects();
        }, 120);
      } else {
        runTrackEffects();
      }
    }

    if (activeCand?.id && activeCand.id !== lastVideoId) {
      lastVideoId = activeCand.id;
      skippedSponsorSegments.clear();
      void fetchSponsorBlockForVideo(activeCand.id);
    }
  };

  useQueueStore.subscribe(onQueueChanged);
  onQueueChanged();

  let lastCrossfadeTrackId = '';
  let crossfadeModifiedVol = false;
  let lastSilenceSkipAt = 0;
  let lastDspStatus = useSoundStore.getState().status;

  useSoundStore.subscribe((soundState) => {
    if (soundState.status !== lastDspStatus) {
      lastDspStatus = soundState.status;
      if (soundState.src?.url) {
        syncAudioElementDsp();
      }
    }

    const { sponsorSegments, crossfadeSeconds, silenceTrimEnabled } =
      useMobileEnhancementsStore.getState();

    // DJ Auto-Crossfade (scales relative to the user's actual volume setting)
    const audio =
      typeof document !== 'undefined' ? document.querySelector('audio') : null;
    if (audio) {
      const baseVol = Math.max(
        0,
        Math.min(
          1,
          Number(
            useSettingsStore.getState().getValue('core.playback.volume') ?? 1,
          ),
        ),
      );
      if (
        crossfadeSeconds > 0 &&
        playbackSettings.repeatMode !== 'one' &&
        soundState.status === 'playing' &&
        soundState.duration > 20
      ) {
        const remaining = soundState.duration - soundState.seek;
        const curItem = useQueueStore.getState().getCurrentItem();
        const qState = useQueueStore.getState();
        const hasNext = qState.currentIndex < qState.items.length - 1;

        if (hasNext && remaining > 0 && remaining <= crossfadeSeconds) {
          const ratio = Math.max(0.08, remaining / crossfadeSeconds);
          audio.volume = baseVol * ratio;
          crossfadeModifiedVol = true;
          if (
            remaining <= 0.65 &&
            curItem &&
            curItem.id !== lastCrossfadeTrackId
          ) {
            lastCrossfadeTrackId = curItem.id;
            qState.goToNext();
          }
        } else if (soundState.seek < 2.0 && crossfadeModifiedVol) {
          const fadeIn = Math.min(1, Math.max(0.25, soundState.seek / 2.0));
          audio.volume = baseVol * fadeIn;
        } else if (crossfadeModifiedVol) {
          audio.volume = baseVol;
          crossfadeModifiedVol = false;
        }
      } else if (crossfadeModifiedVol) {
        audio.volume = baseVol;
        crossfadeModifiedVol = false;
      }
    }

    // Silence Trimmer (skip dead silent intros/outros on YouTube rips)
    if (
      silenceTrimEnabled &&
      soundState.status === 'playing' &&
      activeAnalyser &&
      soundState.duration > 30
    ) {
      const nowMs = Date.now();
      if (nowMs - lastSilenceSkipAt > 3000) {
        const timeData = new Uint8Array(activeAnalyser.fftSize);
        activeAnalyser.getByteTimeDomainData(timeData);
        let sumSq = 0;
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / timeData.length);
        const remaining = soundState.duration - soundState.seek;
        if (rms < 0.006 && soundState.seek > 0.6 && soundState.seek < 7) {
          lastSilenceSkipAt = nowMs;
          useSoundStore.getState().seekTo(soundState.seek + 1.5);
        } else if (rms < 0.006 && remaining > 0.8 && remaining < 7) {
          const qState = useQueueStore.getState();
          if (qState.currentIndex < qState.items.length - 1) {
            lastSilenceSkipAt = nowMs;
            qState.goToNext();
          }
        }
      }
    }

    // Record local listening seconds every 5s while playing for Wrapped Anytime
    const now = Date.now();
    if (soundState.status === 'playing' && now - lastStatsTickAt >= 5000) {
      const deltaSec = Math.min(15, (now - lastStatsTickAt) / 1000);
      lastStatsTickAt = now;
      const cur = useQueueStore.getState().getCurrentItem();
      if (cur?.track) {
        useWrappedStatsStore
          .getState()
          .recordListeningSeconds(cur.track, deltaSec);
      }
    } else if (soundState.status !== 'playing') {
      lastStatsTickAt = now;
    }

    if (
      soundState.status === 'playing' &&
      sponsorSegments.length > 0 &&
      now - lastSponsorSkipAt >= 1500
    ) {
      const pos = soundState.seek;
      for (const [start, end] of sponsorSegments) {
        const segKey = `${Math.round(start * 10)}-${Math.round(end * 10)}`;
        if (
          !skippedSponsorSegments.has(segKey) &&
          pos >= start &&
          pos < end - 0.5
        ) {
          skippedSponsorSegments.add(segKey);
          lastSponsorSkipAt = now;
          const targetSeek =
            soundState.duration > 0
              ? Math.min(end, Math.max(0, soundState.duration - 0.25))
              : end;
          useSoundStore.getState().seekTo(targetSeek);
          toast.info(
            `⚡ SponsorBlock: Skipped non-music segment (${Math.round(end - start)}s)`,
            { id: 'sponsorblock-skip', duration: 2200 },
          );
          break;
        }
      }
    }
  });

  let prevDspSig: string | null = null;
  let prevShakeSig: string | null = null;
  let prevOled: boolean | null = null;

  const syncSideEffects = (
    state: ReturnType<typeof useMobileEnhancementsStore.getState>,
  ) => {
    const dspSig = [
      state.playbackSpeed,
      state.preservePitch,
      state.bassBoostDb,
      state.loudnessBoostDb,
      ...state.eqBands,
      state.silenceTrimEnabled,
    ].join('|');
    if (dspSig !== prevDspSig) {
      prevDspSig = dspSig;
      syncAudioElementDsp();
    }

    const shakeSig = `${state.shakeToSkipEnabled}|${state.shakeSensitivity}`;
    if (shakeSig !== prevShakeSig) {
      prevShakeSig = shakeSig;
      try {
        window.NuclearAndroid?.setShakeToSkip?.(
          state.shakeToSkipEnabled,
          state.shakeSensitivity,
        );
      } catch {
        // ignore on desktop
      }
    }

    if (typeof document !== 'undefined' && state.oledBlackMode !== prevOled) {
      prevOled = state.oledBlackMode;
      if (state.oledBlackMode) {
        document.documentElement.setAttribute('data-oled', 'true');
      } else {
        document.documentElement.removeAttribute('data-oled');
      }
    }
  };

  useMobileEnhancementsStore.subscribe(syncSideEffects);
  syncSideEffects(useMobileEnhancementsStore.getState());

  if (typeof window !== 'undefined') {
    window.setInterval(() => {
      const endAt = useMobileEnhancementsStore.getState().sleepEndAt;
      if (endAt && Date.now() >= endAt) {
        playbackManager.pause();
        useMobileEnhancementsStore.getState().setSleepEndAt(null);
        toast.info('🌙 Sleep timer finished, playback paused');
      }
    }, 5000);
  }
};
