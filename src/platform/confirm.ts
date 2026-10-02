import {Alert} from 'react-native';

/**
 * CONFIRM — one promise-returning confirm for both platforms.
 *
 * Native `Alert.alert` on iOS and Android, so the platform's own dialog is
 * used: iOS gets the destructive style on the confirm button, Android gets
 * its standard neutral buttons. Callers get a plain boolean and never branch
 * on the OS.
 *
 *   if (await confirm({title: 'Cancel sheet?', ok: 'Cancel', destructive: true})) { ... }
 */

export interface ConfirmOptions {
  title: string;
  body?: string;
  /** Confirm label. Verb + object, per the design's copy rules. */
  ok: string;
  cancel?: string;
  /** Styles the confirm button as destructive on iOS. */
  destructive?: boolean;
}

/**
 * Resolves `true` when the user confirms, `false` on cancel or dismissal.
 * Never rejects: a dismissed dialog is a `false`, not an error.
 */
export const confirm = ({
  title,
  body,
  ok,
  cancel = 'Cancel',
  destructive = false,
}: ConfirmOptions): Promise<boolean> =>
  new Promise<boolean>(resolve => {
    let settled = false;
    const settle = (value: boolean) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    Alert.alert(
      title,
      body,
      [
        {text: cancel, style: 'cancel', onPress: () => settle(false)},
        {
          text: ok,
          style: destructive ? 'destructive' : 'default',
          onPress: () => settle(true),
        },
      ],
      {cancelable: true, onDismiss: () => settle(false)},
    );
  });
