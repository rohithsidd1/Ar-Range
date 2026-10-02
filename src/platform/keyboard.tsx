import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

/**
 * KEYBOARD — one wrapper for both platforms.
 *
 * iOS lifts the content with `padding`; Android relies on
 * `windowSoftInputMode="adjustResize"` (set in the manifest) and takes
 * `height`, so the window has already grown. Screens used to spell that
 * ternary out one by one.
 *
 * WHAT IT DOES NOT DO: pad the top. The shell moves with the keyboard, it
 * never insets the screen, so it must stay off every screen that has no
 * `TextInput` — a top pad here is a header pushed down for no reason, on a
 * screen that has no keyboard to avoid. Only the screens that own an input
 * wrap in it at all; `keyboardShell.test.ts` enforces both halves.
 */

export interface KeyboardShellProps {
  children: React.ReactNode;
  /** Accepts an array, like every other `style` prop in the app. */
  style?: StyleProp<ViewStyle>;
  /** Extra bottom offset, usually the bottom bar height. */
  bottomOffset?: number;
}

export const KeyboardShell: React.FC<KeyboardShellProps> = ({
  children,
  style,
  bottomOffset = 0,
}) => (
  <KeyboardAvoidingView
    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    // `flex: 1` and nothing else: no paddingTop, no margin, no inset. A
    // `style` may add its own padding (a scan chrome screen adds the top
    // inset because it has no `AppHeader`), but the shell never does.
    style={[{flex: 1}, style]}
    keyboardVerticalOffset={bottomOffset}>
    {children}
  </KeyboardAvoidingView>
);

/**
 * Props for a scroll view inside a `KeyboardShell`.
 *
 * `keyboardShouldPersistTaps="handled"` so a tap that is meant to dismiss the
 * keyboard is not swallowed by the keyboard, and `'never'` inset adjustment
 * because `AppHeader` owns the top inset — see `scroll.ts`.
 */
export const keyboardScrollProps = (offset = 0) => ({
  keyboardShouldPersistTaps: 'handled' as const,
  contentInsetAdjustmentBehavior: 'never' as const,
  contentContainerStyle: offset ? {paddingBottom: offset} : undefined,
});
