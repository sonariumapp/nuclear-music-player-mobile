import { Moon, Sun } from 'lucide-react';
import { FC, useEffect } from 'react';

import { Button } from '../Button';

type ThemeControllerProps = {
  isDark?: boolean;
  onThemeChange?: (isDark: boolean) => void;
  disabled?: boolean;
  className?: string;
};

export const ThemeController: FC<ThemeControllerProps> = ({
  isDark,
  onThemeChange,
  disabled,
  className,
}) => {
  const handleThemeChange = (newIsDark: boolean) => {
    if (newIsDark) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    onThemeChange?.(newIsDark);
  };

  useEffect(() => {
    if (isDark !== undefined) {
      if (isDark) {
        document.documentElement.setAttribute('data-theme', 'dark');
      } else {
        document.documentElement.removeAttribute('data-theme');
      }
    }
  }, [isDark]);

  // A toolbar icon button, consistent with the rest of the top bar: the
  // old switch-shaped control was the odd one out among bordered squares.
  return (
    <Button
      type="button"
      variant="text"
      size="icon"
      onClick={(e) => {
        e.stopPropagation();
        handleThemeChange(!isDark);
      }}
      disabled={disabled}
      aria-label="Toggle theme"
      aria-pressed={isDark ?? false}
      className={className}
    >
      {isDark ? <Moon size={18} /> : <Sun size={18} />}
    </Button>
  );
};
