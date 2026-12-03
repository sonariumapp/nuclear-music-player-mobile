import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

import { useTranslation } from '@nuclearplayer/i18n';

import { type MarketplacePlugin } from '../apis/pluginMarketplaceApi';
import {
  cleanupDownload,
  downloadAndExtractPlugin,
} from '../services/plugins/pluginDownloader';
import { upsertRegistryEntry } from '../services/plugins/pluginRegistry';
import { usePluginStore } from '../stores/pluginStore';
import { errorMessage } from '../utils/errorMessage';

type InstallPluginParams = {
  plugin: MarketplacePlugin;
};

export const useInstallPlugin = () => {
  const { t } = useTranslation('plugins');
  const loadPluginFromPath = usePluginStore((s) => s.loadPluginFromPath);
  const enablePlugin = usePluginStore((s) => s.enablePlugin);

  return useMutation({
    mutationFn: async ({ plugin }: InstallPluginParams) => {
      const { version, downloadUrl, sha256 } = plugin;
      if (!version || !downloadUrl || !sha256) {
        throw new Error(t('store.installError.unverifiedRelease'));
      }

      const extractedPath = await downloadAndExtractPlugin({
        pluginId: plugin.id,
        downloadUrl,
        sha256,
      });

      try {
        // Reinstalling over a loaded plugin: unload it first, so
        // loadPluginFromPath does not early-return and leave the registry
        // pointing at the temp download path that cleanup removes below.
        if (usePluginStore.getState().plugins[plugin.id]) {
          await usePluginStore.getState().unloadPlugin(plugin.id);
        }

        const now = new Date().toISOString();
        await upsertRegistryEntry({
          id: plugin.id,
          version,
          path: extractedPath,
          installationMethod: 'store',
          enabled: false,
          installedAt: now,
          lastUpdatedAt: now,
        });

        await loadPluginFromPath(extractedPath);
        await enablePlugin(plugin.id);
      } finally {
        await cleanupDownload(plugin.id);
      }

      return { plugin, version };
    },
    onError: (error, { plugin }) => {
      const message = errorMessage(error);
      toast.error(t('store.installError.title', { name: plugin.name }), {
        description: message,
      });
    },
  });
};
