import { skipToken, useQuery } from '@tanstack/react-query';

import type { Track } from '@nuclearplayer/model';

import {
  fetchMobileLyrics,
  getMobileLyricsCacheKey,
  type MobileLyricsFetchOptions,
  type MobileLyricsResult,
} from '../services/mobileLyrics';

type UseMobileLyricsOptions = Omit<
  MobileLyricsFetchOptions,
  'track' | 'signal'
> & {
  enabled?: boolean;
};

export const useMobileLyrics = (
  track: Track | undefined,
  options: UseMobileLyricsOptions = {},
) => {
  const { enabled = true, ...fetchOptions } = options;

  return useQuery<MobileLyricsResult | null>({
    queryKey: [
      'mobile-lyrics',
      track ? getMobileLyricsCacheKey(track) : null,
      fetchOptions.preferSynced ?? true,
      fetchOptions.mainProvider ?? 'nuclear',
      fetchOptions.fallbackProvider ?? 'lrclib',
    ],
    queryFn:
      enabled && track
        ? ({ signal }) =>
            fetchMobileLyrics({
              track,
              signal,
              ...fetchOptions,
            })
        : skipToken,
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
  });
};
