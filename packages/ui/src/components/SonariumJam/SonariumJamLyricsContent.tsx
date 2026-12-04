import {
  AudioLinesIcon,
  CloudOffIcon,
  MicOffIcon,
  MicVocalIcon,
} from 'lucide-react';
import { FC, RefObject } from 'react';

import { LyricsSkeleton, PlainLyrics, SyncedLyrics } from '../Lyrics';
import type {
  SonariumJamLyricsLabels,
  SonariumJamLyricsState,
} from './SonariumJamLyrics';
import { SonariumJamLyricsEmpty } from './SonariumJamLyricsEmpty';

type SonariumJamLyricsContentProps = {
  state: SonariumJamLyricsState;
  positionMs: number;
  onSeek: (lineStartMs: number) => void;
  labels: SonariumJamLyricsLabels;
  textClassName: string;
  viewportRef: RefObject<HTMLDivElement>;
};

export const SonariumJamLyricsContent: FC<SonariumJamLyricsContentProps> = ({
  state,
  positionMs,
  onSeek,
  labels,
  textClassName,
  viewportRef,
}) => {
  if (state.status === 'nothingPlaying') {
    return (
      <SonariumJamLyricsEmpty
        icon={<MicVocalIcon size={48} />}
        title={labels.nothingPlayingTitle}
        subtitle={labels.nothingPlayingSubtitle}
      />
    );
  }
  if (state.status === 'loading') {
    return <LyricsSkeleton />;
  }
  if (state.status === 'notFound') {
    return (
      <SonariumJamLyricsEmpty
        icon={<MicOffIcon size={48} />}
        title={labels.notFoundTitle}
        subtitle={labels.notFoundSubtitle}
      />
    );
  }
  if (state.status === 'error') {
    return (
      <SonariumJamLyricsEmpty
        icon={<CloudOffIcon size={48} />}
        title={labels.errorTitle}
        subtitle={labels.errorSubtitle}
      />
    );
  }
  if (state.lyrics.type === 'instrumental') {
    return (
      <SonariumJamLyricsEmpty
        icon={<AudioLinesIcon size={48} />}
        title={labels.instrumentalTitle}
        subtitle={labels.instrumentalSubtitle}
      />
    );
  }
  if (state.lyrics.type === 'plain') {
    return (
      <PlainLyrics
        className={textClassName}
        sections={state.lyrics.sections}
        vocalists={state.lyrics.metadata.vocalists}
      />
    );
  }
  return (
    <SyncedLyrics
      className={textClassName}
      lyrics={state.lyrics}
      positionMs={positionMs}
      onSeek={onSeek}
      labels={{ currentLine: labels.currentLine }}
      viewportRef={viewportRef}
      autoScroll
    />
  );
};
