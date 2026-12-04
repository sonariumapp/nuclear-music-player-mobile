import { FC } from 'react';

import {
  SonariumJamConnecting,
  SonariumJamConnectingLabels,
} from './SonariumJamConnecting';
import {
  SonariumJamContent,
  SonariumJamContentProps,
} from './SonariumJamContent';
import {
  SonariumJamControls,
  SonariumJamControlsProps,
} from './SonariumJamControls';
import { SonariumJamEmptyQueueLabels } from './SonariumJamEmptyQueue';
import { SonariumJamError, SonariumJamErrorLabels } from './SonariumJamError';
import {
  ConnectionStatus,
  ConnectionStatusLabels,
  SonariumJamHeader,
  SonariumJamHeaderProps,
} from './SonariumJamHeader';
import {
  SonariumJamLyrics,
  SonariumJamLyricsLabels,
  SonariumJamLyricsProps,
  SonariumJamLyricsState,
} from './SonariumJamLyrics';
import {
  SonariumJamLyricsToolbar,
  SonariumJamLyricsToolbarLabels,
  SonariumJamLyricsToolbarProps,
} from './SonariumJamLyricsToolbar';
import {
  SonariumJamLyricsTopBar,
  SonariumJamLyricsTopBarLabels,
  SonariumJamLyricsTopBarProps,
} from './SonariumJamLyricsTopBar';
import {
  SonariumJamNowPlaying,
  SonariumJamNowPlayingLabels,
  SonariumJamNowPlayingProps,
} from './SonariumJamNowPlaying';
import {
  SonariumJamQueue,
  SonariumJamQueueLabels,
  SonariumJamQueueProps,
} from './SonariumJamQueue';
import { SonariumJamProps, SonariumJamRoot } from './SonariumJamRoot';
import {
  SonariumJamSearchBar,
  SonariumJamSearchBarLabels,
  SonariumJamSearchBarProps,
} from './SonariumJamSearchBar';
import {
  SonariumJamSearchDrawer,
  SonariumJamSearchDrawerProps,
} from './SonariumJamSearchDrawer';
import {
  SonariumJamSearchDrawerEmpty,
  SonariumJamSearchDrawerEmptyLabels,
} from './SonariumJamSearchDrawerEmpty';
import {
  SonariumJamSearchDrawerError,
  SonariumJamSearchDrawerErrorLabels,
} from './SonariumJamSearchDrawerError';
import { SonariumJamSearchDrawerResults } from './SonariumJamSearchDrawerResults';
import {
  SonariumJamSearchResultTrack,
  SonariumJamSearchResultTrackProps,
} from './SonariumJamSearchResultTrack';
import { SonariumJamSearchResultTrackSkeleton } from './SonariumJamSearchResultTrackSkeleton';

type SonariumJamSearchResultTrackComponent =
  typeof SonariumJamSearchResultTrack & {
    Skeleton: typeof SonariumJamSearchResultTrackSkeleton;
  };

const SearchResultTrack =
  SonariumJamSearchResultTrack as SonariumJamSearchResultTrackComponent;
SearchResultTrack.Skeleton = SonariumJamSearchResultTrackSkeleton;

type SonariumJamSearchDrawerComponent = typeof SonariumJamSearchDrawer & {
  Empty: typeof SonariumJamSearchDrawerEmpty;
  Error: typeof SonariumJamSearchDrawerError;
  Results: typeof SonariumJamSearchDrawerResults;
};

const SearchDrawer =
  SonariumJamSearchDrawer as SonariumJamSearchDrawerComponent;
SearchDrawer.Empty = SonariumJamSearchDrawerEmpty;
SearchDrawer.Error = SonariumJamSearchDrawerError;
SearchDrawer.Results = SonariumJamSearchDrawerResults;

type SonariumJamComponent = FC<SonariumJamProps> & {
  Connecting: typeof SonariumJamConnecting;
  Error: typeof SonariumJamError;
  Header: typeof SonariumJamHeader;
  Content: typeof SonariumJamContent;
  NowPlaying: typeof SonariumJamNowPlaying;
  Controls: typeof SonariumJamControls;
  Queue: typeof SonariumJamQueue;
  SearchBar: typeof SonariumJamSearchBar;
  SearchDrawer: SonariumJamSearchDrawerComponent;
  SearchResultTrack: SonariumJamSearchResultTrackComponent;
  Lyrics: typeof SonariumJamLyrics;
  LyricsTopBar: typeof SonariumJamLyricsTopBar;
  LyricsToolbar: typeof SonariumJamLyricsToolbar;
};

export const SonariumJam = SonariumJamRoot as SonariumJamComponent;
SonariumJam.Connecting = SonariumJamConnecting;
SonariumJam.Error = SonariumJamError;
SonariumJam.Header = SonariumJamHeader;
SonariumJam.Content = SonariumJamContent;
SonariumJam.NowPlaying = SonariumJamNowPlaying;
SonariumJam.Controls = SonariumJamControls;
SonariumJam.Queue = SonariumJamQueue;
SonariumJam.SearchBar = SonariumJamSearchBar;
SonariumJam.SearchDrawer = SearchDrawer;
SonariumJam.SearchResultTrack = SearchResultTrack;
SonariumJam.Lyrics = SonariumJamLyrics;
SonariumJam.LyricsTopBar = SonariumJamLyricsTopBar;
SonariumJam.LyricsToolbar = SonariumJamLyricsToolbar;

export type {
  SonariumJamProps,
  SonariumJamHeaderProps,
  SonariumJamContentProps,
  SonariumJamNowPlayingLabels,
  SonariumJamNowPlayingProps,
  SonariumJamControlsProps,
  SonariumJamConnectingLabels,
  SonariumJamErrorLabels,
  SonariumJamEmptyQueueLabels,
  SonariumJamQueueLabels,
  SonariumJamQueueProps,
  SonariumJamSearchBarLabels,
  SonariumJamSearchBarProps,
  SonariumJamSearchDrawerProps,
  SonariumJamSearchDrawerEmptyLabels,
  SonariumJamSearchDrawerErrorLabels,
  SonariumJamSearchResultTrackProps,
  SonariumJamLyricsLabels,
  SonariumJamLyricsProps,
  SonariumJamLyricsState,
  SonariumJamLyricsTopBarLabels,
  SonariumJamLyricsTopBarProps,
  SonariumJamLyricsToolbarLabels,
  SonariumJamLyricsToolbarProps,
  ConnectionStatus,
  ConnectionStatusLabels,
};
