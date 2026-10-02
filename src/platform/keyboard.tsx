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
 */

export interface KeyboardShellProps {
  children: React.ReactNode;
  /** Accepts an array, like every other `style` prop in the app. */
  style?: StyleProp<ViewStyle>;
  /** Extra bottom offset, usually the bottom bar height. */
  bottomOffset?: number;
  /** iOS only. Lets a scroll view keep its content clear of the keyboard. */
  contentInsetAdjustment?: boolean;
}

export const KeyboardShell: React.FC<KeyboardShellProps> = ({
  children,
  style,
  bottomOffset = 0,
}) => (
  <KeyboardAvoidingView
    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    style={[{flex: 1}, style]}
    keyboardVerticalOffset={bottomOffset}>
    {children}
  </KeyboardAvoidingView>
);

/**
 * Props for a scroll view inside a `KeyboardShell`.
 *
 * `keyboardShouldPersistTaps="handled"` so a tap that is meant to dismiss the
 * keyboard is not swallowed by the keyboard.
 */
export const keyboardScrollProps = (offset = 0) => ({
  keyboardShouldPersistTaps: 'handled' as const,
  contentInsetAdjustmentBehavior: 'automatic' as const,
  contentContainerStyle: offset ? {paddingBottom: offset} : undefined,
});
