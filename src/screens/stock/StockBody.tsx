import React, {useState} from 'react';
import {RefreshControl, ScrollView, View} from 'react-native';

import type {Sheet} from '../../store/types';
import {useScanSource} from '../../scan/ScanSourceProvider';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {AppHeader, Banner, SecondaryButton, Stack} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {ScanCaption} from '../../ui/scan/ScanCaption';
import {ScanChrome} from '../../ui/scan/ScanChrome';
import {BottomSheet, refreshControlProps, scrollDefaults, tapLight} from '../../platform';
import {savedLabel, tagToneFor} from './shared';
import {stockStrings as s} from './strings';

/**
 * The frame every stock screen is: child header, caption row, scan block, then
 * a scrolling body and one bottom bar. `20 — *` and `21 — *` are the same
 * frame twice — once per direction — so the two screens share this shell and
 * differ only in what the body holds and what the bar says.
 *
 * It draws nothing of its own: the body and the bar arrive as children.
 */
export const StockBody: React.FC<{
  direction: 'in' | 'out';
  sheet: Sheet | undefined;
  /** A panel owns the screen: the plate veils and the scan pauses. */
  paused: boolean;
  /** `bare` drops the source pills and the search, as the card frames draw. */
  plateBox?: 'full' | 'bare';
  query: string;
  onQuery: (q: string) => void;
  onClose: () => void;
  onCode: (code: string) => void;
  onRackLabel: () => void;
  banner?: string | null;
  refreshing?: boolean;
  onRefresh?: () => void;
  body: React.ReactNode;
  bar: React.ReactNode;
}> = ({
  direction,
  sheet,
  paused,
  plateBox = 'full',
  query,
  onQuery,
  onClose,
  onCode,
  onRackLabel,
  banner,
  refreshing,
  onRefresh,
  body,
  bar,
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const scan = useScanSource();
  // Round 3 #11: the ⋯ opens a menu — Keep draft, switch scan source,
  // Cancel draft — instead of silently clearing the refusal card.
  const [menuOpen, setMenuOpen] = useState(false);
  const switchLabel = scan.useCamera ? s.switchToGun : s.switchToCamera;

  return (
    <View style={styles.root}>
      {/*
        The child header through `AppHeader`, never `ChildHeader` directly:
        only `AppHeader` applies the top safe-area inset, so a bare
        `ChildHeader` parks the title under the status-bar clock.
      */}
      <AppHeader
        variant="child"
        title={direction === 'in' ? s.in : s.out}
        onBack={onClose}
        actions={[{icon: 'more-horizontal', label: 'More', onPress: () => setMenuOpen(true)}]}
      />
      {/*
        The caption row and the scan block sit inside the 20 gutter, exactly
        like the scroll body below them — `20 — Scanning` insets the DRAFT
        tag, the plate, the Camera/Gun pills and the search field. Only the
        header itself is full-width.
      */}
      <View style={[styles.chromeWrap, {paddingHorizontal: gutter}]}>
        <ScanCaption
          number={sheet?.number ?? ''}
          tag={sheet && sheet.status !== 'draft' ? s.needsPicker : s.draftTag}
          tone={sheet ? tagToneFor(sheet.status) : 'neutral'}
          saved={
            sheet ? savedLabel(sheet.updatedAt ?? sheet.createdAt) : undefined
          }
        />
        <ScanChrome
          hint={s.pointAtBarcode}
          paused={paused}
          box={plateBox}
          pausedHint={s.paused}
          query={query}
          onQuery={onQuery}
          onCode={onCode}
          onRackLabel={onRackLabel}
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
          {paddingHorizontal: gutter, paddingBottom: space.x6},
        ]}>
        <Stack gap="x3">
          {banner ? <Banner tone="bad" text={banner} /> : null}
          {body}
        </Stack>
      </ScrollView>
      {bar}
      {menuOpen ? (
        <BottomSheet
          visible={menuOpen}
          title={s.overflowTitle}
          onClose={() => setMenuOpen(false)}>
          <Stack gap="x2">
            <SecondaryButton
              label={s.keepDraft}
              onPress={() => setMenuOpen(false)}
            />
            <SecondaryButton
              label={switchLabel}
              icon={scan.useCamera ? 'bluetooth' : 'camera'}
              onPress={() => {
                scan.setPreference(scan.useCamera ? 'hardware' : 'camera');
                tapLight();
                setMenuOpen(false);
              }}
            />
            {sheet ? (
              <SecondaryButton
                label={s.cancelDraft}
                icon="x"
                onPress={() => {
                  setMenuOpen(false);
                  onClose();
                }}
              />
            ) : null}
          </Stack>
        </BottomSheet>
      ) : null}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1},
  /** Caption + scan block share the body's own gutter column. */
  chromeWrap: {gap: space.x2},
  /** The first body row sits one card gap under the plate's last row. */
  /** The scan rows. The top is `Screen`'s 16 — see Round 13 in StockInScreen. */
  content: {},
});
