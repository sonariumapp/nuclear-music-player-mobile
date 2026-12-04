import {
  AdvancedThemeSchema,
  MarketplaceThemeRegistrySchema,
} from '@nuclearplayer/themes';

import { ApiClient } from './ApiClient';

class ThemeRegistryApi extends ApiClient {
  constructor() {
    // jsDelivr caches the master branch for ~12h at the edge, which delays
    // theme updates; raw.githubusercontent revalidates in ~5 minutes.
    super(
      'https://raw.githubusercontent.com/sonariumapp/sonarium-themes/master',
    );
  }

  async getThemes() {
    const registry = await this.fetch(
      '/v2/themes.json',
      MarketplaceThemeRegistrySchema,
    );
    return registry.themes;
  }

  async getThemeFile(path: string) {
    return this.fetch(`/${path}`, AdvancedThemeSchema);
  }
}

export const themeRegistryApi = new ThemeRegistryApi();
