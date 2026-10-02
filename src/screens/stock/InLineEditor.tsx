import React from 'react';
import {Pressable, ScrollView, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {useAppData} from '../../store/AppStore';
import type {Sku} from '../../store/types';
import {useTheme, useThemedStyles} from '../../theme';
import {space} from '../../theme/tokens';
import {SkuPhoto} from '../../ui/SkuPhoto';
import {T} from '../../ui/T';
import {
  BottomSheet,
  PrimaryButton,
  SearchField,
  Stack,
  TextButton,
} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {QtyEditor} from '../../ui/scan/QtyEditor';
import {hit} from '../../utils/search';
import {tapLight} from '../../platform';

type App = ReturnType<typeof useAppData>;

export type InAcceptDeps = {
  appRef: {current: any};
  editorRef: {current: Sku | null};
  actionSheet: unknown;
  openEditor: (sku: Sku) => void;
  flashBanner: (t: string, x: string) => void;
  pendingBarcode: {current: string};
  /**
   * Tab-aware navigate, i.e. the value from `useGo()`.
   *
   * StockIn is registered in the Home, Sheets and Stock stacks, so a bare
   * `navigate('CreateSku')` would be dropped whenever the flow was entered
   * from Home or Sheets; CreateSku belongs to the Stock tab.
   */
  go: (s: string, p: any) => void;
};

export const acceptInCode = (d: InAcceptDeps, code: string) => {
  const a = d.appRef.current;
  if (d.editorRef.current || d.actionSheet) {
    return;
  }
  tapLight();
  const sku = a.skuByBar(code);
  if (sku) {
    d.openEditor(sku);
    return;
  }
  const requested = a.pendingRequests().some((r: any) => r.barcode === code);
  if (requested) {
    d.flashBanner('Requested', 'Requested · waiting for manager approval');
    return;
  }
  d.pendingBarcode.current = code;
  const actions: Array<{
    label: string;
    kind: 'accent' | 'plain';
    onPress: () => void;
  }> = [];
  if (a.can('create_sku')) {
    actions.push({
      label: 'CREATE ITEM',
      kind: 'accent',
      onPress: () => {
        a.setActionSheet(null);
        d.go('CreateSku', {barcode: code});
      },
    });
  } else if (a.can('request_catalog')) {
    actions.push({
      label: 'REQUEST ITEM',
      kind: 'accent',
      onPress: () => {
        a.setActionSheet(null);
        d.go('CreateSku', {barcode: code, mode: 'request'});
      },
    });
  }
  actions.push({
    label: 'IGNORE',
    kind: 'plain',
    onPress: () => {
      d.pendingBarcode.current = '';
      a.setActionSheet(null);
    },
  });
  a.setActionSheet({
    title: 'Unknown barcode',
    body: `${code} is not in the catalog.`,
    actions,
  });
};

const RackChip = ({
  code,
  isLast,
  selected,
  fillColor,
  onPress,
}: {
  code: string;
  isLast: boolean;
  selected: boolean;
  fillColor: string;
  onPress: () => void;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Rack ${code}`}
      accessibilityState={{selected}}
      android_ripple={{color: color.divider}}
      style={[
        styles.chip,
        {
          borderColor: selected ? color.ink : color.divider,
          backgroundColor: selected ? color.ink : 'transparent',
        },
        
      ]}>
      <Stack gap="x2">
        <Stack gap="x2" direction="row" style={styles.chipInner}>
          <View style={[styles.dot, {backgroundColor: fillColor}]} />
          <T v="bodyStrong" color={selected ? 'inverse' : 'primary'} numeric>
            {code}
          </T>
        </Stack>
        {isLast ? (
          <T
            v="caption"
            color={selected ? 'inverse' : 'secondary'}
            numberOfLines={1}>
            Last used
          </T>
        ) : null}
      </Stack>
    </Pressable>
  );
};

/** Stock In line editor — full-height BottomSheet. */
export const InLineEditor = ({
  app,
  editorSku,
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
  const {gutter} = useLayout();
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
    <BottomSheet title={editorSku.name} onClose={onDiscard}>
      <ScrollView
        style={{maxHeight: 640}}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingBottom: Math.max(insets.bottom, space.x4),
        }}>
        <Stack gap="x4">
          <View style={styles.headRow}>
            <SkuPhoto sku={editorSku} size={64} />
            <View style={styles.headText}>
              <T v="mono" color="secondary">
                {editorSku.barcode}
              </T>
              <T v="caption" color="secondary">
                {rackCode && editorCell
                  ? `On ${rackCode}: ${editorCell.onHand} now · ${editorCell.incoming} incoming`
                  : `${editorTotal} on hand across racks`}
              </T>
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
          <Stack gap="x2">
            <T v="label" color="secondary">
              Rack
            </T>
            <SearchField
              value={rackQuery}
              onChange={onRackQuery}
              placeholder="Search rack code or zone"
            />
            <Stack gap="x2" direction="row">
              {rackChoices.map(r => (
                <RackChip
                  key={r.code}
                  code={r.code}
                  isLast={r.code === app.lastUsedRack}
                  selected={r.code === rackCode}
                  fillColor={color.fill[app.rackFillColor(r.fillLevel)]}
                  onPress={() => {
                    onRackCode(r.code);
                    tapLight();
                  }}
                />
              ))}
            </Stack>
            {rackChoices.length === 0 ? (
              <T v="body" color="secondary">
                No racks match.
              </T>
            ) : null}
          </Stack>
          <T v="body" color={rackCode ? 'primary' : 'accent'}>
            {rackCode
              ? `${editorQty} units of ${editorSku.name} → ${rackCode}`
              : 'Pick a rack'}
          </T>
          <PrimaryButton
            label="ADD LINE"
            onPress={onAdd}
            busy={editorBusy}
            disabled={!editorReady}
          />
          <TextButton label="Discard" onPress={onDiscard} disabled={editorBusy} />
        </Stack>
      </ScrollView>
    </BottomSheet>
  );
};

const makeStyles = () => ({
  headRow: {flexDirection: 'row' as const, gap: space.x4, alignItems: 'center' as const},
  headText: {flex: 1, minWidth: 0, gap: space.x1},
  chip: {
    minHeight: 48,
    borderWidth: 1,
    paddingVertical: space.x2,
    paddingHorizontal: space.x3,
  },
  chipInner: {alignItems: 'center' as const},
  dot: {width: 8, height: 8},
});