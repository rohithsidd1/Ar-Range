import React, {useState} from 'react';
import {ActivityIndicator, Image, Pressable, View} from 'react-native';

import {useSkuPhoto} from '../media/useSkuPhoto';
import {publicUrl} from '../media/storage';
import {useAppData} from '../store/AppStore';
import type {Sku} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {Icon} from './Icon';
import {T} from './T';
import {useStrings} from '../i18n/useStrings';

export const SkuPhoto: React.FC<{
  sku: Sku;
  size: number;
  editable?: boolean;
}> = ({sku, size, editable}) => {
  const app = useAppData();
  const tr = useStrings();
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
    app.say(tr('photoSaved'));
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
      <T v={size >= 64 ? 'h1' : 'h3'} color="secondary">
        {(sku.name[0] || '?').toUpperCase()}
      </T>
    </View>
  );

  if (!editable) {
    return <View style={{width: size, height: size}}>{body}</View>;
  }

  return (
    <Pressable
      onPress={busy ? undefined : () => void run()}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={uri ? tr('changePhoto') : tr('addPhoto')}
      style={{width: size, height: size}}>
      {body}
      {busy ? (
        <View style={styles.veil}>
          <ActivityIndicator color={color.white} />
        </View>
      ) : null}
      {!uri && !busy ? (
        <View style={styles.plus}>
          <Icon name="plus" size={20} color={color.onInk} />
        </View>
      ) : null}
    </Pressable>
  );
};

const makeStyles = (color: Colors) => ({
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
    width: 48,
    height: 48,
    backgroundColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});
