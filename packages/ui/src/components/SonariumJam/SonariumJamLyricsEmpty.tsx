import { FC, ReactNode } from 'react';

import { EmptyState } from '../EmptyState';

type SonariumJamLyricsEmptyProps = {
  icon: ReactNode;
  title: string;
  subtitle: string;
};

export const SonariumJamLyricsEmpty: FC<SonariumJamLyricsEmptyProps> = ({
  icon,
  title,
  subtitle,
}) => (
  <EmptyState
    data-testid="jam-lyrics-empty"
    icon={icon}
    title={title}
    description={subtitle}
    className="flex-1"
  />
);
