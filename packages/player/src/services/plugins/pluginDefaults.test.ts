import { MarketplacePluginBuilder } from '../../test/builders/MarketplacePluginBuilder';
import { ensureDefaultPlugins } from './pluginDefaults';

const mocks = vi.hoisted(() => ({
  getPlugins: vi.fn(),
  installMarketplacePlugin: vi.fn(),
  listRegistryEntries: vi.fn(),
  isAndroidRuntime: vi.fn(() => true),
}));

vi.mock('../../apis/pluginMarketplaceApi', () => ({
  pluginMarketplaceApi: { getPlugins: mocks.getPlugins },
}));
vi.mock('./pluginInstall', () => ({
  installMarketplacePlugin: mocks.installMarketplacePlugin,
}));
vi.mock('./pluginRegistry', () => ({
  listRegistryEntries: mocks.listRegistryEntries,
}));
vi.mock('../../utils/runtime', () => ({
  isAndroidRuntime: mocks.isAndroidRuntime,
}));

const discogs = new MarketplacePluginBuilder()
  .withId('nuclear-plugin-discogs')
  .withName('Discogs')
  .withVersion('0.2.0')
  .withDownloadUrl('https://example.com/discogs.zip')
  .build();

const youtube = new MarketplacePluginBuilder()
  .withId('nuclear-plugin-youtube')
  .withName('YouTube')
  .withVersion('0.1.3')
  .withDownloadUrl('https://example.com/youtube.zip')
  .build();

describe('ensureDefaultPlugins', () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.getPlugins.mockReset().mockResolvedValue([discogs, youtube]);
    mocks.installMarketplacePlugin.mockReset().mockResolvedValue(undefined);
    mocks.listRegistryEntries.mockReset().mockResolvedValue([]);
    mocks.isAndroidRuntime.mockReset().mockReturnValue(true);
  });

  it('installs metadata and streaming defaults on an empty install', async () => {
    await ensureDefaultPlugins();

    expect(mocks.installMarketplacePlugin).toHaveBeenCalledTimes(2);
    expect(mocks.installMarketplacePlugin).toHaveBeenCalledWith(discogs);
    expect(mocks.installMarketplacePlugin).toHaveBeenCalledWith(youtube);
    expect(localStorage.getItem('sonarium.plugins.defaultsSeeded.v1')).toBe(
      '1',
    );
  });

  it('leaves an existing user plugin setup alone', async () => {
    mocks.listRegistryEntries.mockResolvedValue([{ id: 'some-user-plugin' }]);

    await ensureDefaultPlugins();

    expect(mocks.installMarketplacePlugin).not.toHaveBeenCalled();
    expect(localStorage.getItem('sonarium.plugins.defaultsSeeded.v1')).toBe(
      '1',
    );
  });

  it('does not seed again after the flag is set', async () => {
    localStorage.setItem('sonarium.plugins.defaultsSeeded.v1', '1');

    await ensureDefaultPlugins();

    expect(mocks.listRegistryEntries).not.toHaveBeenCalled();
    expect(mocks.installMarketplacePlugin).not.toHaveBeenCalled();
  });

  it('does not run outside android', async () => {
    mocks.isAndroidRuntime.mockReturnValue(false);

    await ensureDefaultPlugins();

    expect(mocks.installMarketplacePlugin).not.toHaveBeenCalled();
  });

  it('retries a partial install on the next launch', async () => {
    mocks.listRegistryEntries.mockResolvedValue([
      { id: 'nuclear-plugin-discogs' },
    ]);
    mocks.installMarketplacePlugin.mockRejectedValue(new Error('offline'));

    await ensureDefaultPlugins();

    expect(mocks.installMarketplacePlugin).toHaveBeenCalledTimes(1);
    expect(mocks.installMarketplacePlugin).toHaveBeenCalledWith(youtube);
    expect(
      localStorage.getItem('sonarium.plugins.defaultsSeeded.v1'),
    ).toBeNull();
  });
});
