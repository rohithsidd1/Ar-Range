import React from 'react';
import {Pressable, ScrollView, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {skuPhotoUrl} from '../../lib/cloud';
import {useAppData, useAppUi} from '../../store/AppStore';
import type {Sku} from '../../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../../theme';
import {EmptyWarn} from '../../ui/primitives';
import {SkuThumb} from '../../ui/scan/CatalogPicker';

type App = ReturnType<typeof useAppData>;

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
  const ui = useAppUi();
  void ui;

  const pickerCells = app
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
  const pickerOnHand = pickerCells.reduce((n, c) => n + c.onHand, 0);
  const pickerAvail = pickerCells.reduce((n, c) => n + c.avail, 0);
  const pickerRes = pickerCells.reduce((n, c) => n + c.res, 0);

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
    <View style={styles.editor}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.editorHead}>
          <SkuThumb
            uri={skuPhotoUrl(pickerSku.imagePath)}
            name={pickerSku.name}
            size={64}
          />
          <View style={styles.editorHeadText}>
            <Text style={styles.editorName} numberOfLines={2}>
              {pickerSku.name}
            </Text>
            <Text style={styles.editorBar}>{pickerSku.barcode}</Text>
            <Text style={styles.editorStock}>
              Available {pickerAvail} · On hand {pickerOnHand} · Reserved{' '}
              {pickerRes}
            </Text>
          </View>
        </View>
        {pickerCells.length === 0 && pickerOnHand === 0 ? (
          <EmptyWarn text="Not on any rack." />
        ) : pickerCells.length === 0 || pickerAvail === 0 ? (
          <EmptyWarn
            text={
              reservingSheets.length > 0
                ? `All ${pickerOnHand} units are already reserved on ${reservingSheets.join(', ')}.`
                : `All ${pickerOnHand} units are already reserved on other outward sheets.`
            }
          />
        ) : (
          <View style={styles.grid}>
            {pickerCells.map(c => {
              const dead = c.avail === 0;
              const selected = c.rack.code === preRack;
              const detail =
                c.res > 0
                  ? `on hand ${c.onHand} · res ${c.res}`
                  : `on hand ${c.onHand}`;
              return (
                <Pressable
                  key={c.rack.code}
                  onPress={
                    dead ? undefined : () => onOpenEditor(pickerSku, c.rack.code)
                  }
                  disabled={dead}
                  style={[
                    styles.square,
                    selected && styles.squareSel,
                    dead && styles.squareDead,
                  ]}>
                  <Text style={styles.sqCode}>{c.rack.code}</Text>
                  <View style={styles.sqCenter}>
                    {dead ? (
                      <Text style={styles.sqDeadTxt}>0 available</Text>
                    ) : (
                      <Text style={styles.sqAvail}>{c.avail}</Text>
                    )}
                  </View>
                  <Text style={styles.sqDetail}>{detail}</Text>
                  {c.inc > 0 ? (
                    <Text style={styles.sqInc}>+{c.inc}</Text>
                  ) : null}
                  <View
                    style={[
                      styles.sqStrip,
                      {
                        backgroundColor:
                          color.fill[app.rackFillColor(c.rack.fillLevel)],
                      },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>
        )}
        <Pressable onPress={onClose} style={styles.discard}>
          <Text style={styles.discardTxt}>CLOSE</Text>
        </Pressable>
        <View style={{height: Math.max(insets.bottom, 8)}} />
      </ScrollView>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  editor: {flex: 1, backgroundColor: color.ground},
  editorHead: {
    flexDirection: 'row' as const,
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 16,
    alignItems: 'center' as const,
  },
  editorHeadText: {flex: 1, minWidth: 0},
  editorName: {fontFamily: font.extraBold, fontSize: 17, color: color.ink},
  editorBar: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  editorStock: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    marginTop: 2,
    fontVariant: ['tabular-nums' as const],
  },
  discard: {
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingHorizontal: 18,
    marginTop: 4,
  },
  discardTxt: {
    fontFamily: font.extraBold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: color.accent700,
  },
  grid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  square: {
    width: '48%' as const,
    aspectRatio: 1,
    backgroundColor: color.paper,
    borderWidth: 1,
    borderColor: color.divider,
    padding: 10,
  },
  squareSel: {borderWidth: 2, borderColor: color.ink},
  squareDead: {opacity: 0.4},
  sqCode: {
    fontFamily: font.extraBold,
    fontSize: 22,
    letterSpacing: -0.44,
    color: color.ink,
  },
  sqCenter: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  sqAvail: {
    fontFamily: font.extraBold,
    fontSize: 34,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  sqDeadTxt: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: color.n700,
  },
  sqDetail: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
    marginBottom: 8,
  },
  sqInc: {
    position: 'absolute' as const,
    right: 10,
    bottom: 12,
    fontFamily: font.regular,
    fontSize: 11,
    color: color.accent700,
    fontVariant: ['tabular-nums' as const],
  },
  sqStrip: {
    position: 'absolute' as const,
    left: 0,
    right: 0,
    bottom: 0,
    height: 6,
  },
});
