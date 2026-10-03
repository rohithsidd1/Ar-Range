import React, {useState} from 'react';
import {Pressable, ScrollView, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {useAppData} from '../store/AppStore';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {Icon} from '../ui/Icon';
import {Banner, Field, PrimaryButton, Stack} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {KeyboardShell, pressedStyle, rippleFor, scrollDefaults} from '../platform';

/**
 * Copy for this screen, in one map. Staff screens stay English until
 * Step 10; nothing outside this map may carry screen copy.
 */
export const loginStrings = {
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
};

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
  const s = loginStrings;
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
            textContentType="emailAddress"
          />
          <Field
            label={s.password}
            value={password}
            testID="login-password"
            onChange={t => {
              setPassword(t);
              setError('');
            }}
            secureTextEntry={!showPassword}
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
