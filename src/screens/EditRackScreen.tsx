import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {EmptyWarn, Field, PrimaryButton, Screen} from '../ui/primitives';

type Props = NativeStackScreenProps<RootStackParamList, 'EditRack'>;

export const EditRackScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const rack = app.racks.find(r => r.code === route.params.code);
  const [zone, setZone] = useState(rack?.zone || '');
  const [note, setNote] = useState(rack?.note || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!rack) return null;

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

  return (
    <Screen
      title="Edit rack"
      sub={rack.code}
      onBack={() => navigation.goBack()}>
      <View style={styles.pad}>
        <Field label="Code" value={rack.code} editable={false} />
        <View style={{height: 18}} />
        <Field
          label="Zone"
          value={zone}
          onChangeText={t => {
            setZone(t);
            setError('');
          }}
          placeholder="Zone B"
        />
        <View style={{height: 18}} />
        <Field
          label="Note"
          value={note}
          onChangeText={t => {
            setNote(t);
            setError('');
          }}
          placeholder="Fast movers"
        />
        {error ? <EmptyWarn text={error} /> : null}
        <View style={{height: 26}} />
        <PrimaryButton
          label={busy ? 'SAVING…' : 'SAVE RACK'}
          onPress={save}
          disabled={busy}
        />
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  pad: {paddingHorizontal: 18, paddingTop: 20},
});
