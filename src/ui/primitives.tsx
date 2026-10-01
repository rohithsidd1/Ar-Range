import React, {useRef, useState} from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload, type RefreshMode} from '../store/useCloudRefresh';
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
  layout,
  pillCentring,
  radius,
  space,
  type PillTone,
  type StatusName,
} from '../theme/tokens';
import {Icon, type IconName} from './Icon';
import {useLayout} from './responsive';
import {T} from './T';

/* ------------------------------------------------------------------ */
/* Design constants that are not on the 4 dp grid.                      */
/* ------------------------------------------------------------------ */

/** Search field: the icon sits 14 from each end, per the design anatomy. */
const layoutSearchInset = 14;

/** Icon-to-text gap inside a row. */
const layoutIconToText = 12;

/* ------------------------------------------------------------------ */
/* Shared press feedback: Android ripple (divider), iOS opacity 0.72.  */
/* ------------------------------------------------------------------ */

const ripple = (c: Colors) => ({color: c.divider});

const pressedOpacity = ({pressed}: {pressed: boolean}) =>
  Platform.OS === 'ios' ? {opacity: pressed ? 0.72 : 1} : null;

/* ------------------------------------------------------------------ */
/* AppHeader                                                           */
/* ------------------------------------------------------------------ */

export type SyncState =
  | {kind: 'live'; clock: string; onRetry?: undefined; retrying?: boolean}
  | {kind: 'syncing'}
  | {kind: 'offline'; onRetry: () => void};

export const AppHeader: React.FC<{
  title: string;
  sub?: string;
  onBack?: () => void;
  action?: {label: string; icon?: IconName; onPress: () => void; disabled?: boolean};
  bell?: {count: number; onPress: () => void};
  syncState?: SyncState;
}> = ({title, sub, onBack, action, bell, syncState}) => {
  const insets = useSafeAreaInsets();
  const {gutter} = useLayout();
  const {color} = useTheme();
  const s = semantic(color);
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.header, {paddingTop: insets.top}]}>
      <View style={[styles.headerRow, {paddingHorizontal: gutter}]}>
        {onBack ? (
          <RoundButton icon="chevron-left" onPress={onBack} label="Back" />
        ) : null}
        <View style={styles.headerText}>
          <T v="h1" numberOfLines={1}>
            {title}
          </T>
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
              pressedOpacity(state),
            ]}>
            {action.icon ? (
              <Icon name={action.icon} size={20} color={s.text.inverse} />
            ) : null}
            <T v="btn" color="inverse" numberOfLines={1}>
              {action.label}
            </T>
          </Pressable>
        ) : null}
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
  const insets = useSafeAreaInsets();
  const {gutter} = useLayout();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const liveOn = !!live;
  const internal = useLiveReload(liveOn && !list, mode);
  const {onReload, busy, failed, syncBit} = liveState ?? internal;
  const app = useAppData();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const autoBell =
    liveOn && bell === undefined
      ? {
          count: app.unreadCount,
          onPress: () => navigation.navigate('Notifications'),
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
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            liveOn ? (
              <RefreshControl
                refreshing={pulling}
                onRefresh={onPull}
                tintColor={color.accent}
                colors={[color.accent]}
                progressBackgroundColor={color.ground}
                title="Release for live stock"
                titleColor={color.n700}
              />
            ) : undefined
          }>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.body, {paddingHorizontal: gutter}]}>{children}</View>
      )}
      {footer}
      <View style={{height: Math.max(insets.bottom, 8)}} />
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
}> = ({value, onChange, placeholder}) => {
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
          style={state => [styles.clearBtn, pressedOpacity(state)]}>
          <Icon name="x" size={20} color={color.n600} />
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
              pressedOpacity(state),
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
      android_ripple={ripple(color)}
      style={state => [frame, pressedOpacity(state)]}>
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
      android_ripple={ripple(color)}
      style={state => [frame, pressedOpacity(state)]}>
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
      android_ripple={ripple(color)}
      style={state => [styles.stat, pressedOpacity(state)]}>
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
 * Fill level. The design's rule is explicit: Empty is muted, Low is amber,
 * Half and High are green, and Full is red — a full rack is a warning, not a
 * success.
 */
const FILL_WORDS = ['Empty', 'Low', 'Half', 'High', 'Full'] as const;

const fillLevelColor = (c: Colors, level: 0 | 1 | 2 | 3 | 4) =>
  level === 0
    ? c.n600
    : level === 1
      ? c.statusText.amber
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
  // Five segments. `level` is the word index, so `level + 1` are filled —
  // the design's `High` renders four green blocks and one grey.
  const filledCount = Math.min(Math.max(level + 1, 0), 5);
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
}> = ({label, onPress, tone, icon, disabled, busy, tall, size}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  // Primary = solid ink pill, white label. There is no accent fill.
  const outline = tone === 'accent';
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
        styles.primary,
        outline && styles.primaryOutline,
        tall && styles.tile,
        size === 'md' && styles.primaryMd,
        disabled && styles.btnDisabled,
        busy && styles.btnBusy,
        pressedOpacity(state),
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
            color={disabled ? 'secondary' : outline ? 'primary' : 'inverse'}
            align="center"
            numberOfLines={1}>
            {label}
          </T>
        </>
      )}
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
  const styles = useThemedStyles(makeStyles);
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
        styles.secondary,
        disabled && styles.btnDisabled,
        busy && styles.btnBusy,
        pressedOpacity(state),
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
}> = ({icon, onPress, label, disabled, filled}) => {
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
      android_ripple={ripple(color)}
      style={state => [
        styles.roundBtnHit,
        styles.roundBtn,
        filled && styles.roundBtnFilled,
        disabled && styles.disabled,
        pressedOpacity(state),
      ]}>
      <Icon
        name={icon}
        size={buttonMetrics.roundIcon}
        color={disabled ? color.n700 : filled ? color.onInk : color.ink}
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
    <View style={[styles.rackPill, {height: h, borderWidth: picker ? 3 : 1}]}>
      <T
        v={picker ? 'hero' : 'bodyStrong'}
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
        pressedOpacity(state),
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
  const insets = useSafeAreaInsets();
  const {gutter} = useLayout();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.bottomBar, {paddingHorizontal: gutter, paddingBottom: Math.max(insets.bottom, space.x3)}]}>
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
        pressedOpacity(state),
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
              pressedOpacity(state),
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
  onDismiss?: () => void;
}> = ({tone, text, onDismiss}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const name = pillStatus(tone);
  const stripe = color.statusText[name];
  return (
    <View style={styles.banner}>
      <View style={[styles.bannerStripe, {backgroundColor: stripe}]} />
      <View style={styles.bannerText}>
        <T v="body">{text}</T>
      </View>
      {onDismiss ? (
        <Pressable
          onPress={onDismiss}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          android_ripple={ripple(color)}
          style={state => [styles.clearBtn, pressedOpacity(state)]}>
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
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}> = ({title, children, onClose}) => {
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.sheetRoot}>
      <Pressable
        style={styles.sheetDim}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close sheet"
      />
      <View style={[styles.sheet, {paddingBottom: Math.max(insets.bottom, space.x4)}]}>
        <View style={styles.sheetHandle} />
        <View style={styles.sheetHead}>
          <T v="h2" numberOfLines={2}>
            {title}
          </T>
          <RoundButton icon="x" onPress={onClose} label="Close" />
        </View>
        {children}
      </View>
    </View>
  );
};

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
        pressedOpacity(state),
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
        pressedOpacity(state),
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
      style={state => [styles.outlineLegacy, pressedOpacity(state)]}>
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
      paddingHorizontal: layoutSearchInset,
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
      paddingHorizontal: space.x4,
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

    /* Tag — 24 high, fully rounded, tint fill. */
    pill: {
      height: buttonMetrics.tag,
      paddingHorizontal: space.x2,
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

    /* Primary — solid ink pill. */
    primary: {
      height: buttonMetrics.primaryHeight,
      borderRadius: radius.pill,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: space.x2,
      paddingHorizontal: space.x5,
      backgroundColor: color.ink,
    },
    /** The deprecated accent variant: white pill, hairline ink border. */
    primaryOutline: {
      backgroundColor: color.paper,
      borderWidth: 1,
      borderColor: color.ink,
    },
    primaryMd: {height: buttonMetrics.primaryHeight},
    tile: {height: buttonMetrics.tileHeight, borderRadius: radius.card},

    /* Secondary — white pill, hairline ink border. */
    secondary: {
      height: buttonMetrics.secondaryHeight,
      borderRadius: radius.pill,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: space.x2,
      paddingHorizontal: space.x5,
      borderWidth: 1,
      borderColor: color.ink,
      backgroundColor: color.paper,
    },
    textBtn: {
      minHeight: buttonMetrics.textHeight,
      paddingHorizontal: space.x4,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    disabled: {opacity: 0.55},
    /** Disabled: sunken surface, hairline border, secondary label. */
    btnDisabled: {
      backgroundColor: color.sunken,
      borderWidth: 1,
      borderColor: color.divider,
    },
    btnBusy: {opacity: 0.9},
    textBtnDisabled: {backgroundColor: color.sunken},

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
    bannerStripe: {width: 4, alignSelf: 'stretch' as const},
    bannerText: {flex: 1, minWidth: 0, padding: space.x4},
    toastWrap: {
      position: 'absolute' as const,
      left: space.x5,
      right: space.x5,
      bottom: 96,
      zIndex: 30,
    },
    toast: {
      backgroundColor: color.ink,
      borderRadius: radius.input,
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
