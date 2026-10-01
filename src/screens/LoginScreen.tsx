import React, {useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {useAppData} from '../store/AppStore';
import {useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {BrandMark} from '../ui/BrandMark';
import {
  Banner,
  Card,
  Field,
  PrimaryButton,
  Stack,
  TextButton,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';

/**
 * Staff shell — Login (DESIGN SYSTEM v2, Prompt 17).
 * Zones: brand (30% height) · form card · footer caption.
 */
export const LoginScreen = () => {
  const {login, sessionExpired, accountDisabled} = useAppData();
  const insets = useSafeAreaInsets();
  const {gutter} = useLayout();
  const styles = useThemedStyles(makeStyles);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    const err = await login(email, password);
    setBusy(false);
    if (err) setError(err);
  };

  const message =
    error ||
    (sessionExpired ? 'Session expired. Sign in again.' : null) ||
    (accountDisabled ? 'This account is disabled. Ask admin.' : null);

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        contentContainerStyle={[
          styles.scroll,
          {paddingTop: insets.top, paddingBottom: insets.bottom + space.x4},
        ]}>
        <View style={styles.brand}>
          <BrandMark size={56} />
          <T v="h1">AR Range</T>
          <T v="caption" color="secondary" align="center">
            Every box counted. Every rack trusted.
          </T>
        </View>

        <View style={[styles.cardWrap, {paddingHorizontal: gutter}]}>
          <View style={styles.card}>
            <Card>
              <Stack gap="x4">
              <Field
                label="Email"
                value={email}
                onChange={t => {
                  setEmail(t);
                  setError('');
                }}
                autoCapitalize="none"
                autoCorrect={false}
                keyboard="email-address"
                textContentType="emailAddress"
              />
              <Stack gap="x2">
                <Field
                  label="Password"
                  value={password}
                  onChange={t => {
                    setPassword(t);
                    setError('');
                  }}
                  secureTextEntry={!showPassword}
                  textContentType="password"
                  autoCapitalize="none"
                  autoCorrect={false}
                  aside={
                    <TextButton
                      label={showPassword ? 'Hide' : 'Show'}
                      onPress={() => setShowPassword(v => !v)}
                    />
                  }
                />
              </Stack>
              {message ? <Banner tone="bad" text={message} /> : null}
              <PrimaryButton label="SIGN IN" onPress={submit} busy={busy} />
              </Stack>
            </Card>
          </View>
        </View>

        <View style={[styles.footer, {paddingHorizontal: gutter}]}>
          <T v="caption" color="secondary" align="center">
            Ask your manager for an account.
          </T>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  scroll: {flexGrow: 1},
  // Brand zone: 30% of the screen height, clamped for tablets.
  brand: {
    height: '30%',
    minHeight: 180,
    maxHeight: 320,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: space.x2,
  },
  cardWrap: {flex: 1},
  // >= 700 wide: the card is capped at 480 and centred.
  card: {maxWidth: 480, width: '100%' as const, alignSelf: 'center' as const},
  footer: {paddingTop: space.x5},
});