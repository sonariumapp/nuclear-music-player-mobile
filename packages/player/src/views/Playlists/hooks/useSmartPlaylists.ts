import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import type { Track } from '@nuclearplayer/model';

import { commands, type TimeRange } from '../../../services/tauri/bindings';
import { rethrowAsError } from '../../../services/tauri/results';
import {
  useDownloadStore,
  type DownloadedTrackInfo,
} from '../../../stores/downloadStore';
import { useFavoritesStore } from '../../../stores/favoritesStore';

type SmartTrack = {
  track: Track;
  addedAtIso?: string;
};

const trackKey = (track: Track): string =>
  `${track.source.provider}:${track.source.id}:${track.title.toLowerCase()}:${track.artists
    .map((a) => a.name.toLowerCase())
    .join(',')}`;

const downloadToTrack = (entry: DownloadedTrackInfo): Track => ({
  title: entry.title,
  artists: entry.artist
    ? entry.artist
        .split(',')
        .map((name) => ({ name: name.trim(), roles: ['main'] }))
    : [],
  durationMs: entry.durationMs,
  source: {
    provider: entry.provider || 'download',
    id: entry.streamId || entry.key,
  },
});

const dedupeTracks = (items: SmartTrack[]): SmartTrack[] => {
  const seen = new Set<string>();
  const result: SmartTrack[] = [];
  for (const item of items) {
    const key = trackKey(item.track);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(item);
  }
  return result;
};

const buildCandidatePool = (
  favoriteTracks: { ref: Track; addedAtIso: string }[],
  downloads: Record<string, DownloadedTrackInfo>,
): SmartTrack[] => {
  const favorites: SmartTrack[] = favoriteTracks.map((entry) => ({
    track: entry.ref,
    addedAtIso: entry.addedAtIso,
  }));

  const downloaded: SmartTrack[] = Object.values(downloads).map((entry) => ({
    track: downloadToTrack(entry),
    addedAtIso: entry.downloadedAtIso,
  }));

  return dedupeTracks([...favorites, ...downloaded]);
};

export const useRecentlyAddedTracks = (limit = 50): Track[] => {
  const favorites = useFavoritesStore((state) => state.tracks);
  const downloads = useDownloadStore((state) => state.items);

  return useMemo(() => {
    return buildCandidatePool(favorites, downloads)
      .sort((a, b) => (b.addedAtIso ?? '').localeCompare(a.addedAtIso ?? ''))
      .slice(0, limit)
      .map((item) => item.track);
  }, [favorites, downloads, limit]);
};

const ALL_TIME_RANGE: TimeRange = { from: 0, to: 4102444800000 }; // year 2100

export const useNeverPlayedTracks = (
  limit = 50,
): { tracks: Track[]; isLoading: boolean } => {
  const favorites = useFavoritesStore((state) => state.tracks);
  const downloads = useDownloadStore((state) => state.items);

  const historyQuery = useQuery({
    queryKey: ['smart-playlists', 'never-played', 'history-top'],
    queryFn: () =>
      commands.historyTopTracks(ALL_TIME_RANGE, 500).catch(rethrowAsError),
    staleTime: 60_000,
  });

  const tracks = useMemo(() => {
    const pool = buildCandidatePool(favorites, downloads);
    const played = new Set<string>();
    for (const entry of historyQuery.data ?? []) {
      const key = `${entry.provider}:${entry.providerId}:${entry.title.toLowerCase()}:${entry.artists
        .map((a) => a.toLowerCase())
        .join(',')}`;
      played.add(key);
      // also add a loose key by title+artists for cross-provider matches
      played.add(
        `loose:${entry.title.toLowerCase()}:${entry.artists.map((a) => a.toLowerCase()).join(',')}`,
      );
    }

    return pool
      .filter((item) => {
        const key = trackKey(item.track);
        const loose = `loose:${item.track.title.toLowerCase()}:${item.track.artists
          .map((a) => a.name.toLowerCase())
          .join(',')}`;
        return !played.has(key) && !played.has(loose);
      })
      .sort((a, b) => (b.addedAtIso ?? '').localeCompare(a.addedAtIso ?? ''))
      .slice(0, limit)
      .map((item) => item.track);
  }, [favorites, downloads, historyQuery.data, limit]);

  return { tracks, isLoading: historyQuery.isLoading };
};
