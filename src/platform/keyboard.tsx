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

/**
 * What an input's return key does, by the role of the input rather than by
 * the key's label. Each kind is one of the four the design's flows need:
 *
 *   email     -> next    the password box is the next field, so the arrow moves
 *   password  -> go      the form is complete, so the key submits it
 *   search    -> search  there is nothing after a search box; the key applies
 *                       the query and dismisses
 *   numeric   -> done    a count or a quantity is entered with the keypad,
 *                       which has no return key to move on with
 *   text      -> done    the default: one field, nothing to move to
 *
 * `blurOnSubmit` follows from the kind: only `search` and `done` dismiss the
 * keyboard, because they end the interaction. `next` and `go` keep it up —
 * `go` is the submit, and a submit must not be raced by a blur.
 */
export type ReturnKeyKind = 'email' | 'password' | 'search' | 'numeric' | 'text';

const RETURN_KEYS: Record<
  ReturnKeyKind,
  {returnKeyType: 'next' | 'go' | 'search' | 'done'; blurOnSubmit: boolean}
> = {
  email: {returnKeyType: 'next', blurOnSubmit: false},
  password: {returnKeyType: 'go', blurOnSubmit: false},
  search: {returnKeyType: 'search', blurOnSubmit: true},
  numeric: {returnKeyType: 'done', blurOnSubmit: true},
  text: {returnKeyType: 'done', blurOnSubmit: true},
};

/** The two input props one kind implies. Spread onto a `TextInput`. */
export const returnKeyFor = (
  kind: ReturnKeyKind = 'text',
): {returnKeyType: 'next' | 'go' | 'search' | 'done'; blurOnSubmit: boolean} =>
  RETURN_KEYS[kind];

export const KeyboardShell: React.FC<KeyboardShellProps> = ({
  children,
  style,
  bottomOffset = 0,
}) => (
  <KeyboardAvoidingView
    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    // `flexGrow: 1` and nothing else: no paddingTop, no margin, no inset. A
    // `style` may add its own padding (a scan chrome screen adds the top
    // inset because it has no `AppHeader`), but the shell never does.
    //
    // `flexGrow`, not the `flex: 1` shorthand, because the sheet body is a
    // child of an **auto-height** parent: with `flexBasis: 0` a flex child of
    // an auto-height box gets a hypothetical main size of zero, which would
    // collapse the sheet's scroll view to nothing. `flexGrow` leaves the basis
    // at auto, so the sheet is sized by its content (as it always was) and
    // still fills a screen that passes its own `flex: 1`.
    style={[{flexGrow: 1}, style]}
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
