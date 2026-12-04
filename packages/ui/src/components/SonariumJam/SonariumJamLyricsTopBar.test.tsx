import { render } from '@testing-library/react';

import { SonariumJamLyricsTopBar } from './SonariumJamLyricsTopBar';

const labels = { back: 'Back' };

describe('SonariumJamLyricsTopBar', () => {
  it('(Snapshot) renders the back button, title, and artist', () => {
    const { container } = render(
      <SonariumJamLyricsTopBar
        title="Placeholder Song"
        artist="Test Artist"
        onBack={vi.fn()}
        labels={labels}
      />,
    );
    expect(container).toMatchSnapshot();
  });
});
