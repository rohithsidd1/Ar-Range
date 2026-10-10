import React, {useMemo, useState} from 'react';
import {View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import {useGo} from '../navigation/go';
import type {RootStackParamList} from '../navigation/types';
import {moveQtyLabel, moveTypeLabel, useAppData} from '../store/AppStore';
import type {Sku} from '../store/types';
import {useThemedStyles} from '../theme';
import {layout, space, type PillTone} from '../theme/tokens';
import {
  AppHeader,
  BottomBar,
  BottomSheet,
  Card,
  EmptyState,
  FillBar,
  PrimaryButton,
  Screen,
  SectionHeader,
  Stack,
} from '../ui/primitives';
import {T} from '../ui/T';
import {SummaryCard} from './racks/RackCards';
import {RackContentsCard, RackMoveCard, type RackLine} from './racks/RackParts';
import {AdjustPanel, type AdjustTarget} from './racks/AdjustPanel';
import {SetFillSheet} from './racks/SetFillSheet';
import {useStrings} from '../i18n/useStrings';

type Props = NativeStackScreenProps<RootStackParamList, 'RackDetail'>;

/** IN is blue, OUT is red, and an adjustment is neither direction. */
const moveTone = (type: string): PillTone =>
  type === 'out' ? 'out' : type === 'in' ? 'in' : 'neutral';

/**
 * RACK DETAIL — `9 — Rack detail` (`design/renders/step9/9-rack-detail.png`).
 *
 * The header is the frame's inverted block: the code, the zone tag with the
 * fill gauge hung off it, and the total on a white pill. Below it the
 * three-column summary, the contents, the recent moves and the two-up bar.
 *
 * Two of the header's round buttons are also its affordances: the QR opens
 * the label and the pencil opens the edit form. Adjusting a count is reached
 * from the count itself — the green or red figure on a contents row, the one
 * part of the row that answers "how many are really here".
 */
export const RackDetailScreen = ({navigation, route}: Props) => {
  const t = useStrings();
  const go = useGo();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const code = route.params.code;
  const rack = app.racks.find(r => r.code === code);
  const [fillOpen, setFillOpen] = useState(false);
  const [adjust, setAdjust] = useState<AdjustTarget | null>(null);

  const lines = useRackLines(code);
  const moves = useRackMoves(code);

  if (!rack) {
    return (
      <View style={styles.root}>
        <AppHeader title={t('racksZoneOne')} sub={code} onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-triangle"
          title={t('racksGoneTitle')}
          body={t('racksGoneBody')}
        />
      </View>
    );
  }

  const cells = Object.values(app.stock[code] || {});
  const reserved = cells.reduce((n, c) => n + (c?.reserved || 0), 0);
  const incoming = cells.reduce((n, c) => n + (c?.incoming || 0), 0);
  const itemCount = app.rackSkus(code);
  const canAdjust = app.can('undo_any');
  const canEdit = app.can('edit_rack');
  const latest = moves[0];

  // A line with no catalog row behind it has no sku id to write against, so
  // the count is not a target.
  const openAdjust = (line: RackLine, sku: Sku | undefined) => {
    if (!sku) return;
    setAdjust({
      rackId: rack.id,
      skuId: sku.id,
      rackCode: rack.code,
      name: line.name,
      barcode: line.barcode,
      onHand: line.onHand,
      reserved: line.reserved,
    });
  };

  // Round 12: the header goes in through `Screen`'s `header` slot and the body
  // through its children, so the 16 under the header's bottom edge is the
  // primitive's. `keyboard` because the adjust sheet's reason field lives here.
  const headerNode = (
    <AppHeader
      variant="inverted"
        title={rack.code}
         tags={[rack.zone ? (/^zone\b/i.test(rack.zone.trim()) ? rack.zone.trim() : t('racksZoneFmt', {name: rack.zone.trim()})) : t('racksNoZone')]}
        tagTones={['outline']}
        gauge={
          <FillBar
            level={rack.fillLevel}
            showWord
            onInk
            onPress={canEdit ? () => setFillOpen(true) : undefined}
          />
        }
         sub={latest ? t('racksUpdatedFmt', {clock: latest.time}) : undefined}
        metaIcon="clock"
         trailing={t('racksUnitPillFmt', {n: app.rackUnits(code).toLocaleString('en-IN')})}
        onBack={() => navigation.goBack()}
        actions={[
           {icon: 'qr-code', label: t('racksLabelLabel'), onPress: () => go('RackQr', {code})},
          ...(canEdit
             ? [{icon: 'pencil' as const, label: t('racksEditRack'), onPress: () => go('EditRack', {code})}]
            : []),
      ]}
    />
  );

  /**
   * The Stock in / Stock out pair, FIXED, in `Screen`'s `footer` slot.
   *
   * It was a child of `Screen`, so it was inside the body's scroll: it scrolled
   * away under the move history and came back from the bottom, which is the wrong
   * behaviour for the two actions this screen exists to offer. A picker opening a
   * rack to put stock in or out should not have to scroll to find them, and the
   * pair should not shift under their thumb when they read the history.
   *
   * The permission gate moves with it, so a viewer without `create_sheet` still
   * gets no footer at all — `footer={undefined}` renders nothing, exactly as the
   * in-flow `null` did.
   *
   * `BottomBar` carries its own hairline and bottom clearance, so the body needs
   * neither its own nor the 24 this screen was passing: `bodyBottom` goes to
   * `space.x0`.
   */
  const actionBar = app.can('create_sheet') ? (
    <BottomBar>
      <View style={styles.twoUp}>
        <View style={styles.half}>
          <PrimaryButton
             label={t('racksStockOut')}
            icon="arrow-up-from-line"
            variant="outline"
            onPress={() => go('StockOut', {rack: code})}
          />
        </View>
        <View style={styles.half}>
          <PrimaryButton
             label={t('racksStockIn')}
            icon="arrow-down-to-line"
            onPress={() => go('StockIn', {rack: code})}
          />
        </View>
      </View>
    </BottomBar>
  ) : null;

  return (
    <Screen keyboard bodyBottom={space.x0} footer={actionBar} header={headerNode}>
      <Stack gap="x3">
        <SummaryCard
          columns={[
            {
               label: t('racksItemsLabel'),
              value: itemCount.toLocaleString('en-IN'),
               unit: t('racksItemsUnit'),
            },
            {
               label: t('racksReservedLabel'),
              value: reserved.toLocaleString('en-IN'),
               unit: t('units'),
              tone: reserved > 0 ? 'warn' : 'primary',
            },
            {
               label: t('racksIncomingLabel'),
              value: incoming.toLocaleString('en-IN'),
               unit: t('units'),
            },
          ]}
        />

         <SectionHeader row title={t('racksContents')} meta={`${lines.length}`} />
        {lines.length === 0 ? (
          <Card>
            <T v="caption" color="secondary">
               {t('racksNothingOnRack')}
            </T>
          </Card>
        ) : (
          <View style={styles.gap}>
            {lines.map(line => (
              <RackContentsCard
                key={line.code}
                line={line}
                onPress={() => go('Sku', {code: line.code})}
                onPressCount={
                  canAdjust
                    ? () => openAdjust(line, app.skuByCode(line.code))
                    : undefined
                }
              />
            ))}
          </View>
        )}

         <SectionHeader row title={t('racksRecentMoves')} />
        {moves.length === 0 ? (
          <Card>
            <T v="caption" color="secondary">
               {t('racksNothingMoved')}
            </T>
          </Card>
        ) : (
          <View style={styles.gap}>
            {moves.map(m => (
              <RackMoveCard
                key={m.id}
                title={m.name}
                caption={`${m.actor}, ${m.time}`}
                direction={moveTypeLabel(m.type)}
                tone={moveTone(m.type)}
                qty={moveQtyLabel(m)}
                onPress={() => go('MoveDetail', {id: m.id})}
              />
            ))}
          </View>
        )}
      </Stack>

      {fillOpen ? (
         <BottomSheet title={t('racksSetFillFmt', {code})} onClose={() => setFillOpen(false)}>
          <SetFillSheet rack={rack} onClose={() => setFillOpen(false)} />
        </BottomSheet>
      ) : null}

      {adjust ? (
        <BottomSheet
           title={t('racksAdjustFmt', {code: rack.code})}
          onClose={() => setAdjust(null)}
          detents={['content', 'full']}>
          <AdjustPanel target={adjust} onDone={() => setAdjust(null)} />
        </BottomSheet>
      ) : null}
    </Screen>
  );
};

/** What is on this rack, biggest count first. */
function useRackLines(code: string): RackLine[] {
  const app = useAppData();
  return useMemo(
    () =>
      Object.entries(app.stock[code] || {})
        .filter(([, cell]) => (cell?.onHand || 0) > 0)
        .map(([skuCode, cell]) => {
          const sku = app.skuByCode(skuCode);
          return {
            code: skuCode,
            name: sku?.name || skuCode,
            barcode: sku?.barcode || '',
            onHand: cell?.onHand || 0,
            available: cell?.available || 0,
            reserved: cell?.reserved || 0,
            incoming: cell?.incoming || 0,
          };
        })
        .sort((a, b) => b.onHand - a.onHand),
    [app, code],
  );
}

/** The rack's last five movements, newest first — the store keeps them so. */
function useRackMoves(code: string) {
  const app = useAppData();
  return useMemo(
    () => app.movements.filter(m => m.rack === code).slice(0, 5),
    [app.movements, code],
  );
}

const makeStyles = () => ({
  root: {flex: 1},
  gap: {gap: layout.cardGap},
  /** The frame's bottom bar: two equal 56 pills, 12 apart. */
  twoUp: {flexDirection: 'row' as const, gap: space.x3},
  half: {flex: 1, minWidth: 0},
});
