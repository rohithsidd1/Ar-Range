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
import {useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  Banner,
  BottomBar,
  BottomSheet,
  BottomSheetAction,
  Card,
  EmptyState,
  Field,
  PrimaryButton,
  SecondaryButton,
  Stack,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';

type Props = NativeStackScreenProps<RootStackParamList, 'EditRack'>;

/** Inventory — EditRack. Flow screen: CTA in the BottomBar, archive in a sheet. */
export const EditRackScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const rack = app.racks.find(r => r.code === route.params.code);
  const [zone, setZone] = useState(rack?.zone || '');
  const [note, setNote] = useState(rack?.note || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [archiveSheet, setArchiveSheet] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState(false);

  if (!rack) {
    return (
      <View style={styles.root}>
        <AppHeader title="Rack" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-triangle"
          title="That rack is gone"
          body="It may have been archived."
        />
      </View>
    );
  }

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
    if (archiveBusy) return;
    setArchiveBusy(true);
    const err = await app.archiveRack(rack.code);
    setArchiveBusy(false);
    if (err) {
      app.say(err);
      return;
    }
    navigation.goBack();
  };

  return (
    <View style={styles.root}>
      <AppHeader title="Edit rack" sub={rack.code} onBack={() => navigation.goBack()} />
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
            <Field label="Code" value={rack.code} onChange={() => {}} disabled />
            <Field
              label="Zone"
              value={zone}
              onChange={t => {
                setZone(t);
                setError('');
              }}
              placeholder="Zone B"
              autoCapitalize="words"
            />
            <Field
              label="Note"
              value={note}
              onChange={t => {
                setNote(t);
                setError('');
              }}
              placeholder="Fast movers"
            />
          </Stack>
          {error ? <Banner tone="bad" text={error} /> : null}
          {app.can('archive_rack') ? (
            <Card>
              <Stack gap="x2">
                <T v="label" color="secondary">
                  Danger
                </T>
                <SecondaryButton
                  label="ARCHIVE"
                  icon="archive"
                  onPress={() => setArchiveSheet(true)}
                />
              </Stack>
            </Card>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
      <BottomBar>
        <PrimaryButton label="SAVE RACK" onPress={save} busy={busy} />
      </BottomBar>
      {archiveSheet ? (
        <BottomSheet
          title={`Archive ${rack.code}?`}
          onClose={() => setArchiveSheet(false)}>
          <T v="body" color="secondary">
            Only empty racks can be archived. Stock history stays.
          </T>
          <BottomSheetAction
            label="ARCHIVE"
            kind="accent"
            onPress={() => void archive()}
          />
          <BottomSheetAction
            label="Keep rack"
            onPress={() => setArchiveSheet(false)}
          />
        </BottomSheet>
      ) : null}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1},
});