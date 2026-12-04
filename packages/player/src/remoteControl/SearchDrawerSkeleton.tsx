import range from 'lodash-es/range';
import { FC } from 'react';

import { SonariumJam } from '@nuclearplayer/ui';

export const SearchDrawerSkeleton: FC = () => (
  <SonariumJam.SearchDrawer.Results>
    {range(6).map((index) => (
      <SonariumJam.SearchResultTrack.Skeleton key={index} />
    ))}
  </SonariumJam.SearchDrawer.Results>
);
