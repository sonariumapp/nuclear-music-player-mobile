import { createFileRoute } from '@tanstack/react-router';

import {
  SmartPlaylistView,
  type SmartPlaylistKind,
} from '../../views/SmartPlaylist/SmartPlaylistView';

export const Route = createFileRoute('/playlists/smart/$kind')({
  component: SmartPlaylistRoute,
});

function SmartPlaylistRoute() {
  const { kind } = Route.useParams();
  const safeKind: SmartPlaylistKind =
    kind === 'never-played' ? 'never-played' : 'recently-added';
  return <SmartPlaylistView kind={safeKind} />;
}
