import { render } from '@testing-library/react';

import { SonariumJam } from '.';

describe('SonariumJam.SearchResultTrack.Skeleton', () => {
  it('(Snapshot) renders correctly', () => {
    const { container } = render(<SonariumJam.SearchResultTrack.Skeleton />);
    expect(container).toMatchSnapshot();
  });
});
