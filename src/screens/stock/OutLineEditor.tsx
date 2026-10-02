import React from 'react';
import {ScrollView, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {useAppData} from '../../store/AppStore';
import type {Sku} from '../../store/types';
import {useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {SkuPhoto} from '../../ui/SkuPhoto';
import {T} from '../../ui/T';
import {
  Card,
  PrimaryButton,
  Stack,
  TextButton,
} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {QtyEditor} from '../../ui/scan/QtyEditor';
import {success as hapticSuccess} from '../../platform';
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

export const finishOutLine = async (
  d: OutDeps,
  targetId: string,
  targetNumber: string,
  p: PendingFirst,
): Promise<void> => {
  const a = d.appRef.current;
  const err = await a.addSheetLine({
    sheet: targetId,
    sku: p.skuId,
    rack: p.rackId,
    qtyUnits: p.qtyUnits,
    packMode: p.packMode,
    packQty: p.packQty,
    boxCount: p.boxCount,
  });
  d.setEditorBusy(false);
  if (err) {
    d.flashBanner('Not added', err);
    void a.refreshSheets();
    return;
  }
  a.setLastUsedRack(p.rackCode);
  hapticSuccess();
  if (p.beforeQty > 0) {
    a.say(
      `Reserved ${p.qtyUnits} × ${p.skuName} on ${p.rackCode} · ${targetNumber} · now ${p.beforeQty + p.qtyUnits} on this line`,
    );
  } else {
    a.say(`Reserved ${p.qtyUnits} × ${p.skuName} on ${p.rackCode} · ${targetNumber}`);
  }
  d.setEditor(null);
};

export const addOutLine = async (d: OutDeps): Promise<void> => {
  const {editor, editorBusy, isBox, units, boxes, pack, sheetId} = d;
  if (!editor || editorBusy) return;
  const a = d.appRef.current;
  const rack = a.racks.find((r: any) => r.code === editor.rackCode);
  if (!rack) return;
  const available = a.qty(rack.code, editor.sku.code).available;
  const qtyUnits = isBox ? boxes * pack : units;
  if (qtyUnits < 1 || qtyUnits > available) return;
  if (isBox && pack < 1) return;
  const current = sheetId ? a.sheetById(sheetId) : undefined;
  if (current) {
    const existing = (current.lines || []).find(
      (l: any) =>
        l.status === 'pending' &&
        l.skuId === editor.sku.id &&
        l.rackId === rack.id &&
        l.packMode === isBox &&
        l.packQty === (isBox ? pack : editor.sku.pack),
    );
    d.setEditorBusy(true);
    await finishOutLine(d, current.id, current.number, {
      beforeIds: [],
      skuId: editor.sku.id,
      skuName: editor.sku.name,
      rackId: rack.id,
      rackCode: rack.code,
      qtyUnits,
      packMode: isBox,
      packQty: isBox ? pack : editor.sku.pack,
      boxCount: isBox ? boxes : null,
      beforeQty: existing?.qtyUnits || 0,
    });
    return;
  }
  const beforeIds = a.myDrafts().map((s: any) => s.id);
  const args: PendingFirst = {
    beforeIds,
    skuId: editor.sku.id,
    skuName: editor.sku.name,
    rackId: rack.id,
    rackCode: rack.code,
    qtyUnits,
    packMode: isBox,
    packQty: isBox ? pack : editor.sku.pack,
    boxCount: isBox ? boxes : null,
    beforeQty: 0,
  };
  d.setEditorBusy(true);
  const err = await a.createSheet({type: 'out'});
  if (err) {
    d.setEditorBusy(false);
    d.flashBanner('Not created', err);
    return;
  }
  const created = findFreshDraft(d.appRef as any, 'out', beforeIds);
  if (created) {
    d.setSheetId(created.id);
    await finishOutLine(d, created.id, created.number, args);
    return;
  }
  d.pendingFirst.current = args;
};

/** Stock Out line editor — full-height BottomSheet with the available cap. */
export const OutLineEditor = ({
  app,
  editor,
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
  const {gutter} = useLayout();
  const isBox = app.countMode === 'box';

  const editorCell = app.qty(editor.rackCode, editor.sku.code);
  const editorAvail = editorCell ? editorCell.available : 0;
  const editorQty = isBox ? boxes * pack : units;
  const boxCap = isBox && pack >= 1 ? Math.floor(editorAvail / pack) : null;
  const editorReady =
    editorQty >= 1 &&
    editorQty <= editorAvail &&
    (!isBox || pack >= 1) &&
    (boxCap == null || boxes <= boxCap);

  return (
    <ScrollView
      style={styles.editor}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: gutter,
        paddingBottom: Math.max(insets.bottom, space.x6),
      }}>
      <Stack gap="x4">
        <View style={styles.headRow}>
          <SkuPhoto sku={editor.sku} size={64} />
          <View style={styles.headText}>
            <T v="h2" numberOfLines={2}>
              {editor.sku.name}
            </T>
            <T v="mono" color="secondary">
              {editor.sku.barcode}
            </T>
          </View>
        </View>
        <Card>
          <Stack gap="x2">
            <T v="label" color="secondary">
              Take from {editor.rackCode}
            </T>
            <T v="caption" color="accent" numeric>
              {`Available ${editorAvail}`}
            </T>
          </Stack>
        </Card>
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
          <T v="caption" color="accent">
            {`Not enough for one box of ${pack}. Switch to UNITS.`}
          </T>
        ) : null}
        <T v="body" numeric>
          {`Take ${editorQty} ${editorQty === 1 ? 'unit' : 'units'} of ${
            editor.sku.name
          } from ${editor.rackCode} · ${
            editorAvail - editorQty < 0
              ? `Only ${editorAvail} available`
              : `${editorAvail - editorQty} left`
          }`}
        </T>
        <TextButton label="Discard" onPress={onDiscard} disabled={editorBusy} />
        <PrimaryButton
          label="ADD LINE"
          onPress={onAdd}
          busy={editorBusy}
          disabled={!editorReady}
        />
      </Stack>
    </ScrollView>
  );
};

const makeStyles = (color: Colors) => ({
  editor: {flex: 1, backgroundColor: color.ground},
  headRow: {flexDirection: 'row' as const, gap: space.x4, alignItems: 'center' as const},
  headText: {flex: 1, minWidth: 0, gap: space.x1},
});