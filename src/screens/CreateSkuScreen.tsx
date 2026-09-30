import React, {useEffect, useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useApp} from '../store/AppStore';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {EmptyWarn, Field, PrimaryButton, ScanMark, Screen} from '../ui/primitives';
import {vibrateLight} from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateSku'>;

export const CreateSkuScreen = ({navigation, route}: Props) => {
  const app = useApp();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const applyScan = !!route.params?.applyScan;
  const editCode = route.params?.editCode;
  const existing = editCode ? app.skuByCode(editCode) : undefined;
  const [barcode, setBarcode] = useState(
    existing?.barcode || route.params?.barcode || '',
  );
  const [name, setName] = useState(existing?.name || '');
  const [code, setCode] = useState(existing?.code || '');
  const [pack, setPack] = useState(existing ? String(existing.pack) : '1');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const next = route.params?.barcode;
    if (existing || !next) return;
    setBarcode(next);
    setError('');
  }, [existing, route.params?.barcode]);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    const err = existing
      ? await app.updateSku({
          id: existing.id,
          name,
          pack: parseInt(pack, 10) || 0,
        })
      : await app.addSku({
          barcode,
          name,
          code,
          pack: parseInt(pack, 10) || 0,
          applyScan,
        });
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    navigation.goBack();
  };

  return (
    <Screen
      title={existing ? 'Edit item' : 'Create item'}
      sub="Catalog"
      onBack={() => navigation.goBack()}>
      <View style={styles.pad}>
        <Field
          label="Barcode"
          value={barcode}
          onChangeText={t => {
            setBarcode(t);
            setError('');
          }}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!existing}
          aside={
            existing ? undefined : (
              <Pressable
                onPress={() => {
                  vibrateLight();
                  navigation.navigate('FindScan', {fill: 'CreateSku'});
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Scan barcode"
                style={({pressed}) => [
                  styles.scanBtn,
                  pressed && {backgroundColor: color.n200},
                ]}>
                <ScanMark size={18} />
              </Pressable>
            )
          }
        />
        <View style={{height: 18}} />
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
          label="SKU code — optional"
          value={code}
          onChangeText={t => {
            setCode(t);
            setError('');
          }}
          autoCapitalize="characters"
          editable={!existing}
        />
        <Text style={styles.hint}>
          {existing
            ? 'Barcode and SKU code stay. Name and pack write to the catalog.'
            : 'Your own short name, like ARIEL-1KG. Leave blank to use the barcode.'}
        </Text>
        <View style={{height: 18}} />
        <Field
          label="Units in each box"
          value={pack}
          onChangeText={t => {
            setPack(t.replace(/[^0-9]/g, ''));
            setError('');
          }}
          keyboardType="number-pad"
        />
        {error ? <EmptyWarn text={error} /> : null}
        <View style={{height: 26}} />
        <PrimaryButton
          label={busy ? 'SAVING…' : existing ? 'SAVE ITEM' : 'SAVE ITEM'}
          onPress={save}
          disabled={busy}
        />
      </View>
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  pad: {paddingHorizontal: 18, paddingTop: 20},
  hint: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    marginTop: 8,
  },
  scanBtn: {
    width: 52,
    height: 52,
    borderWidth: 1,
    borderColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: color.ground,
  },
});
