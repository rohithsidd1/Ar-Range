import React from 'react';
import {Pressable, View} from 'react-native';
import {Field, PrimaryButton, RackTag, SuccessPlate} from '../../ui/primitives';
import {ScanChrome} from '../../ui/scan/ScanChrome';
import {useStrings} from '../../i18n/useStrings';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {pressFeedback} from '../../platform/press';
import {tapLight} from '../../platform/haptics';
import {T} from '../../ui/T';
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
  isOut: boolean;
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
  isOut,
  onRackToken,
  onCode,
  onCloseScan,
  onDevGo,
  onGotoCount,
}: RackStepProps) => {
  const {color} = useTheme();
  const tr = useStrings();
  const styles = useThemedStyles(makeStyles);
  const press = pressFeedback('pill', color.divider);
  if (verified) {
    return (
      <View style={styles.verified}>
        <SuccessPlate />
        <T v="h2" scale="picker" align="center" numberOfLines={1}>
          {tr('rackOk')}
        </T>
        <RackTag code={line.rackCode} picker />
        <PrimaryButton
          label={tr('enterCount')}
          onPress={() => {
            tapLight();
            onGotoCount();
          }}
          picker
        />
      </View>
    );
  }
  return (
    <View style={styles.stepBody}>
      <ScanChrome
        bare
        title=""
        sub=""
        paused={paused}
        hint={isOut ? tr('scanRackHint') : tr('scanRack')}
        onClose={onCloseScan}
        onCode={onCode}
        onRackLabel={onRackToken}
      />
      <View style={styles.rackWrap}>
        <RackTag code={line.rackCode} picker />
      </View>
      <T v="caption" scale="picker" color="secondary" align="center" numberOfLines={2}>
        {tr('scanRackHint')}
      </T>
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
          <Pressable
            onPress={onDevGo}
            accessibilityRole="button"
            accessibilityLabel={tr('go')}
            android_ripple={press.android_ripple}
            style={s => [styles.devGo, press.style(s)]}>
            <T v="btn" scale="picker" align="center" numberOfLines={1}>
              {tr('go')}
            </T>
          </Pressable>
        </View>
      ) : null}
      {rackBanner && !verified ? (
        <View style={[styles.errorWrap, {backgroundColor: color.statusText.red}]}>
          <T v="h3" scale="picker" color="inverse" numberOfLines={2}>
            {rackBanner.title}
          </T>
          <T v="body" scale="picker" color="inverse" numberOfLines={3}>
            {rackBanner.body}
          </T>
        </View>
      ) : null}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  stepBody: {flex: 1, paddingHorizontal: space.x5, paddingTop: space.x2, gap: space.x3},
  rackWrap: {alignItems: 'center' as const, paddingVertical: space.x3},
  flash: {
    position: 'absolute' as const,
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: `${color.statusText.green}40`,
  },
  verified: {
    paddingHorizontal: space.x5,
    paddingVertical: space.x4,
    gap: space.x3,
    alignItems: 'center' as const,
  },
  devRow: {
    flexDirection: 'row' as const,
    gap: space.x2,
    paddingVertical: space.x2,
    alignItems: 'flex-end' as const,
  },
  devInput: {flex: 1, minWidth: 0},
  devGo: {
    minHeight: 60,
    minWidth: 60,
    borderWidth: 1,
    borderColor: color.divider,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: space.x3,
  },
  errorWrap: {
    marginHorizontal: -space.x5,
    paddingHorizontal: space.x5,
    paddingVertical: space.x4,
    gap: space.x2,
  },
});
