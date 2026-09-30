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
