import React, {useRef, useState} from 'react';
import {Pressable, TextInput, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {useAppData} from '../store/AppStore';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {Icon} from '../ui/Icon';
import {Banner, Field, PrimaryButton, Screen, Stack} from '../ui/primitives';
import {T} from '../ui/T';
import {pressedStyle, rippleFor} from '../platform';
import {useStrings} from '../i18n/useStrings';

/**
 * Copy comes from the auth keys through the store's language hook. Before
 * login the store holds the device language `loadPrefs` resolved, so the
 * first paint already speaks it. See `src/i18n/langStore.ts`.
 */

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
  const t = useStrings();
  const {login, sessionExpired, accountDisabled} = useAppData();
  const {color} = useTheme();
  const insets = useSafeAreaInsets();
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

  //
  // Round 12: the shell is `Screen` even here — the sign-in header is bare (no
  // hairline, title only) so it arrives through the `header` slot, and
  // `keyboard` because the form is two `Field`s.
  return (
    <Screen
      keyboard
      bodyBottom={insets.bottom + space.x4}
      header={
        <View style={[styles.header, {paddingTop: insets.top}]}>
           <T v="h1" numberOfLines={2}>
            {t('loginTitle')}
          </T>
        </View>
      }>
        <Stack gap="x4">
          <View style={styles.brand}>
            <View style={styles.disc}>
              <Icon name="warehouse" size={20} color={color.onInk} />
            </View>
             <T v="h1" numberOfLines={2}>
              {t('brand')}
            </T>
          </View>

          {sessionExpired ? (
            <Banner
              tone="warn"
              icon="clock"
              text={t('loginSessionEnded')}
              sub={t('loginSessionAgain')}
            />
          ) : null}
          {accountDisabled ? (
            <Banner
              tone="bad"
              icon="lock"
              text={t('loginAccountOff')}
              sub={t('loginAccountManager')}
            />
          ) : null}
          {offline ? (
            <Banner
              tone="bad"
              icon="wifi-off"
              text={t('loginNoInternet')}
              sub={t('loginTryAgain')}
            />
          ) : null}
          {otherError ? <Banner tone="bad" text={otherError} /> : null}

          <Field
            label={t('loginEmail')}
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
            label={t('loginPassword')}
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
            error={wrongPassword ? t('loginWrongPassword') : undefined}
            trailing={
              <Pressable
                onPress={() => setShowPassword(v => !v)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={
                  showPassword ? t('loginHidePassword') : t('loginShowPassword')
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
            label={busy ? t('loginSigningIn') : t('loginTitle')}
            testID="login-submit"
            onPress={submit}
            busy={busy}
            disabled={!canSubmit}
          />
          <T v="caption" color="secondary" align="center">
            {t('loginFooter')}
          </T>
        </Stack>
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  // The sign-in header is bare: title only, no hairline, 20 sides / 12 below.
  header: {
    paddingHorizontal: space.x5,
    paddingBottom: space.x3,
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
