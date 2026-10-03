import React, {useState} from 'react';
import {Linking, Pressable, ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useCameraPermission} from 'react-native-vision-camera';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import type {RootStackParamList} from '../../navigation/types';
import {useScanSource} from '../../scan/ScanSourceProvider';
import {useAppData} from '../../store/AppStore';
import {LANGS, type Lang} from '../../i18n/strings';
import {useStrings} from '../../i18n/useStrings';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {pressFeedback} from '../../platform/press';
import {confirm} from '../../platform/confirm';
import {hapticsEnabled, setHapticsEnabled, tapLight} from '../../platform/haptics';
import {scrollDefaults} from '../../platform';
import {
  BottomSheet,
  BottomSheetAction,
  Card,
  ChildHeader,
  Pill,
  PrimaryButton,
  Toggle,
} from '../../ui/primitives';
import {Icon, type IconName} from '../../ui/Icon';
import {T} from '../../ui/T';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

const SettingRow: React.FC<{
  icon: IconName;
  title: string;
  sub?: string;
  trailing?: React.ReactNode;
  onPress?: () => void;
}> = ({icon, title, sub, trailing, onPress}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const press = pressFeedback('row', color.divider);
  const inner = (
    <>
      <View style={[styles.disc, {backgroundColor: color.sunken}]}>
        <Icon name={icon} size={20} color={color.ink} />
      </View>
      <View style={styles.mid}>
        <T v="h3" scale="picker" numberOfLines={1}>
          {title}
        </T>
        {sub ? (
          <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
            {sub}
          </T>
        ) : null}
      </View>
      {trailing}
    </>
  );
  if (!onPress) {
    return <View style={styles.row}>{inner}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      android_ripple={press.android_ripple}
      style={s => [styles.row, press.style(s)]}>
      {inner}
    </Pressable>
  );
};

/** Picker settings (frame 34): account card, five rows, sign out. */
export const PickerSettingsScreen = ({navigation}: Props) => {
  const app = useAppData();
  const tr = useStrings();
  const scan = useScanSource();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const {hasPermission, requestPermission} = useCameraPermission();
  const [sheet, setSheet] = useState<'lang' | 'scan' | null>(null);
  const [sound, setSound] = useState(hapticsEnabled());
  const [signingOut, setSigningOut] = useState(false);

  const me = app.me;
  if (!me) {
    return null;
  }

  const langLabel = LANGS.find(l => l.code === app.lang)?.label ?? 'English';
  const scanLabel =
    scan.preference === 'camera'
      ? tr('cameraMode')
      : scan.preference === 'hardware'
        ? tr('gunMode')
        : tr('autoMode');

  const signOut = async () => {
    if (signingOut) return;
    const ok = await confirm({title: tr('signOut'), ok: tr('signOutBtn'), destructive: true});
    if (!ok) return;
    setSigningOut(true);
    try {
      await app.logout();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <View style={[styles.root, {paddingTop: insets.top}]}>
      <ChildHeader label={tr('settingsTitle')} onClose={() => navigation.goBack()} />
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyGrow}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled">
        <Card scale="picker" gapless>
          <View style={styles.accountRow}>
            <View style={[styles.avatar, {backgroundColor: color.sunken}]}>
              <T v="h2" scale="picker" align="center" numberOfLines={1}>
                {(me.name || '?').slice(0, 1)}
              </T>
            </View>
            <View style={styles.mid}>
              <T v="h3" scale="picker" numberOfLines={1}>
                {me.name}
              </T>
              <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
                {tr('rolePicker')}
              </T>
            </View>
          </View>
        </Card>
        <Card scale="picker" gapless>
          <SettingRow
            icon="globe"
            title={tr('language')}
            sub={langLabel}
            trailing={<Icon name="chevron-right" size={20} color={color.n600} />}
            onPress={() => setSheet('lang')}
          />
          <View style={styles.divider} />
          <SettingRow
            icon="scan-line"
            title={tr('scanWith')}
            sub={scanLabel}
            trailing={<Icon name="chevron-right" size={20} color={color.n600} />}
            onPress={() => setSheet('scan')}
          />
          <View style={styles.divider} />
          <SettingRow
            icon="camera"
            title={tr('cameraTitle')}
            trailing={
              hasPermission ? (
                <Pill text="ON" tone="ok" />
              ) : (
                <Pressable
                  onPress={() => {
                    requestPermission();
                    void Linking.openSettings();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={tr('openSettingsBtn')}>
                  <Pill text="OFF" tone="neutral" />
                </Pressable>
              )
            }
          />
          <View style={styles.divider} />
          <SettingRow
            icon="bluetooth"
            title={tr('gunWord')}
            trailing={
              <Toggle
                value={scan.hidCapture}
                onChange={scan.setHidCapture}
                label={tr('gunWord')}
              />
            }
          />
          <View style={styles.divider} />
          <SettingRow
            icon="volume-2"
            title={tr('soundWord')}
            trailing={
              <Toggle
                value={sound}
                onChange={next => {
                  setSound(next);
                  setHapticsEnabled(next);
                  tapLight();
                }}
                label={tr('soundWord')}
              />
            }
          />
        </Card>
        <PrimaryButton
          label={tr('signOutBtn')}
          icon="log-out"
          onPress={signOut}
          disabled={signingOut}
          busy={signingOut}
          variant="outline"
          picker
        />
      </ScrollView>
      {sheet === 'lang' ? (
        <BottomSheet title={tr('language')} onClose={() => setSheet(null)}>
          {LANGS.map(l => (
            <BottomSheetAction
              key={l.code}
              label={l.label}
              kind={app.lang === l.code ? 'accent' : 'plain'}
              onPress={() => {
                app.setLang(l.code as Lang);
                tapLight();
                setSheet(null);
              }}
            />
          ))}
        </BottomSheet>
      ) : null}
      {sheet === 'scan' ? (
        <BottomSheet title={tr('scanWith')} onClose={() => setSheet(null)}>
          <BottomSheetAction
            label={tr('autoMode')}
            kind={scan.preference === 'auto' ? 'accent' : 'plain'}
            onPress={() => {
              scan.setPreference('auto');
              setSheet(null);
            }}
          />
          <BottomSheetAction
            label={tr('cameraMode')}
            kind={scan.preference === 'camera' ? 'accent' : 'plain'}
            onPress={() => {
              scan.setPreference('camera');
              setSheet(null);
            }}
          />
          <BottomSheetAction
            label={tr('gunMode')}
            kind={scan.preference === 'hardware' ? 'accent' : 'plain'}
            onPress={() => {
              scan.setPreference('hardware');
              setSheet(null);
            }}
          />
        </BottomSheet>
      ) : null}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1},
  bodyGrow: {paddingHorizontal: space.x5, paddingBottom: space.x5, gap: space.x4},
  accountRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  avatar: {width: 48, height: 48, borderRadius: 24, alignItems: 'center' as const, justifyContent: 'center' as const},
  mid: {flex: 1, minWidth: 0, gap: 2},
  row: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3, minHeight: 72, paddingVertical: space.x2},
  disc: {width: 36, height: 36, borderRadius: 18, alignItems: 'center' as const, justifyContent: 'center' as const},
  divider: {height: 1, backgroundColor: color.divider},
});
