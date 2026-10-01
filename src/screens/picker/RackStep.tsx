import React from 'react';
import {Pressable, Text, View} from 'react-native';
import {Field} from '../../ui/primitives';
import {ScanChrome} from '../../ui/scan/ScanChrome';
import {makePickerType} from '../../ui/picker/type';
import {useStrings} from '../../i18n/useStrings';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import type {SheetLine} from '../../store/types';
import type {RackBannerState} from './shared';

export type RackStepProps = {
  line: SheetLine;
  verified: boolean;
  rackFlash: boolean;
  rackBanner: RackBannerState;
  devCode: string;
  setDevCode: (s: string) => void;
  paused: boolean;
  accent: string;
  ink: string;
  onRackToken: (payload: string) => void;
  onCode: (code: string) => void;
  onCloseScan: () => void;
  onDevGo: () => void;
  onGotoCount: () => void;
};

export const RackStep = ({
  line,
  verified,
  rackFlash,
  rackBanner,
  devCode,
  setDevCode,
  paused,
  accent,
  ink,
  onRackToken,
  onCode,
  onCloseScan,
  onDevGo,
  onGotoCount,
}: RackStepProps) => {
  const {color} = useTheme();
  const tr = useStrings();
  const styles = useThemedStyles(makeStyles);
  const t = useThemedStyles(makePickerType);
  if (verified) {
    return (
      <>
        <View style={styles.verified}>
          <View
            style={[
              styles.verifiedStrip,
              {backgroundColor: color.fill.green},
            ]}
          />
          <Text style={t.big}>{tr('rackOk')}</Text>
          <Text style={t.huge}>{line.rackCode}</Text>
          <Pressable
            onPress={onGotoCount}
            style={[t.primaryBtn, {backgroundColor: accent}]}>
            <Text style={t.primaryTxt}>{tr('enterCount')}</Text>
          </Pressable>
        </View>
      </>
    );
  }
  return (
    <>
      <ScanChrome
        bare
        title=""
        sub=""
        paused={paused}
        hint={tr('scanRack')}
        onClose={onCloseScan}
        onCode={onCode}
        onRackLabel={onRackToken}
      />
      <Text style={[t.huge, {color: ink}, styles.bigRack]}>
        {line.rackCode}
      </Text>
      {rackFlash ? <View style={styles.flash} /> : null}
      {__DEV__ ? (
        <View style={styles.devRow}>
          <View style={styles.devInput}>
            <Field
              label={tr('typeRackCode')}
              value={devCode}
              onChangeText={setDevCode}
              autoCapitalize="characters"
              placeholder="B-12"
            />
          </View>
          <Pressable onPress={onDevGo} style={styles.devGo}>
            <Text style={t.label}>{tr('go')}</Text>
          </Pressable>
        </View>
      ) : null}
      {rackBanner && !verified ? (
        <View style={styles.errorBanner}>
          <Text style={t.huge}>{rackBanner.title}</Text>
          <Text style={[t.big, styles.errBody]}>{rackBanner.body}</Text>
        </View>
      ) : null}
    </>
  );
};

const makeStyles = (color: Colors) => ({
  bigRack: {textAlign: 'center' as const, paddingVertical: 12},
  flash: {
    position: 'absolute' as const,
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: `${color.fill.green}40`,
  },
  verified: {paddingHorizontal: 18, paddingVertical: 12, gap: 12},
  verifiedStrip: {height: 8},
  devRow: {
    flexDirection: 'row' as const,
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 8,
    alignItems: 'flex-end' as const,
  },
  devInput: {flex: 1},
  devGo: {
    minHeight: 64,
    minWidth: 64,
    borderWidth: 1,
    borderColor: color.white,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 12,
  },
  errorBanner: {
    backgroundColor: color.accent,
    paddingHorizontal: 18,
    paddingVertical: 16,
    marginTop: 8,
    gap: 6,
  },
  errBody: {color: color.white},
});
