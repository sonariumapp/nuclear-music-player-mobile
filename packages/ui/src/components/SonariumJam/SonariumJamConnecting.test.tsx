import { render } from '@testing-library/react';

import { SonariumJamConnecting } from './SonariumJamConnecting';

const labels = {
  title: 'Connecting to Sonarium...',
  subtitle: 'Make sure Sonarium is running',
};

describe('SonariumJamConnecting', () => {
  it('(Snapshot) renders with labels', () => {
    const { container } = render(<SonariumJamConnecting labels={labels} />);
    expect(container).toMatchSnapshot();
  });
});
