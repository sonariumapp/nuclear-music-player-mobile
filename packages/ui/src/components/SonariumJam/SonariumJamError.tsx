import { WifiOff } from 'lucide-react';
import { FC } from 'react';

import { cn } from '../../utils';
import { EmptyState } from '../EmptyState';

export type SonariumJamErrorLabels = {
  title: string;
  subtitle: string;
};

type SonariumJamErrorProps = {
  labels: SonariumJamErrorLabels;
  className?: string;
};

export const SonariumJamError: FC<SonariumJamErrorProps> = ({
  labels,
  className,
}) => (
  <EmptyState
    icon={<WifiOff size={48} />}
    title={labels.title}
    description={labels.subtitle}
    className={cn('flex-1', className)}
    data-testid="jam-error"
  />
);
