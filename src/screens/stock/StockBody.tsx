import React from 'react';
import {RefreshControl, ScrollView, View} from 'react-native';

import type {Sheet} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {Banner, ChildHeader, Stack} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {ScanCaption} from '../../ui/scan/ScanCaption';
import {ScanChrome} from '../../ui/scan/ScanChrome';
import {scrollDefaults} from '../../platform';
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
  onMore: () => void;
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
  onMore,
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

  return (
    <View style={styles.root}>
      <ChildHeader
        label={direction === 'in' ? s.in : s.out}
        onClose={onClose}
        onMore={onMore}
      />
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
      <ScrollView
        style={styles.body}
        keyboardShouldPersistTaps="handled"
        {...scrollDefaults}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={!!refreshing}
              onRefresh={onRefresh}
              tintColor={color.ink}
              colors={[color.ink]}
              progressBackgroundColor={color.paper}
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
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1},
  /** The first body row sits one card gap under the plate's last row. */
  content: {paddingTop: space.x3},
});
