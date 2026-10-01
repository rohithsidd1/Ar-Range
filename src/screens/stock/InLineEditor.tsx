import React from 'react';
import {Pressable, ScrollView, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useAppData} from '../../store/AppStore';
import type {Sku} from '../../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../../theme';
import {SearchBar} from '../../ui/primitives';
import {QtyEditor} from '../../ui/scan/QtyEditor';
import {SkuPhoto} from '../../ui/SkuPhoto';
import {hit} from '../../utils/search';
import {vibrateError, vibrateLight} from '../../utils/haptics';

type App = ReturnType<typeof useAppData>;

export type InAcceptDeps = {
  appRef: {current: any};
  editorRef: {current: Sku | null};
  actionSheet: unknown;
  openEditor: (sku: Sku) => void;
  flashBanner: (t: string, x: string) => void;
  pendingBarcode: {current: string};
  navigation: {navigate: (s: string, p: any) => void};
};

export const acceptInCode = (d: InAcceptDeps, code: string) => {
  const a = d.appRef.current;
  if (d.editorRef.current || d.actionSheet) { return; }
  vibrateLight();
  const sku = a.skuByBar(code);
  if (sku) { d.openEditor(sku); return; }
  vibrateError();
  const requested = a.pendingRequests().some((r: any) => r.barcode === code);
  if (requested) { d.flashBanner('Requested', 'Requested · waiting for manager approval'); return; }
  d.pendingBarcode.current = code;
  const actions: Array<{label: string; kind: 'accent' | 'plain'; onPress: () => void}> = [];
  if (a.can('create_sku')) { actions.push({label: 'CREATE ITEM', kind: 'accent', onPress: () => { a.setActionSheet(null); d.navigation.navigate('CreateSku', {barcode: code}); }}); }
  else if (a.can('request_catalog')) { actions.push({label: 'REQUEST ITEM', kind: 'accent', onPress: () => { a.setActionSheet(null); d.navigation.navigate('CreateSku', {barcode: code, mode: 'request'}); }}); }
  actions.push({label: 'IGNORE', kind: 'plain', onPress: () => { d.pendingBarcode.current = ''; a.setActionSheet(null); }});
  a.setActionSheet({title: 'Unknown barcode', body: `${code} is not in the catalog.`, actions});
};

export const InLineEditor = ({
  app,
  editorSku,
  banner,
  units,
  boxes,
  pack,
  rackCode,
  rackQuery,
  editorBusy,
  onQty,
  onBoxes,
  onPack,
  onRackCode,
  onRackQuery,
  onAdd,
  onDiscard,
}: {
  app: App;
  editorSku: Sku;
  banner: {title: string; text: string} | null;
  units: number;
  boxes: number;
  pack: number;
  rackCode: string;
  rackQuery: string;
  editorBusy: boolean;
  onQty: (n: number) => void;
  onBoxes: (n: number) => void;
  onPack: (n: number) => void;
  onRackCode: (c: string) => void;
  onRackQuery: (q: string) => void;
  onAdd: () => void;
  onDiscard: () => void;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const isBox = app.countMode === 'box';

  const orderedRacks = [...app.racks].sort((a, b) =>
    a.code.localeCompare(b.code),
  );
  const lastUsed =
    app.lastUsedRack &&
    orderedRacks.some(r => r.code === app.lastUsedRack)
      ? orderedRacks.find(r => r.code === app.lastUsedRack)
      : undefined;
  const rackChoices = [
    ...(lastUsed ? [lastUsed] : []),
    ...orderedRacks.filter(r => r.code !== app.lastUsedRack),
  ].filter(r => hit(rackQuery, r.code, r.zone, r.note));

  const editorCell = app.qty(rackCode || '', editorSku.code);
  const editorTotal = app.totalOf(editorSku.code);
  const editorQty = isBox ? boxes * pack : units;
  const editorReady = !!rackCode && editorQty >= 1 && (!isBox || pack >= 1);

  return (
    <View style={styles.editor}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {banner ? (
          <View style={styles.banner}>
            <Text style={styles.bannerTitle}>{banner.title}</Text>
            <Text style={styles.bannerText}>{banner.text}</Text>
          </View>
        ) : null}
        <View style={styles.editorHead}>
          <SkuPhoto sku={editorSku} size={64} />
          <View style={styles.editorHeadText}>
            <Text style={styles.editorName} numberOfLines={2}>
              {editorSku.name}
            </Text>
            <Text style={styles.editorBar}>{editorSku.barcode}</Text>
            <Text style={styles.editorStock}>
              {rackCode && editorCell
                ? `On ${rackCode}: ${editorCell.onHand} now · ${editorCell.incoming} incoming`
                : `${editorTotal} on hand across racks`}
            </Text>
          </View>
        </View>
        <QtyEditor
          mode={app.countMode}
          onMode={app.setCountMode}
          sku={editorSku}
          qty={units}
          onQty={onQty}
          pack={pack}
          onPack={onPack}
          boxes={boxes}
          onBoxes={onBoxes}
        />
        <Text style={styles.fieldLabel}>Rack</Text>
        <SearchBar
          value={rackQuery}
          onChangeText={onRackQuery}
          placeholder="Search rack code or zone"
          compact
        />
        <View style={styles.chips}>
          {rackChoices.map(r => {
            const selected = r.code === rackCode;
            const isLast = r.code === app.lastUsedRack;
            return (
              <Pressable
                key={r.code}
                onPress={() => {
                  onRackCode(r.code);
                  vibrateLight();
                }}
                style={[styles.chip, selected && styles.chipOn]}>
                <View
                  style={[styles.chipDot, {backgroundColor: color.fill[app.rackFillColor(r.fillLevel)]}]}
                />
                <Text style={[styles.chipCode, selected && styles.chipCodeOn]}>
                  {r.code}
                </Text>
                {isLast ? (
                  <Text style={[styles.chipSub, selected && styles.chipCodeOn]}>
                    Last used
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
          {rackChoices.length === 0 ? (
            <Text style={styles.chipEmpty}>No racks match.</Text>
          ) : null}
        </View>
        <Text style={[styles.preview, !rackCode && styles.previewWait]}>
          {rackCode
            ? `${editorQty} units of ${editorSku.name} → ${rackCode}`
            : 'Pick a rack'}
        </Text>
        <Pressable
          onPress={onAdd}
          disabled={!editorReady || editorBusy}
          style={({pressed}) => [
            styles.addBtn,
            (!editorReady || editorBusy) && styles.addBtnWait,
            pressed && editorReady && !editorBusy && styles.pressed,
          ]}>
          <Text style={styles.addTxt}>
            {editorBusy ? 'ADDING…' : 'ADD LINE'}
          </Text>
        </Pressable>
        <Pressable onPress={onDiscard} style={styles.discard}>
          <Text style={styles.discardTxt}>DISCARD</Text>
        </Pressable>
        <View style={{height: Math.max(insets.bottom, 8)}} />
      </ScrollView>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  editor: {flex: 1, backgroundColor: color.ground},
  banner: {backgroundColor: color.accent, paddingVertical: 12, paddingHorizontal: 16},
  bannerTitle: {fontFamily: font.extraBold, fontSize: 14, letterSpacing: 0.28, color: color.white},
  bannerText: {fontFamily: font.regular, fontSize: 12, color: color.white, marginTop: 2},
  editorHead: {flexDirection: 'row' as const, gap: 12, paddingHorizontal: 18, paddingTop: 16, alignItems: 'center' as const},
  editorHeadText: {flex: 1, minWidth: 0},
  editorName: {fontFamily: font.extraBold, fontSize: 17, color: color.ink},
  editorBar: {fontFamily: font.regular, fontSize: 11, color: color.n700, fontVariant: ['tabular-nums' as const]},
  editorStock: {fontFamily: font.regular, fontSize: 12, color: color.n700, marginTop: 2, fontVariant: ['tabular-nums' as const]},
  fieldLabel: {fontFamily: font.regular, fontSize: 11, letterSpacing: 0.99, textTransform: 'uppercase' as const, color: color.n700, marginBottom: 4, marginTop: 14, paddingHorizontal: 18},
  chips: {flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8, paddingHorizontal: 18, marginTop: 4},
  chip: {minHeight: 48, borderWidth: 1, borderColor: color.ink, backgroundColor: color.ground, paddingVertical: 8, paddingHorizontal: 12, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8},
  chipOn: {backgroundColor: color.ink},
  chipDot: {width: 8, height: 8},
  chipCode: {fontFamily: font.extraBold, fontSize: 14, color: color.ink, fontVariant: ['tabular-nums' as const]},
  chipCodeOn: {color: color.onInk},
  chipSub: {fontFamily: font.regular, fontSize: 10, color: color.n700},
  chipEmpty: {fontFamily: font.regular, fontSize: 13, color: color.n700},
  preview: {fontFamily: font.extraBold, fontSize: 15, color: color.ink, marginTop: 16, paddingHorizontal: 18},
  previewWait: {color: color.accent700},
  addBtn: {marginTop: 12, marginHorizontal: 18, backgroundColor: color.accent, minHeight: 56, justifyContent: 'center' as const, paddingVertical: 16, paddingHorizontal: 14},
  addBtnWait: {backgroundColor: color.n700},
  pressed: {opacity: 0.88},
  addTxt: {fontFamily: font.extraBold, fontSize: 15, color: color.white, letterSpacing: -0.2},
  discard: {minHeight: 48, justifyContent: 'center' as const, paddingHorizontal: 18, marginTop: 4},
  discardTxt: {fontFamily: font.extraBold, fontSize: 12, letterSpacing: 0.8, color: color.accent700},
});
