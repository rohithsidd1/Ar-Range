import React, {useRef, useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveQtyLabel, moveTypeLabel, useAppData} from '../store/AppStore';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {Icon} from '../ui/Icon';
import {
  AppHeader,
  BottomBar,
  BottomSheet,
  BottomSheetAction,
  Banner,
  Card,
  EmptyState,
  Field,
  FillBar,
  Numeral,
  PrimaryButton,
  Row,
  SecondaryButton,
  SectionHeader,
  Stack,
  Stat,
  Stepper,
  TextButton,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {SkuPhoto} from '../ui/SkuPhoto';
import {T} from '../ui/T';

type Props = NativeStackScreenProps<RootStackParamList, 'RackDetail'>;

const FILL_LABELS = ['Empty', 'Low', 'Half', 'High', 'Full'] as const;

type Contents = {
  code: string;
  skuId: string;
  name: string;
  barcode: string;
  qty: number;
  avail: number;
  res: number;
  inc: number;
};

/** Inventory — RackDetail. BottomBar launches the in/out flows. */
export const RackDetailScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const code = route.params.code;
  const rack = app.racks.find(r => r.code === code);
  const busy = useRef(false);
  const [fillSheet, setFillSheet] = useState(false);
  const [adjust, setAdjust] = useState<Contents | null>(null);
  const [adjustQty, setAdjustQty] = useState(0);
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustBusy, setAdjustBusy] = useState(false);
  const [adjustError, setAdjustError] = useState('');

  if (!rack) {
    return (
      <View style={styles.root}>
        <AppHeader
          title="Rack"
          sub={code}
          onBack={() => navigation.goBack()}
        />
        <EmptyState
          icon="alert-triangle"
          title="That rack is gone"
          body="It may have been archived."
        />
      </View>
    );
  }

  const contents: Contents[] = Object.entries(app.stock[code] || {})
    .filter(([, cell]) => (cell?.onHand || 0) > 0)
    .map(([skuCode, cell]) => {
      const sku = app.skuByCode(skuCode);
      return {
        code: skuCode,
        skuId: sku?.id ?? '',
        name: sku?.name || skuCode,
        barcode: sku?.barcode || '',
        qty: cell?.onHand || 0,
        avail: cell?.available || 0,
        res: cell?.reserved || 0,
        inc: cell?.incoming || 0,
      };
    })
    .sort((a, b) => b.qty - a.qty);

  const moves = app.movements
    .filter(m => m.rack === code)
    .slice(0, 5);

  const reserved = Object.values(app.stock[code] || {}).reduce(
    (n, cell) => n + (cell?.reserved || 0),
    0,
  );
  const incoming = Object.values(app.stock[code] || {}).reduce(
    (n, cell) => n + (cell?.incoming || 0),
    0,
  );

  const skuOf = (skuCode: string) => app.skuByCode(skuCode);

  const setFill = async (level: number) => {
    if (busy.current) return;
    setFillSheet(false);
    busy.current = true;
    const err = await app.setRackFill({rack: rack.id, level});
    busy.current = false;
    app.say(err || `Fill set to ${FILL_LABELS[level]}.`);
  };

  const openAdjust = (c: Contents) => {
    setAdjust(c);
    setAdjustQty(c.qty);
    setAdjustReason('');
    setAdjustError('');
  };

  const doAdjust = async () => {
    if (!adjust || adjustBusy) return;
    setAdjustBusy(true);
    const err = await app.adjustStock({
      rack: rack.id,
      sku: adjust.skuId,
      newQty: adjustQty,
      reason: adjustReason,
    });
    setAdjustBusy(false);
    if (err) {
      setAdjustError(err);
      return;
    }
    app.say(`Adjusted to ${adjustQty}.`);
    setAdjust(null);
  };

  const adjustDelta = adjust ? adjustQty - adjust.qty : 0;
  const canSheets = app.can('create_sheet');

  return (
    <View style={styles.root}>
      <AppHeader
        title={rack.code}
        sub={[rack.zone || 'No zone', rack.note].filter(Boolean).join(' · ')}
        onBack={() => navigation.goBack()}
        action={
          app.can('edit_rack')
            ? {
                label: 'Edit',
                onPress: () => navigation.navigate('EditRack', {code}),
              }
            : undefined
        }
      />
      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          contentContainerStyle={{
            paddingHorizontal: gutter,
            paddingBottom: space.x6,
          }}>
          {/* 1 — Fill + SET FILL */}
          <Card>
            <View style={styles.fillRow}>
              <View style={styles.fillBarWrap}>
                <FillBar level={rack.fillLevel} showWord />
              </View>
              {app.can('edit_rack') ? (
                <TextButton label="SET FILL" onPress={() => setFillSheet(true)} />
              ) : null}
            </View>
          </Card>

          {/* 2 — Stats 2x2 */}
          <View style={styles.statGrid}>
            <View style={styles.statCell}>
              <Stat
                label="Units"
                value={app.rackUnits(code).toLocaleString('en-IN')}
                unit="units"
              />
            </View>
            <View style={styles.statCell}>
              <Stat
                label="Items"
                value={app.rackSkus(code).toLocaleString('en-IN')}
                unit="items"
              />
            </View>
            <View style={styles.statCell}>
              <Stat
                label="Reserved"
                value={reserved.toLocaleString('en-IN')}
                unit="units"
              />
            </View>
            <View style={styles.statCell}>
              <Stat
                label="Incoming"
                value={incoming.toLocaleString('en-IN')}
                unit="units"
              />
            </View>
          </View>

          {/* 3 — QR / Adjust */}
          <Stack gap="x3" direction="row">
            <View style={styles.half}>
              <SecondaryButton
                label="QR label"
                icon="qr-code"
                onPress={() => navigation.navigate('RackQr', {code})}
              />
            </View>
            <View style={styles.half}>
              <SecondaryButton
                label="Adjust"
                icon="package"
                onPress={() =>
                  contents[0] ? openAdjust(contents[0]) : app.say('Nothing to adjust.')
                }
              />
            </View>
          </Stack>

          {/* 4 — Contents */}
          <SectionHeader title="Contents" meta={`${contents.length} items`} />
          {contents.length === 0 ? (
            <EmptyState
              icon="package"
              title="Nothing on this rack yet"
              body="Rack is empty. Valid, but nothing to dispatch."
            />
          ) : (
            <Stack gap="x3">
              {contents.map(c => (
                <Card
                  key={c.code}
                  gapless
                  onPress={() => navigation.navigate('Sku', {code: c.code})}>
                  <View style={styles.contentsRow}>
                    {skuOf(c.code) ? <SkuPhoto sku={skuOf(c.code)!} size={44} /> : null}
                    <View style={styles.contentsText}>
                      <T v="h3" numberOfLines={1}>
                        {c.name}
                      </T>
                      <T v="caption" color="secondary" numberOfLines={1}>
                        {[
                          c.barcode,
                          `avail ${c.avail}`,
                          `res ${c.res}`,
                          `in ${c.inc}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </T>
                    </View>
                    <Numeral value={c.qty} unit="units" />
                    <Icon name="chevron-right" size={20} color={color.n600} />
                  </View>
                </Card>
              ))}
            </Stack>
          )}

          {/* 5 — Recent moves */}
          <SectionHeader title="Recent moves" />
          {moves.length === 0 ? (
            <Card>
              <T v="body" color="secondary">
                Nothing moved here yet.
              </T>
            </Card>
          ) : (
            <Card>
              <Stack gap="x3">
                {moves.map(m => (
                  <Row
                    key={m.id}
                    leading={
                      <Icon
                        name={m.type === 'out' ? 'arrow-up-from-line' : 'arrow-down-to-line'}
                        size={20}
                        color={color.n600}
                      />
                    }
                    title={`${moveQtyLabel(m)} · ${m.name}`}
                    sub={`${moveTypeLabel(m.type)} · ${m.time}`}
                    onPress={() => navigation.navigate('MoveDetail', {id: m.id})}
                  />
                ))}
              </Stack>
            </Card>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* 6 — BottomBar launches the flows */}
      {canSheets ? (
        <BottomBar>
          <Stack gap="x3" direction="row">
            <View style={styles.half}>
              <PrimaryButton
                label="Stock in here"
                icon="arrow-down-to-line"
                tone="ink"
                onPress={() => navigation.navigate('StockIn', {rack: code})}
              />
            </View>
            <View style={styles.half}>
              <PrimaryButton
                label="Stock out"
                icon="arrow-up-from-line"
                tone="accent"
                onPress={() => navigation.navigate('StockOut', {rack: code})}
              />
            </View>
          </Stack>
        </BottomBar>
      ) : null}

      {fillSheet ? (
        <BottomSheet
          title={`Set fill · ${code}`}
          onClose={() => setFillSheet(false)}>
          <T v="body" color="secondary">
            Eyes, not numbers.
          </T>
          {FILL_LABELS.map((label, level) => (
            <BottomSheetAction
              key={label}
              label={`${level} · ${label}`}
              kind={level === rack.fillLevel ? 'accent' : 'plain'}
              onPress={() => setFill(level)}
            />
          ))}
        </BottomSheet>
      ) : null}

      {adjust ? (
        <BottomSheet
          title={`Adjust ${adjust.name}`}
          onClose={() => setAdjust(null)}>
          <Stack gap="x4">
            <Stack gap="x3" direction="row">
              <View style={styles.half}>
                <Stat label="On hand" value={String(adjust.qty)} unit="units" />
              </View>
              <View style={styles.half}>
                <Stat label="Reserved" value={String(adjust.res)} unit="units" />
              </View>
            </Stack>
            <Stack gap="x2">
              <T v="label" color="secondary">
                New count
              </T>
              <Stepper
                value={adjustQty}
                onChange={setAdjustQty}
                min={adjust.res}
                max={99999}
                big
              />
            </Stack>
            <Field
              label="Reason"
              value={adjustReason}
              onChange={t => {
                setAdjustReason(t);
                setAdjustError('');
              }}
              placeholder="Why is the count wrong?"
              helper="At least 3 characters"
            />
            <T v="body" color="secondary">
              {`Writes an adjustment of ${adjustDelta >= 0 ? '+' : '−'}${Math.abs(
                adjustDelta,
              )}. Reserved stock is untouched.`}
            </T>
            {adjustError ? <Banner tone="bad" text={adjustError} /> : null}
            <PrimaryButton
              label="CONFIRM ADJUSTMENT"
              onPress={doAdjust}
              busy={adjustBusy}
              disabled={
                adjustReason.trim().length < 3 || adjustQty === adjust.qty
              }
            />
          </Stack>
        </BottomSheet>
      ) : null}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1},
  fillRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  fillBarWrap: {flex: 1, minWidth: 0},
  statGrid: {flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.x3},
  statCell: {flexGrow: 1, flexBasis: '40%' as const, minWidth: 120},
  half: {flex: 1, minWidth: 0},
  contentsRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  contentsText: {flex: 1, minWidth: 0},
});