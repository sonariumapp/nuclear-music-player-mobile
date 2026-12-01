import { useNavigate } from '@tanstack/react-router';
import { Clock3, Sparkles } from 'lucide-react';
import type { FC } from 'react';

import { useTranslation } from '@nuclearplayer/i18n';

import {
  useNeverPlayedTracks,
  useRecentlyAddedTracks,
} from '../hooks/useSmartPlaylists';

export const SmartPlaylistCards: FC = () => {
  const { t } = useTranslation('playlists');
  const navigate = useNavigate();
  const recentlyAdded = useRecentlyAddedTracks();
  const neverPlayed = useNeverPlayedTracks();

  const cards = [
    {
      kind: 'recently-added',
      title: t('smart.recentlyAdded'),
      description: t('smart.recentlyAddedDescription'),
      icon: Clock3,
      count: recentlyAdded.length,
    },
    {
      kind: 'never-played',
      title: t('smart.neverPlayed'),
      description: t('smart.neverPlayedDescription'),
      icon: Sparkles,
      count: neverPlayed.tracks.length,
    },
  ] as const;

  return (
    <div className="px-6 pt-2">
      <h2 className="text-foreground mb-3 text-sm font-semibold tracking-wide uppercase">
        {t('smart.title', { defaultValue: 'Smart playlists' })}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.kind}
              type="button"
              className="border-border bg-surface hover:bg-surface-hover rounded-md border p-4 text-left transition-colors"
              data-testid={`smart-playlist-card-${card.kind}`}
              onClick={() =>
                navigate({
                  to: '/playlists/smart/$kind',
                  params: { kind: card.kind },
                })
              }
            >
              <div className="flex items-start gap-3">
                <div className="bg-surface-elevated text-foreground rounded-md p-2">
                  <Icon size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-foreground font-medium">
                    {card.title}
                  </div>
                  <div className="text-foreground-secondary mt-1 text-sm">
                    {card.description}
                  </div>
                  <div className="text-foreground-secondary mt-2 text-xs">
                    {t('trackCount', { count: card.count })}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
