import { FC, ReactNode } from 'react';

import { cn } from '../../utils';
import { WallpaperLayer } from '../Wallpaper';

export type SonariumJamProps = {
  children: ReactNode;
  className?: string;
};

export const SonariumJamRoot: FC<SonariumJamProps> = ({
  children,
  className,
}) => (
  <div
    className={cn(
      'surface-background text-foreground flex h-dvh flex-col overflow-hidden',
      className,
    )}
  >
    <WallpaperLayer />
    {children}
  </div>
);
