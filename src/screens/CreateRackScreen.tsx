import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {EmptyWarn, Field, PrimaryButton, Screen} from '../ui/primitives';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateRack'>;

export const CreateRackScreen = ({navigation}: Props) => {
  const app = useAppData();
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
    navigation.navigate('RackQr', {code: code.trim().toUpperCase()});
  };

  return (
    <Screen title="Create rack" sub="Code is unique" onBack={() => navigation.goBack()}>
      <View style={styles.pad}>
        <Field
          label="Code"
          value={code}
          onChangeText={t => {
            setCode(t);
            setError('');
          }}
          autoCapitalize="characters"
          placeholder="B-14"
        />
        <View style={{height: 18}} />
        <Field
          label="Zone"
          value={zone}
          onChangeText={setZone}
          placeholder="Zone B"
        />
        <View style={{height: 18}} />
        <Field
          label="Note"
          value={note}
          onChangeText={setNote}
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
