/**
 * Detects Linux WebKitGTK runtime (Tauri desktop WebView on Linux),
 * excluding Chromium/Android/jsdom environments.
 *
 * WebKitGTK's GStreamer `AudioSourceProviderGStreamer` corrupts active
 * `<audio>` pipelines on `currentTime` seeks when Web Audio DSP is attached;
 * callers use this check to isolate seek workarounds to that runtime.
 */
export const isLinuxWebKitRuntime = (
  userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '',
): boolean =>
  /Linux/i.test(userAgent) &&
  /AppleWebKit/i.test(userAgent) &&
  !/Android|Chrome|Chromium|Edg|jsdom/i.test(userAgent);

/**
 * Detects Android (Tauri mobile WebView) via the user agent.
 *
 * Window size is deliberately ignored: a narrow desktop window must not
 * flip android-only gating (plugin store restrictions, platform filtering).
 */
export const isAndroidRuntime = (
  userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '',
): boolean => /Android/i.test(userAgent);
