import { useParams } from '@tanstack/react-router';
import { FC } from 'react';

import { ScrollableArea } from '@nuclearplayer/ui';

import { isAndroidRuntime } from '../../utils/runtime';
import { AlbumHeader } from './components/AlbumHeader';
import { AlbumMobileHeader } from './components/AlbumMobileHeader';
import { AlbumMobileTrackList } from './components/AlbumMobileTrackList';
import { AlbumTrackList } from './components/AlbumTrackList';

type AlbumProps = Record<string, never>;

// Same mobile test the shell uses elsewhere (layoutStore, __root.tsx):
// viewport width or an Android UA. 768px is Tailwind's md breakpoint, so the
// component switch and the max-md: utilities agree on which layout is live.
const isMobileViewport = () =>
  typeof window !== 'undefined' &&
  (window.innerWidth < 768 || isAndroidRuntime());

export const Album: FC<AlbumProps> = () => {
  const { providerId, albumId } = useParams({
    from: '/album/$providerId/$albumId',
  });

  const isMobile = isMobileViewport();

  return (
    <ScrollableArea className="surface-background" data-testid="album-view">
      {isMobile ? (
        <AlbumMobileHeader providerId={providerId} albumId={albumId} />
      ) : (
        <AlbumHeader providerId={providerId} albumId={albumId} />
      )}
      <div className="h-full p-3 md:p-6">
        {isMobile ? (
          <AlbumMobileTrackList providerId={providerId} albumId={albumId} />
        ) : (
          <AlbumTrackList providerId={providerId} albumId={albumId} />
        )}
      </div>
    </ScrollableArea>
  );
};
