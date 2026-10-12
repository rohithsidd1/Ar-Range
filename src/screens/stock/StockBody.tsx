import React, {useState} from 'react';
import {RefreshControl, ScrollView, TextInput, View} from 'react-native';

import type {Sheet} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {AppHeader, Banner, SecondaryButton, Stack, TertiaryButton} from '../../ui/primitives';
import {ScanCaption} from '../../ui/scan/ScanCaption';
import {ScanChrome} from '../../ui/scan/ScanChrome';
import {BottomSheet, refreshControlProps, scrollDefaults} from '../../platform';
import {savedLabel, tagToneFor} from './shared';
import {useStrings} from '../../i18n/useStrings';

/**
 * The child header the two stock screens draw — `Stock In`, `Stock Out` — plus
 * the ⋯ overflow menu behind it.
 *
 * It is its own component because the header is NOT part of the padded body:
 * it goes to `Screen`'s `header` slot, so it is full-bleed and its hairline
 * sits directly under the safe-area inset. Rendered inside the body it would
 * pick up the shell's 20 px gutter on each side and the 16 px under the
 * hairline, which is exactly the inset-around-the-header the frames do not
 * draw.
 *
 * Never a bare `ChildHeader`: only `AppHeader` applies the top safe-area
 * inset, so the title would park under the status-bar clock.
 */
export const StockHeader: React.FC<{
  direction: 'in' | 'out';
  sheet: Sheet | undefined;
  onClose: () => void;
  /** Delete the open draft. Rendered only when the screen provides it. */
  onDelete?: () => void;
}> = ({direction, sheet, onClose, onDelete}) => {
  const t = useStrings();
  // Round 3 #11: the ⋯ opens a menu — Keep draft, Cancel draft — instead of
  // silently clearing the refusal card.
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <AppHeader
        variant="child"
         title={t(direction === 'in' ? 'stockIn' : 'stockOut')}
        onBack={onClose}
         actions={[{icon: 'more-horizontal', label: t('stockMore'), onPress: () => setMenuOpen(true)}]}
      />
      {menuOpen ? (
        <BottomSheet
          visible={menuOpen}
           title={t('stockOverflowTitle')}
          onClose={() => setMenuOpen(false)}>
          <Stack gap="x2">
            <SecondaryButton
               label={t('stockKeepDraft')}
              onPress={() => setMenuOpen(false)}
            />
            {sheet && sheet.status !== 'draft' ? (
              <SecondaryButton
                 label={t('stockCancelDraft')}
                icon="x"
                onPress={() => {
                  setMenuOpen(false);
                  onClose();
                }}
              />
            ) : null}
            {sheet && onDelete ? (
              <TertiaryButton
                label={t('sheetsDeleteDraft')}
                icon="trash-2"
                destructive
                onPress={() => {
                  setMenuOpen(false);
                  onDelete();
                }}
              />
            ) : null}
          </Stack>
        </BottomSheet>
      ) : null}
    </>
  );
};

/**
 * The frame every stock screen is: caption row, scan block, then a scrolling
 * body. `20 — *` and `21 — *` are the same frame twice — once per direction —
 * so the two screens share this shell and differ only in what the body holds.
 *
 * It draws nothing of its own: the body arrives as a child, the header is
 * `StockHeader` and the bar is `Screen`'s `footer` — both outside this box,
 * because the shell pads the body by the gutter and the bottom clearance, and a
 * bar drawn in here took both on top of its own.
 */
export const StockBody: React.FC<{
  sheet: Sheet | undefined;
  /** A panel owns the screen: the plate veils and the scan pauses. */
  paused: boolean;
  /** `bare` drops the source pills and the search, as the card frames draw. */
  plateBox?: 'full' | 'bare';
  query: string;
  onQuery: (q: string) => void;
  onCode: (code: string) => void;
  onRackLabel: () => void;
  banner?: string | null;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Handed to the search field: `Add another item` focuses it. */
  searchRef?: React.RefObject<TextInput>;
  /** The field gained or lost the caret — what swaps the body's list. */
  onSearchFocus?: (focused: boolean) => void;
  body: React.ReactNode;
}> = ({
  sheet,
  paused,
  plateBox = 'full',
  query,
  onQuery,
  onCode,
  onRackLabel,
  banner,
  refreshing,
  onRefresh,
  searchRef,
  onSearchFocus,
  body,
}) => {
  const t = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View style={styles.root}>
      {/*
        The caption row and the scan block sit inside the 20 gutter, which is
        `Screen`'s — the same column as the scroll body below them, so
        `20 — Scanning` insets the DRAFT tag, the plate
        and the search field once and only once.
      */}
      <View style={styles.chromeWrap}>
        <ScanCaption
          number={sheet?.number ?? ''}
           tag={t(sheet && sheet.status !== 'draft' ? 'stockNeedsPicker' : 'stockDraftTag')}
          tone={sheet ? tagToneFor(sheet.status) : 'neutral'}
          saved={
            sheet ? savedLabel(sheet.updatedAt ?? sheet.createdAt) : undefined
          }
        />
        <ScanChrome
           hint={t('stockPointAtBarcode')}
          paused={paused}
          box={plateBox}
           pausedHint={t('stockPaused')}
          query={query}
          onQuery={onQuery}
          onCode={onCode}
          onRackLabel={onRackLabel}
          searchRef={searchRef}
          onSearchFocus={onSearchFocus}
        />
      </View>
      <ScrollView
        style={styles.body}
        keyboardShouldPersistTaps="handled"
        {...scrollDefaults}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              {...refreshControlProps(color, !!refreshing)}
              onRefresh={onRefresh}
            />
          ) : undefined
        }
        contentContainerStyle={[
          styles.content,
          {paddingTop: space.x6, paddingBottom: space.x6},
        ]}>
        <Stack gap="x3">
          {banner ? <Banner tone="bad" text={banner} /> : null}
          {body}
        </Stack>
      </ScrollView>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1},
  /** Caption + scan block share the shell's gutter column. */
  chromeWrap: {gap: space.x2},
  /**
   * The scan rows. `paddingTop` is the one separation between the fixed scan
   * chrome (which ends at the search field) and the scrolling body, so every
   * branch gets it — the lines list, the catalog rows, the rack tiles, the
   * refusal and ready cards. It is a grid token, not a measured offset, so it
   * holds at every ratio; the 24 it matches `SectionHeader`'s own default,
   * which `LinesList` stands down (`top={0}`) so the two cannot stack into 48.
   */
  content: {},
});
