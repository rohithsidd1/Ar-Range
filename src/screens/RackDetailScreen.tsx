import React, {useMemo, useState} from 'react';
import {ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import {useGo} from '../navigation/go';
import type {RootStackParamList} from '../navigation/types';
import {moveQtyLabel, moveTypeLabel, useAppData} from '../store/AppStore';
import type {Sku} from '../store/types';
import {useThemedStyles, type Colors} from '../theme';
import {layout, space, type PillTone} from '../theme/tokens';
import {
  AppHeader,
  BottomBar,
  BottomSheet,
  Card,
  EmptyState,
  FillBar,
  PrimaryButton,
  SectionHeader,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {bottomClearance, KeyboardShell, scrollDefaults, useEdges} from '../platform';
import {SummaryCard} from './racks/RackCards';
import {RackContentsCard, RackMoveCard, type RackLine} from './racks/RackParts';
import {AdjustPanel, type AdjustTarget} from './racks/AdjustPanel';
import {SetFillSheet} from './racks/SetFillSheet';
import {racksStrings as s} from './racks/strings';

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
  const go = useGo();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const edges = useEdges();
  const code = route.params.code;
  const rack = app.racks.find(r => r.code === code);
  const [fillOpen, setFillOpen] = useState(false);
  const [adjust, setAdjust] = useState<AdjustTarget | null>(null);

  const lines = useRackLines(code);
  const moves = useRackMoves(code);

  if (!rack) {
    return (
      <View style={styles.root}>
        <AppHeader title="Rack" sub={code} onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-triangle"
          title={s.rackGoneTitle}
          body={s.rackGoneBody}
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

  return (
    <View style={styles.root}>
      <AppHeader
        variant="inverted"
        title={rack.code}
        tags={[rack.zone ? s.zoneGroup(rack.zone) : s.noZone]}
        tagTones={['outline']}
        gauge={
          <FillBar
            level={rack.fillLevel}
            showWord
            onInk
            onPress={canEdit ? () => setFillOpen(true) : undefined}
          />
        }
        sub={latest ? s.updated(latest.time) : undefined}
        metaIcon="clock"
        trailing={s.unitPill(app.rackUnits(code))}
        onBack={() => navigation.goBack()}
        actions={[
          {icon: 'qr-code', label: s.labelLabel, onPress: () => go('RackQr', {code})},
          ...(canEdit
            ? [{icon: 'pencil' as const, label: s.editRack, onPress: () => go('EditRack', {code})}]
            : []),
        ]}
      />
      {/* The adjust sheet's reason field lives on this screen, so the keyboard
          is handled here even though the body itself has no input. */}
      <KeyboardShell style={styles.fill}>
        <ScrollView
          {...scrollDefaults}
          contentContainerStyle={[
            styles.body,
            {paddingHorizontal: gutter, paddingBottom: bottomClearance(edges.bottomInset, 24)},
          ]}>
        <SummaryCard
          columns={[
            {
              label: s.itemsLabel,
              value: itemCount.toLocaleString('en-IN'),
              unit: s.itemsUnit,
            },
            {
              label: s.reservedLabel,
              value: reserved.toLocaleString('en-IN'),
              unit: s.units,
              tone: reserved > 0 ? 'warn' : 'primary',
            },
            {
              label: s.incomingLabel,
              value: incoming.toLocaleString('en-IN'),
              unit: s.units,
            },
          ]}
        />

        <SectionHeader row title={s.contents} meta={`${lines.length}`} />
        {lines.length === 0 ? (
          <Card>
            <T v="caption" color="secondary">
              {s.nothingOnRack}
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

        <SectionHeader row title={s.recentMoves} />
        {moves.length === 0 ? (
          <Card>
            <T v="caption" color="secondary">
              {s.nothingMoved}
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
      </ScrollView>
      </KeyboardShell>

      {app.can('create_sheet') ? (
        <BottomBar>
          <View style={styles.twoUp}>
            <View style={styles.half}>
              <PrimaryButton
                label={s.stockOut}
                icon="arrow-up-from-line"
                variant="outline"
                onPress={() => go('StockOut', {rack: code})}
              />
            </View>
            <View style={styles.half}>
              <PrimaryButton
                label={s.stockIn}
                icon="arrow-down-to-line"
                onPress={() => go('StockIn', {rack: code})}
              />
            </View>
          </View>
        </BottomBar>
      ) : null}

      {fillOpen ? (
        <BottomSheet title={s.setFill(code)} onClose={() => setFillOpen(false)}>
          <SetFillSheet rack={rack} onClose={() => setFillOpen(false)} />
        </BottomSheet>
      ) : null}

      {adjust ? (
        <BottomSheet
          title={s.adjust(rack.code)}
          onClose={() => setAdjust(null)}
          detents={['content', 'full']}>
          <AdjustPanel target={adjust} onDone={() => setAdjust(null)} />
        </BottomSheet>
      ) : null}
    </View>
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

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /**
   * The keyboard shell's own style: flex: 1 bounds the body ScrollView to
   * the space between the header and the bottom bar (or tab bar). Without
   * it the shell sizes to its content, the ScrollView never scrolls, and
   * the last rows render under the tab bar. Round 3 #4.
   */
  fill: {flex: 1},
  /** The frame's body column: 16 below the header (the Screen token), 10
   *  between the cards. */
  body: {paddingTop: space.x4, gap: layout.cardGap},
  gap: {gap: layout.cardGap},
  /** The frame's bottom bar: two equal 56 pills, 12 apart. */
  twoUp: {flexDirection: 'row' as const, gap: space.x3},
  half: {flex: 1, minWidth: 0},
});
