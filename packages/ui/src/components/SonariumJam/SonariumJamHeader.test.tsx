import { render, screen } from '@testing-library/react';

import { SonariumJamHeader } from './SonariumJamHeader';

const labels = {
  connecting: 'Connecting',
  connected: 'Connected',
  reconnecting: 'Reconnecting',
  failed: 'Disconnected',
};

describe('SonariumJamHeader', () => {
  it('(Snapshot) renders the connected header', () => {
    const { container } = render(
      <SonariumJamHeader
        connectionStatus="connected"
        connectionStatusLabels={labels}
      />,
    );
    expect(container).toMatchSnapshot();
  });

  it('shows the label for the current connection status', () => {
    render(
      <SonariumJamHeader
        connectionStatus="reconnecting"
        connectionStatusLabels={labels}
      />,
    );

    expect(screen.getByTestId('connection-status-badge')).toHaveTextContent(
      'Reconnecting',
    );
  });

  it('shows the failed label when disconnected', () => {
    render(
      <SonariumJamHeader
        connectionStatus="failed"
        connectionStatusLabels={labels}
      />,
    );

    expect(screen.getByTestId('connection-status-badge')).toHaveTextContent(
      'Disconnected',
    );
  });
});
