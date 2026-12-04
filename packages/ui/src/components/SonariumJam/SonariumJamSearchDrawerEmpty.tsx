import { SearchX } from 'lucide-react';
import { FC } from 'react';

import { EmptyState } from '../EmptyState';

export type SonariumJamSearchDrawerEmptyLabels = {
  title: string;
  description?: string;
};

export type SonariumJamSearchDrawerEmptyProps = {
  labels: SonariumJamSearchDrawerEmptyLabels;
};

export const SonariumJamSearchDrawerEmpty: FC<
  SonariumJamSearchDrawerEmptyProps
> = ({ labels }) => (
  <EmptyState
    icon={<SearchX size={48} />}
    title={labels.title}
    description={labels.description}
    className="flex-1"
    data-testid="jam-search-empty"
  />
);
