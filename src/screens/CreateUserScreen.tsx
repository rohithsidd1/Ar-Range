import React, {useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {ROLE_LABEL, type RoleTemplate} from '../store/types';
import {useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  Banner,
  BottomBar,
  Card,
  ChipRow,
  Field,
  PrimaryButton,
  SectionHeader,
  Stack,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateUser'>;

const TEMPS: RoleTemplate[] = [
  'Admin',
  'Manager',
  'FloorManager',
  'Picker',
  'Custom',
];

/**
 * Staff shell — CreateUser. A flow screen, so the single primary CTA
 * lives in the BottomBar (not the header).
 */
export const CreateUserScreen = ({navigation}: Props) => {
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [template, setTemplate] = useState<RoleTemplate>('Picker');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    const err = await app.addUser(name, email, password, template);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    app.say('User created.');
    navigation.goBack();
  };

  return (
    <View style={styles.root}>
      <AppHeader title="New user" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          contentContainerStyle={{
            paddingHorizontal: gutter,
            paddingBottom: space.x6,
          }}>
          <Stack gap="x4">
            <Field
              label="Name"
              value={name}
              onChange={t => {
                setName(t);
                setError('');
              }}
              autoCapitalize="words"
            />
            <Field
              label="Email"
              value={email}
              onChange={t => {
                setEmail(t);
                setError('');
              }}
              keyboard="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Field
              label="Temporary password"
              value={password}
              onChange={t => {
                setPassword(t);
                setError('');
              }}
              secureTextEntry
              autoCapitalize="none"
              helper="≥ 6 characters"
            />
          </Stack>
          <SectionHeader title="Role" />
          <Card>
            <ChipRow
              items={TEMPS.map(t => ({label: ROLE_LABEL[t], value: t as string}))}
              selected={template}
              onSelect={v => setTemplate(v as RoleTemplate)}
            />
          </Card>
          {error ? <Banner tone="bad" text={error} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
      <BottomBar>
        <PrimaryButton label="CREATE USER" onPress={save} busy={busy} />
      </BottomBar>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1},
});