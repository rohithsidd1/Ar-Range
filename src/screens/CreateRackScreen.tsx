import {useGo} from '../navigation/go';
import React, {useState} from 'react';
import {
  ScrollView,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  Banner,
  BottomBar,
  Field,
  PrimaryButton,
  Stack,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {KeyboardShell, scrollDefaults} from '../platform';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateRack'>;

/** Inventory — CreateRack. Flow screen: the CTA lives in the BottomBar. */
export const CreateRackScreen = ({navigation}: Props) => {
  const go = useGo();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const [code, setCode] = useState('');
  const [zone, setZone] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    const err = await app.addRack(code, zone, note);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    go('RackQr', {code: code.trim().toUpperCase()});
  };

  return (
    <View style={styles.root}>
      <AppHeader title="New rack" sub="Code is unique" onBack={() => navigation.goBack()} />
      <KeyboardShell style={styles.body}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          {...scrollDefaults}
          contentContainerStyle={{
            paddingHorizontal: gutter,
            paddingBottom: space.x6,
          }}>
          <Stack gap="x4">
            <Field
              label="Code"
              value={code}
              onChange={t => {
                setCode(t.toUpperCase());
                setError('');
              }}
              placeholder="B-14"
              autoCapitalize="characters"
              autoCorrect={false}
              helper="Printed on the label. Keep it short."
            />
            <Field
              label="Zone"
              value={zone}
              onChange={setZone}
              placeholder="Zone B"
              autoCapitalize="words"
            />
            <Field
              label="Note"
              value={note}
              onChange={setNote}
              placeholder="Fast movers"
            />
          </Stack>
          {error ? <Banner tone="bad" text={error} /> : null}
        </ScrollView>
      </KeyboardShell>
      <BottomBar>
        <PrimaryButton label="SAVE RACK" onPress={save} busy={busy} />
      </BottomBar>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1},
});