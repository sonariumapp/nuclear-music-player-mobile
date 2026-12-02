import { check, Update } from '@tauri-apps/plugin-updater';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { checkGitHubReleaseFallback, useUpdaterStore } from './updaterStore';

vi.mock('@tauri-apps/plugin-updater', () => ({
  check: vi.fn(),
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn().mockResolvedValue({
    os: 'android',
    arch: 'arm64',
    package_type: 'apk',
  }),
}));

describe('useUpdaterStore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useUpdaterStore.setState({
      isUpdateAvailable: false,
      updateInfo: null,
      lastChecked: null,
      isChecking: false,
      error: null,
    });
  });

  describe('initial state', () => {
    it('starts with no update available', () => {
      const state = useUpdaterStore.getState();
      expect(state.isUpdateAvailable).toBe(false);
      expect(state.updateInfo).toBe(null);
      expect(state.lastChecked).toBe(null);
      expect(state.isChecking).toBe(false);
      expect(state.error).toBe(null);
    });
  });

  describe('checkForUpdate', () => {
    it('sets isChecking to true while checking', async () => {
      vi.mocked(check).mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => resolve(null), 10);
          }),
      );

      const checkPromise = useUpdaterStore.getState().checkForUpdate();
      expect(useUpdaterStore.getState().isChecking).toBe(true);
      await checkPromise;
      expect(useUpdaterStore.getState().isChecking).toBe(false);
    });

    it('sets updateAvailable to false when no update', async () => {
      vi.mocked(check).mockResolvedValue(null);

      await useUpdaterStore.getState().checkForUpdate();

      const state = useUpdaterStore.getState();
      expect(state.isUpdateAvailable).toBe(false);
      expect(state.updateInfo).toBe(null);
      expect(state.lastChecked).toBeInstanceOf(Date);
      expect(state.error).toBe(null);
    });

    it('sets updateAvailable to true when update exists', async () => {
      const mockUpdate = {
        version: '1.2.3',
        date: '2025-12-30',
        body: 'New features!',
      } as unknown as Update;

      vi.mocked(check).mockResolvedValue(mockUpdate);

      await useUpdaterStore.getState().checkForUpdate();

      const state = useUpdaterStore.getState();
      expect(state.isUpdateAvailable).toBe(true);
      expect(state.updateInfo).toBe(mockUpdate);
      expect(state.lastChecked).toBeInstanceOf(Date);
      expect(state.error).toBe(null);
    });

    it('stores error when check fails', async () => {
      const error = new Error('Network error');
      vi.mocked(check).mockRejectedValue(error);

      await useUpdaterStore.getState().checkForUpdate();

      const state = useUpdaterStore.getState();
      expect(state.isChecking).toBe(false);
      expect(state.lastChecked).toBeInstanceOf(Date);
      expect(state.error).toEqual('Network error');
      expect(state.isUpdateAvailable).toBe(false);
      expect(state.updateInfo).toBe(null);
    });

    it('clears error on successful check', async () => {
      useUpdaterStore.setState({ error: 'Previous error' });

      vi.mocked(check).mockResolvedValue(null);

      await useUpdaterStore.getState().checkForUpdate();

      const state = useUpdaterStore.getState();
      expect(state.error).toBe(null);
    });
  });
});

describe('android apk self-update', () => {
  const apkUrl =
    'https://github.com/sonariumapp/sonarium/releases/download/v1.0.1/sonarium-1.0.1.apk';

  const stubAndroidEnvironment = (asset: { digest?: string }) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          tag_name: 'v1.0.1',
          html_url: 'https://github.com/sonariumapp/sonarium/releases/latest',
          published_at: '2026-11-20T00:00:00Z',
          body: 'fixes and polish',
          assets: [
            {
              name: 'sonarium-1.0.1.apk',
              browser_download_url: apkUrl,
              ...asset,
            },
          ],
        }),
      }),
    );
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)',
    });
  };

  const stubAndroidBridge = () => {
    const downloadAndInstallApk = vi.fn();
    const openExternalUrl = vi.fn();
    window.NuclearAndroid = {
      downloadAndInstallApk,
      openExternalUrl,
    } as unknown as Window['NuclearAndroid'];
    return { downloadAndInstallApk, openExternalUrl };
  };

  afterEach(() => {
    vi.unstubAllGlobals();
    delete window.NuclearAndroid;
    useUpdaterStore.setState({
      isUpdateAvailable: false,
      updateInfo: null,
      isDownloading: false,
      isInstalling: false,
      isReadyToRestart: false,
      downloadProgress: 0,
      error: null,
    });
  });

  it('passes apk url and bare sha256 to the android bridge', async () => {
    const sha256 =
      '3a7f1c5e9b2d4f6a8c0e2b4d6f8a1c3e5b7d9f1a3c5e7b9d1f3a5c7e9b1d3f5a';
    stubAndroidEnvironment({ digest: `sha256:${sha256}` });

    const update = await checkGitHubReleaseFallback();
    if (!update) {
      throw new Error('expected a synthetic update for v1.0.1');
    }

    const { downloadAndInstallApk } = stubAndroidBridge();
    useUpdaterStore.setState({ updateInfo: update });

    await useUpdaterStore.getState().downloadUpdate();

    expect(downloadAndInstallApk).toHaveBeenCalledTimes(1);
    expect(downloadAndInstallApk).toHaveBeenCalledWith(apkUrl, sha256);
  });

  it('skips the android bridge when the asset has no digest', async () => {
    stubAndroidEnvironment({});

    const update = await checkGitHubReleaseFallback();
    if (!update) {
      throw new Error('expected a synthetic update for v1.0.1');
    }

    const { downloadAndInstallApk, openExternalUrl } = stubAndroidBridge();
    useUpdaterStore.setState({ updateInfo: update });

    await useUpdaterStore.getState().downloadUpdate();

    expect(downloadAndInstallApk).not.toHaveBeenCalled();
    expect(openExternalUrl).toHaveBeenCalledWith(apkUrl);
    expect(useUpdaterStore.getState().error).toBe(null);
  });
});
