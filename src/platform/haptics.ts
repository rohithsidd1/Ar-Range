import {Platform, Vibration} from 'react-native';

import {haptic as hapticTokens} from '../theme/tokens';

/**
 * HAPTICS — one API, two implementations, one preference.
 *
 * iOS has real Taptic Engine feedback, so we ask for it. Android has only a
 * vibration motor, so we vibrate for the patterns the design declares
 * (`haptic.success` 80 ms, `haptic.error` 40-60-40-60-40) and give tap and
 * select a 10 ms tick, which is the closest a motor can get to a "click".
 *
 * Every entry point is a no-op when the `haptics` pref is off, so callers
 * never check it themselves.
 */

let enabled = true;

/** Mirrors the `haptics` preference. Default on. */
export const setHapticsEnabled = (on: boolean): void => {
  enabled = on;
};

export const hapticsEnabled = (): boolean => enabled;

const iosImpact = (
  type: 'impactLight' | 'notificationSuccess' | 'notificationError' | 'selection',
): void => {
  try {
    // Required lazily: the module is native-only and absent in tests.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Haptic = require('react-native-haptic-feedback');
    Haptic?.default?.trigger?.(type, {
      // Ignored on Android, meaningful on iOS.
      enableVibrateFallback: false,
      ignoreAndroidSystemSettings: false,
    });
  } catch {
    // No haptic feedback available; the UI must not depend on it.
  }
};

/** Light tap: a chip, a stepper key, a tab. */
export const tapLight = (): void => {
  if (!enabled) return;
  if (Platform.OS === 'ios') {
    iosImpact('impactLight');
    return;
  }
  Vibration.vibrate(10);
};

/** Something finished correctly: a count matched, a save landed. */
export const success = (): void => {
  if (!enabled) return;
  if (Platform.OS === 'ios') {
    iosImpact('notificationSuccess');
    return;
  }
  Vibration.vibrate([...hapticTokens.success]);
};

/** Something failed: a short count, a refused cancel, a lost connection. */
export const error = (): void => {
  if (!enabled) return;
  if (Platform.OS === 'ios') {
    iosImpact('notificationError');
    return;
  }
  Vibration.vibrate([...hapticTokens.error]);
};

/** A discrete selection change: a segmented control, a tab switch. */
export const select = (): void => {
  if (!enabled) return;
  if (Platform.OS === 'ios') {
    iosImpact('selection');
    return;
  }
  Vibration.vibrate(10);
};
