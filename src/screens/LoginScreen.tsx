import React, {useState} from 'react';
import {Text, View} from 'react-native';

import {useAppData} from '../store/AppStore';
import {font, useThemedStyles, type Colors} from '../theme';
import {BrandMark} from '../ui/BrandMark';
import {Field, PrimaryButton, Screen} from '../ui/primitives';

export const LoginScreen = () => {
  const {login, sessionExpired, accountDisabled} = useAppData();
  const styles = useThemedStyles(makeStyles);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    const err = await login(email, password);
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <Screen scroll>
      <View style={styles.pad}>
        <BrandMark size={56} style={styles.logo} />
        <Text style={styles.mark}>
          AR{'\n'}RANGE
        </Text>
        <View style={styles.rule} />
        <Field
          label="Email"
          value={email}
          onChangeText={t => {
            setEmail(t);
            setError('');
          }}
          autoCapitalize="none"
          keyboardType="email-address"
          autoCorrect={false}
        />
        <View style={{height: 18}} />
        <Field
          label="Password"
          value={password}
          onChangeText={t => {
            setPassword(t);
            setError('');
          }}
          secureTextEntry
        />
        {error ? (
          <View style={styles.err}>
            <Text style={styles.errText}>{error}</Text>
          </View>
        ) : null}
        {sessionExpired && !error ? (
          <View style={styles.err}>
            <Text style={styles.errText}>Session expired. Sign in again.</Text>
          </View>
        ) : null}
        {accountDisabled && !error ? (
          <View style={styles.err}>
            <Text style={styles.errText}>This account is disabled. Ask admin.</Text>
          </View>
        ) : null}
        <View style={{height: 26}} />
        <PrimaryButton
          label={busy ? 'SIGNING IN…' : 'SIGN IN'}
          onPress={submit}
          disabled={busy}
        />
        <Text style={styles.note}>
          No sign-up on the floor phone. Admin provisions every account.
        </Text>
      </View>
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  pad: {paddingHorizontal: 24, paddingTop: 40, paddingBottom: 24, flex: 1},
  logo: {marginBottom: 18, marginLeft: -4},
  mark: {
    fontFamily: font.extraBold,
    fontSize: 44,
    lineHeight: 42,
    letterSpacing: -1.32,
    color: color.ink,
  },
  rule: {
    height: 2,
    backgroundColor: color.divider,
    marginVertical: 20,
    marginBottom: 26,
  },
  note: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n600,
    marginTop: 18,
  },
  err: {
    marginTop: 16,
    borderLeftWidth: 4,
    borderLeftColor: color.accent,
    backgroundColor: color.accent100,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  errText: {fontFamily: font.regular, fontSize: 13, color: color.accent800},
});
