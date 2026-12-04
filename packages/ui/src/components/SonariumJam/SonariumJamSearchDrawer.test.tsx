import { render } from '@testing-library/react';

import { SonariumJamSearchDrawer } from './SonariumJamSearchDrawer';
import { SonariumJamSearchDrawerEmpty } from './SonariumJamSearchDrawerEmpty';
import { SonariumJamSearchDrawerError } from './SonariumJamSearchDrawerError';
import { SonariumJamSearchDrawerResults } from './SonariumJamSearchDrawerResults';

describe('SonariumJamSearchDrawer', () => {
  it('(Snapshot) renders nothing when closed', () => {
    const { container } = render(
      <SonariumJamSearchDrawer open={false}>
        <div>Hidden content</div>
      </SonariumJamSearchDrawer>,
    );
    expect(container).toMatchSnapshot();
  });

  it('(Snapshot) renders the sheet and backdrop with results', () => {
    const { container } = render(
      <SonariumJamSearchDrawer open>
        <SonariumJamSearchDrawerResults>
          <div>First result</div>
          <div>Second result</div>
        </SonariumJamSearchDrawerResults>
      </SonariumJamSearchDrawer>,
    );
    expect(container).toMatchSnapshot();
  });

  it('(Snapshot) renders the empty state', () => {
    const { container } = render(
      <SonariumJamSearchDrawer open>
        <SonariumJamSearchDrawerEmpty
          labels={{
            title: 'No results',
            description: 'Try a different search',
          }}
        />
      </SonariumJamSearchDrawer>,
    );
    expect(container).toMatchSnapshot();
  });

  it('(Snapshot) renders the error state', () => {
    const { container } = render(
      <SonariumJamSearchDrawer open>
        <SonariumJamSearchDrawerError
          labels={{
            title: 'Search failed',
            description: 'Check the player and try again',
          }}
        />
      </SonariumJamSearchDrawer>,
    );
    expect(container).toMatchSnapshot();
  });
});
