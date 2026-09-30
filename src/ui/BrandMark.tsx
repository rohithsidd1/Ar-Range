import React from 'react';
import {Image, View, type ImageStyle, type StyleProp, type ViewStyle} from 'react-native';

import {useTheme} from '../theme';

const MARK_LIGHT = require('../../assets/brand/icon-mark.png');
const MARK_DARK = require('../../assets/brand/icon-mark-dark.png');

// Transparent canvas padding in icon-mark.png (1024²).
const INSET = {left: 0.094, top: 0.254, right: 0.093, bottom: 0.276};

type Props = {
  size?: number;
  /** Crop asset padding so the glyph fills `size` on the short axis. */
  tight?: boolean;
  style?: StyleProp<ViewStyle>;
};

export const BrandMark = ({size = 40, tight, style}: Props) => {
  const {scheme} = useTheme();
  const source = scheme === 'dark' ? MARK_DARK : MARK_LIGHT;
  const imgProps = {
    source,
    resizeMode: 'contain' as const,
    accessibilityIgnoresInvertColors: true,
    accessibilityLabel: 'AR Range',
  };
  if (!tight) {
    return (
      <Image
        {...imgProps}
        style={[{width: size, height: size}, style] as StyleProp<ImageStyle>}
      />
    );
  }
  const glyphH = 1 - INSET.top - INSET.bottom;
  const glyphW = 1 - INSET.left - INSET.right;
  const img = size / glyphH;
  return (
    <View
      style={[
        {
          width: size * (glyphW / glyphH),
          height: size,
          overflow: 'hidden',
        },
        style,
      ]}>
      <Image
        {...imgProps}
        style={{
          width: img,
          height: img,
          marginLeft: -img * INSET.left,
          marginTop: -img * INSET.top,
        }}
      />
    </View>
  );
};
