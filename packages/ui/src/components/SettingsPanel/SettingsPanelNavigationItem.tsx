import { FC, ReactNode } from 'react';

import { Button } from '../Button';

type SettingsPanelNavigationItemProps = {
  id: string;
  label: string;
  icon?: ReactNode;
  isActive: boolean;
  onClick: () => void;
};

export const SettingsPanelNavigationItem: FC<
  SettingsPanelNavigationItemProps
> = ({ id, label, icon, isActive, onClick }) => (
  <Button
    data-testid={`settings-navigation-item-${id}`}
    onClick={onClick}
    variant={isActive ? 'default' : 'text'}
    size="default"
    className="h-11 shrink-0 justify-start gap-2 px-3 py-2 text-sm whitespace-nowrap md:h-10 md:w-full md:px-4 md:py-2 md:text-sm"
  >
    {icon && <span className="shrink-0">{icon}</span>}
    {label}
  </Button>
);
