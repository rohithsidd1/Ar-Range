import React, {useCallback} from 'react';
import {Pressable, View} from 'react-native';

import {useGo} from '../navigation/go';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {mono, status as statusTokens} from '../theme/tokens';
import {pressedStyle, rippleFor} from '../platform';
import {Icon, type IconName} from './Icon';
import {T} from './T';
import {useLayout} from './responsive';
import {useStrings} from '../i18n/useStrings';

/**
 * THE NAV RAIL — the wide-window navigation the `08-responsive.html` frames
 * draw in place of the bottom bar.
 *
 * Measured, and the two rails are NOT the same component at two sizes:
 *
 * `7 — Home, tablet` / `22 — Sheets two-pane` (1280 × 800)
 *   rail 97 · `padding: 24 0` · gap 8 · top-aligned
 *   brand 40 ink disc, white 20 glyph, 24 from the top
 *   item  80 × 62 · `padding: 8 0` · gap 4 · icon 22 · label 11/14 · 4 dot
 *         2 under the label (negative margin), green when active, transparent
 *         when not
 *
 * `7 — Home, landscape` / `8 — Racks, landscape` (800 × 360)
 *   rail 81 · no padding · gap 4 · vertically centred, no brand mark
 *   item  72 × 56 · gap 4 · icon 22 · label 11/14 · **no dot**
 *
 * So the brand mark and the dot are props, not sizes: the landscape rail draws
 * neither. Inactive ink is the `textSecondary` tone, the same one the bottom
 * bar's label uses, and the active one is the palette's green.
 */

export type RailKey = 'home' | 'sheets' | 'inbox' | 'stock' | 'more';

export const RAIL_ICONS: Record<RailKey, IconName> = {
  home: 'home',
  sheets: 'clipboard-list',
  inbox: 'inbox',
  stock: 'boxes',
  more: 'more-horizontal',
};

export const RAIL_ORDER: RailKey[] = ['home', 'sheets', 'inbox', 'stock', 'more'];

/** The design's own five names, in the frames' own order. */
export const RAIL_LABELS: Record<RailKey, string> = {
  home: 'homeWord',
  sheets: 'navSheets',
  inbox: 'navInbox',
  stock: 'navStock',
  more: 'navMore',
};

/**
 * The rail's navigation, from the same `useGo` every control in the app uses —
 * so a rail item can only ever reach a route the bottom bar can reach, and a
 * staff screen's permissions are unchanged by the width of the window. The
 * active item is inert, exactly as the tab bar's is.
 */
export const useRailNav = (
  active: RailKey,
): {active: RailKey; onSelect: (key: RailKey) => void} => {
  const go = useGo();
  const onSelect = useCallback(
    (key: RailKey) => {
      if (key === active) {
        return;
      }
      if (key === 'home') {
        go('Home');
      } else if (key === 'sheets') {
        go('Sheets');
      } else if (key === 'inbox') {
        go('Inbox');
      } else if (key === 'stock') {
        go('Stock');
      } else {
        go('More');
      }
    },
    [go, active],
  );
  return {active, onSelect};
};

export const NavRail: React.FC<{
  active: RailKey;
  onSelect: (key: RailKey) => void;
  /** Brand disc above the items — the two-pane rail only. */
  brand?: boolean;
  /** 4 px active dot under the label — the two-pane rail only. */
  dot?: boolean;
  /** Accessible names; the design's own words. */
  labels?: Partial<Record<RailKey, string>>;
}> = ({active, onSelect, brand, dot, labels}) => {
  const tr = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {railWidth, railItemWidth, isTwoPane} = useLayout();
  return (
    <View
      style={[
        styles.rail,
        {
          width: railWidth,
          paddingTop: isTwoPane ? 24 : 0,
          justifyContent: isTwoPane ? 'flex-start' : 'center',
        },
      ]}
      accessibilityRole="tablist">
      {brand ? (
        <View style={[styles.brand, {marginHorizontal: (railWidth - 40) / 2}]}>
          <Icon name="warehouse" size={20} color={color.onInk} />
        </View>
      ) : null}
      {RAIL_ORDER.map(key => {
        const on = key === active;
        const tint = on ? statusTokens.green.text : mono.textSecondary;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{selected: on}}
             accessibilityLabel={labels?.[key] ?? tr(RAIL_LABELS[key])}
            testID={`rail-${key}`}
            onPress={() => onSelect(key)}
            android_ripple={rippleFor('row', color.divider)}
            style={press => [
              styles.item,
              {width: railItemWidth, marginHorizontal: (railWidth - railItemWidth) / 2},
              pressedStyle('row')(press),
            ]}>
            <Icon name={RAIL_ICONS[key]} size={22} color={tint} />
             <T v="tab" color={on ? 'ok' : 'secondary'} align="center" numberOfLines={2} style={styles.label}>
               {labels?.[key] ?? tr(RAIL_LABELS[key])}
            </T>
            {dot ? (
              <View
                pointerEvents="none"
                style={[
                  styles.dot,
                  {backgroundColor: on ? statusTokens.green.text : 'transparent'},
                ]}
              />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
};

/**
 * Rail + content, side by side. Rendered only when `useLayout().showRail` is
 * true, so nothing about the phone arrangement changes.
 */
export const RailShell: React.FC<{
  active: RailKey;
  onSelect: (key: RailKey) => void;
  children: React.ReactNode;
}> = ({active, onSelect, children}) => {
  const {isTwoPane} = useLayout();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.shell}>
      <NavRail
        active={active}
        onSelect={onSelect}
        brand={isTwoPane}
        dot={isTwoPane}
      />
      <View style={styles.content}>{children}</View>
    </View>
  );
};

/**
 * Rail + a fixed-width pane + the rest — `22 — Sheets two-pane`, and the only
 * arrangement in the export that is three columns wide. The list pane is the
 * measured 420 (`22 — Sheets two-pane`: 380-wide cards inside a 20 gutter), and
 * the detail pane takes everything left over, padding itself 16 as the frame
 * does.
 */
export const RailSplit: React.FC<{
  active: RailKey;
  onSelect: (key: RailKey) => void;
  list: React.ReactNode;
  children: React.ReactNode;
}> = ({active, onSelect, list, children}) => {
  const {isTwoPane, twoPaneListWidth} = useLayout();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.shell}>
      <NavRail active={active} onSelect={onSelect} brand={isTwoPane} dot={isTwoPane} />
      <Pane width={twoPaneListWidth}>{list}</Pane>
      <View style={styles.content}>{children}</View>
    </View>
  );
};

/**
 * Two equal columns, the gap the frames measure for the current arrangement:
 * 24 between the two-pane columns, 16 in landscape. Each pane owns its own
 * padding — the outer gutter is 0 wherever the rail is drawn.
 */
export const PaneRow: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {paneGap} = useLayout();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.paneRow, {gap: paneGap}]}>
      {React.Children.map(children, child => (
        <Pane key={(child as React.ReactElement).key ?? undefined}>{child}</Pane>
      ))}
    </View>
  );
};

export const Pane: React.FC<{
  children: React.ReactNode;
  /** Fixed width instead of an equal share — the two-pane list pane. */
  width?: number;
}> = ({children, width}) => {
  const styles = useThemedStyles(makeStyles);
  return <View style={[styles.pane, width ? {width, flex: 0} : null]}>{children}</View>;
};

/**
 * Cards one-up everywhere the frames draw them one-up — the phone, the 412
 * board, the tablet column and the two-pane list pane — and two-up in the
 * 800 × 360 landscape arrangement, where `22 — Sheets, landscape` and
 * `8 — Racks, landscape` both put the cards in a second column beside the
 * first.
 *
 * The children are the same cards in the same order at every width; only the
 * flow changes. `flexBasis: 47 %` with `flexGrow` lets two cells share a row
 * exactly (47 + 47 + the gap is under 100 %, and the slack is shared), and
 * `maxWidth: 50 %` keeps a lone last card from spanning both columns — which
 * is what `7, Home, 130 %` does with its stat row too.
 */
export const CardFlow: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {isWideLandscape, paneGap} = useLayout();
  const styles = useThemedStyles(makeStyles);
  if (!isWideLandscape) {
    return <View style={styles.cardFlow}>{children}</View>;
  }
  return (
    <View style={[styles.cardFlow, styles.cardFlowWrap, {gap: paneGap}]}>
      {React.Children.map(children, (child, i) => (
        <View key={`flow-${i}`} style={styles.cardFlowCell}>
          {child}
        </View>
      ))}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  shell: {flex: 1, flexDirection: 'row' as const},
  content: {flex: 1, minWidth: 0},
  rail: {alignItems: 'center' as const},
  brand: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  item: {
    paddingVertical: 8,
    gap: 4,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  label: {marginTop: 0},
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: -2,
  },
  paneRow: {flexDirection: 'row' as const, alignItems: 'flex-start' as const},
  pane: {flex: 1, minWidth: 0},
  /** Cards in a column, 10 apart — the design's between-cards gap. */
  cardFlow: {gap: 10},
  cardFlowWrap: {flexDirection: 'row' as const, flexWrap: 'wrap' as const},
  cardFlowCell: {flexBasis: '47%', flexGrow: 1, maxWidth: '50%'},
});
