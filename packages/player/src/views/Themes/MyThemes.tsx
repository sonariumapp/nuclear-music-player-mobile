import { ScrollableArea } from '@nuclearplayer/ui';

import { BasicThemes } from './BasicThemes';
import { MarketplaceThemeSelect } from './MarketplaceThemeSelect';

export const MyThemes = () => {
  return (
    <ScrollableArea className="overflow-hidden">
      <BasicThemes />
      <MarketplaceThemeSelect />
    </ScrollableArea>
  );
};
