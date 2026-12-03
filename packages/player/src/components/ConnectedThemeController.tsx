import { FC } from 'react';

import { ThemeController } from '@nuclearplayer/ui';

import { useEffectiveDarkMode } from '../hooks/useEffectiveDarkMode';

export const ConnectedThemeController: FC = () => {
  const { effectiveIsDark, setExplicitMode } = useEffectiveDarkMode();

  return (
    <ThemeController
      isDark={effectiveIsDark}
      onThemeChange={setExplicitMode}
      className="relative justify-self-end after:absolute after:-inset-x-1 after:-inset-y-2.5 after:rounded-full after:content-['']"
    />
  );
};
