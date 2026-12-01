import isEmpty from 'lodash-es/isEmpty';
import { FC } from 'react';

import { useTranslation } from '@nuclearplayer/i18n';
import { pickArtwork } from '@nuclearplayer/model';

import { ConnectedFavoriteButton } from '../../../components/ConnectedFavoriteButton';
import { useArtistBio } from '../hooks/useArtistBio';
import { ArtistBioHeaderSkeleton } from './ArtistBioHeaderSkeleton';

type ArtistBioHeaderProps = {
  providerId: string;
  artistId: string;
};

export const ArtistBioHeader: FC<ArtistBioHeaderProps> = ({
  providerId,
  artistId,
}) => {
  const { t } = useTranslation('artist');
  const {
    data: artist,
    isLoading,
    isError,
  } = useArtistBio(providerId, artistId);

  if (isLoading) {
    return <ArtistBioHeaderSkeleton />;
  }

  if (isError) {
    return (
      <div className="border-border surface-card shadow-shadow m-4 rounded-md border-(length:--border-width) p-6">
        <div className="text-accent-red">{t('errors.failedToLoadDetails')}</div>
      </div>
    );
  }

  if (!artist) {
    return null;
  }

  const cover = pickArtwork(artist.artwork, 'cover', 1200);
  const avatar = pickArtwork(artist.artwork, 'avatar', 300);

  return (
    <div className="border-border surface-card shadow-shadow relative m-3 rounded-md border-(length:--border-width) p-4 md:m-4 md:p-6">
      <ConnectedFavoriteButton
        type="artist"
        source={{ provider: providerId, id: artistId }}
        data={{ name: artist.name, artwork: artist.artwork }}
        className="bg-background border-border absolute top-3 right-3 z-10 rounded-md border-(length:--border-width) md:top-4 md:right-4"
        data-testid="artist-favorite-button"
      />
      <div className="flex flex-col gap-4 md:flex-row md:gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="flex items-center gap-4 md:gap-5">
            {avatar && (
              <img
                className="border-border shadow-shadow h-20 w-20 shrink-0 rounded-full border-(length:--border-width) object-cover md:h-24 md:w-24"
                src={avatar.url}
                alt={`${artist.name} avatar`}
              />
            )}
            <div className="min-w-0 flex-1 pr-10 md:pr-0">
              <h1 className="font-heading text-3xl font-extrabold tracking-tight break-words md:text-5xl">
                {artist.name}
              </h1>
              {artist.disambiguation && (
                <span className="text-card-foreground/60 text-sm">
                  {artist.disambiguation}
                </span>
              )}
            </div>
          </div>
          {!isEmpty(artist.tags) && (
            <div className="flex flex-wrap gap-2">
              {artist.tags?.map((tag) => (
                <span
                  key={tag}
                  className="border-border bg-background rounded-md border px-2 py-0.5 text-sm font-bold"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
          {artist.onTour && (
            <span className="surface-accent-green border-border inline-flex w-fit rounded-md border px-2 py-0.5 text-sm font-bold">
              {t('onTour')}
            </span>
          )}
          {artist.bio && (
            <p className="text-card-foreground/60 line-clamp-5 text-sm leading-relaxed">
              {artist.bio}
            </p>
          )}
        </div>
        {cover && (
          <div className="h-48 w-full shrink-0 overflow-hidden md:h-auto md:w-72 md:self-stretch">
            <img
              className="border-border shadow-shadow h-full w-full rounded-md border-(length:--border-width) object-cover"
              src={cover.url}
              alt={`${artist.name} cover`}
            />
          </div>
        )}
      </div>
    </div>
  );
};
