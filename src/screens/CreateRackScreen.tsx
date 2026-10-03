import React, {useMemo, useState} from 'react';
import {View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import {useGo} from '../navigation/go';
import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {AppHeader, BottomBar, PrimaryButton, Stack} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {KeyboardShell} from '../platform';
import {NoteField, RackCodeField, ZoneField, zonesOf} from './racks/RackForm';
import {racksStrings as s} from './racks/strings';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateRack'>;

/**
 * NEW RACK — `10 — New rack` (`design/renders/step9/10-new-rack.png`).
 *
 * A child form: the caps kicker and a close, the three fields, and the CTA
 * in the bottom bar. Saving hands over to the rack's label, because a rack
 * without a printed label is not yet a rack anyone can find.
 */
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

  const zones = useMemo(() => zonesOf(app.racks), [app.racks]);

  // `10 — Code taken` reddens the code field itself: a 2 px red ring and the
  // message under it with a glyph. The duplicate is found locally so the
  // field reacts as the code is typed; a refusal from the store replaces the
  // wording with its own.
  const trimmed = code.trim();
  const codeError =
    error || (trimmed && app.racks.some(r => r.code === trimmed)
      ? s.codeTaken(trimmed)
      : undefined);

  const save = async () => {
    if (busy || !trimmed) return;
    setBusy(true);
    const err = await app.addRack(code, zone, note);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    go('RackQr', {code: trimmed.toUpperCase()});
  };

  return (
    <View style={styles.root}>
      <AppHeader
        variant="child"
        title={s.newRackTitle}
        onBack={() => navigation.goBack()}
      />
      <KeyboardShell style={styles.body}>
        <Stack gap="x4" style={[styles.form, {paddingHorizontal: gutter}]}>
          <RackCodeField
            value={code}
            onChange={t => {
              setCode(t);
              setError('');
            }}
            error={codeError}
          />
          <ZoneField value={zone} onChange={setZone} zones={zones} />
          <NoteField value={note} onChange={setNote} />
        </Stack>
      </KeyboardShell>
      <BottomBar>
        <PrimaryButton
          label={s.createRack}
          onPress={() => void save()}
          busy={busy}
          disabled={!trimmed || !!codeError}
        />
      </BottomBar>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1},
  form: {paddingTop: space.x2, paddingBottom: space.x6},
});
