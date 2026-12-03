import { afterEach, describe, expect, it, vi } from 'vitest';

import { useQueueStore } from '../stores/queue/queueStore';
import { createQueueItem } from '../test/fixtures/queue';
import {
  fetchLyricsForTrack,
  useMobileEnhancementsStore,
} from './mobileEnhancements';
import { fetchMobileLyrics, type MobileLyricsResult } from './mobileLyrics';

vi.mock('./mobileLyrics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./mobileLyrics')>()),
  fetchMobileLyrics: vi.fn(),
}));

const fetchLyricsMock = vi.mocked(fetchMobileLyrics);

const syncedResult = (text: string, timeSec: number): MobileLyricsResult => ({
  source: 'LRCLIB',
  synced: true,
  instrumental: false,
  lines: [{ timeSec, text }],
  plainText: text,
  raw: '',
});

describe('fetchLyricsForTrack', () => {
  afterEach(() => {
    useQueueStore.setState({ items: [], currentIndex: 0 });
    useMobileEnhancementsStore.setState({
      lyricsTrackItemId: null,
      syncedLyrics: [],
      plainLyrics: null,
      lyricsLoading: false,
    });
    vi.clearAllMocks();
  });

  it('ignores a stale lookup once a newer track takes over', async () => {
    const itemA = createQueueItem('Song A');
    const itemB = createQueueItem('Song B');
    useQueueStore.setState({ items: [itemA, itemB], currentIndex: 0 });

    let releaseA: (value: MobileLyricsResult | null) => void = () => {};
    const lookupA = new Promise<MobileLyricsResult | null>((resolve) => {
      releaseA = resolve;
    });
    fetchLyricsMock.mockImplementationOnce(() => lookupA);
    fetchLyricsMock.mockImplementationOnce(async () =>
      syncedResult('Line B', 3),
    );

    const pendingA = fetchLyricsForTrack(itemA.id, itemA.track);

    // The queue moves on to B while A's lookup is still in flight.
    useQueueStore.setState({ currentIndex: 1 });
    await fetchLyricsForTrack(itemB.id, itemB.track);

    releaseA(syncedResult('Line A', 1));
    await pendingA;

    const state = useMobileEnhancementsStore.getState();
    expect(state.lyricsTrackItemId).toBe(itemB.id);
    expect(state.syncedLyrics).toEqual([{ timeSec: 3, text: 'Line B' }]);
    expect(state.lyricsLoading).toBe(false);
  });

  it('clears the loading state when every provider fails', async () => {
    const item = createQueueItem('Song A');
    useQueueStore.setState({ items: [item], currentIndex: 0 });

    fetchLyricsMock.mockRejectedValueOnce(
      new DOMException('Aborted', 'AbortError'),
    );

    await fetchLyricsForTrack(item.id, item.track);

    const state = useMobileEnhancementsStore.getState();
    expect(state.lyricsTrackItemId).toBe(item.id);
    expect(state.syncedLyrics).toEqual([]);
    expect(state.plainLyrics).toBeNull();
    expect(state.lyricsLoading).toBe(false);
  });
});
