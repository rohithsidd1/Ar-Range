import React from 'react';
import {Image, Pressable, View} from 'react-native';

import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {radius, space} from '../../theme/tokens';
import {Icon} from '../../ui/Icon';
import {SkuPhoto} from '../../ui/SkuPhoto';
import {T} from '../../ui/T';
import {pressedStyle} from '../../platform';
import type {Sku} from '../../store/types';
import {useStrings} from '../../i18n/useStrings';

/**
 * THE PHOTO BLOCK OF `15 — New item`.
 *
 * The frame draws a 64 dashed square with a camera glyph, then `Photo` over
 * `Optional` beside it. It is not the `PhotoFrame` primitive — that one is
 * solid-bordered with a package glyph and a badge, which is what a card in a
 * list wants. This is the empty state of a picker, so it is dashed, and it
 * carries its own words because an icon with no label is not allowed.
 *
 * In edit mode there is a photo already, so the block shows it and the badge
 * is the same one `SkuPhoto` draws everywhere else.
 */
export const SkuPhotoBlock = ({
  sku,
  uri,
  onPick,
}: {
  /** The item being edited, if any. */
  sku?: Sku;
  /** The image just picked, before it has been uploaded. */
  uri?: string | null;
  onPick: () => void;
}) => {
  const t = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);

  if (sku) {
    return (
      <View style={styles.row}>
        {/* `SkuPhoto` owns its own press: it is already the editable photo
            everywhere else, and a second target on it would swallow the
            badge's tap. */}
        <SkuPhoto sku={sku} size={64} editable />
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <Pressable
        onPress={onPick}
        accessibilityRole="button"
         accessibilityLabel={t('invPhoto')}
        android_ripple={{color: color.divider, borderless: false}}
        style={state => [styles.box, pressedStyle('card')(state)]}>
        {uri ? (
          <Image source={{uri}} style={styles.image} />
        ) : (
          <Icon name="camera" size={24} color={color.n600} />
        )}
      </Pressable>
      <View style={styles.text}>
         <T v="h3" numberOfLines={2}>
           {t('invPhoto')}
        </T>
         <T v="caption" color="secondary" numberOfLines={2}>
           {t('invOptional')}
        </T>
      </View>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  /** The frame left, the two words right, 12 apart and vertically centred. */
  row: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  /** The empty pick is a 64 dashed square with a 12 radius. */
  box: {
    width: 64,
    height: 64,
    borderRadius: radius.photoPicker,
    borderWidth: 1,
    borderStyle: 'dashed' as const,
    borderColor: color.n600,
    backgroundColor: color.paper,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  image: {width: 64, height: 64, borderRadius: radius.photoPicker},
  text: {flex: 1, minWidth: 0, gap: 2},
});
