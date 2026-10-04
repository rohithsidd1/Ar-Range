import React from 'react';
import {View} from 'react-native';

import {useTheme} from '../../../theme';
import {mono, onInk, radius, space, status as statusTokens} from '../../../theme/tokens';
import {Icon} from '../../../ui/Icon';
import {RoundButton, Stack} from '../../../ui/primitives';
import {T} from '../../../ui/T';

/**
 * THE BOARD'S OWN SMALL COMPOSITES.
 *
 * Six pieces the specimens are drawn from, none of them a primitive: a
 * summary column, a settings row, an attention row, a live-state row, a voice
 * row, and the hairline that separates two rows inside one card. They live
 * here rather than in `primitives.tsx` because the product screens build
 * their own versions out of `Card` + `Row` — the board shows the composite, not
 * a component the app ships.
 */
export const Hairline = () => (
  <View style={supportStyles.hairline} />
);

export const Summary: React.FC<{
  label: string;
  value: string;
  unit: string;
  tone?: 'warn';
}> = ({label, value, unit, tone}) => (
  <View style={{flex: 1}}>
    <T v="caption" color="secondary">
      {label}
    </T>
    <T v="amount" color={tone === 'warn' ? 'warn' : 'primary'}>
      {value}
    </T>
    <T v="caption" color="secondary">
      {unit}
    </T>
  </View>
);

export const SettingRow: React.FC<{
  icon: 'scan-line' | 'info';
  title: string;
  sub?: string;
  trailing?: React.ReactNode;
}> = ({icon, title, sub, trailing}) => (
  <View style={supportStyles.settingRow}>
    <View style={supportStyles.settingIcon}>
      <Icon name={icon} size={20} color={mono.ink} />
    </View>
    <View style={{flex: 1}}>
      <T v="h3">{title}</T>
      {sub ? (
<T v="caption" color="secondary">
  {sub}
</T>
      ) : null}
    </View>
    {trailing}
  </View>
);

export const AttentionRow: React.FC<{
  tone: 'red' | 'amber';
  title: string;
  sub?: string;
  count: number;
}> = ({tone, title, sub, count}) => {
  const {color} = useTheme();
  return (
    <View style={supportStyles.settingRow}>
      <View
style={[
  supportStyles.attentionIcon,
  {
    backgroundColor:
      tone === 'red' ? color.tint.red : color.tint.amber,
  },
]}>
<Icon
  name={tone === 'red' ? 'alert-triangle' : 'user'}
  size={20}
  color={tone === 'red' ? color.statusText.red : color.statusText.amber}
/>
      </View>
      <View style={{flex: 1}}>
<T v="h3">{title}</T>
{sub ? (
  <T v="caption" color="secondary">
    {sub}
  </T>
) : null}
      </View>
      <T v="amount">{String(count)}</T>
      <Icon name="chevron-right" size={20} color={mono.muted} />
    </View>
  );
};

export const LiveRow: React.FC<{
  tone: 'ok' | 'warn' | 'bad';
  text: string;
  icon: 'check' | 'refresh-cw' | 'alert-triangle';
}> = ({tone, text, icon}) => {
  const {color} = useTheme();
  const tint =
    tone === 'ok'
      ? color.statusText.green
      : tone === 'warn'
? color.statusText.amber
: color.statusText.red;
  return (
    <Stack direction="row" gap="x2">
      <Icon name={icon} size={20} color={tint} />
      <T
v="caption"
color={tone === 'ok' ? 'ok' : tone === 'warn' ? 'warn' : 'bad'}>
{text}
      </T>
    </Stack>
  );
};

export const VoiceRow: React.FC<{recording?: boolean}> = ({recording}) => (
  <View style={supportStyles.voice}>
    <RoundButton
      icon={recording ? 'mic' : 'play'}
      label={recording ? 'Stop recording' : 'Play'}
      filled={recording}
      onPress={() => {}}
    />
    <View style={supportStyles.waveform}>
      {[10, 18, 8, 14, 20, 6, 12, 16, 8, 10].map((h, i) => (
<View
  key={i}
  style={[
    supportStyles.waveBar,
    {height: h, backgroundColor: recording ? statusTokens.red.text : mono.track},
  ]}
/>
      ))}
    </View>
    <T v="caption" color={recording ? 'bad' : 'secondary'}>
      {recording ? '0:07' : '0:12'}
    </T>
  </View>
);
export const supportStyles = {
  hairline: {height: 1, backgroundColor: mono.border, marginVertical: space.x2},
  settingRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    paddingVertical: space.x2,
  },
  settingIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: mono.sunken,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  attentionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  finderBrackets: {
    width: 160,
    height: 64,
    borderWidth: 2,
    borderColor: onInk.secondary,
    borderRadius: 8,
  },
  finderPill: {
    position: 'absolute' as const,
    bottom: space.x4,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: onInk.secondary,
    paddingHorizontal: space.x3,
    paddingVertical: space.x2,
  },
  voice: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    borderWidth: 1,
    borderColor: mono.border,
    borderRadius: radius.pill,
    paddingHorizontal: space.x3,
    paddingVertical: space.x2,
  },
  waveform: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 2,
    flex: 1,
  },
  waveBar: {width: 2, borderRadius: 1},
  inkSwatch: {
    alignSelf: 'flex-start' as const,
    backgroundColor: mono.ink,
    borderRadius: radius.pill,
    padding: space.x2,
  },
} as const;
