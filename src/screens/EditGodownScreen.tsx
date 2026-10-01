import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {EmptyWarn, Field, PrimaryButton, Screen} from '../ui/primitives';

type Props = NativeStackScreenProps<RootStackParamList, 'EditGodown'>;

export const EditGodownScreen = ({navigation}: Props) => {
  const app = useAppData();
  const [name, setName] = useState(app.godownName);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    const err = await app.setGodownName(name);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    navigation.goBack();
  };

  return (
    <Screen title="Godown" sub="This godown" onBack={() => navigation.goBack()}>
      <View style={styles.pad}>
        <Field
          label="Name"
          value={name}
          onChangeText={t => {
            setName(t);
            setError('');
          }}
        />
        {error ? <EmptyWarn text={error} /> : null}
        <View style={{height: 26}} />
        <PrimaryButton
          label={busy ? 'SAVING…' : 'SAVE'}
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
