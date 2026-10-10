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
 * pill with a red label. `Received` carries its unit count as the button's
 * second line, exactly as `23 — At desk` draws it.
 *
 * The frames show two pills per status; the selector table yields three for
 * `in_progress`, so the row holds them all and the primary keeps its share.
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
  if (!primary) return null;
  return (
    <BottomBar>
      <View style={styles.row}>
        {secondaries.map(a => (
          <View key={a.key} style={styles.cell}>
            <PrimaryButton
              variant={a.key === 'cancel' ? 'destructive' : 'outline'}
               label={t(LABEL_KEY[a.key])}
              onPress={() => onAction(a.key)}
              disabled={busy || a.disabled}
            />
          </View>
        ))}
        <View style={styles.cell}>
          <PrimaryButton
             label={t(LABEL_KEY[primary.key])}
            secondLine={
              primary.key === 'received'
                 ? `${units.toLocaleString('en-IN')} ${t('units')}`
                : undefined
            }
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
  received: 'sheetReceived',
};

const ICON: Partial<Record<SheetActionDef['key'], 'plus' | 'check' | 'user'>> = {
  continue: 'plus',
  received: 'check',
  reassign: 'user',
};

const makeStyles = (_color: Colors) => ({
  row: {flexDirection: 'row' as const, gap: space.x3, alignItems: 'center' as const},
  cell: {flex: 1, minWidth: 0},
});
