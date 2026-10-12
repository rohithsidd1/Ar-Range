import React, {useState} from 'react';
import {Pressable, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useStrings} from '../i18n/useStrings';
import {roleKey} from '../i18n/strings/users';
import {type RoleTemplate} from '../store/types';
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
  Screen,
  SectionHeader,
  Stack,
} from '../ui/primitives';
import {pressedStyle, tapLight} from '../platform';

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
  const tr = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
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
    app.say(tr('usersUserCreated'));
    navigation.goBack();
  };

  const regenerate = () => {
    tapLight();
    setPassword(tempPassword());
  };

  // Round 12: the shell is `Screen`; `keyboard` because this is all `Field`s,
  // and the 16 under the header hairline is the primitive's. The create bar
  // is FIXED in `Screen`'s `footer` slot (with its divider) — as a child it
  // scrolled with the form instead of staying put.
  const actionBar = (
    <BottomBar>
      <PrimaryButton label={tr('usersCreateUser')} onPress={save} busy={busy} />
    </BottomBar>
  );
  return (
    <Screen
      keyboard
      bodyBottom={space.x0}
      footer={actionBar}
      header={
        <AppHeader
          variant="child"
          title={tr('usersNew')}
          onBack={() => navigation.goBack()}
          closeIcon="x"
        />
      }>
      <Stack gap="x4">
        <Field
            label={tr('invName')}
            value={name}
            onChange={t => {
              setName(t);
              setError('');
            }}
            autoCapitalize="words"
          />
          <Field
            label={tr('usersEmail')}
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
            label={tr('usersTempPassword')}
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
                accessibilityLabel={tr('usersTempPassword')}
                style={state => [styles.glyph, pressedStyle('pill')(state)]}>
                <Icon name="refresh-cw" size={20} color={color.ink} />
              </Pressable>
            }
          />
          <View style={styles.group}>
            <SectionHeader row title={tr('usersRole')} />
            <ChipRow
              items={TEMPS.map(x => ({label: tr(roleKey(x)), value: x as string}))}
              selected={template}
              onSelect={v => setTemplate(v as RoleTemplate)}
            />
          </View>
          {error ? <Banner tone="bad" text={error} /> : null}
      </Stack>
    </Screen>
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