import { useCallback, useState } from 'react';
import { toast } from 'sonner';

import type { Track } from '@nuclearplayer/model';

import { useDownloadStore } from '../stores/downloadStore';

type LocalScanResult = {
  tracks: Track[];
  scannedAtIso: string;
};

const isAndroid = () =>
  typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

export const useLocalLibraryScan = () => {
  const [isScanning, setIsScanning] = useState(false);
  const [lastResult, setLastResult] = useState<LocalScanResult | null>(null);
  const downloads = useDownloadStore((state) => state.items);
  const refreshDownloads = useDownloadStore((state) => state.loadFromDisk);

  const scan = useCallback(async (): Promise<LocalScanResult> => {
    setIsScanning(true);
    try {
      await refreshDownloads();
      // Android-focused: prefer native bridge scan when available, fall back to downloaded files.
      const bridge = window.SonariumAndroid as
        | (Window['SonariumAndroid'] & {
            scanLocalMusic?: () => string;
          })
        | undefined;

      let tracks: Track[] = [];
      if (bridge?.scanLocalMusic) {
        try {
          const raw = bridge.scanLocalMusic();
          const parsed = JSON.parse(raw) as Array<Record<string, unknown>>;
          tracks = parsed.map((entry) => ({
            title: String(entry.title ?? 'Unknown Track'),
            artists: [
              {
                name: String(entry.artist ?? 'Unknown Artist'),
                roles: ['main'],
              },
            ],
            album: entry.album
              ? {
                  title: String(entry.album),
                  source: { provider: 'local', id: String(entry.album) },
                }
              : undefined,
            durationMs:
              typeof entry.durationMs === 'number'
                ? entry.durationMs
                : undefined,
            source: {
              provider: 'local',
              id: String(entry.id ?? entry.path ?? crypto.randomUUID()),
            },
            localFile: entry.path ? { fileUri: String(entry.path) } : undefined,
          }));
        } catch {
          // Fall back to downloads below.
        }
      }

      if (tracks.length === 0) {
        tracks = Object.values(useDownloadStore.getState().items).map(
          (entry) => ({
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
            localFile: entry.fileName
              ? { fileUri: `downloads/${entry.fileName}` }
              : undefined,
          }),
        );
      }

      const result: LocalScanResult = {
        tracks,
        scannedAtIso: new Date().toISOString(),
      };
      setLastResult(result);
      toast.success(`Scanned ${tracks.length} local tracks`);
      return result;
    } finally {
      setIsScanning(false);
    }
  }, [refreshDownloads]);

  return {
    isAndroid: isAndroid(),
    isScanning,
    lastResult,
    availableLocalCount: Object.keys(downloads).length,
    scan,
  };
};
