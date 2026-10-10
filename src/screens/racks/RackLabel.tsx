import React from 'react';
import {StyleSheet, View} from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import {radius, slots} from '../../theme/tokens';
import {T} from '../../ui/T';

/**
 * THE PRINTED LABEL — `11 — Label`'s preview card.
 *
 * This is paper, not chrome, so it carries its own geometry and its own type:
 * a 320 x 213 box, 22 of padding, the 128 QR beside the code at 41 pt. The
 * colours are the print palette rather than the theme, because a printed
 * label must look the same in both colour schemes — the same rule
 * `media/labels.ts` follows when it writes the PDF.
 */
export const PRINT = {
  paper: '#ffffff',
  ink: '#111111',
  grey: '#4A4A4A',
} as const;

const makeStyles = () =>
  StyleSheet.create({
    label: {
      width: slots.labelW,
      height: slots.labelH,
      padding: slots.labelPad,
      gap: slots.labelGap,
      borderRadius: radius.photoPicker,
      borderWidth: 1,
      flexDirection: 'row',
      alignItems: 'center',
    },
    type: {flex: 1, minWidth: 0, gap: slots.labelTilePad},
    tile: {
      width: slots.labelTileW,
      height: slots.labelTileH,
      padding: slots.labelTilePad,
      gap: slots.labelTileGap,
      borderRadius: radius.photoPicker,
      borderWidth: 1,
      flexDirection: 'row',
      alignItems: 'center',
    },
    tileType: {flex: 1, minWidth: 0, gap: 2},
    paper: {backgroundColor: PRINT.paper},
    hairline: {borderColor: PRINT.grey},
    ink: {color: PRINT.ink},
    grey: {color: PRINT.grey},
  });

export const RackLabel = ({
  code,
  zone,
  godown,
  token,
}: {
  code: string;
  zone: string;
  godown: string;
  token: string;
}) => {
  const s = makeStyles();
  return (
    <View style={[s.label, s.paper, s.hairline]}>
      <QRCode value={`INW-RACK:${token}`} size={slots.labelQr} ecl="M" />
      <View style={s.type}>
        {/* `labelCode`, the 41 pt PRINTED size — not the UI `code` role, which
            is the 13 pt of the rack capsule. */}
        <T v="labelCode" style={s.ink} numberOfLines={1}>
          {code}
        </T>
        <T v="zone" style={s.ink} numberOfLines={1}>
          {zone}
        </T>
        <T v="meta" style={s.grey} numberOfLines={1}>
          {godown}
        </T>
      </View>
    </View>
  );
};

/**
 * The same label at page-tile size — `12 — All labels`. Identical content and
 * identical proportions, at the 137 x 91 the A4 grid gives each label.
 */
export const RackLabelTile = ({
  code,
  zone,
  godown,
  token,
}: {
  code: string;
  zone: string;
  godown: string;
  token: string;
}) => {
  const s = makeStyles();
  return (
    <View style={[s.tile, s.paper, s.hairline]}>
      <QRCode value={`INW-RACK:${token}`} size={slots.labelTileQr} ecl="M" />
      <View style={s.tileType}>
        <T v="tileCode" style={s.ink} numberOfLines={1}>
          {code}
        </T>
        <T v="tileZone" style={s.ink} numberOfLines={1}>
          {zone}
        </T>
        <T v="tileMeta" style={s.grey} numberOfLines={1}>
          {godown}
        </T>
      </View>
    </View>
  );
};