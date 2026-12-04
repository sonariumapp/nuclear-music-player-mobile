import { render, screen } from '@testing-library/react';

import { SonariumJamNowPlaying } from './SonariumJamNowPlaying';

const labels = { lyrics: 'Show lyrics' };

describe('SonariumJamNowPlaying', () => {
  it('(Snapshot) renders with cover art', () => {
    const { container } = render(
      <SonariumJamNowPlaying
        labels={labels}
        title="Placeholder Song"
        artist="Test Artist"
        coverUrl="https://example.com/cover.jpg"
      />,
    );
    expect(container).toMatchSnapshot();
  });

  it('(Snapshot) renders with a lyrics button', () => {
    const { container } = render(
      <SonariumJamNowPlaying
        labels={labels}
        title="Placeholder Song"
        artist="Test Artist"
        onLyricsClick={vi.fn()}
      />,
    );
    expect(container).toMatchSnapshot();
  });

  it('omits the artist when none is given', () => {
    render(<SonariumJamNowPlaying labels={labels} title="Placeholder Song" />);

    expect(screen.queryByTestId('now-playing-artist')).not.toBeInTheDocument();
  });

  it('shows a placeholder when there is no cover art', () => {
    render(<SonariumJamNowPlaying labels={labels} title="Placeholder Song" />);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
