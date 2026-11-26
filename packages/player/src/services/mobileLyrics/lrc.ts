import type { MobileLrcLine } from './types';

const safe = (value: unknown): string => String(value ?? '').trim();

export const stripLrcTimestamps = (lyric: unknown): string =>
  safe(lyric)
    .replace(/^\s*(?:\[[^\]]*\])+/gm, '')
    .trim();

export const cleanLyricsText = (
  value: unknown,
  options: { cleanSectionHeaders?: boolean } = {},
): string => {
  let result = safe(value).replace(/\r/g, '');

  if (options.cleanSectionHeaders ?? true) {
    result = result
      .replace(
        /^\s*\[(?:verse|chorus|bridge|intro|outro|hook|pre-chorus|post-chorus|refrain|couplet|куплет|припев|verso|coro)\][ \t]*$/gim,
        '',
      )
      .replace(
        /^\s*(?:lyrics by|written by|paroles par|letra de|текст:?).*$/gim,
        '',
      );
  }

  return result.replace(/\n{3,}/g, '\n\n').trim();
};

export const parseLrc = (
  rawText: unknown,
  options: { cleanSectionHeaders?: boolean } = {},
): MobileLrcLine[] => {
  const textValue = cleanLyricsText(rawText, options);
  if (!textValue) {
    return [];
  }

  const offsetMatch = textValue.match(/^\[offset:\s*([+-]?\d+)\s*\]/im);
  const offsetSeconds = offsetMatch ? Number(offsetMatch[1]) / 1000 : 0;

  const result: MobileLrcLine[] = [];
  const timePattern = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  const metadataPattern = /^\[(?:ar|ti|al|au|by|length|offset|re|ve):/i;

  for (const rawLine of textValue.split('\n')) {
    const line = rawLine.trim();
    if (!line || metadataPattern.test(line)) {
      continue;
    }

    const matches = [...line.matchAll(timePattern)];
    if (matches.length === 0) {
      continue;
    }

    const lyricText = line.replace(timePattern, '').trim();
    if (!lyricText) {
      continue;
    }

    for (const match of matches) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const fractionText = match[3] || '0';

      let fraction = 0;
      if (fractionText.length === 1) {
        fraction = Number(fractionText) / 10;
      } else if (fractionText.length === 2) {
        fraction = Number(fractionText) / 100;
      } else {
        fraction = Number(fractionText.slice(0, 3)) / 1000;
      }

      result.push({
        timeSec: Math.max(
          0,
          minutes * 60 + seconds + fraction - offsetSeconds,
        ),
        text: lyricText,
      });
    }
  }

  return result.sort((a, b) => a.timeSec - b.timeSec);
};

export const findCurrentLyricIndex = (
  lines: MobileLrcLine[],
  currentTimeSec: number,
  offsetMs = 0,
): number => {
  const target = currentTimeSec + offsetMs / 1000;
  let low = 0;
  let high = lines.length - 1;
  let result = -1;

  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const time = lines[middle]?.timeSec ?? -1;
    if (time <= target) {
      result = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  return result;
};

export const isInstrumentalLyrics = (value: unknown): boolean => {
  const text = cleanLyricsText(value, { cleanSectionHeaders: false }).toLowerCase();
  if (!text) {
    return false;
  }

  return (
    text === '♪ instrumental ♪' ||
    text === '[instrumental]' ||
    text === '(instrumental)' ||
    /^instrumental( track)?\.?$/.test(text)
  );
};
