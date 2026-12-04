import { TriangleAlert } from 'lucide-react';
import { FC } from 'react';

import { EmptyState } from '../EmptyState';

export type SonariumJamSearchDrawerErrorLabels = {
  title: string;
  description?: string;
};

export type SonariumJamSearchDrawerErrorProps = {
  labels: SonariumJamSearchDrawerErrorLabels;
};

export const SonariumJamSearchDrawerError: FC<
  SonariumJamSearchDrawerErrorProps
> = ({ labels }) => (
  <EmptyState
    icon={<TriangleAlert size={48} />}
    title={labels.title}
    description={labels.description}
    className="flex-1"
    data-testid="jam-search-error"
  />
);
