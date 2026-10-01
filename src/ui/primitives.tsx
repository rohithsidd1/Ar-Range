import React, {useState} from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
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
import {font, typeFor, useTheme, useThemedStyles, type Colors} from '../theme';
import {BrandMark} from './BrandMark';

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
  // Picker screens pass compact={false} for 13pt-minimum chrome.
  compact?: boolean;
}> = ({children, title, sub, onBack, dark, scroll = true, live, mark, mode = 'sheets', footer, bell, list, liveState, compact = true}) => {
  const insets = useSafeAreaInsets();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const liveOn = !!live;
  const internal = useLiveReload(liveOn && !list, mode);
  const {onReload, busy, failed, clock, syncBit} = liveState ?? internal;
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
  const navSub = mark
    ? sub || ''
    : [sub, liveOn ? syncBit : ''].filter(Boolean).join(' · ');
  const onPull = async () => {
    setPulling(true);
    try {
      await onReload();
    } finally {
      setPulling(false);
    }
  };
  const body = (
    <>
      {children}
    </>
  );
  return (
    <View style={[styles.screen, {backgroundColor: bg, paddingTop: insets.top}]}>
      {title ? (
        <View
          style={[
            styles.nav,
            liveOn && busy && styles.navLive,
            liveOn && failed && !busy && styles.navStale,
          ]}>
          {onBack ? (
            <Pressable onPress={onBack} style={styles.back} hitSlop={8}>
              <View style={styles.backChevron} />
            </Pressable>
          ) : null}
          <View style={styles.navLead}>
            {mark ? <BrandMark size={20} tight /> : null}
            <View style={styles.navText}>
              <Text style={styles.navTitle} numberOfLines={1}>
                {title}
              </Text>
              {navSub ? (
                <Text
                  style={[
                    styles.navSub,
                    liveOn && busy && styles.navSubLive,
                    liveOn && failed && !busy && styles.navSubStale,
                  ]}
                  numberOfLines={1}>
                  {navSub}
                </Text>
              ) : null}
            </View>
          </View>
          {autoBell && autoBell.count > 0 ? (
            <BellControl count={autoBell.count} onPress={autoBell.onPress} large={!compact} />
          ) : null}
          {liveOn ? (
            <ReloadControl
              busy={busy}
              failed={failed}
              clock={clock}
              stacked={!!mark}
              onPress={onReload}
              large={!compact}
            />
          ) : null}
        </View>
      ) : null}
      {scroll && !list ? (
        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyGrow}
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
          {body}
        </ScrollView>
      ) : (
        <View style={styles.body}>{body}</View>
      )}
      {footer}
      <View style={{height: Math.max(insets.bottom, 8)}} />
    </View>
  );
};

const BellControl: React.FC<{count: number; onPress: () => void; large?: boolean}> = ({
  count,
  onPress,
  large,
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={`${count} unread notifications`}
      style={({pressed}) => [styles.bell, pressed && {opacity: 0.72}]}>
      <Text style={[styles.bellText, large && styles.bellTextLarge]}>{count > 99 ? '99+' : String(count)}</Text>
    </Pressable>
  );
};

const ReloadControl: React.FC<{
  busy: boolean;
  failed: boolean;
  clock: string;
  stacked?: boolean;
  onPress: () => void;
  large?: boolean;
}> = ({busy, failed, clock, stacked, onPress, large}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const label = busy ? 'WAIT' : failed ? 'RETRY' : 'RELOAD';
  const meta = busy
    ? 'FETCHING'
    : failed
      ? 'STALE'
      : clock
        ? `LIVE ${clock}`
        : 'TAP';
  const typeColor = failed ? color.white : busy ? color.onInk : undefined;
  return (
    <Pressable
      onPress={busy ? undefined : onPress}
      disabled={busy}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Reload live godown data"
      accessibilityState={{busy}}
      style={({pressed}) => [
        styles.reload,
        stacked && styles.reloadStacked,
        failed && styles.reloadFail,
        busy && styles.reloadBusy,
        pressed && !busy && {opacity: 0.72},
      ]}>
      <Text style={[styles.reloadText, large && styles.reloadTextLarge, typeColor && {color: typeColor}]}>
        {label}
      </Text>
      {stacked ? (
        <Text style={[styles.reloadMeta, large && styles.reloadMetaLarge, typeColor && {color: typeColor}]}>
          {meta}
        </Text>
      ) : null}
    </Pressable>
  );
};

export const Field: React.FC<
  TextInputProps & {label?: string; height?: number; aside?: React.ReactNode}
> = ({label, height = 52, aside, style, ...rest}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <View style={aside ? styles.fieldRow : undefined}>
        <TextInput
          placeholderTextColor={color.n600}
          style={[styles.field, {height}, aside ? styles.fieldFlex : null, style]}
          {...rest}
        />
        {aside}
      </View>
    </View>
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
      ...(left
        ? {left: 0, borderLeftWidth: w}
        : {right: 0, borderRightWidth: w}),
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

export const SearchBar: React.FC<{
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  right?: React.ReactNode;
  compact?: boolean;
}> = ({value, onChangeText, placeholder, right, compact}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.searchWrap, compact && styles.searchCompact]}>
      <View style={{flex: 1}}>
        <Field
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          height={46}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>
      {right}
    </View>
  );
};

export const PrimaryButton: React.FC<{
  label: string;
  onPress: () => void;
  ink?: boolean;
  size?: 'lg' | 'md';
  disabled?: boolean;
}> = ({label, onPress, ink, size = 'lg', disabled}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      style={({pressed}) => [
        styles.primary,
        ink && styles.primaryInk,
        size === 'md' && styles.primaryMd,
        pressed && !disabled && {opacity: 0.88},
        disabled && {opacity: 0.55},
      ]}>
      <Text
        style={[
          styles.primaryLabel,
          ink && styles.primaryLabelInk,
          size === 'md' && styles.primaryLabelMd,
        ]}>
        {label}
      </Text>
    </Pressable>
  );
};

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
      style={({pressed}) => [
        styles.outline,
        pressed && {backgroundColor: color.n200},
      ]}>
      <Text style={styles.outlineLabel}>{label}</Text>
      {meta ? <Text style={styles.outlineMeta}>{meta}</Text> : null}
    </Pressable>
  );
};

export const Kicker: React.FC<{children: string; pad?: boolean}> = ({
  children,
  pad,
}) => {
  const styles = useThemedStyles(makeStyles);
  return <Text style={[styles.kicker, pad && styles.kickerPad]}>{children}</Text>;
};

export const Hairline: React.FC<{thick?: boolean}> = ({thick}) => {
  const styles = useThemedStyles(makeStyles);
  return <View style={[styles.hair, thick && styles.hairThick]} />;
};

export const Chip: React.FC<{
  label: string;
  on: boolean;
  onPress: () => void;
}> = ({label, on, onPress}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: on ? color.ink : 'transparent',
          borderColor: on ? color.ink : color.divider,
        },
      ]}>
      <Text style={[styles.chipText, {color: on ? color.onInk : color.ink}]}>
        {label}
      </Text>
    </Pressable>
  );
};

export const EmptyWarn: React.FC<{text: string}> = ({text}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.warn}>
      <Text style={styles.warnText}>{text}</Text>
    </View>
  );
};

export const DashedNote: React.FC<{text: string}> = ({text}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.dash}>
      <Text style={styles.dashText}>{text}</Text>
    </View>
  );
};

export const rowHit: ViewStyle = {minHeight: 48};

const makeStyles = (color: Colors) => {
  const type = typeFor(color);
  return {
    screen: {flex: 1},
    nav: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: 12,
      paddingHorizontal: 18,
      paddingTop: 10,
      paddingBottom: 10,
      borderBottomWidth: 2,
      borderBottomColor: color.divider,
      backgroundColor: color.ground,
    },
    back: {
      width: 48,
      height: 48,
      borderWidth: 1,
      borderColor: color.divider,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    backChevron: {
      width: 10,
      height: 10,
      marginLeft: 2,
      borderTopWidth: 1.5,
      borderLeftWidth: 1.5,
      borderColor: color.ink,
      transform: [{rotate: '-45deg'}],
    },
    bell: {
      width: 48,
      height: 48,
      borderWidth: 1,
      borderColor: color.divider,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    bellText: {
      fontFamily: font.extraBold,
      fontSize: 13,
      color: color.ink,
      fontVariant: ['tabular-nums' as const],
    },
    bellTextLarge: {
      fontSize: 13,
    },
    navLead: {
      flex: 1,
      minWidth: 0,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: 8,
    },
    navText: {minWidth: 0, flex: 1, justifyContent: 'center' as const},
    navTitle: {...type.screenTitle, lineHeight: 22},
    navSub: {...type.kicker, marginTop: 1},
    navSubLive: {color: color.accent700},
    navSubStale: {color: color.accent700},
    navLive: {borderBottomColor: color.accent},
    navStale: {borderBottomColor: color.accent},
    reload: {
      minWidth: 72,
      minHeight: 48,
      paddingHorizontal: 10,
      borderWidth: 1,
      borderColor: color.ink,
      backgroundColor: color.ground,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    reloadStacked: {
      height: undefined,
      minHeight: 48,
      paddingVertical: 6,
      alignItems: 'flex-end' as const,
      gap: 1,
    },
    reloadBusy: {
      backgroundColor: color.ink,
      borderColor: color.ink,
    },
    reloadFail: {
      backgroundColor: color.accent,
      borderColor: color.accent,
    },
    reloadText: {
      fontFamily: font.extraBold,
      fontSize: 10,
      letterSpacing: 0.8,
      color: color.ink,
    },
    reloadTextLarge: {
      fontSize: 13,
    },
    reloadMeta: {
      fontFamily: font.regular,
      fontSize: 9,
      letterSpacing: 0.6,
      color: color.n700,
      fontVariant: ['tabular-nums' as const],
    },
    reloadMetaLarge: {
      fontSize: 13,
    },
    body: {flex: 1},
    bodyGrow: {flexGrow: 1},
    fieldLabel: {
      fontFamily: font.regular,
      fontSize: 14,
      letterSpacing: 1.08,
      textTransform: 'uppercase' as const,
      color: color.n700,
      marginBottom: 6,
    },
    field: {
      borderWidth: 1,
      borderColor: color.divider,
      backgroundColor: color.paper,
      paddingHorizontal: 14,
      fontFamily: font.regular,
      fontSize: 16,
      color: color.ink,
      borderRadius: 0,
    },
    fieldRow: {
      flexDirection: 'row' as const,
      alignItems: 'stretch' as const,
      gap: 8,
    },
    fieldFlex: {flex: 1, minWidth: 0},
    searchWrap: {
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: color.divider,
      flexDirection: 'row' as const,
      gap: 8,
      alignItems: 'center' as const,
    },
    searchCompact: {
      paddingHorizontal: 0,
      paddingVertical: 10,
      borderBottomWidth: 0,
    },
    primary: {
      backgroundColor: color.accent,
      height: 56,
      justifyContent: 'center' as const,
      paddingHorizontal: 18,
    },
    primaryInk: {backgroundColor: color.ink},
    primaryMd: {paddingVertical: 18},
    primaryLabel: {
      fontFamily: font.extraBold,
      fontSize: 18,
      letterSpacing: -0.18,
      color: color.white,
    },
    primaryLabelInk: {color: color.onInk},
    primaryLabelMd: {fontSize: 15},
    outline: {
      borderWidth: 2,
      borderColor: color.ink,
      paddingVertical: 22,
      paddingHorizontal: 18,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
    },
    outlineLabel: {
      fontFamily: font.extraBold,
      fontSize: 30,
      letterSpacing: -0.75,
      lineHeight: 30,
      color: color.ink,
    },
    outlineMeta: {
      marginLeft: 'auto' as const,
      fontFamily: font.regular,
      fontSize: 10,
      letterSpacing: 1,
      textTransform: 'uppercase' as const,
      color: color.n700,
    },
    kicker: {
      fontFamily: font.regular,
      fontSize: 11,
      letterSpacing: 0.99,
      textTransform: 'uppercase' as const,
      color: color.n700,
    },
    kickerPad: {paddingHorizontal: 18, paddingTop: 14, paddingBottom: 8},
    hair: {height: 1, backgroundColor: color.divider},
    hairThick: {height: 2},
    chip: {
      borderWidth: 1,
      minHeight: 48,
      justifyContent: 'center' as const,
      paddingVertical: 7,
      paddingHorizontal: 12,
    },
    chipText: {fontFamily: font.regular, fontSize: 12, color: color.ink},
    warn: {
      margin: 18,
      borderLeftWidth: 4,
      borderLeftColor: color.accent,
      backgroundColor: color.accent100,
      padding: 14,
    },
    warnText: {fontFamily: font.regular, fontSize: 13, color: color.accent800},
    dash: {
      margin: 18,
      borderWidth: 1,
      borderStyle: 'dashed' as const,
      borderColor: color.n400,
      padding: 18,
    },
    dashText: {fontFamily: font.regular, fontSize: 13, color: color.n800},
  };
};
