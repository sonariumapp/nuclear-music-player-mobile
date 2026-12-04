import { FC, useEffect } from 'react';

import { playbackManager } from '../services/playback';
import { playbackSettings } from '../services/playbackSettings';
import { useQueueStore } from '../stores/queue/queueStore';
import { isAndroidRuntime } from '../utils/runtime';

// hardware keypad support, requested by @jecka22lr
// Android phones with a physical keypad (D-pad, Cat S22, Unihertz, QWERTY)
// send real keydown events, so focus movement and transport keys can be
// handled here instead of relying on touch-only navigation.

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const TEXT_ENTRY_SELECTOR = 'input, textarea, select, [contenteditable="true"]';

const VOLUME_STEP = 0.05;

const isVisible = (element: HTMLElement): boolean => {
  if (element.closest('[aria-hidden="true"]')) {
    return false;
  }
  const style = window.getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden') {
    return false;
  }
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
};

const getFocusableElements = (): HTMLElement[] =>
  Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    isVisible,
  );

const focusSibling = (direction: 1 | -1): boolean => {
  const focusable = getFocusableElements();
  if (focusable.length === 0) {
    return false;
  }
  const active = document.activeElement;
  const index = active instanceof HTMLElement ? focusable.indexOf(active) : -1;
  const nextIndex =
    index === -1
      ? direction === 1
        ? 0
        : focusable.length - 1
      : index + direction;
  if (nextIndex < 0 || nextIndex >= focusable.length) {
    return false;
  }
  const target = focusable[nextIndex];
  target.focus();
  return document.activeElement === target;
};

const handleMediaKey = (key: string): boolean => {
  switch (key) {
    case 'MediaPlayPause':
    case 'Play':
    case 'Pause':
      playbackManager.toggle();
      return true;
    case 'MediaTrackNext':
      useQueueStore.getState().goToNext();
      return true;
    case 'MediaTrackPrevious':
      useQueueStore.getState().goToPrevious();
      return true;
    case 'AudioVolumeUp':
      void playbackSettings.setVolume(
        Math.min(1, playbackSettings.volume + VOLUME_STEP),
      );
      return true;
    case 'AudioVolumeDown':
      void playbackSettings.setVolume(
        Math.max(0, playbackSettings.volume - VOLUME_STEP),
      );
      return true;
    case 'AudioVolumeMute':
      void playbackSettings.setMuted(!playbackSettings.muted);
      return true;
    default:
      return false;
  }
};

export const KeypadNavigation: FC = () => {
  const enabled = isAndroidRuntime();

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest(TEXT_ENTRY_SELECTOR)
      ) {
        return;
      }

      if (handleMediaKey(event.key)) {
        event.preventDefault();
        return;
      }

      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (focusSibling(event.key === 'ArrowDown' ? 1 : -1)) {
          event.preventDefault();
        }
        return;
      }

      if (event.key === 'Escape' || event.key === 'Backspace') {
        const back = (window as unknown as { __NUCLEAR_BACK__?: () => boolean })
          .__NUCLEAR_BACK__;
        if (back?.()) {
          event.preventDefault();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [enabled]);

  return null;
};
