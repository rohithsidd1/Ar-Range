import React from 'react';
import {Platform, Pressable, ScrollView, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {useAppData} from '../../store/AppStore';
import type {Sku} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {SkuPhoto} from '../../ui/SkuPhoto';
import {T} from '../../ui/T';
import {
  BottomSheet,
  EmptyState,
  Pill,
  Stack,
  TextButton,
} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';

type App = ReturnType<typeof useAppData>;

/** Stock Out rack picker — BottomSheet of square rack Cards. */
export const RackPickerPanel = ({
  app,
  pickerSku,
  preRack,
  onOpenEditor,
  onClose,
}: {
  app: App;
  pickerSku: Sku;
  preRack: string;
  onOpenEditor: (sku: Sku, rackCode: string) => void;
  onClose: () => void;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const {gutter, columns} = useLayout();

  const cells = app
    .racksHolding(pickerSku.code)
    .map(r => {
      const cell = app.qty(r.code, pickerSku.code);
      return {
        rack: r,
        onHand: cell.onHand,
        avail: cell.available,
        res: cell.reserved,
        inc: cell.incoming,
      };
    })
    .sort((a, b) => b.avail - a.avail);
  const onHand = cells.reduce((n, c) => n + c.onHand, 0);
  const avail = cells.reduce((n, c) => n + c.avail, 0);
  const res = cells.reduce((n, c) => n + c.res, 0);

  const reservingSheets = [
    ...new Set(
      app.sheets
        .filter(
          s =>
            s.type === 'out' &&
            s.lines.some(
              l => l.skuCode === pickerSku.code && l.status === 'pending',
            ),
        )
        .map(s => s.number)
        .sort(),
    ),
  ];

  return (
    <BottomSheet title={pickerSku.name} onClose={onClose}>
      <ScrollView
        style={{maxHeight: 560}}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingBottom: Math.max(insets.bottom, space.x4),
        }}>
        <Stack gap="x4">
          <View style={styles.headRow}>
            <SkuPhoto sku={pickerSku} size={64} />
            <View style={styles.headText}>
              <T v="mono" color="secondary">
                {pickerSku.barcode}
              </T>
              <T v="caption" color="secondary" numeric>
                {`Available ${avail} · On hand ${onHand} · Reserved ${res}`}
              </T>
            </View>
          </View>

          {cells.length === 0 || avail === 0 ? (
            <EmptyState
              icon="package"
              title={cells.length === 0 ? 'Not on any rack' : 'All reserved'}
              body={
                reservingSheets.length > 0
                  ? `All ${onHand} units are already reserved on ${reservingSheets.join(', ')}.`
                  : `All ${onHand} units are already reserved on other outward sheets.`
              }
            />
          ) : (
            <View style={styles.grid}>
              {cells.map(c => (
                <View
                  key={c.rack.code}
                  style={[styles.cell, {flexBasis: `${100 / columns}%`}]}>
                  <RackSquare
                    code={c.rack.code}
                    avail={c.avail}
                    onHand={c.onHand}
                    res={c.res}
                    inc={c.inc}
                    fillColor={color.fill[app.rackFillColor(c.rack.fillLevel)]}
                    selected={c.rack.code === preRack}
                    onPress={() => onOpenEditor(pickerSku, c.rack.code)}
                  />
                </View>
              ))}
            </View>
          )}
          <TextButton label="Close" onPress={onClose} />
        </Stack>
      </ScrollView>
    </BottomSheet>
  );
};

const RackSquare = ({
  code,
  avail,
  onHand,
  res,
  inc,
  fillColor,
  selected,
  onPress,
}: {
  code: string;
  avail: number;
  onHand: number;
  res: number;
  inc: number;
  fillColor: string;
  selected: boolean;
  onPress: () => void;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const dead = avail === 0;
  return (
    <Pressable
      onPress={dead ? undefined : onPress}
      disabled={dead}
      accessibilityRole="button"
      accessibilityLabel={`Rack ${code}, ${avail} available`}
      accessibilityState={{disabled: dead, selected}}
      android_ripple={{color: color.divider}}
      style={({pressed}) => [
        styles.square,
        selected && styles.squareSel,
        dead && styles.squareDead,
        Platform.OS === 'ios' && pressed && {opacity: 0.72},
      ]}>
      <View style={styles.squareInner}>
        <T v="h2" numberOfLines={1}>
          {code}
        </T>
        <View style={styles.squareCenter}>
          {dead ? (
            <T v="label" color="secondary" align="center">
              0 available
            </T>
          ) : (
            <T
              v="numeralLg"
              align="center"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}>
              {avail.toLocaleString('en-IN')}
            </T>
          )}
        </View>
        <T v="caption" color="secondary" numberOfLines={1}>
          {res > 0 ? `on hand ${onHand} · res ${res}` : `on hand ${onHand}`}
        </T>
        {inc > 0 ? (
          <View style={styles.squareInc}>
            <Pill text={`+${inc.toLocaleString('en-IN')} incoming`} tone="in" />
          </View>
        ) : null}
      </View>
      <View style={[styles.squareStrip, {backgroundColor: fillColor}]} />
    </Pressable>
  );
};

const makeStyles = (color: Colors) => ({
  headRow: {flexDirection: 'row' as const, gap: space.x4, alignItems: 'center' as const},
  headText: {flex: 1, minWidth: 0, gap: space.x1},
  grid: {flexDirection: 'row' as const, flexWrap: 'wrap' as const},
  cell: {padding: space.x1},
  square: {
    aspectRatio: 1,
    backgroundColor: color.paper,
    borderWidth: 1,
    borderColor: color.divider,
    justifyContent: 'center',
    overflow: 'hidden' as const,
  },
  squareSel: {borderWidth: 2, borderColor: color.ink},
  squareDead: {opacity: 0.4},
  squareInner: {
    flex: 1,
    paddingHorizontal: space.x3,
    paddingVertical: space.x2,
    justifyContent: 'space-between' as const,
  },
  squareCenter: {flex: 1, alignItems: 'center' as const, justifyContent: 'center' as const},
  squareInc: {position: 'absolute' as const, right: space.x2, bottom: space.x2},
  squareStrip: {height: 6},
});
