import React from 'react';
import {View} from 'react-native';

import type {SheetActionDef} from '../../store/selectors';
import {useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {Banner, BottomBar, PrimaryButton} from '../../ui/primitives';
import {useStrings} from '../../i18n/useStrings';

/**
 * SHEET ACTIONS — the bottom bar, and the blocked-cancel banner above it.
 *
 * Matched to the `23 — *` frames: the primary action is the ink pill on the
 * right, secondaries are white pills, and Cancel is the destructive white
 * pill with a red label.
 *
 * Every button states its consequence on its second line — what happens
 * after the tap — so a label is never a guess. `Received` carries its unit
 * count into the sentence ("12 units enter stock"), exactly as `23 — At
 * desk` draws the count on the button, and `Cancel` carries what it
 * releases. The writing actions (take back, received) then confirm with the
 * same sentence before they write; cancel and delete already asked through
 * their own sheets.
 *
 * Three actions never squeeze into one row: the primary takes its own
 * full-width row on top and the secondaries share a two-up row below it,
 * so every label keeps its full width and nothing truncates.
 */
export const SheetActions = ({
  actions,
  busy,
  units,
  onAction,
}: {
  actions: SheetActionDef[];
  busy: boolean;
  units: number;
  onAction: (key: SheetActionDef['key']) => void;
}) => {
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
  const primary = actions.find(a => a.primary) ?? actions[actions.length - 1];
  const secondaries = actions.filter(a => a !== primary);
  // Three pills never share one row: the primary takes its own full-width
  // row on top and the secondaries share an equal two-up row below it.
  // Two or fewer keep the side-by-side row the frames draw.
  const stacked = actions.length > 2;
  if (!primary) return null;
  if (stacked) {
    return (
      <BottomBar>
        <View style={styles.stacked}>
          <View style={styles.stackCell}>
            <PrimaryButton
              label={t(LABEL_KEY[primary.key])}
              secondLine={secondLineFor(primary.key, units, t)}
              icon={ICON[primary.key]}
              onPress={() => onAction(primary.key)}
              busy={busy}
              disabled={primary.disabled}
            />
          </View>
          <View style={styles.secondaryRow}>
            {secondaries.map(a => (
              <View key={a.key} style={styles.secondaryCell}>
                <PrimaryButton
                  variant={a.key === 'cancel' || a.key === 'delete' ? 'destructive' : 'outline'}
                  label={t(LABEL_KEY[a.key])}
                  secondLine={secondLineFor(a.key, units, t)}
                  onPress={() => onAction(a.key)}
                  disabled={busy || a.disabled}
                />
              </View>
            ))}
          </View>
        </View>
      </BottomBar>
    );
  }
  return (
    <BottomBar>
      <View style={styles.row}>
        {secondaries.map(a => (
          <View key={a.key} style={styles.cell}>
            <PrimaryButton
              variant={a.key === 'cancel' || a.key === 'delete' ? 'destructive' : 'outline'}
              label={t(LABEL_KEY[a.key])}
              secondLine={secondLineFor(a.key, units, t)}
              onPress={() => onAction(a.key)}
              disabled={busy || a.disabled}
            />
          </View>
        ))}
        <View style={styles.cell}>
          <PrimaryButton
            label={t(LABEL_KEY[primary.key])}
            secondLine={secondLineFor(primary.key, units, t)}
            icon={ICON[primary.key]}
            onPress={() => onAction(primary.key)}
            busy={busy}
            disabled={primary.disabled}
          />
        </View>
      </View>
    </BottomBar>
  );
};

/** `23 — Cancel blocked`: the lock banner with the selector's caption. */
export const SheetBlockedBanner = ({caption}: {caption: string}) => {
  const t = useStrings();
  return <Banner tone="warn" icon="lock" text={t('sheetCannotCancel')} sub={caption} />;
};

/** Frame copy: sentence case, verb and object. */
const LABEL_KEY: Record<SheetActionDef['key'], string> = {
  continue: 'sheetContinue',
  addLines: 'sheetAddLines',
  assign: 'sheetAssignPicker',
  reassign: 'sheetReassign',
  takeBack: 'sheetTakeBack',
  cancel: 'sheetCancel',
  delete: 'sheetsDeleteDraft',
  received: 'sheetReceived',
};

/**
 * What the button does after the tap, in a few words on its second line.
 * Short on purpose: two-up buttons give each line half the bar, so the
 * sentence the confirm popup speaks lives in the popup, not here.
 */
const secondLineFor = (
  key: SheetActionDef['key'],
  units: number,
  t: ReturnType<typeof useStrings>,
): string | undefined => {
  switch (key) {
    case 'continue':
      return t('sheetContinueFx');
    case 'addLines':
      return t('sheetAddLinesFx');
    case 'assign':
      return t('sheetAssignFx');
    case 'reassign':
      return t('sheetReassignFx');
    case 'takeBack':
      return t('sheetTakeBackFx');
    case 'cancel':
      return t('sheetCancelFxFmt', {n: units.toLocaleString('en-IN')});
    case 'delete':
      return t('sheetDeleteFx');
    case 'received':
      return t('sheetReceivedFxFmt', {n: units.toLocaleString('en-IN')});
  }
};

const ICON: Partial<Record<SheetActionDef['key'], 'plus' | 'check' | 'user'>> = {
  continue: 'plus',
  received: 'check',
  reassign: 'user',
};

const makeStyles = (_color: Colors) => ({
  row: {flexDirection: 'row' as const, gap: space.x3, alignItems: 'center' as const},
  cell: {flex: 1, minWidth: 0},
  stacked: {flexDirection: 'column' as const, alignItems: 'stretch' as const, gap: space.x3},
  stackCell: {minWidth: 0},
  /** Secondaries share one equal two-up row under the primary. */
  secondaryRow: {flexDirection: 'row' as const, gap: space.x3},
  secondaryCell: {flex: 1, minWidth: 0},
});
