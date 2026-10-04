import React, {useRef, useState} from 'react';
import {Pressable, ScrollView, TextInput, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {useAppData} from '../store/AppStore';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {Icon} from '../ui/Icon';
import {Banner, Field, PrimaryButton, Stack} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {KeyboardShell, pressedStyle, rippleFor, scrollDefaults} from '../platform';
import {sharedTr} from '../i18n/langStore';

/**
 * Copy for this screen. The word `AR Range` and the brand glyph are the
 * product's name and stay as they are in every language; everything a picker
 * can read comes from the shared strings map, in Telugu and Hindi as well as
 * English.
 *
 * `Sign in` is one of the three screens that render BEFORE the store exists —
 * there is no session, so there is nothing to read a language out of — so it
 * goes through `sharedTr`, which reads the resolved language from the module
 * cache `loadPrefs` fills. See `src/i18n/langStore.ts`.
 *
 * The English map is kept beside the screen so the frame's own words stay
 * readable next to the keys that now carry them.
 */
const en = {
  title: 'Sign in',
  brand: 'AR Range',
  email: 'Email',
  password: 'Password',
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  signIn: 'Sign in',
  signingIn: 'Signing in',
  footer: 'No account? Ask your manager.',
  wrongPassword: 'Wrong password',
  sessionEnded: 'Session ended',
  sessionAgain: 'Sign in again',
  accountOff: 'Account off',
  accountManager: 'Ask your manager',
  noInternet: 'No internet',
  tryAgain: 'Try again',
} as const;

const KEYS = {
  title: 'loginTitle',
  email: 'loginEmail',
  password: 'loginPassword',
  showPassword: 'loginShowPassword',
  hidePassword: 'loginHidePassword',
  signIn: 'loginTitle',
  signingIn: 'loginSigningIn',
  footer: 'loginFooter',
  wrongPassword: 'loginWrongPassword',
  sessionEnded: 'loginSessionEnded',
  sessionAgain: 'loginSessionAgain',
  accountOff: 'loginAccountOff',
  accountManager: 'loginAccountManager',
  noInternet: 'loginNoInternet',
  tryAgain: 'loginTryAgain',
} as const;

/** The screen's copy in the active language. */
export const loginStrings = () => ({
  ...en,
  ...Object.fromEntries(
    Object.entries(KEYS).map(([field, key]) => [field, sharedTr(key)]),
  ),
  title: sharedTr(KEYS.title),
  brand: en.brand,
});

/**
 * Staff shell — Login.
 *
 * Matched to the `2 — Sign in` frames in `design/pages/04-shared.html`
 * (renders: `design/renders/step6/02-*.png`): a bare `Sign in` header with
 * no hairline, the ink-disc brand row, 13/18 labels over 48-high 16-radius
 * fields, the eye inside the password box, the 56 ink pill and the centred
 * 13/18 footer.
 *
 * States, all from the store: the default/typing frames are the fields
 * themselves (focus rings the 2 px ink border); `Wrong password` is the
 * password field error; `Session ended` / `Account off` / `No internet`
 * are banners read from the `sessionExpired` / `accountDisabled` flags and
 * the login error; `Signing in` is the busy pill.
 */
export const LoginScreen = () => {
  const s = loginStrings();
  const {login, sessionExpired, accountDisabled} = useAppData();
  const {color} = useTheme();
  const insets = useSafeAreaInsets();
  const {gutter} = useLayout();
  const styles = useThemedStyles(makeStyles);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  // `email -> next -> password` is the platform's own chain; `Field` takes the
  // ref as a prop because it draws the label and the box itself.
  const passwordRef = useRef<TextInput>(null);

  const canSubmit = email.trim().length > 0 && password.length > 0;

  const submit = async () => {
    if (busy || !canSubmit) {
      return;
    }
    setBusy(true);
    const err = await login(email, password);
    setBusy(false);
    if (err) {
      setError(err);
    }
  };

  const offline = /no internet/i.test(error);
  const wrongPassword = /wrong email or password/i.test(error);
  const otherError =
    error && !offline && !wrongPassword ? error : null;

  return (
    <KeyboardShell style={styles.root}>
      <View style={[styles.header, {paddingTop: insets.top}]}>
        <T v="h1" numberOfLines={1}>
          {s.title}
        </T>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        {...scrollDefaults}
        contentContainerStyle={[
          styles.scroll,
          {paddingHorizontal: gutter, paddingBottom: insets.bottom + space.x4},
        ]}>
        <Stack gap="x4">
          <View style={styles.brand}>
            <View style={styles.disc}>
              <Icon name="warehouse" size={20} color={color.onInk} />
            </View>
            <T v="h1" numberOfLines={1}>
              {s.brand}
            </T>
          </View>

          {sessionExpired ? (
            <Banner
              tone="warn"
              icon="clock"
              text={s.sessionEnded}
              sub={s.sessionAgain}
            />
          ) : null}
          {accountDisabled ? (
            <Banner
              tone="bad"
              icon="lock"
              text={s.accountOff}
              sub={s.accountManager}
            />
          ) : null}
          {offline ? (
            <Banner
              tone="bad"
              icon="wifi-off"
              text={s.noInternet}
              sub={s.tryAgain}
            />
          ) : null}
          {otherError ? <Banner tone="bad" text={otherError} /> : null}

          <Field
            label={s.email}
            value={email}
            testID="login-email"
            onChange={t => {
              setEmail(t);
              setError('');
            }}
            autoCapitalize="none"
            autoCorrect={false}
            keyboard="email-address"
            returnKey="email"
            // `next` moves to the password box, which is the whole point of
            // the arrow on an email field — see platform/keyboard.tsx.
            onSubmitEditing={() => passwordRef.current?.focus()}
            textContentType="emailAddress"
          />
          <Field
            label={s.password}
            value={password}
            testID="login-password"
            inputRef={passwordRef}
            onChange={t => {
              setPassword(t);
              setError('');
            }}
            secureTextEntry={!showPassword}
            // `go` submits the form: the last field of the only form on this
            // screen, so the return key signs in rather than doing nothing.
            returnKey="password"
            onSubmitEditing={() => {
              void submit();
            }}
            textContentType="password"
            autoCapitalize="none"
            autoCorrect={false}
            error={wrongPassword ? s.wrongPassword : undefined}
            trailing={
              <Pressable
                onPress={() => setShowPassword(v => !v)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={
                  showPassword ? s.hidePassword : s.showPassword
                }
                accessibilityState={{selected: showPassword}}
                android_ripple={rippleFor('icon', color.divider)}
                style={state => [
                  styles.eye,
                  pressedStyle('icon')(state),
                ]}>
                <Icon
                  name={showPassword ? 'eye-off' : 'eye'}
                  size={20}
                  color={color.ink}
                />
              </Pressable>
            }
          />
          <PrimaryButton
            label={busy ? s.signingIn : s.signIn}
            testID="login-submit"
            onPress={submit}
            busy={busy}
            disabled={!canSubmit}
          />
          <T v="caption" color="secondary" align="center">
            {s.footer}
          </T>
        </Stack>
      </ScrollView>
    </KeyboardShell>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  // The sign-in header is bare: title only, no hairline, 20 sides / 12 below.
  header: {
    paddingHorizontal: space.x5,
    paddingBottom: space.x3,
  },
  scroll: {
    flexGrow: 1,
    paddingBottom: space.x4,
  },
  // Brand row: 40 ink disc + 24/30 wordmark, 12 apart, 8 above / 16 below.
  brand: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    paddingTop: space.x2,
    paddingBottom: space.x4,
  },
  disc: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  // The eye lives inside the 48 box, on its right edge.
  eye: {
    width: 40,
    height: 48,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});
