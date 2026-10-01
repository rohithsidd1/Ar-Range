import React, {useState} from 'react';
import {ActivityIndicator, Image, Pressable, Text, View} from 'react-native';

import {useSkuPhoto} from '../media/useSkuPhoto';
import {publicUrl} from '../media/storage';
import {useAppData} from '../store/AppStore';
import type {Sku} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';

export const SkuPhoto: React.FC<{
  sku: Sku;
  size: number;
  editable?: boolean;
}> = ({sku, size, editable}) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const photo = useSkuPhoto();
  const [busy, setBusy] = useState(false);
  const uri = sku.imagePath ? publicUrl(sku.imagePath) : null;

  const run = async () => {
    if (!editable || busy) return;
    const local = await photo.pick();
    if (!local) return;
    setBusy(true);
    const up = await photo.upload(sku.id, local);
    if (!up.ok) {
      setBusy(false);
      app.say(up.error);
      return;
    }
    const err = await app.setSkuPhoto({sku: sku.id, path: up.path});
    setBusy(false);
    if (err) {
      app.say(err);
      return;
    }
    app.say('Photo saved.');
  };

  const body = uri ? (
    <Image
      source={{uri}}
      style={{width: size, height: size, backgroundColor: color.n200}}
    />
  ) : (
    <View
      style={{
        width: size,
        height: size,
        backgroundColor: color.n200,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={[styles.letter, {fontSize: size >= 64 ? 28 : 18}]}>
        {(sku.name[0] || '?').toUpperCase()}
      </Text>
    </View>
  );

  if (!editable) {
    return <View style={{width: size, height: size}}>{body}</View>;
  }

  return (
    <Pressable
      onPress={busy ? undefined : () => void run()}
      disabled={busy}
      accessibilityLabel={uri ? 'Change item photo' : 'Add item photo'}
      style={{width: size, height: size}}>
      {body}
      {busy ? (
        <View style={styles.veil}>
          <ActivityIndicator color={color.white} />
        </View>
      ) : null}
      {!uri && !busy ? (
        <View style={styles.plus}>
          <Text style={styles.plusTxt}>+</Text>
        </View>
      ) : null}
    </Pressable>
  );
};

const makeStyles = (color: Colors) => ({
  letter: {
    fontFamily: font.extraBold,
    color: color.n700,
  },
  veil: {
    position: 'absolute' as const,
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(20,18,18,0.45)',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  plus: {
    position: 'absolute' as const,
    right: 2,
    bottom: 2,
    width: 22,
    height: 22,
    backgroundColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  plusTxt: {
    fontFamily: font.extraBold,
    fontSize: 15,
    lineHeight: 18,
    color: color.onInk,
  },
});
