import React from 'react';

import App from './App';
import { initLogStream } from './hooks/useLogStream';
import { applyThemeFromSettingsIfAny } from './services/advancedThemeService';
import { initBridgeHandler } from './services/bridge/bridgeHandler';
import { registerBuiltInCoreSettings } from './services/coreSettings';
import { initDiscordHandler } from './services/discordHandler';
import { initDiscoveryService } from './services/discoveryService';
import { installDynamicStyleAdoption } from './services/dynamicStyles';
import { initHistoryService } from './services/history';
import { initHttpApiHandler } from './services/httpApi';
import {
  applyLanguageFromSettings,
  initLanguageWatcher,
} from './services/languageService';
import { loadMarketplaceThemes } from './services/marketplaceThemeDirService';
import { initMobileEnhancements } from './services/mobileEnhancements';
import { initMpdHandler } from './services/mpd';
import { initPlaybackEventBridge } from './services/playbackEventBridge';
import { hydratePluginsFromRegistry } from './services/plugins/pluginBootstrap';
import { providersHost } from './services/providersHost';
import { getEffectiveDark } from './services/themePreference';
import { ytdlpHost } from './services/ytdlpHost';
import { initializeDownloadStore } from './stores/downloadStore';
import { initializeFavoritesStore } from './stores/favoritesStore';
import { initializePlaylistStore } from './stores/playlistStore';
import { initializeQueueStore } from './stores/queue/queueStore';
import { initializeSettingsStore } from './stores/settingsStore';
import { initializeShortcutsStore } from './stores/shortcutsStore';
import { hydrateThemeStore } from './stores/themeStore';
import { isAndroidRuntime } from './utils/runtime';

const registerBuiltInYoutubeProvider = () => {
  if (providersHost.get('youtube', 'streaming')) {
    return;
  }
  providersHost.register({
    id: 'youtube',
    kind: 'streaming',
    name: 'YouTube',
    searchForTrack: async (artist: string, title: string) => {
      const safeTitle = title.replace(/"/g, '');
      const [quoted, plain] = await Promise.allSettled([
        ytdlpHost.search(`${artist} "${safeTitle}"`),
        ytdlpHost.search(`${artist} ${title}`),
      ]);
      const raw = [
        ...(quoted.status === 'fulfilled' ? quoted.value : []),
        ...(plain.status === 'fulfilled' ? plain.value : []),
      ];
      const seen = new Set<string>();
      return raw
        .filter((r) => {
          if (seen.has(r.id)) {
            return false;
          }
          seen.add(r.id);
          return true;
        })
        .map((r) => ({
          id: r.id,
          title: r.title,
          durationMs: r.duration ? r.duration * 1000 : undefined,
          thumbnail: r.thumbnail ?? undefined,
          failed: false,
          source: { provider: 'youtube', id: r.id },
        }));
    },
    getStreamUrl: async (candidateId: string) => {
      const info = await ytdlpHost.getStream(
        `https://www.youtube.com/watch?v=${candidateId}`,
      );
      return {
        url: info.stream_url,
        protocol: 'https',
        durationMs: info.duration ? info.duration * 1000 : undefined,
        container: info.container ?? undefined,
        codec: info.codec ?? undefined,
        source: { provider: 'youtube', id: candidateId },
      };
    },
  });
};

const initializeStores = () =>
  initializeSettingsStore()
    .then(() => initializeShortcutsStore())
    .then(() => initializeDownloadStore())
    .then(() => initializeQueueStore())
    .then(() => initializeFavoritesStore())
    .then(() => initializePlaylistStore())
    .then(() => registerBuiltInYoutubeProvider());

const initRemoteControl = () => {
  if (isAndroidRuntime()) {
    // Sonarium Jam is opt-in and only starts its local server when the user
    // turns it on. MPD and Discord stay desktop-only. The bridge must be ready
    // before the server starts because it loads paired device tokens through
    // the bridge during startup.
    return initBridgeHandler()
      .catch(() => {})
      .then(() => initHttpApiHandler().catch(() => {}));
  }
  return initMpdHandler()
    .catch(() => {})
    .then(() => initBridgeHandler().catch(() => {}))
    .then(() => initHttpApiHandler().catch(() => {}));
};

const initLanguage = () =>
  applyLanguageFromSettings().then(() => initLanguageWatcher());

const initThemes = () =>
  loadMarketplaceThemes()
    .catch(() => {})
    .then(() => {
      try {
        hydrateThemeStore();
      } catch {
        // Ignore
      }
    })
    .then(() => applyThemeFromSettingsIfAny().catch(() => {}));

const startBackgroundTasks = () => {
  initMobileEnhancements();
  void hydratePluginsFromRegistry();
};

export const initPlayerApp = async (
  root: ReturnType<typeof import('react-dom/client').createRoot>,
) => {
  initLogStream();

  await initializeStores()
    .then(() => registerBuiltInCoreSettings())
    .then(() => initDiscoveryService())
    .then(() => initRemoteControl())
    .then(() => {
      if (!isAndroidRuntime()) {
        return initDiscordHandler();
      }
    })
    .then(() => initPlaybackEventBridge())
    .then(() => initHistoryService())
    .then(() => initLanguage())
    .then(() => initThemes())
    .then(() => startBackgroundTasks());

  // Apply the persisted mode before the first React paint so explicit light
  // or dark users do not see the opposite theme flash in.
  document.documentElement.setAttribute(
    'data-theme',
    getEffectiveDark() ? 'dark' : 'light',
  );

  // Themes, Sonner and plugins inject <style> tags. Some Android WebViews do
  // not attach a stylesheet to those, so adopt them as constructed sheets.
  installDynamicStyleAdoption();

  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
};
