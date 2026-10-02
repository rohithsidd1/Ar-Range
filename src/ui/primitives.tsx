import React, {useRef, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import {useGo} from '../navigation/go';

import {useAppData} from '../store/AppStore';
import {useLiveReload, type RefreshMode} from '../store/useCloudRefresh';
import {
  pressedStyle,
  refreshControlProps,
  rippleFor,
  scrollDefaults,
  useEdges,
  BottomSheet as PlatformSheet,
  type Detent,
} from '../platform';
import {
  inputTextStyle,
  labelSmStyle,
  semantic,
  useTheme,
  useThemedStyles,
  type Colors,
} from '../theme';
import {
  buttonMetrics,
  fillSegments,
  layout,
  onInk as onInkToken,
  tagTone,
  pillCentring,
  radius,
  space,
  type PillTone,
  type StatusName,
} from '../theme/tokens';
import {Icon, type IconName} from './Icon';
import {
  buttonStyles,
  primaryButtonStyle,
  secondaryButtonStyle,
} from './buttonStyle';
import {useLayout} from './responsive';
import {T} from './T';

/* ------------------------------------------------------------------ */
/* Design constants that are not on the 4 dp grid.                      */
/* ------------------------------------------------------------------ */

/** Icon-to-text gap inside a row. */
const layoutIconToText = 12;

/** Ring for a round button sitting on an ink surface. Measured 45 % white. */
const onInkRing = 'rgba(255,255,255,0.45)';

/* ------------------------------------------------------------------ */
/* Press feedback — delegated to the platform layer.                   */
/*                                                                     */
/* `pressShapes` below maps each primitive to the shape the Android     */
/* ripple is masked to. Nothing here branches on the OS.               */
/* ------------------------------------------------------------------ */

const ripple = (c: Colors) => rippleFor('pill', c.divider);

/** Ripple masked to a card outline. */
const cardRipple = (c: Colors) => rippleFor('card', c.divider);

/** Ripple masked to a square row. */
const rowRipple = (c: Colors) => rippleFor('row', c.divider);

/** Ripple masked to a round icon disc. */
const iconRipple = (c: Colors) => rippleFor('icon', c.divider);

/* ------------------------------------------------------------------ */
/* AppHeader                                                           */
/* ------------------------------------------------------------------ */

export type SyncState =
  | {kind: 'live'; clock: string; onRetry?: undefined; retrying?: boolean}
  | {kind: 'syncing'}
  | {kind: 'offline'; onRetry: () => void};

/**
 * APP HEADER — the three headers the design defines, behind one component.
 *
 * `root`     title 24 left, caption 13 under it, up to two 40 px round
 *            buttons right (render: design/renders/step3/8-list.png)
 * `child`    centred 13 pt caps title, 40 px back chevron left, optional
 *            left/right caption row under it (step3/31-matches.png)
 * `inverted` ink block, white title, tag row, meta row, key-number pill,
 *            24 px bottom radius (step3/23-in-progress.png)
 *
 * child and inverted delegate to `ChildHeader` / `InvertedHeader` so the
 * geometry lives in exactly one place.
 */
export const AppHeader: React.FC<{
  title: string;
  sub?: string;
  onBack?: () => void;
  action?: {label: string; icon?: IconName; onPress: () => void; disabled?: boolean};
  bell?: {count: number; onPress: () => void};
  syncState?: SyncState;
  /** Which header to draw. Defaults to `root`, so existing callers are fine. */
  variant?: 'root' | 'child' | 'inverted';
  /** Extra round icon buttons, right side, root only. The design shows two. */
  actions?: Array<{
    icon: IconName;
    label: string;
    onPress: () => void;
    filled?: boolean;
  }>;
  /** child: the context row under the title. */
  metaLeft?: string;
  metaRight?: string;
  /** inverted: status tags, meta line and trailing key number. */
  tags?: string[];
  trailing?: string;
  /**
   * The header title, for the Gallery's inset probe. `AppHeader` owns the top
   * safe-area inset; this only lets a dev screen measure where the title
   * actually landed in the window.
   */
  titleRef?: React.Ref<View>;
}> = ({
  title,
  sub,
  onBack,
  action,
  bell,
  syncState,
  variant = 'root',
  actions,
  metaLeft,
  metaRight,
  tags,
  trailing,
  titleRef,
}) => {
  // THE TOP INSET IS APPLIED HERE, ONCE, FOR ALL THREE VARIANTS.
  //
  // It used to be applied by `RootHeader` alone, so the child and inverted
  // headers had none and every screen that draws one reached for
  // `useSafeAreaInsets().top` itself — StockIn and StockOut each padded their
  // root, which meant the inset was the screen's business in three files at
  // once and a double inset was always one edit away. Nothing below this line
  // may add it again; `headerInset.test.ts` fails if it does.
  const topInset = useEdges().top;
  if (variant === 'child') {
    return (
      <ChildHeaderWithCaption
        label={title}
        captionLeft={metaLeft}
        captionRight={metaRight}
        onClose={onBack ?? noop}
        topInset={topInset}
      />
    );
  }
  if (variant === 'inverted') {
    return (
      <InvertedHeader
        title={title}
        tags={tags}
        meta={sub}
        trailing={trailing}
        onBack={onBack}
        onMore={actions?.[0] ? () => actions[0].onPress() : undefined}
        topInset={topInset}
      />
    );
  }
  return (
    <RootHeader
      title={title}
      sub={sub}
      onBack={onBack}
      action={action}
      bell={bell}
      syncState={syncState}
      actions={actions}
      topInset={topInset}
      titleRef={titleRef}
    />
  );
};

/** Decorative callbacks (a header glyph with nothing to do) still need a target. */
const noop = () => {};

const ChildHeaderWithCaption: React.FC<{
  label: string;
  captionLeft?: string;
  captionRight?: string;
  onClose: () => void;
  topInset: number;
}> = ({label, captionLeft, captionRight, onClose, topInset}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View>
      <ChildHeader label={label} onClose={onClose} topInset={topInset} />
      {captionLeft || captionRight ? (
        <View style={styles.childCaptionRow}>
          {captionLeft ? (
            <T v="amount" numberOfLines={1}>
              {captionLeft}
            </T>
          ) : (
            <View style={styles.childCaptionSpacer} />
          )}
          {captionRight ? (
            <T v="amount" color="secondary" align="right" numberOfLines={1}>
              {captionRight}
            </T>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

const RootHeader: React.FC<{
  title: string;
  sub?: string;
  onBack?: () => void;
  action?: {label: string; icon?: IconName; onPress: () => void; disabled?: boolean};
  bell?: {count: number; onPress: () => void};
  syncState?: SyncState;
  actions?: Array<{icon: IconName; label: string; onPress: () => void; filled?: boolean}>;
  topInset: number;
  titleRef?: React.Ref<View>;
}> = ({title, sub, onBack, action, bell, syncState, actions, topInset, titleRef}) => {
  const {gutter} = useLayout();
  const {color} = useTheme();
  const s = semantic(color);
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.header, {paddingTop: topInset}]}>
      <View style={[styles.headerRow, {paddingHorizontal: gutter}]}>
        {onBack ? (
          <RoundButton icon="chevron-left" onPress={onBack} label="Back" />
        ) : null}
        <View style={styles.headerText}>
          {/* `collapsable={false}` keeps the wrapper measurable, which is what
              the Gallery's inset probe reads; it lays out identically. */}
          <View ref={titleRef} collapsable={false}>
            <T v="h1" numberOfLines={1}>
              {title}
            </T>
          </View>
          {sub ? (
            <T v="caption" color="secondary" numberOfLines={1}>
              {sub}
            </T>
          ) : null}
          {syncState ? (
            <Pressable
              onPress={
                syncState.kind === 'offline' ? syncState.onRetry : undefined
              }
              disabled={syncState.kind !== 'offline'}
              hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
              accessibilityRole={syncState.kind === 'offline' ? 'button' : undefined}
              accessibilityLabel={
                syncState.kind === 'offline' ? 'Retry sync' : undefined
              }>
              <T
                v="caption"
                color={syncState.kind === 'offline' ? 'accent' : 'secondary'}
                numberOfLines={1}>
                {syncState.kind === 'live'
                  ? `Live · ${syncState.clock}`
                  : syncState.kind === 'syncing'
                    ? 'Syncing…'
                    : 'Offline · tap to retry'}
              </T>
            </Pressable>
          ) : null}
        </View>
        {action ? (
          <Pressable
            onPress={action.onPress}
            disabled={action.disabled}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            android_ripple={ripple(color)}
            style={state => [
              styles.headerAction,
              action.disabled && styles.disabled,
              pressedStyle('pill')(state),
            ]}>
            {action.icon ? (
              <Icon name={action.icon} size={20} color={s.text.inverse} />
            ) : null}
            <T v="btn" color="inverse" numberOfLines={1}>
              {action.label}
            </T>
          </Pressable>
        ) : null}
        {actions?.map(a => (
          <RoundButton
            key={a.label}
            icon={a.icon}
            onPress={a.onPress}
            label={a.label}
            filled={a.filled}
          />
        ))}
        {bell && bell.count > 0 ? (
          <View>
            <RoundButton
              icon="bell"
              onPress={bell.onPress}
              label={`${bell.count} unread notifications`}
            />
            {bell.count > 0 ? (
              <View style={styles.bellBadge} pointerEvents="none">
                <T v="badge" color="primary" align="center" numberOfLines={1}>
                  {bell.count > 99 ? '99+' : String(bell.count)}
                </T>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Screen (kept API; header rebuilt on AppHeader)                      */
/* ------------------------------------------------------------------ */

export type LiveState = {
  onReload: () => void;
  busy: boolean;
  failed: boolean;
  clock: string;
  syncBit: string;
};

export const Screen: React.FC<{
  children: React.ReactNode;
  title?: string;
  sub?: string;
  onBack?: () => void;
  dark?: boolean;
  scroll?: boolean;
  live?: boolean;
  mark?: boolean;
  mode?: RefreshMode;
  footer?: React.ReactNode;
  bell?: {count: number; onPress: () => void} | false;
  list?: boolean;
  liveState?: LiveState;
  compact?: boolean;
  headerAction?: {label: string; onPress: () => void; disabled?: boolean};
  toolbar?: React.ReactNode;
  toolbar2?: React.ReactNode;
}> = ({
  children,
  title,
  sub,
  onBack,
  dark,
  scroll = true,
  live,
  mode = 'sheets',
  footer,
  bell,
  list,
  liveState,
  headerAction,
  toolbar,
  toolbar2,
}) => {
  const edges = useEdges();
  const {gutter} = useLayout();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const liveOn = !!live;
  const internal = useLiveReload(liveOn && !list, mode);
  const {onReload, busy, failed, syncBit} = liveState ?? internal;
  const app = useAppData();
  // `go` rather than `navigation.navigate`: this shell is a tab root, so a bare
  // 'Notifications' would bubble to the tab navigator, which has no such route,
  // and be dropped. `go` resolves the owning tab.
  const go = useGo();
  const autoBell =
    liveOn && bell === undefined
      ? {
          count: app.unreadCount,
          onPress: () => go('Notifications'),
        }
      : bell === false
        ? undefined
        : bell;
  const [pulling, setPulling] = useState(false);
  const bg = dark ? color.scanBg : color.ground;
  const navSub = [sub, liveOn ? syncBit : ''].filter(Boolean).join(' · ');
  const onPull = async () => {
    setPulling(true);
    try {
      await onReload();
    } finally {
      setPulling(false);
    }
  };
  const syncState: SyncState | undefined = liveOn
    ? busy
      ? {kind: 'syncing'}
      : failed
        ? {kind: 'offline', onRetry: onReload}
        : {kind: 'live', clock: syncBit || ''}
    : undefined;

  return (
    <View style={[styles.screen, {backgroundColor: bg, paddingTop: 0}]}>
      {title ? (
        <AppHeader
          title={title}
          sub={navSub || undefined}
          onBack={onBack}
          action={headerAction}
          bell={autoBell && autoBell.count > 0 ? autoBell : undefined}
          syncState={syncState}
        />
      ) : null}
      {toolbar ? <Toolbar sticky={!!list}>{toolbar}</Toolbar> : null}
      {toolbar2 ? <Toolbar>{toolbar2}</Toolbar> : null}
      {scroll && !list ? (
        <ScrollView
          style={styles.body}
          contentContainerStyle={[styles.bodyGrow, {paddingHorizontal: gutter}]}
          {...scrollDefaults}
          refreshControl={
            liveOn ? (
              <RefreshControl
                {...refreshControlProps(color)}
                refreshing={pulling}
                onRefresh={onPull}
              />
            ) : undefined
          }>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.body, {paddingHorizontal: gutter}]}>{children}</View>
      )}
      {footer}
      <View style={{height: Math.max(edges.bottomInset, space.x2)}} />
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Toolbar                                                             */
/* ------------------------------------------------------------------ */

export const Toolbar: React.FC<{children: React.ReactNode; sticky?: boolean}> = ({
  children,
  sticky,
}) => {
  const {gutter} = useLayout();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.toolbar, {paddingHorizontal: gutter}, sticky && styles.toolbarSticky]}>{children}</View>
  );
};

/* ------------------------------------------------------------------ */
/* Stack — the only approved way to space siblings (gap, never margins) */
/* ------------------------------------------------------------------ */

export const Stack: React.FC<{
  gap?: 'x2' | 'x3' | 'x4';
  direction?: 'row' | 'column';
  children: React.ReactNode;
  style?: ViewStyle;
}> = ({gap = 'x3', direction = 'column', children, style}) => (
  <View
    style={[
      {
        flexDirection: direction,
        gap: gap === 'x2' ? space.x2 : gap === 'x4' ? space.x4 : space.x3,
      },
      style,
    ]}>
    {children}
  </View>
);

/* ------------------------------------------------------------------ */
/* SearchField                                                         */
/* ------------------------------------------------------------------ */

export const SearchField: React.FC<{
  value: string;
  onChange: (t: string) => void;
  placeholder: string;
  /**
   * The board mirrors a scan glyph at 14 from the right edge. It replaces the
   * clear affordance while the field is empty, matching the design.
   */
  onScan?: () => void;
}> = ({value, onChange, placeholder, onScan}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.search}>
      <Icon name="search" size={20} color={color.n600} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={color.n600}
        autoCapitalize="none"
        autoCorrect={false}
        style={[inputTextStyle(color), styles.searchInput]}
      />
      {value ? (
        <Pressable
          onPress={() => onChange('')}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          android_ripple={ripple(color)}
          style={state => [styles.clearBtn, pressedStyle('pill')(state)]}>
          <Icon name="x" size={20} color={color.n600} />
        </Pressable>
      ) : onScan ? (
        <Pressable
          onPress={onScan}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Scan"
          android_ripple={ripple(color)}
          style={state => [styles.clearBtn, pressedStyle('pill')(state)]}>
          <Icon name="scan-line" size={20} color={color.ink} />
        </Pressable>
      ) : null}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* ChipRow                                                             */
/* ------------------------------------------------------------------ */

export const ChipRow: React.FC<{
  items: Array<{label: string; value: string; count?: number}>;
  selected: string;
  onSelect: (value: string) => void;
}> = ({items, selected, onSelect}) => {
  const {color} = useTheme();
  const s = semantic(color);
  const styles = useThemedStyles(makeStyles);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipRow}>
      {items.map(it => {
        const on = it.value === selected;
        return (
          <Pressable
            key={it.value}
            onPress={() => onSelect(it.value)}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityState={{selected: on}}
            android_ripple={ripple(color)}
            style={state => [
              styles.chipPill,
              {borderColor: on ? color.ink : color.divider},
              on && {backgroundColor: s.text.primary},
              pressedStyle('pill')(state),
            ]}>
            <T v="chip" color={on ? 'inverse' : 'primary'}>
              {it.label}
              {it.count !== undefined ? ` · ${it.count}` : ''}
            </T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
};

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

const emphasisColor = (c: Colors, e: 'in' | 'out' | 'warn' | 'none') =>
  e === 'in'
    ? c.statusText.blue
    : e === 'out'
      ? c.statusText.red
      : e === 'warn'
        ? c.statusText.amber
        : null;

/** Map a v2 PillTone onto the design's status names. */
const pillStatus = (tone: PillTone): StatusName =>
  tone === 'in'
    ? 'blue'
    : tone === 'out'
      ? 'red'
      : tone === 'ok'
        ? 'green'
        : tone === 'warn'
          ? 'amber'
          : tone === 'bad'
            ? 'red'
            : 'grey';

export const Card: React.FC<{
  onPress?: () => void;
  emphasis?: 'in' | 'out' | 'warn' | 'none';
  /** Edge-to-edge list escape hatch: marginHorizontal: -gutter. Default false. */
  bleed?: boolean;
  /** Disable the default marginBottom: x3 inside tight lists. */
  gapless?: boolean;
  children: React.ReactNode;
}> = ({onPress, emphasis = 'none', bleed, gapless, children}) => {
  const {color} = useTheme();
  const {gutter} = useLayout();
  const styles = useThemedStyles(makeStyles);
  const stripe = emphasisColor(color, emphasis);
  const frame = [
    styles.card,
    !gapless && styles.cardGap,
    bleed && {marginHorizontal: -gutter},
  ];
  const inner = (
    <View style={styles.cardInner}>
      {stripe ? <View style={[styles.cardStripe, {backgroundColor: stripe}]} /> : null}
      <View style={styles.cardBody}>{children}</View>
      {onPress ? (
        <Icon name="chevron-right" size={20} color={color.n600} />
      ) : null}
    </View>
  );
  if (!onPress) {
    return <View style={frame}>{inner}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      android_ripple={cardRipple(color)}
      style={state => [frame, pressedStyle('card')(state)]}>
      {inner}
    </Pressable>
  );
};

/* ------------------------------------------------------------------ */
/* Row                                                                 */
/* ------------------------------------------------------------------ */

export const Row: React.FC<{
  leading?: React.ReactNode;
  title: string;
  sub?: string;
  trailing?: React.ReactNode;
  onPress?: () => void;
  /** Edge-to-edge escape hatch: marginHorizontal: -gutter. Default false. */
  bleed?: boolean;
}> = ({leading, title, sub, trailing, onPress, bleed}) => {
  const {color} = useTheme();
  const {gutter} = useLayout();
  const styles = useThemedStyles(makeStyles);
  const frame = [styles.row, bleed && {marginHorizontal: -gutter}];
  const inner = (
    <>
      {leading}
      <View style={styles.rowText}>
        <T v="h3" numberOfLines={1}>
          {title}
        </T>
        {sub ? (
          <T v="caption" color="secondary" numberOfLines={2}>
            {sub}
          </T>
        ) : null}
      </View>
      {trailing}
      {onPress ? (
        <Icon name="chevron-right" size={20} color={color.n600} />
      ) : null}
    </>
  );
  if (!onPress) {
    return <View style={frame}>{inner}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      android_ripple={rowRipple(color)}
      style={state => [frame, pressedStyle('row')(state)]}>
      {inner}
    </Pressable>
  );
};

/* ------------------------------------------------------------------ */
/* Numeral                                                             */
/* ------------------------------------------------------------------ */

export const Numeral: React.FC<{
  value: number;
  unit: string;
  size?: 'md' | 'lg';
}> = ({value, unit, size = 'md'}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.numeralWrap}>
      <T
        v={size === 'lg' ? 'numeralLg' : 'numeral'}
        align="right"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}>
        {value.toLocaleString('en-IN')}
      </T>
      <T v="caption" color="secondary" align="right" numberOfLines={1}>
        {unit}
      </T>
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Stat                                                                */
/* ------------------------------------------------------------------ */

export const Stat: React.FC<{
  label: string;
  value: string;
  unit?: string;
  onPress?: () => void;
}> = ({label, value, unit, onPress}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const inner = (
    <>
      <T v="caption" color="secondary" numberOfLines={1}>
        {label}
      </T>
      <T
        v="display"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}>
        {value}
      </T>
      {unit ? (
        <T v="caption" color="secondary" numberOfLines={1}>
          {unit}
        </T>
      ) : null}
    </>
  );
  if (!onPress) {
    return <View style={styles.stat}>{inner}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      android_ripple={cardRipple(color)}
      style={state => [styles.stat, pressedStyle('card')(state)]}>
      {inner}
    </Pressable>
  );
};

/* ------------------------------------------------------------------ */
/* Pill                                                                */
/* ------------------------------------------------------------------ */

export const Pill: React.FC<{text: string; tone?: PillTone}> = ({
  text,
  tone = 'neutral',
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  // Design status tag: 24 high, 12 pt caps on 0.6 tracking, tint fill with
  // matching status text. Never a solid saturated fill.
  const name = pillStatus(tone);
  const fg = color.statusText[name];
  return (
    <View style={[styles.pill, {backgroundColor: color.tint[name]}]}>
      <T v="tag" color="primary" numberOfLines={1} style={labelSmStyle(fg)}>
        {text}
      </T>
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* FillBar                                                             */
/* ------------------------------------------------------------------ */

/**
 * Fill level. The design's rule: Empty is muted, Low is amber, Half and High
 * are green, and Full is red — a full rack is a warning, not a success.
 *
 * Two details are measured, not inferred. Low fills **one** segment (not two),
 * and the filled amber is the palette's `statusIcon.amber` rather than the
 * darker `statusText.amber` used for amber *text*. The gauge is a graphic, so
 * it takes the icon tone. See `fillSegments` in tokens.ts.
 */
const FILL_WORDS = ['Empty', 'Low', 'Half', 'High', 'Full'] as const;

const fillLevelColor = (c: Colors, level: 0 | 1 | 2 | 3 | 4) =>
  level === 0
    ? c.n600
    : level === 1
      ? c.statusIcon.amber
      : level === 4
        ? c.statusText.red
        : c.statusText.green;

export const FillBar: React.FC<{level: 0 | 1 | 2 | 3 | 4; showWord?: boolean}> = ({
  level,
  showWord,
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const levelColor = fillLevelColor(color, level);
  const filledCount = fillSegments[level];
  return (
    <View style={styles.fillWrap}>
      <View style={styles.fillSegs}>
        {[0, 1, 2, 3, 4].map(i => (
          <View
            key={i}
            style={[
              styles.fillSeg,
              {
                backgroundColor:
                  i < filledCount ? levelColor : color.n200,
              },
            ]}
          />
        ))}
      </View>
      {showWord ? (
        <T v="caption" color="secondary">
          {FILL_WORDS[level]}
        </T>
      ) : null}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* SectionHeader                                                       */
/* ------------------------------------------------------------------ */

export const SectionHeader: React.FC<{title: string; meta?: string}> = ({
  title,
  meta,
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.sectionHeader}>
      <T v="label" color="primary" numberOfLines={1}>
        {title}
      </T>
      {meta ? (
        <T v="caption" color="secondary" numberOfLines={1}>
          {meta}
        </T>
      ) : null}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* EmptyState                                                          */
/* ------------------------------------------------------------------ */

export const EmptyState: React.FC<{
  icon: IconName;
  title: string;
  body?: string;
  action?: {label: string; onPress: () => void};
}> = ({icon, title, body, action}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.empty}>
      <Icon name={icon} size={32} color={color.n600} />
      <T v="h3" align="center">
        {title}
      </T>
      {body ? (
        <T v="body" color="secondary" align="center">
          {body}
        </T>
      ) : null}
      {action ? (
        <View style={styles.emptyAction}>
          <PrimaryButton label={action.label} onPress={action.onPress} />
        </View>
      ) : null}
    </View>
  );
};

/**
 * Toggle — 52 x 32, radius 16, green when on and the hairline grey when off.
 * Measured on the Components board. Used by setting rows (Gun capture).
 */
export const Toggle: React.FC<{
  value: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}> = ({value, onChange, label, disabled}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={disabled ? undefined : () => onChange(!value)}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{checked: value, disabled: !!disabled}}
      android_ripple={ripple(color)}
      style={[styles.toggleTrack, value ? styles.toggleTrackOn : null]}>
      <View style={[styles.toggleKnob, value ? styles.toggleKnobOn : null]} />
    </Pressable>
  );
};

/**
 * Success plate — the 72 px green disc the scan viewfinder shows on a
 * successful read. Green circle, white check.
 */
export const SuccessPlate: React.FC<{size?: number}> = ({size = 72}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      style={[
        styles.successPlate,
        {width: size, height: size, borderRadius: size / 2},
      ]}>
      <Icon name="check" size={32} color={color.white} />
    </View>
  );
};

/**
 * Outlined tag — white fill with a hairline ink border. Used where a status
 * word would be noise: a sheet number, a zone code. The design shows
 * `IN-0042` and `ZONE C` in this form.
 */
export const OutlinedTag: React.FC<{text: string}> = ({text}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.outlinedTag}>
      <T v="tag" color="primary" numberOfLines={1}>
        {text}
      </T>
    </View>
  );
};

/**
 * Child header — the picker shell. A round close on the left, a centred caps
 * label, a round overflow on the right. The label uses the `child` role
 * (13/16 caps on 0.8 tracking; 15/20 on the picker scale).
 */
export const ChildHeader: React.FC<{
  label: string;
  onClose: () => void;
  onMore?: () => void;
  /**
   * The top safe-area inset. `AppHeader` passes it; it defaults to 0 so a
   * specimen drawn mid-scroll (the Gallery board) carries no notch padding.
   */
  topInset?: number;
}> = ({label, onClose, onMore, topInset = 0}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.header, {paddingTop: topInset}, styles.childHeaderRow]}>
      <RoundButton icon="x" onPress={onClose} label="Close" />
      <View style={styles.childHeaderLabel}>
        <T v="label" color="primary" align="center" numberOfLines={1}>
          {label}
        </T>
      </View>
      {onMore ? (
        <RoundButton icon="more-horizontal" onPress={onMore} label="More" />
      ) : (
        <View style={styles.iconBtn} />
      )}
    </View>
  );
};

/**
 * Inverted header — the ink sheet header used on detail screens. Carries the
 * back and overflow round buttons, the title, status tags, a meta line and a
 * trailing unit pill on the on-ink surface.
 */
export const InvertedHeader: React.FC<{
  title: string;
  tags?: string[];
  meta?: string;
  trailing?: string;
  onBack?: () => void;
  onMore?: () => void;
  /** Top safe-area inset, owned by `AppHeader`. Defaults to 0. */
  topInset?: number;
}> = ({title, tags, meta, trailing, onBack, onMore, topInset = 0}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.inverted, {paddingTop: space.x4 + topInset}]}>
      <View style={styles.invertedRow}>
        {onBack ? (
          <RoundButton icon="chevron-left" onPress={onBack} label="Back" onInk />
        ) : (
          <View style={styles.iconBtn} />
        )}
        {onMore ? (
          <RoundButton icon="info" onPress={onMore} label="More" onInk />
        ) : null}
      </View>
      <View style={styles.invertedTitle}>
        <T v="h2" color="inverse" numberOfLines={1}>
          {title}
        </T>
      </View>
      {tags && tags.length ? (
        <Stack direction="row" gap="x2" style={styles.invertedTags}>
          {tags.map(t => (
            <Pill key={t} text={t} tone={toneForTag(t)} />
          ))}
        </Stack>
      ) : null}
      <View style={styles.invertedFooter}>
        {meta ? (
          <T v="caption" color="inverse" numberOfLines={1}>
            {meta}
          </T>
        ) : null}
        {trailing ? (
          <View style={styles.invertedPill}>
            <T v="caption" color="primary" numberOfLines={1}>
              {trailing}
            </T>
          </View>
        ) : null}
      </View>
    </View>
  );
};

/** Map a status word to its PillTone, using the design's tag table. */
export const toneForTag = (word: string): PillTone => {
  const name = tagTone[word.toUpperCase() as keyof typeof tagTone] ?? 'grey';
  return name === 'blue'
    ? 'in'
    : name === 'red'
      ? 'out'
      : name === 'green'
        ? 'ok'
        : name === 'amber'
          ? 'warn'
          : 'neutral';
};

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

export const PrimaryButton: React.FC<{
  label: string;
  onPress: () => void;
  /** @deprecated The design has no coloured CTA — the solid ink pill is the
   *  only primary. Retained so existing callers keep compiling. */
  tone?: 'accent' | 'ink';
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  /** 88-high variant — the Home quick-action tile. */
  tall?: boolean;
  /** @deprecated — use `tall`. */
  ink?: boolean;
  /** @deprecated — size is fixed. */
  size?: 'lg' | 'md';
  /**
   * The board shows three pills: `solid` (ink fill), `outline` (white +
   * hairline) and `destructive` (white + hairline with a red label). Only the
   * label changes on destructive — the pill is deliberately not red.
   */
  variant?: 'solid' | 'outline' | 'destructive';
}> = ({label, onPress, tone, icon, disabled, busy, tall, size, variant}) => {
  const {color} = useTheme();
  // Primary = solid ink pill, white label. There is no accent fill.
  const outline = variant === 'outline' || tone === 'accent';
  const destructive = variant === 'destructive';
  return (
    <Pressable
      onPress={disabled || busy ? undefined : onPress}
      disabled={disabled || busy}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: !!disabled, busy: !!busy}}
      android_ripple={ripple(color)}
      style={state => [
        ...primaryButtonStyle(color, {
          outline,
          destructive,
          tall,
          md: size === 'md',
          disabled: !!disabled,
          busy: !!busy,
        }),
        pressedStyle('pill')(state),
      ]}>
      {busy ? (
        <ActivityIndicator size="small" color={color.onInk} />
      ) : (
        <>
          {icon ? (
            <Icon
              name={icon}
              size={buttonMetrics.roundIcon}
              color={disabled ? color.n700 : outline ? color.ink : color.onInk}
            />
          ) : null}
          <T
            v="btn"
            color={
              disabled
                ? 'secondary'
                : destructive
                  ? 'bad'
                  : outline
                    ? 'primary'
                    : 'inverse'
            }
            align="center"
            numberOfLines={1}>
            {label}
          </T>
        </>
      )}
    </Pressable>
  );
};

/**
 * Tertiary — a bare icon and label with no pill at all. The board shows it for
 * low-emphasis in-row actions (`Report a problem`).
 */
export const TertiaryButton: React.FC<{
  label: string;
  onPress: () => void;
  icon?: IconName;
  disabled?: boolean;
  destructive?: boolean;
}> = ({label, onPress, icon, disabled, destructive}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: !!disabled}}
      android_ripple={ripple(color)}
      style={state => [
        styles.tertiary,
        disabled && styles.disabled,
        pressedStyle('pill')(state),
      ]}>
      {icon ? (
        <Icon
          name={icon}
          size={buttonMetrics.roundIcon}
          color={
            disabled
              ? color.n700
              : destructive
                ? color.statusText.red
                : color.ink
          }
        />
      ) : null}
      <T
        v="btn"
        color={disabled ? 'secondary' : destructive ? 'bad' : 'primary'}
        numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
};

export const SecondaryButton: React.FC<{
  label: string;
  onPress: () => void;
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
}> = ({label, onPress, icon, disabled, busy}) => {
  const {color} = useTheme();
  // Secondary = white pill, hairline ink border.
  return (
    <Pressable
      onPress={disabled || busy ? undefined : onPress}
      disabled={disabled || busy}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: !!disabled, busy: !!busy}}
      android_ripple={ripple(color)}
      style={state => [
        ...secondaryButtonStyle(color, {disabled: !!disabled, busy: !!busy}),
        pressedStyle('pill')(state),
      ]}>
      {busy ? (
        <ActivityIndicator size="small" color={color.ink} />
      ) : (
        <>
          {icon ? (
            <Icon
              name={icon}
              size={buttonMetrics.roundIcon}
              color={disabled ? color.n700 : color.ink}
            />
          ) : null}
          <T
            v="btn"
            color={disabled ? 'secondary' : 'primary'}
            align="center"
            numberOfLines={1}>
            {label}
          </T>
        </>
      )}
    </Pressable>
  );
};

/**
 * Round icon button — a bordered 40 px disc with a 20 px glyph, sitting in a
 * 48 px hit area that overhangs by 4. Header actions, row chevrons and the
 * sheet close all use this.
 */
export const RoundButton: React.FC<{
  icon: IconName;
  onPress: () => void;
  label: string;
  disabled?: boolean;
  /** Ink disc with a white glyph. */
  filled?: boolean;
  /**
   * The board shows four discs: the default (white + hairline), `filled`
   * (ink), `muted` (sunken, for a sheet close) and `onInk` (transparent with a
   * 45 % white ring, for use on an ink surface).
   */
  onInk?: boolean;
  muted?: boolean;
}> = ({icon, onPress, label, disabled, filled, onInk, muted}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      hitSlop={Math.round(
        (buttonMetrics.roundHit - buttonMetrics.roundButton) / 2,
      )}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: !!disabled}}
      android_ripple={iconRipple(color)}
      style={state => [
        styles.roundBtnHit,
        styles.roundBtn,
        filled && styles.roundBtnFilled,
        muted && styles.roundBtnMuted,
        onInk && styles.roundBtnOnInk,
        disabled && styles.disabled,
        pressedStyle('icon')(state),
      ]}>
      <Icon
        name={icon}
        size={buttonMetrics.roundIcon}
        color={
          disabled
            ? color.n700
            : onInk
              ? onInkToken.text
              : filled
                ? color.onInk
                : color.ink
        }
      />
    </Pressable>
  );
};

/**
 * Optical cap-centring for the picker rack code. The design's stated
 * exception: the 32 pt code in a 52 px pill is cap-centred, because the usual
 * 0.62 x baseline ratio would sit it 5 px high.
 */
const rackCodeStyle = (h: number) => {
  const off = pillCentring.offset(h, 32);
  return {
    includeFontPadding: false,
    ...(off !== 0 ? {marginTop: off} : null),
  };
};

/**
 * The rack code as an outlined black pill — 28 high on staff, 52 on picker
 * with a 3 px ring. This is the app's most recognisable element.
 */
export const RackPill: React.FC<{code: string; picker?: boolean}> = ({
  code,
  picker,
}) => {
  const styles = useThemedStyles(makeStyles);
  const h = picker ? buttonMetrics.rackPicker : buttonMetrics.rackStaff;
  return (
    <View style={[styles.rackPill, {height: h, borderWidth: 2}]}>
      <T
        v="code"
        scale={picker ? 'picker' : 'staff'}
        align="center"
        numberOfLines={1}
        style={picker ? rackCodeStyle(h) : undefined}>
        {code}
      </T>
    </View>
  );
};

/** Progress bar — 4 high, radius 2, green fill on the grey track. */
export const Progress: React.FC<{value: number}> = ({value}) => {
  const styles = useThemedStyles(makeStyles);
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View style={styles.progressTrack}>
      <View
        style={[styles.progressFill, {width: `${pct * 100}%`}]}
        accessibilityRole="progressbar"
      />
      <View pointerEvents="none" style={StyleSheet.absoluteFill} />
    </View>
  );
};

/**
 * The five-item tab bar — green icon, label and a 4 px dot for the active
 * item. The app currently navigates with a native stack, so nothing is wired
 * to this yet; it exists so the Gallery shows the real anatomy and the shell
 * can adopt it.
 */
export const TabBar: React.FC<{
  items: Array<{key: string; label: string; icon: IconName}>;
  active: string;
  onSelect: (key: string) => void;
}> = ({items, active, onSelect}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.tabBar}>
      {items.map(it => {
        const on = it.key === active;
        return (
          <Pressable
            key={it.key}
            onPress={() => onSelect(it.key)}
            accessibilityRole="tab"
            accessibilityLabel={it.label}
            accessibilityState={{selected: on}}
            android_ripple={ripple(color)}
            style={styles.tabItem}>
            <Icon
              name={it.icon}
              size={buttonMetrics.tabIcon}
              color={on ? color.statusText.green : color.n700}
            />
            <T
              v="tab"
              color={on ? 'ok' : 'secondary'}
              align="center"
              numberOfLines={1}>
              {it.label}
            </T>
            <View
              style={[
                styles.tabDot,
                {
                  backgroundColor: on ? color.statusText.green : 'transparent',
                },
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
};



export const TextButton: React.FC<{
  label: string;
  onPress: () => void;
  disabled?: boolean;
}> = ({label, onPress, disabled}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      hitSlop={{top: 8, bottom: 8, left: 12, right: 12}}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: !!disabled}}
      android_ripple={ripple(color)}
      style={state => [
        styles.textBtn,
        disabled && styles.textBtnDisabled,
        pressedStyle('pill')(state),
      ]}>
      <T v="btn" color={disabled ? 'secondary' : 'primary'} align="center" numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
};

/* ------------------------------------------------------------------ */
/* BottomBar (flow screens only — single primary CTA)                  */
/* ------------------------------------------------------------------ */

export const BottomBar: React.FC<{children: React.ReactNode}> = ({children}) => {
  const edges = useEdges();
  const {gutter} = useLayout();
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      style={[
        styles.bottomBar,
        {
          paddingHorizontal: gutter,
          // The merged inset clears the iOS home indicator and the Android
          // navigation bar with one number.
          paddingBottom: Math.max(edges.bottomInset, space.x3),
        },
      ]}>
      {children}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Field                                                               */
/* ------------------------------------------------------------------ */

export const Field: React.FC<
  Omit<TextInputProps, 'onChange'> & {
    label?: string;
    /** New API. */
    value?: string;
    /** New API. */
    onChange?: (t: string) => void;
    /** New API: keyboard shortcut. */
    keyboard?: TextInputProps['keyboardType'];
    /** New API. */
    error?: string;
    /** New API. */
    helper?: string;
    /** New API: sunken background + secondary text, not editable. */
    disabled?: boolean;
    /** @deprecated — layout only. Kept for Prompt 17–20 migration. */
    height?: number;
    /** @deprecated — use Row/Card composition instead. */
    aside?: React.ReactNode;
  }
> = ({
  label,
  value,
  onChange,
  keyboard,
  error,
  helper,
  disabled,
  height = 48,
  aside,
  style,
  editable,
  onChangeText,
  onFocus,
  onBlur,
  ...rest
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [focused, setFocused] = useState(false);
  return (
    <View>
      {label ? (
        <T v="label" color="secondary" numberOfLines={1}>
          {label}
        </T>
      ) : null}
      <View style={[aside ? styles.fieldRow : undefined, label ? styles.fieldGap : undefined]}>
        <TextInput
          value={value}
          onChangeText={onChange ?? onChangeText}
          keyboardType={keyboard ?? rest.keyboardType}
          placeholderTextColor={color.n600}
          editable={disabled ? false : editable}
          accessibilityState={{disabled: !!disabled}}
          onFocus={e => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            inputTextStyle(color),
            disabled && {color: color.n700},
            styles.field,
            {height},
            focused && !disabled && styles.fieldFocused,
            error && styles.fieldError,
            disabled && styles.fieldDisabled,
            aside ? styles.fieldFlex : null,
            style,
          ]}
          {...rest}
        />
        {aside}
      </View>
      {error ? (
        <T v="caption" color="accent">
          {error}
        </T>
      ) : helper ? (
        <T v="caption" color="secondary">
          {helper}
        </T>
      ) : null}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Stepper                                                             */
/* ------------------------------------------------------------------ */

const repeat = (fn: () => void) => {
  const t = setInterval(fn, 90);
  return () => clearInterval(t);
};

export const Stepper: React.FC<{
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  big?: boolean;
}> = ({value, onChange, min, max, step = 1, big}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const timer = useRef<(() => void) | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const stop = () => {
    timer.current?.();
    timer.current = null;
  };
  const btn = (dir: 1 | -1, glyph: IconName, a11y: string) => (
    <Pressable
      onPress={() => onChange(clamp(value + dir * step))}
      onLongPress={() => {
        timer.current = repeat(() => onChange(clamp(value + dir * step)));
      }}
      onPressOut={stop}
      disabled={(dir === 1 && value >= max) || (dir === -1 && value <= min)}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      android_ripple={ripple(color)}
      style={state => [
        big ? styles.stepBig : styles.step,
        pressedStyle('pill')(state),
      ]}>
      <Icon name={glyph} size={big ? 32 : 20} color={color.ink} />
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {btn(-1, 'minus', 'Decrease')}
      <View style={big ? styles.stepValueBig : styles.stepValue}>
        <T
          v={big ? 'hero' : 'numeral'}
          align="center"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}>
          {value.toLocaleString('en-IN')}
        </T>
      </View>
      {btn(1, 'plus', 'Increase')}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Segmented                                                           */
/* ------------------------------------------------------------------ */

export const Segmented: React.FC<{
  options: Array<{label: string; value: string}>;
  value: string;
  onChange: (v: string) => void;
}> = ({options, value, onChange}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.segmented}>
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityState={{selected: on}}
            android_ripple={ripple(color)}
            style={state => [
              styles.segment,
              on && {backgroundColor: color.ink},
              pressedStyle('pill')(state),
            ]}>
            <T v="chip" color={on ? 'inverse' : 'primary'} align="center" numberOfLines={1}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Banner + Toast                                                      */
/* ------------------------------------------------------------------ */

export const Banner: React.FC<{
  tone: PillTone;
  text: string;
  /** Glyph in the 36 px tinted circle. Defaults to the tone's icon. */
  icon?: IconName;
  /** Optional second line under the text. */
  sub?: string;
  /** Optional trailing action, e.g. `Retry`. */
  action?: {label: string; onPress: () => void};
  onDismiss?: () => void;
}> = ({tone, text, icon, sub, action, onDismiss}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const name = pillStatus(tone);
  const stripe = color.statusText[name];
  const glyph: IconName =
    icon ??
    (name === 'red'
      ? 'alert-triangle'
      : name === 'amber'
        ? 'refresh-cw'
        : name === 'green'
          ? 'check'
          : 'info');
  return (
    <View style={styles.banner}>
      <View style={[styles.bannerIcon, {backgroundColor: color.tint[name]}]}>
        <Icon name={glyph} size={20} color={stripe} />
      </View>
      <View style={styles.bannerText}>
        <T v="body">{text}</T>
        {sub ? (
          <T v="caption" color="secondary" numberOfLines={1}>
            {sub}
          </T>
        ) : null}
      </View>
      {action ? (
        <Pressable
          onPress={action.onPress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          android_ripple={cardRipple(color)}
          style={state => [styles.bannerAction, pressedStyle('card')(state)]}>
          <T v="btn2" color="primary">
            {action.label}
          </T>
        </Pressable>
      ) : null}
      {onDismiss ? (
        <Pressable
          onPress={onDismiss}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          android_ripple={ripple(color)}
          style={state => [styles.clearBtn, pressedStyle('card')(state)]}>
          <Icon name="x" size={20} color={color.n600} />
        </Pressable>
      ) : null}
    </View>
  );
};

export const Toast: React.FC<{text: string | null}> = ({text}) => {
  const styles = useThemedStyles(makeStyles);
  if (!text) return null;
  return (
    <View pointerEvents="none" style={styles.toastWrap}>
      <View style={styles.toast}>
        <T v="body" color="inverse">
          {text}
        </T>
      </View>
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* BottomSheet (replaces ActionSheet/ReasonSheet visuals)              */
/* ------------------------------------------------------------------ */

export const BottomSheet: React.FC<{
  title?: string;
  children: React.ReactNode;
  onClose: () => void;
  /** Ordered shortest to tallest. Defaults to `['content']`. */
  detents?: Detent[];
  /** The platform sheet is mounted only when visible; this stays true. */
  visible?: boolean;
}> = ({title, children, onClose, detents, visible = true}) => (
  <PlatformSheet
    visible={visible}
    onClose={onClose}
    title={title}
    detents={detents}>
    {children}
  </PlatformSheet>
);

export const BottomSheetAction: React.FC<{
  label: string;
  kind?: 'accent' | 'plain';
  onPress: () => void;
}> = ({label, kind = 'plain', onPress}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const accent = kind === 'accent';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      android_ripple={ripple(color)}
      style={state => [
        styles.sheetAction,
        accent && styles.sheetActionDestructive,
        pressedStyle('row')(state),
      ]}>
      <T v="btn" color={accent ? 'bad' : 'primary'}>
        {label}
      </T>
    </Pressable>
  );
};

/* ------------------------------------------------------------------ */
/* Skeleton                                                            */
/* ------------------------------------------------------------------ */

export const Skeleton: React.FC<{h: number; w?: number | `${number}%`}> = ({h, w = '100%'}) => {
  const {color} = useTheme();
  return <View style={{height: h, width: w, backgroundColor: color.n200}} />;
};

/* ------------------------------------------------------------------ */
/* Deprecated wrappers — thin bridges so the app compiles unchanged.   */
/* Prompts 17–20 delete them screen by screen; Prompt 20 removes them.*/
/* ------------------------------------------------------------------ */

/** @deprecated — use SectionHeader instead. */
export const Kicker: React.FC<{children: string; pad?: boolean}> = ({children, pad}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={pad ? styles.kickerPad : undefined}>
      <SectionHeader title={children} />
    </View>
  );
};

/** @deprecated — separation is by surface colour + 1px borders. */
export const Hairline: React.FC<{thick?: boolean}> = ({thick}) => {
  const styles = useThemedStyles(makeStyles);
  return <View style={[styles.hair, thick && styles.hairThick]} />;
};

/** @deprecated — use ChipRow instead. */
export const Chip: React.FC<{label: string; on: boolean; onPress: () => void}> = ({
  label,
  on,
  onPress,
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{selected: on}}
      android_ripple={ripple(color)}
      style={state => [
        styles.chipLegacy,
        {borderColor: on ? color.ink : color.divider},
        on && {backgroundColor: color.ink},
        pressedStyle('pill')(state),
      ]}>
      <T v="chip" color={on ? 'inverse' : 'primary'}>
        {label}
      </T>
    </Pressable>
  );
};

/** @deprecated — use SearchField instead. */
export const SearchBar: React.FC<{
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  right?: React.ReactNode;
  compact?: boolean;
  style?: ViewStyle;
}> = ({value, onChangeText, placeholder, right, compact, style}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.searchLegacy, compact && styles.searchLegacyCompact, style]}>
      <View style={styles.searchLegacyFlex}>
        <SearchField value={value} onChange={onChangeText} placeholder={placeholder} />
      </View>
      {right}
    </View>
  );
};

/** @deprecated — use Banner tone="warn" instead. */
export const EmptyWarn: React.FC<{text: string}> = ({text}) => (
  <Banner tone="warn" text={text} />
);

/** @deprecated — use Card instead. */
export const DashedNote: React.FC<{text: string}> = ({text}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.dash}>
      <T v="body" color="secondary">
        {text}
      </T>
    </View>
  );
};

/** @deprecated — use SecondaryButton instead. */
export const OutlineButton: React.FC<{
  label: string;
  meta?: string;
  onPress: () => void;
}> = ({label, meta, onPress}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      android_ripple={ripple(color)}
      style={state => [styles.outlineLegacy, pressedStyle('pill')(state)]}>
      <T v="h2" numberOfLines={1}>
        {label}
      </T>
      {meta ? (
        <T v="caption" color="secondary" numberOfLines={1}>
          {meta}
        </T>
      ) : null}
    </Pressable>
  );
};

export const ScanMark: React.FC<{size?: number; color?: string}> = ({
  size = 18,
  color: stroke,
}) => {
  const {color} = useTheme();
  const ink = stroke || color.ink;
  const arm = Math.round(size * 0.36);
  const w = 1.5;
  const corner = (top: boolean, left: boolean) =>
    ({
      position: 'absolute' as const,
      width: arm,
      height: arm,
      borderColor: ink,
      ...(top ? {top: 0, borderTopWidth: w} : {bottom: 0, borderBottomWidth: w}),
      ...(left ? {left: 0, borderLeftWidth: w} : {right: 0, borderRightWidth: w}),
    });
  return (
    <View style={{width: size, height: size}}>
      <View style={corner(true, true)} />
      <View style={corner(true, false)} />
      <View style={corner(false, true)} />
      <View style={corner(false, false)} />
    </View>
  );
};

export const rowHit: ViewStyle = {minHeight: 48};

/**
 * Layout and colour only. No `fontSize`/`fontFamily` literals here — type
 * comes from `<T>` and the token scales. Everything is on the 4 dp grid.
 *
 * The design's core move: **no elevation anywhere**. Cards are white with a
 * 1 px grey border and a 20 px radius. The page background is white
 * too, so cards are separated by their border, never by a shadow or a fill.
 * The bottom sheet is the single shadow in the whole app.
 */
const makeStyles = (color: Colors) => {
  // Everything resolves through the palette so the dark scheme keeps working.
  // `mono`/`statusTokens` are the light-mode source of truth and are mirrored
  // into `Colors` by src/theme/index.ts.
  return {
    screen: {flex: 1},
    body: {flex: 1},
    bodyGrow: {flexGrow: 1},

    /* AppHeader — white, hairline under, no shadow. */
    header: {
      backgroundColor: color.paper,
      borderBottomWidth: 1,
      borderBottomColor: color.divider,
    },
    headerRow: {
      minHeight: buttonMetrics.headerRow + space.x5,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x3,
      paddingVertical: space.x4,
    },
    headerText: {flex: 1, minWidth: 0, justifyContent: 'center' as const},

    /* 48 hit area holding a 40 disc that overhangs by 4. */
    iconBtn: {
      width: buttonMetrics.roundHit,
      height: buttonMetrics.roundHit,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    iconBtnSm: {
      width: buttonMetrics.roundHit,
      height: buttonMetrics.roundHit,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      marginRight: -space.x3,
    },
    /* The 40 px bordered disc. */
    roundBtnHit: {
      width: buttonMetrics.roundHit,
      height: buttonMetrics.roundHit,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    roundBtn: {
      width: buttonMetrics.roundButton,
      height: buttonMetrics.roundButton,
      borderRadius: buttonMetrics.roundButton / 2,
      borderWidth: 1,
      borderColor: color.divider,
      backgroundColor: color.paper,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    roundBtnFilled: {
      backgroundColor: color.ink,
      borderColor: color.ink,
    },
    /** Sunken disc, for a sheet close. */
    roundBtnMuted: {
      backgroundColor: color.sunken,
      borderColor: color.sunken,
    },
    /** Transparent disc with a 45 % white ring, for use on ink. */
    roundBtnOnInk: {
      backgroundColor: 'transparent',
      borderColor: onInkRing,
    },
    /* Toggle — 52 x 32, radius 16. */
    toggleTrack: {
      width: 52,
      height: 32,
      borderRadius: 16,
      padding: 3,
      justifyContent: 'center',
      backgroundColor: color.divider,
    },
    toggleTrackOn: {backgroundColor: color.statusText.green},
    toggleKnob: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: color.paper,
    },
    toggleKnobOn: {alignSelf: 'flex-end'},
    /* Success plate — the green disc on a successful scan read. */
    successPlate: {
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      backgroundColor: color.statusText.green,
    },
    /* Outlined tag — white with a hairline ink ring. */
    outlinedTag: {
      height: buttonMetrics.tag,
      paddingHorizontal: buttonMetrics.tagPadding,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: color.ink,
      backgroundColor: color.paper,
      justifyContent: 'center' as const,
      alignItems: 'center' as const,
      alignSelf: 'flex-start' as const,
    },
    /* Child header — close left, caps label centred, overflow right. */
    childHeaderRow: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
      gap: space.x2,
      paddingHorizontal: space.x3,
      paddingVertical: space.x2,
    },
    childHeaderLabel: {flex: 1, alignItems: 'center' as const},
    /** The child's second row: left context, right count. */
    childCaptionRow: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
      gap: space.x3,
      paddingHorizontal: space.x5,
      paddingBottom: space.x3,
    },
    childCaptionSpacer: {flex: 1},
    /* Inverted header — the ink sheet header. */
    inverted: {
      backgroundColor: color.ink,
      borderBottomLeftRadius: radius.invertedHeaderBottom,
      borderBottomRightRadius: radius.invertedHeaderBottom,
      padding: space.x4,
      gap: space.x2,
    },
    invertedRow: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
    },
    invertedTitle: {paddingTop: space.x2},
    invertedTags: {flexDirection: 'row' as const, gap: space.x2},
    invertedFooter: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
      gap: space.x3,
      paddingTop: space.x2,
    },
    invertedPill: {
      borderRadius: radius.pill,
      backgroundColor: color.paper,
      paddingHorizontal: space.x3,
      paddingVertical: space.x1,
    },
    /* Notification badge — a red dot, top-right of the disc. */
    bellBadge: {
      position: 'absolute' as const,
      top: 4,
      right: 4,
      minWidth: 20,
      height: 20,
      paddingHorizontal: 5,
      borderRadius: 10,
      backgroundColor: color.badgeAlert,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    headerAction: {
      minHeight: buttonMetrics.roundButton,
      paddingHorizontal: space.x4,
      borderRadius: radius.pill,
      backgroundColor: color.ink,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: space.x2,
    },

    /* Toolbar */
    toolbar: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x2,
      paddingVertical: space.x3,
      borderBottomWidth: 1,
      borderBottomColor: color.divider,
      backgroundColor: color.paper,
    },
    toolbarSticky: {borderBottomWidth: 1},

    /* Search — 48 high, 16 radius, icon 20 inset 14 from each end. */
    search: {
      height: buttonMetrics.search,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x2,
      paddingHorizontal: buttonMetrics.searchInset,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: color.divider,
      backgroundColor: color.paper,
    },
    searchInput: {flex: 1, minWidth: 0, paddingVertical: 0},
    clearBtn: {
      width: buttonMetrics.roundHit,
      height: buttonMetrics.roundHit,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      marginRight: -space.x3,
    },

    /* Chips — 40 high pills, 48 tap target. */
    chipRow: {gap: space.x2, paddingVertical: space.x2},
    chipPill: {
      height: buttonMetrics.chip,
      paddingHorizontal: buttonMetrics.chipPadding,
      borderRadius: radius.pill,
      borderWidth: 1,
      justifyContent: 'center' as const,
      alignItems: 'center' as const,
    },
    chipLegacy: {
      minHeight: buttonMetrics.chipHit,
      paddingVertical: space.x2,
      paddingHorizontal: space.x3,
      borderRadius: radius.pill,
      borderWidth: 1,
      justifyContent: 'center' as const,
    },

    /* Card — 20 radius, 1 px border, no shadow. The whole visual system. */
    card: {
      backgroundColor: color.paper,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: color.divider,
      overflow: 'hidden' as const,
    },
    cardGap: {marginBottom: layout.cardGap},
    cardInner: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x3,
    },
    cardStripe: {width: 4, alignSelf: 'stretch' as const},
    cardBody: {flex: 1, minWidth: 0, padding: layout.cardPadding},

    /* Row — 48 min, 12 between icon and text. */
    row: {
      minHeight: 48,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: layoutIconToText,
      paddingHorizontal: space.x4,
      paddingVertical: space.x2,
    },
    rowText: {flex: 1, minWidth: 0},
    /** 20 px glyph in a 36 px circle. */
    listIconFrame: {
      width: buttonMetrics.listIconFrame,
      height: buttonMetrics.listIconFrame,
      borderRadius: buttonMetrics.listIconFrame / 2,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      flexShrink: 0,
    },

    numeralWrap: {alignItems: 'flex-end' as const, minWidth: 72},
    stat: {flex: 1, minWidth: 0, gap: space.x1},

    /* Tag — 24 high, fully rounded, tint fill, 10 px sides (measured). */
    pill: {
      height: buttonMetrics.tag,
      paddingHorizontal: buttonMetrics.tagPadding,
      borderRadius: radius.pill,
      justifyContent: 'center' as const,
      alignItems: 'center' as const,
      alignSelf: 'flex-start' as const,
    },

    /* Rack code — outlined black pill. */
    rackPill: {
      borderRadius: radius.pill,
      borderColor: color.ink,
      backgroundColor: color.paper,
      paddingHorizontal: space.x4,
      justifyContent: 'center' as const,
      alignItems: 'center' as const,
      alignSelf: 'flex-start' as const,
    },

    /* Progress — 4 high, radius 2. */
    progressTrack: {
      height: buttonMetrics.progress,
      borderRadius: buttonMetrics.progress / 2,
      backgroundColor: color.n200,
      overflow: 'hidden' as const,
      flexDirection: 'row' as const,
    },
    progressFill: {
      height: buttonMetrics.progress,
      borderRadius: buttonMetrics.progress / 2,
      backgroundColor: color.statusText.green,
    },

    /* Tab bar — 56 high, green active icon + label + a 4 px dot. */
    tabBar: {
      height: buttonMetrics.tabBar,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      borderTopWidth: 1,
      borderTopColor: color.divider,
      backgroundColor: color.paper,
    },
    tabItem: {
      flex: 1,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: 2,
      paddingTop: space.x2,
    },
    tabDot: {
      width: buttonMetrics.tabDot,
      height: buttonMetrics.tabDot,
      borderRadius: buttonMetrics.tabDot / 2,
    },

    /* FillBar — five small blocks on the grey track. */
    fillWrap: {gap: space.x1},
    fillSegs: {flexDirection: 'row' as const, gap: space.x1},
    fillSeg: {width: 16, height: 8, borderRadius: 2},

    /* SectionHeader — 13 pt caps on 0.8 tracking, ink, with 24 above. */
    sectionHeader: {
      paddingTop: space.x6,
      paddingBottom: space.x2,
      gap: 2,
    },

    /* Empty */
    empty: {
      flex: 1,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: space.x3,
      padding: space.x8,
    },
    emptyAction: {alignSelf: 'stretch' as const},

    /**
     * Every button's geometry lives in `ui/buttonStyle`, where a test can
     * assert the resolved height and the absence of `flex`. Spreading keeps
     * `styles.primary` and friends working here without a second copy.
     */
    ...buttonStyles(color),

    disabled: {opacity: 0.55},

    /* BottomBar — white, hairline top, no shadow. */
    bottomBar: {
      backgroundColor: color.paper,
      borderTopWidth: 1,
      borderTopColor: color.divider,
      paddingTop: space.x3,
    },

    /* Field — 48 high, 16 radius. */
    fieldGap: {marginTop: space.x2},
    fieldRow: {
      flexDirection: 'row' as const,
      alignItems: 'stretch' as const,
      gap: space.x2,
    },
    fieldFlex: {flex: 1, minWidth: 0},
    field: {
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: color.divider,
      backgroundColor: color.paper,
      paddingHorizontal: space.x4,
    },
    fieldFocused: {borderWidth: 2, borderColor: color.ink},
    fieldError: {borderWidth: 2, borderColor: color.statusText.red},
    fieldDisabled: {backgroundColor: color.sunken, borderColor: color.divider},

    /* Stepper — bordered pills. */
    stepper: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x3,
    },
    step: {
      width: buttonMetrics.roundHit,
      height: buttonMetrics.roundHit,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: color.ink,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      backgroundColor: color.paper,
    },
    stepBig: {
      width: buttonMetrics.counterKey,
      height: buttonMetrics.counterKey,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: color.ink,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      backgroundColor: color.paper,
    },
    stepValue: {minWidth: 64, alignItems: 'center' as const},
    stepValueBig: {minWidth: 112, alignItems: 'center' as const},

    /* Segmented — rounded, ink when selected. */
    segmented: {
      height: buttonMetrics.secondaryHeight,
      flexDirection: 'row' as const,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: color.divider,
      backgroundColor: color.paper,
      overflow: 'hidden' as const,
    },
    segment: {
      flex: 1,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      paddingHorizontal: space.x2,
    },

    /* Banner — bordered card, tinted stripe. */
    banner: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      borderRadius: radius.card,
      backgroundColor: color.paper,
      borderWidth: 1,
      borderColor: color.divider,
      overflow: 'hidden' as const,
    },
    /** 36 px tinted circle carrying the glyph — the board has no stripe. */
    bannerIcon: {
      width: buttonMetrics.listIconFrame,
      height: buttonMetrics.listIconFrame,
      borderRadius: buttonMetrics.listIconFrame / 2,
      marginLeft: space.x4,
      alignSelf: 'center' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    bannerText: {flex: 1, minWidth: 0, paddingVertical: space.x4, paddingRight: space.x2},
    bannerAction: {paddingRight: space.x4, paddingVertical: space.x2},
    toastWrap: {
      position: 'absolute' as const,
      left: space.x5,
      right: space.x5,
      bottom: 96,
      zIndex: 30,
    },
    toast: {
      backgroundColor: color.ink,
      borderRadius: radius.pill,
      paddingVertical: space.x3,
      paddingHorizontal: space.x4,
    },

    /* BottomSheet — the app's only shadow. */
    sheetRoot: {
      position: 'absolute' as const,
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      zIndex: 20,
      justifyContent: 'flex-end' as const,
    },
    sheetDim: {
      position: 'absolute' as const,
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      backgroundColor: color.scrim,
    },
    sheet: {
      backgroundColor: color.paper,
      borderTopLeftRadius: radius.sheetTop,
      borderTopRightRadius: radius.sheetTop,
      paddingHorizontal: space.x5,
      paddingTop: space.x2,
      shadowColor: color.ink,
      shadowOffset: {width: 0, height: -8},
      shadowOpacity: 0.16,
      shadowRadius: 32,
      elevation: 16,
    },
    sheetHandle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: color.divider,
      alignSelf: 'center' as const,
      marginBottom: space.x2,
    },
    sheetHead: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
      gap: space.x3,
      marginBottom: space.x2,
    },
    sheetAction: {
      minHeight: buttonMetrics.primaryHeight,
      justifyContent: 'center' as const,
      paddingHorizontal: space.x4,
      borderTopWidth: 1,
      borderTopColor: color.divider,
    },
    /** Destructive sheet action: red label, no fill. */
    sheetActionDestructive: {},
    /** The picker/staff list-icon circle tint is applied by callers. */

    /* Legacy */
    kickerPad: {paddingHorizontal: space.x5, paddingTop: space.x5},
    hair: {height: 1, backgroundColor: color.divider},
    hairThick: {height: 2},
    searchLegacy: {
      paddingHorizontal: space.x5,
      paddingVertical: space.x4,
      borderBottomWidth: 1,
      borderBottomColor: color.divider,
      flexDirection: 'row' as const,
      gap: space.x2,
      alignItems: 'center' as const,
    },
    searchLegacyCompact: {
      paddingHorizontal: 0,
      paddingVertical: space.x2,
      borderBottomWidth: 0,
    },
    searchLegacyFlex: {flex: 1, minWidth: 0},
    dash: {
      margin: space.x4,
      borderRadius: radius.card,
      borderWidth: 1,
      borderStyle: 'dashed' as const,
      borderColor: color.divider,
      padding: space.x4,
    },
    outlineLegacy: {
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: color.ink,
      paddingVertical: space.x5,
      paddingHorizontal: space.x4,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x3,
    },
  };
};
