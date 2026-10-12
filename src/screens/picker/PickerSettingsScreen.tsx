import React, {useState} from 'react';
import {Linking, Pressable, ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useCameraAccess} from '../../scan/useCameraAccess';

import type {RootStackParamList} from '../../navigation/types';
import {useAppData} from '../../store/AppStore';
import {LANGS} from '../../i18n/langStore';
import {useStrings} from '../../i18n/useStrings';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {pressFeedback} from '../../platform/press';
import {confirm} from '../../platform/confirm';
import {hapticsEnabled, setHapticsEnabled, tapLight} from '../../platform/haptics';
import {scrollDefaults} from '../../platform';
import {
  BottomSheet,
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
        <T v="h3" scale="picker" numberOfLines={2}>
          {title}
        </T>
        {sub ? (
          <T v="caption" scale="picker" color="secondary" numberOfLines={2}>
            {sub}
          </T>
        ) : null}
      </View>
      {/* The trailing slot, for the same reason `Row` has one: `Pill` sets
          `alignSelf: 'flex-start'` so a pill in a COLUMN keeps its content width,
          and this row is `flexDirection: 'row'`, so on a direct child that
          alignSelf lands on the vertical axis and pinned the camera row's ON tag
          to the top of the row while the title and icon beside it were centred.
          A COLUMN slot turns it back into "content width", and `justifyContent`
          puts the pill on the row's centre line. */}
      {trailing ? <View style={styles.rowTrail}>{trailing}</View> : null}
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
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const {granted, request} = useCameraAccess();
  const [sheet, setSheet] = useState<'lang' | null>(null);
  const [sound, setSound] = useState(hapticsEnabled());
  const [signingOut, setSigningOut] = useState(false);

  const me = app.me;
  if (!me) {
    return null;
  }

  const langLabel = LANGS.find(l => l.code === app.lang)?.label ?? LANGS[0].label;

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
    /*
     * THE INSET BELONGS TO THE HEADER, NOT TO THE PAGE — as on the problem screen.
     *
     * `paddingTop: insets.top` on the root left the header's own background
     * starting BELOW the status bar with the page's `ground` above it. Invisible in
     * the light palette, where `ground` and `paper` are both white; obvious on the
     * picker, which runs dark with `ground` #0E0E0E and `paper` #161616 — a dark
     * band across the very top of the screen, above a lighter header.
     */
    <View style={styles.root}>
      <ChildHeader
        label={tr('settingsTitle')}
        onClose={() => navigation.goBack()}
        topInset={insets.top}
      />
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
              <T v="h3" scale="picker" numberOfLines={2}>
                {me.name}
              </T>
              <T v="caption" scale="picker" color="secondary" numberOfLines={2}>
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
            onPress={() => setSheet('lang')}
          />
          <View style={styles.divider} />
          <SettingRow
            icon="camera"
            title={tr('cameraTitle')}
            trailing={
              granted ? (
                <Pill text={tr('on')} tone="ok" />
              ) : (
                <Pressable
                  // One thing at a time: firing the OS ask and the Settings
                  // page together buried the dialog behind Settings, which is
                  // how phones ended up never showing the ask at all. Ask
                  // first; only when that still leaves us denied do we offer
                  // the system page.
                  onPress={() => {
                    void request().then(ok => {
                      if (!ok) {
                        Linking.openSettings().catch(() => {
                          app.say(tr('somethingWrong'));
                        });
                      }
                    });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={tr('openSettingsBtn')}>
                  <Pill text={tr('off')} tone="neutral" />
                </Pressable>
              )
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
        {/* `destructive`, not `outline`: the same red pill the staff settings
            screen ends on. Ending your session is the one irreversible action on
            this screen, and it was the only button here that looked like any other
            neutral button. */}
        <PrimaryButton
          label={tr('signOutBtn')}
          icon="log-out"
          onPress={signOut}
          disabled={signingOut}
          busy={signingOut}
          variant="destructive"
          picker
        />
      </ScrollView>
      {sheet === 'lang' ? (
        <BottomSheet title={tr('language')} onClose={() => setSheet(null)}>
          <View style={styles.langChips}>
            {LANGS.map(l => (
              <Pressable
                key={l.code}
                accessibilityRole="button"
                accessibilityLabel={l.label}
                accessibilityState={{selected: app.lang === l.code}}
                style={[styles.langChip, app.lang === l.code && styles.langChipSelected]}
                onPress={() => {
                  void app.setLang(l.code).then(err => {
                    if (err) app.say(err);
                  });
                  tapLight();
                  setSheet(null);
                }}>
                <T v="caption" scale="picker" numberOfLines={2}>{l.label}</T>
              </Pressable>
            ))}
          </View>
        </BottomSheet>
      ) : null}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1},
  /**
   * The body's own inset, 20 on all four sides.
   *
   * `paddingTop` was missing, and this screen does not render through `Screen`, so
   * nothing supplied the shell's 16 under the header hairline either: the account
   * card sat against the header while carrying 20 at the sides and 20 at the
   * bottom.
   */
  bodyGrow: {
    paddingHorizontal: space.x5,
    paddingTop: space.x5,
    paddingBottom: space.x5,
    gap: space.x4,
  },
  accountRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  avatar: {width: 48, height: 48, borderRadius: 24, alignItems: 'center' as const, justifyContent: 'center' as const},
  mid: {flex: 1, minWidth: 0, gap: 2},
  /** The trailing slot: a column, so a pill's `alignSelf` means content width and
   *  `justifyContent` centres it. `flexShrink: 0` keeps the pill its own size. */
  rowTrail: {
    flexDirection: 'column' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
  },
  row: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3, minHeight: 72, paddingVertical: space.x2},
  disc: {width: 36, height: 36, borderRadius: 18, alignItems: 'center' as const, justifyContent: 'center' as const},
  divider: {height: 1, backgroundColor: color.divider},
  langChips: {flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.x2, padding: space.x4},
  langChip: {minHeight: 48, justifyContent: 'center' as const, borderRadius: 24, borderWidth: 1, borderColor: color.divider, paddingHorizontal: space.x4},
  langChipSelected: {backgroundColor: color.sunken, borderColor: color.ink},
});
