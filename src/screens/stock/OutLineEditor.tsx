import React from 'react';
import {Pressable, ScrollView, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useAppData} from '../../store/AppStore';
import type {Sku} from '../../store/types';
import {font, useThemedStyles, type Colors} from '../../theme';
import {QtyEditor} from '../../ui/scan/QtyEditor';
import {SkuPhoto} from '../../ui/SkuPhoto';
import {vibrateSuccess} from '../../utils/haptics';
import {findFreshDraft, type PendingFirst} from './shared';

type App = ReturnType<typeof useAppData>;

export type OutDeps = {
  appRef: {current: any};
  editor: {sku: Sku; rackCode: string} | null;
  editorBusy: boolean;
  isBox: boolean;
  units: number;
  boxes: number;
  pack: number;
  sheetId: string | null;
  setEditorBusy: (b: boolean) => void;
  setEditor: (e: {sku: Sku; rackCode: string} | null) => void;
  setSheetId: (id: string) => void;
  pendingFirst: {current: PendingFirst | null};
  flashBanner: (t: string, x: string) => void;
};

export const finishOutLine = async (d: OutDeps, targetId: string, targetNumber: string, p: PendingFirst): Promise<void> => {
  const a = d.appRef.current;
  const err = await a.addSheetLine({sheet: targetId, sku: p.skuId, rack: p.rackId, qtyUnits: p.qtyUnits, packMode: p.packMode, packQty: p.packQty, boxCount: p.boxCount});
  d.setEditorBusy(false);
  if (err) { d.flashBanner('Not added', err); void a.refreshSheets(); return; }
  a.setLastUsedRack(p.rackCode);
  vibrateSuccess();
  if (p.beforeQty > 0) { a.say(`Reserved ${p.qtyUnits} × ${p.skuName} on ${p.rackCode} · ${targetNumber} · now ${p.beforeQty + p.qtyUnits} on this line`); }
  else { a.say(`Reserved ${p.qtyUnits} × ${p.skuName} on ${p.rackCode} · ${targetNumber}`); }
  d.setEditor(null);
};

export const addOutLine = async (d: OutDeps): Promise<void> => {
  const {editor, editorBusy, isBox, units, boxes, pack, sheetId} = d;
  if (!editor || editorBusy) { return; }
  const a = d.appRef.current;
  const rack = a.racks.find((r: any) => r.code === editor.rackCode);
  if (!rack) { return; }
  const available = a.qty(rack.code, editor.sku.code).available;
  const qtyUnits = isBox ? boxes * pack : units;
  if (qtyUnits < 1 || qtyUnits > available) { return; }
  if (isBox && pack < 1) { return; }
  const current = sheetId ? a.sheetById(sheetId) : undefined;
  if (current) {
    const existing = (current.lines || []).find((l: any) => l.status === 'pending' && l.skuId === editor.sku.id && l.rackId === rack.id && l.packMode === isBox && l.packQty === (isBox ? pack : editor.sku.pack));
    d.setEditorBusy(true);
    await finishOutLine(d, current.id, current.number, {beforeIds: [], skuId: editor.sku.id, skuName: editor.sku.name, rackId: rack.id, rackCode: rack.code, qtyUnits, packMode: isBox, packQty: isBox ? pack : editor.sku.pack, boxCount: isBox ? boxes : null, beforeQty: existing?.qtyUnits || 0});
    return;
  }
  const beforeIds = a.myDrafts().map((s: any) => s.id);
  const args: PendingFirst = {beforeIds, skuId: editor.sku.id, skuName: editor.sku.name, rackId: rack.id, rackCode: rack.code, qtyUnits, packMode: isBox, packQty: isBox ? pack : editor.sku.pack, boxCount: isBox ? boxes : null, beforeQty: 0};
  d.setEditorBusy(true);
  const err = await a.createSheet({type: 'out'});
  if (err) { d.setEditorBusy(false); d.flashBanner('Not created', err); return; }
  const created = findFreshDraft(d.appRef as any, 'out', beforeIds);
  if (created) { d.setSheetId(created.id); await finishOutLine(d, created.id, created.number, args); return; }
  d.pendingFirst.current = args;
};

export const OutLineEditor = ({
  app,
  editor,
  banner,
  units,
  boxes,
  pack,
  editorBusy,
  onQty,
  onBoxes,
  onPack,
  onAdd,
  onDiscard,
}: {
  app: App;
  editor: {sku: Sku; rackCode: string};
  banner: {title: string; text: string} | null;
  units: number;
  boxes: number;
  pack: number;
  editorBusy: boolean;
  onQty: (n: number) => void;
  onBoxes: (n: number) => void;
  onPack: (n: number) => void;
  onAdd: () => void;
  onDiscard: () => void;
}) => {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const isBox = app.countMode === 'box';

  const editorCell = app.qty(editor.rackCode, editor.sku.code);
  const editorAvail = editorCell ? editorCell.available : 0;
  const editorQty = isBox ? boxes * pack : units;
  const boxCap =
    isBox && pack >= 1 ? Math.floor(editorAvail / pack) : null;
  const editorReady =
    editorQty >= 1 &&
    editorQty <= editorAvail &&
    (!isBox || pack >= 1) &&
    (boxCap == null || boxes <= boxCap);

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
        <Text style={styles.takeFrom}>Take from {editor.rackCode}</Text>
        <Text style={styles.takeAvail}>Available {editorAvail}</Text>
        <View style={styles.editorHead}>
          <SkuPhoto sku={editor.sku} size={64} />
          <View style={styles.editorHeadText}>
            <Text style={styles.editorName} numberOfLines={2}>
              {editor.sku.name}
            </Text>
            <Text style={styles.editorBar}>{editor.sku.barcode}</Text>
          </View>
        </View>
        <QtyEditor
          mode={app.countMode}
          onMode={app.setCountMode}
          sku={editor.sku}
          qty={units}
          onQty={onQty}
          pack={pack}
          onPack={onPack}
          boxes={boxes}
          onBoxes={onBoxes}
          max={editorAvail}
        />
        {isBox && boxCap === 0 ? (
          <Text style={styles.boxNote}>
            {`Not enough for one box of ${pack}. Switch to UNITS.`}
          </Text>
        ) : null}
        <Text style={styles.preview}>
          Take {editorQty} {editorQty === 1 ? 'unit' : 'units'} of{' '}
          {editor.sku.name} from {editor.rackCode} ·{' '}
          {editorAvail - editorQty < 0
            ? `Only ${editorAvail} available`
            : `${editorAvail - editorQty} left`}
        </Text>
        <Pressable
          onPress={onAdd}
          disabled={!editorReady || editorBusy}
          style={[styles.addBtn, (!editorReady || editorBusy) && styles.addBtnWait]}>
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
  takeFrom: {fontFamily: font.extraBold, fontSize: 19, letterSpacing: -0.28, color: color.ink, paddingHorizontal: 18, paddingTop: 16},
  takeAvail: {fontFamily: font.extraBold, fontSize: 14, color: color.accent700, paddingHorizontal: 18, marginTop: 2, fontVariant: ['tabular-nums' as const]},
  boxNote: {fontFamily: font.regular, fontSize: 13, color: color.accent700, paddingHorizontal: 18, marginTop: 10},
  preview: {fontFamily: font.extraBold, fontSize: 15, color: color.ink, marginTop: 16, paddingHorizontal: 18, fontVariant: ['tabular-nums' as const]},
  addBtn: {marginTop: 12, marginHorizontal: 18, backgroundColor: color.ink, minHeight: 56, justifyContent: 'center' as const, paddingVertical: 16, paddingHorizontal: 14},
  addBtnWait: {backgroundColor: color.n700},
  addTxt: {fontFamily: font.extraBold, fontSize: 15, color: color.white, letterSpacing: -0.2},
  discard: {minHeight: 48, justifyContent: 'center' as const, paddingHorizontal: 18, marginTop: 4},
  discardTxt: {fontFamily: font.extraBold, fontSize: 12, letterSpacing: 0.8, color: color.accent700},
});
