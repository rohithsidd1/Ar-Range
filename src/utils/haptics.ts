/**
 * @deprecated Moved to `src/platform/haptics.ts` in Step 2. This module
 * duplicates the platform layer and, worse, contradicts the design: its
 * patterns are `success [0,100,50,100]` and `error [0,200,100,200,100,200]`,
 * while `haptic.success` / `haptic.error` in the token file declare `[80]` and
 * `[40,60,40,60,40]` — the values the design actually specifies.
 *
 * Still imported by screen modules that were out of scope for Step 2. Migrate
 * those to `platform/haptics` and delete this file; the design's patterns are
 * authoritative, not the ones below.
 */
import { Vibration, Platform } from 'react-native';

const PATTERNS = {
  success: Platform.OS === 'android' ? [0, 100, 50, 100] : [1000],
  error: Platform.OS === 'android' ? [0, 200, 100, 200, 100, 200] : [2000],
  light: Platform.OS === 'android' ? [0, 30] : [300],
};

export const vibrate = (pattern: keyof typeof PATTERNS = 'light') => {
  try {
    Vibration.vibrate(PATTERNS[pattern]);
  } catch {
    // ignore
  }
};

export const vibrateSuccess = () => vibrate('success');
export const vibrateError = () => vibrate('error');
export const vibrateLight = () => vibrate('light');
