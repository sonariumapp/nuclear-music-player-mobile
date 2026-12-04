import { FC } from 'react';

import { useTranslation } from '@nuclearplayer/i18n';
import type { Track } from '@nuclearplayer/model';
import { SonariumJam } from '@nuclearplayer/ui';

import { SearchDrawerSkeleton } from './SearchDrawerSkeleton';

type SearchDrawerContentProps = {
  isError: boolean;
  isSuccess: boolean;
  tracks: Track[];
  onAdd: (track: Track) => void;
};

export const SearchDrawerContent: FC<SearchDrawerContentProps> = ({
  isError,
  isSuccess,
  tracks,
  onAdd,
}) => {
  const { t } = useTranslation('remote');

  if (isError) {
    return (
      <SonariumJam.SearchDrawer.Error
        labels={{
          title: t('search.errorTitle'),
          description: t('search.errorDescription'),
        }}
      />
    );
  }
  if (!isSuccess) {
    return <SearchDrawerSkeleton />;
  }
  if (tracks.length === 0) {
    return (
      <SonariumJam.SearchDrawer.Empty
        labels={{
          title: t('search.emptyTitle'),
          description: t('search.emptyDescription'),
        }}
      />
    );
  }
  return (
    <SonariumJam.SearchDrawer.Results>
      {tracks.map((track) => (
        <SonariumJam.SearchResultTrack
          key={`${track.source.provider}:${track.source.id}`}
          track={track}
          onAdd={onAdd}
        />
      ))}
    </SonariumJam.SearchDrawer.Results>
  );
};
