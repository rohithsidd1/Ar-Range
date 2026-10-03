import React, {useMemo, useState} from 'react';
import {View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  Banner,
  BottomBar,
  BottomSheet,
  EmptyState,
  PrimaryButton,
  SectionHeader,
  Stack,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {KeyboardShell} from '../platform';
import {NoteField, RackCodeField, ZoneField, zonesOf} from './racks/RackForm';
import {racksStrings as s} from './racks/strings';

type Props = NativeStackScreenProps<RootStackParamList, 'EditRack'>;

/**
 * EDIT RACK — `10 — Edit, archive blocked`
 * (`design/renders/step9/10-edit-archive-blocked.png`).
 *
 * A child form like the create screen, except the code is fixed: a rack's
 * code is printed on its label and every movement points at it, so that field
 * reads greyed rather than editable and the title is the code itself rather
 * than a verb.
 *
 * Archive sits under its own heading and refuses itself out loud — only an
 * empty rack can go, so a rack holding units opens a sheet that says how many
 * and keeps its Archive button disabled. The store would refuse the write
 * anyway; the frame refuses it before the tap.
 */
export const EditRackScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const rack = app.racks.find(r => r.code === route.params.code);
  const [zone, setZone] = useState(rack?.zone || '');
  const [note, setNote] = useState(rack?.note || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState(false);

  const zones = useMemo(() => zonesOf(app.racks), [app.racks]);

  if (!rack) {
    return (
      <View style={styles.root}>
        <AppHeader title="Rack" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-triangle"
          title={s.rackGoneTitle}
          body={s.rackGoneBody}
        />
      </View>
    );
  }

  const units = app.rackUnits(rack.code);
  const empty = units <= 0;

  const save = async () => {
    if (busy) return;
    setBusy(true);
    const err = await app.updateRack(rack.code, zone, note);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    navigation.goBack();
  };

  const archive = async () => {
    if (archiveBusy || !empty) return;
    setArchiveBusy(true);
    const err = await app.archiveRack(rack.code);
    setArchiveBusy(false);
    setArchiveOpen(false);
    if (err) {
      app.say(err);
      return;
    }
    app.say(s.archived(rack.code));
    navigation.goBack();
  };

  return (
    <View style={styles.root}>
      <AppHeader variant="child" title={rack.code} onBack={() => navigation.goBack()} />
      <KeyboardShell style={styles.body}>
        <Stack gap="x4" style={[styles.form, {paddingHorizontal: gutter}]}>
          <RackCodeField value={rack.code} onChange={() => {}} editable={false} />
          <ZoneField
            value={zone}
            onChange={t => {
              setZone(t);
              setError('');
            }}
            zones={zones}
          />
          <NoteField
            value={note}
            onChange={t => {
              setNote(t);
              setError('');
            }}
          />
          {error ? <Banner tone="bad" text={error} /> : null}
          {app.can('archive_rack') ? (
            <View style={styles.archive}>
              <SectionHeader row top={space.x2} title={s.archiveSection} />
              <PrimaryButton
                label={s.archiveRack}
                icon="archive"
                variant="destructive"
                onPress={() => setArchiveOpen(true)}
              />
            </View>
          ) : null}
        </Stack>
      </KeyboardShell>
      <BottomBar>
        <PrimaryButton label={s.save} onPress={() => void save()} busy={busy} />
      </BottomBar>
      <BottomSheet
        visible={archiveOpen}
        title={s.archiveTitle(rack.code)}
        onClose={() => setArchiveOpen(false)}>
        <View style={styles.sheetStack}>
          {!empty ? (
            <Banner
              tone="warn"
              icon="lock"
              text={s.rackNotEmpty}
              sub={s.unitPill(units)}
            />
          ) : null}
          <View style={styles.twoUp}>
            <View style={styles.half}>
              <PrimaryButton
                label={s.keep}
                variant="outline"
                onPress={() => setArchiveOpen(false)}
              />
            </View>
            <View style={styles.half}>
              <PrimaryButton
                label={s.archiveSection}
                variant="outline"
                disabled={!empty}
                busy={archiveBusy}
                onPress={() => void archive()}
              />
            </View>
          </View>
        </View>
      </BottomSheet>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1},
  form: {paddingTop: space.x2, paddingBottom: space.x6},
  /** The heading sits on the form's own 16 gap plus the frame's 8. */
  archive: {gap: space.x4},
  sheetStack: {gap: space.x4},
  /** The frame's sheet buttons: two equal 56 pills, 12 apart. */
  twoUp: {flexDirection: 'row' as const, gap: space.x3},
  half: {flex: 1, minWidth: 0},
});
