import { FC, ReactNode } from 'react';

import { ScrollableArea } from '../ScrollableArea';

export type SonariumJamSearchDrawerResultsProps = {
  children: ReactNode;
};

export const SonariumJamSearchDrawerResults: FC<
  SonariumJamSearchDrawerResultsProps
> = ({ children }) => (
  <div className="relative min-h-0" data-testid="jam-search-results">
    <ScrollableArea viewportClassName="max-h-[60dvh]">
      {children}
    </ScrollableArea>
  </div>
);
