import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {ROLE_LABEL, type RoleTemplate} from '../store/types';
import {Chip, EmptyWarn, Field, PrimaryButton, Screen} from '../ui/primitives';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateUser'>;

const TEMPS: RoleTemplate[] = ['Admin', 'Manager', 'FloorManager', 'Picker', 'Custom'];

export const CreateUserScreen = ({navigation}: Props) => {
  const app = useAppData();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    app.say('User created.');
    navigation.goBack();
  };

  return (
    <Screen title="Create user" sub="Temp password you set" onBack={() => navigation.goBack()}>
      <View style={styles.pad}>
        <Field
          label="Name"
          value={name}
          onChangeText={t => {
            setName(t);
            setError('');
          }}
        />
        <View style={{height: 18}} />
        <Field
          label="Email"
          value={email}
          onChangeText={t => {
            setEmail(t);
            setError('');
          }}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <View style={{height: 18}} />
        <Field
          label="Temp password"
          value={password}
          onChangeText={t => {
            setPassword(t);
            setError('');
          }}
          secureTextEntry
        />
        <View style={{height: 18}} />
        <View style={styles.chips}>
          {TEMPS.map(t => (
            <Chip
              key={t}
              label={ROLE_LABEL[t]}
              on={template === t}
              onPress={() => setTemplate(t)}
            />
          ))}
        </View>
        {error ? <EmptyWarn text={error} /> : null}
        <View style={{height: 26}} />
        <PrimaryButton
          label={busy ? 'CREATING…' : 'CREATE USER'}
          onPress={save}
          disabled={busy}
        />
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  pad: {paddingHorizontal: 18, paddingTop: 20},
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4},
});
