import { render } from '@testing-library/react';

import { SonariumJamSearchBar } from './SonariumJamSearchBar';

const labels = {
  placeholder: 'Search for music',
};

describe('SonariumJamSearchBar', () => {
  it('(Snapshot) renders empty', () => {
    const { container } = render(
      <SonariumJamSearchBar value="" onChange={() => {}} labels={labels} />,
    );
    expect(container).toMatchSnapshot();
  });

  it('(Snapshot) renders with a value', () => {
    const { container } = render(
      <SonariumJamSearchBar
        value="Test Artist"
        onChange={() => {}}
        labels={labels}
      />,
    );
    expect(container).toMatchSnapshot();
  });
});
