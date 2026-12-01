import isEmpty from 'lodash-es/isEmpty';
import { Clock3, Sparkles } from 'lucide-react';
import type { FC } from 'react';

import { useTranslation } from '@nuclearplayer/i18n';
import {
  EmptyState,
  Loader,
  ScrollableArea,
  ViewShell,
} from '@nuclearplayer/ui';

import { ConnectedTrackTable } from '../../components/ConnectedTrackTable';
import {
  useNeverPlayedTracks,
  useRecentlyAddedTracks,
} from '../Playlists/hooks/useSmartPlaylists';

export type SmartPlaylistKind = 'recently-added' | 'never-played';

type Props = {
  kind: SmartPlaylistKind;
};

export const SmartPlaylistView: FC<Props> = ({ kind }) => {
  const { t } = useTranslation('playlists');
  const recentlyAdded = useRecentlyAddedTracks();
  const neverPlayed = useNeverPlayedTracks();

  const tracks = kind === 'recently-added' ? recentlyAdded : neverPlayed.tracks;
  const isLoading = kind === 'never-played' ? neverPlayed.isLoading : false;
  const title =
    kind === 'recently-added'
      ? t('smart.recentlyAdded')
      : t('smart.neverPlayed');
  const description =
    kind === 'recently-added'
      ? t('smart.recentlyAddedDescription')
      : t('smart.neverPlayedDescription');
  const Icon = kind === 'recently-added' ? Clock3 : Sparkles;

  return (
    <ViewShell data-testid={`smart-playlist-${kind}`} title={title}>
      <div className="text-foreground-secondary px-6 pb-2 text-sm">
        {description}
      </div>
      {isLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader />
        </div>
      ) : isEmpty(tracks) ? (
        <EmptyState
          icon={<Icon size={48} />}
          title={t('smart.empty')}
          description={t('smart.emptyDescription')}
          className="flex-1"
        />
      ) : (
        <ScrollableArea className="flex-1 overflow-hidden">
          <div className="min-h-[24rem] p-2.5 md:p-6">
            <ConnectedTrackTable
              tracks={tracks}
              getItemId={(_track, index) => String(index)}
              features={{ header: true, reorderable: false }}
              display={{
                displayThumbnail: true,
                displayArtist: true,
                displayDuration: tracks.some((t) => t.durationMs != null),
                displayQueueControls: true,
                displayDeleteButton: false,
              }}
            />
          </div>
        </ScrollableArea>
      )}
    </ViewShell>
  );
};
