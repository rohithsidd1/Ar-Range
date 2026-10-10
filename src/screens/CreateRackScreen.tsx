import React, {useMemo, useState} from 'react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import {useGo} from '../navigation/go';
import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {space} from '../theme/tokens';
import {
  AppHeader,
  BottomBar,
  PrimaryButton,
  Screen,
  Stack,
} from '../ui/primitives';
import {NoteField, RackCodeField, ZoneField, zonesOf} from './racks/RackForm';
import {useStrings} from '../i18n/useStrings';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateRack'>;

/**
 * NEW RACK — `10 — New rack` (`design/renders/step9/10-new-rack.png`).
 *
 * A child form: the caps kicker and a close, the three fields, and the CTA
 * in the bottom bar. Saving hands over to the rack's label, because a rack
 * without a printed label is not yet a rack anyone can find.
 */
export const CreateRackScreen = ({navigation}: Props) => {
  const t = useStrings();
  const go = useGo();
  const app = useAppData();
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
      ? t('racksCodeTakenFmt', {code: trimmed})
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

  /**
   * The action bar, FIXED, in `Screen`'s `footer` slot.
   *
   * It was a child of `Screen`, so it was inside the body's scroll: it sat under
   * the note field with its hairline cutting across that field's bottom border,
   * and the form carried a 24 pad underneath purely to clear it. On a form, the
   * button that commits the form is the one control that must not move — the code
   * field can show a refusal under itself, and the button has to stay reachable
   * through that.
   *
   * `BottomBar` carries its own hairline and bottom clearance, so the body needs
   * neither the bar's clearance nor the form's own 24: `bodyBottom` goes to
   * `space.x0` and the `form` style goes with it, exactly as on the stock screens.
   */
  const actionBar = (
    <BottomBar>
      <PrimaryButton
        label={t('racksCreateRack')}
        onPress={() => void save()}
        busy={busy}
        disabled={!trimmed || !!codeError}
      />
    </BottomBar>
  );

  // Round 12: the shell is `Screen`; `keyboard` because this form is all
  // `Field`s, and the 16 under the header hairline is the primitive's.
  return (
    <Screen
      keyboard
      bodyBottom={space.x0}
      footer={actionBar}
      header={
        <AppHeader
          variant="child"
          title={t('racksNewRackTitle')}
          onBack={() => navigation.goBack()}
        />
      }>
        <Stack gap="x4">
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
    </Screen>
  );
};
