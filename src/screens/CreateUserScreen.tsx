import React, {useState} from 'react';
import {Pressable, ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {ROLE_LABEL, type RoleTemplate} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {Icon} from '../ui/Icon';
import {
  AppHeader,
  Banner,
  BottomBar,
  ChipRow,
  Field,
  PrimaryButton,
  SectionHeader,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {KeyboardShell, pressedStyle, scrollDefaults, tapLight} from '../platform';
import {invStrings as s} from './inventory/strings';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateUser'>;

/**
 * The three roles `27 — New user` offers. Admin is deliberately absent: the
 * frame's chips read Picker, Floor, Manager, and a godown's first admin is
 * made from `26 — User detail` by an existing one.
 */
const TEMPS: RoleTemplate[] = ['Picker', 'FloorManager', 'Manager'];

/**
 * NEW USER — the flow screen behind `25 — Users`' `Add user` pill.
 *
 * Matched to `27 — New user` in
 * `design/pages/06-staff-inventory.html` (render:
 * `design/renders/step9/27-new-user.png`): the child header `NEW USER`, the
 * three fields on the body's 16-gapped column, the role chips under their own
 * title, and `Create user` in the BottomBar.
 *
 * The password field's trailing disc regenerates a readable temporary
 * password — a floor manager has to say it down a phone, so a random token is
 * not a usable hand-off. The words come from a fixed list, which is the same
 * list the picker copy already uses for spoken quantities.
 */
export const CreateUserScreen = ({navigation}: Props) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(() => tempPassword());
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
    app.say(s.userCreated);
    navigation.goBack();
  };

  const regenerate = () => {
    tapLight();
    setPassword(tempPassword());
  };

  return (
    <View style={styles.root}>
      <AppHeader
        variant="child"
        title={s.newUser}
        onBack={() => navigation.goBack()}
        closeIcon="x"
      />
      <KeyboardShell style={styles.body}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          {...scrollDefaults}
          contentContainerStyle={[
            styles.body,
            {paddingHorizontal: gutter, paddingBottom: space.x6},
          ]}>
          <Field
            label={s.name}
            value={name}
            onChange={t => {
              setName(t);
              setError('');
            }}
            autoCapitalize="words"
          />
          <Field
            label={s.email}
            value={email}
            onChange={t => {
              setEmail(t);
              setError('');
            }}
            keyboard="email-address"
            returnKey="email"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Field
            label={s.tempPassword}
            value={password}
            returnKey="password"
            onSubmitEditing={() => {
              void save();
            }}
            onChange={t => {
              setPassword(t);
              setError('');
            }}
            autoCapitalize="none"
            autoCorrect={false}
            trailing={
              <Pressable
                onPress={regenerate}
                accessibilityRole="button"
                accessibilityLabel={s.tempPassword}
                style={state => [styles.glyph, pressedStyle('pill')(state)]}>
                <Icon name="refresh-cw" size={20} color={color.ink} />
              </Pressable>
            }
          />
          <View style={styles.group}>
            <SectionHeader row title={s.role} />
            <ChipRow
              equal
              items={TEMPS.map(t => ({label: ROLE_LABEL[t], value: t as string}))}
              selected={template}
              onSelect={v => setTemplate(v as RoleTemplate)}
            />
          </View>
          {error ? <Banner tone="bad" text={error} /> : null}
        </ScrollView>
      </KeyboardShell>
      <BottomBar>
        <PrimaryButton label={s.createUser} onPress={save} busy={busy} />
      </BottomBar>
    </View>
  );
};

/** Two words and two digits, as `27 — New user` shows: `ragi-tiger-41`. */
const tempPassword = () => {
  const n = 10 + Math.floor(Math.random() * 90);
  return `${WORDS[Math.floor(Math.random() * WORDS.length)]}-${
    WORDS[Math.floor(Math.random() * WORDS.length)]
  }-${n}`;
};

const WORDS = ['ragi', 'tiger', 'rice', 'dal', 'sun', 'moon', 'star', 'leaf'];

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /** The three fields and the role block on one 16-gapped column. */
  body: {flex: 1, gap: space.x4},
  group: {gap: space.x1},
  /** The regenerate disc: a 48 square flush at the field's right edge. */
  glyph: {
    width: 48,
    height: 48,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});