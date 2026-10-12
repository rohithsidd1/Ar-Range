import {useGo} from '../navigation/go';
import React, {useState} from 'react';
import {Linking, Pressable, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useCameraAccess} from '../scan/useCameraAccess';
import {useStrings} from '../i18n/useStrings';
import {LANGS} from '../i18n/langStore';
import {roleKey} from '../i18n/strings/users';
import {appVersion} from '../lib/version';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import type {ThemePref} from '../theme';
import {layout, space} from '../theme/tokens';
import {Icon} from '../ui/Icon';
import {
  AppHeader,
  BottomBar,
  BottomSheet,
  Card,
  Field,
  Pill,
  PrimaryButton,
  Row,
  Screen,
  TextButton,
} from '../ui/primitives';
import {T} from '../ui/T';
import {confirm} from '../platform';
import {pressedStyle, rippleFor} from '../platform';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

/**
 * Copy for this screen, in one map. Staff screens stay English until
 * Step 10; nothing outside this map may carry screen copy.
 */


/**
 * Staff shell — Settings.
 *
 * Matched to the `6 — Settings` / `6 — Camera off` frames in
 * `design/pages/04-shared.html` (renders:
 * `design/renders/step6/06-*.png`): a centred caps header, the profile card
 * (48 initial disc, name, email, role tag), then `Scanning` (camera row),
 * `Display` (theme, language) and `Godown` (godown rename inline, people) —
 * each a bordered card of chevron rows — with the 56 white sign-out pill
 * and the centred version below.
 *
 * Theme and language open platform bottom sheets; sign-out
 * confirms through the platform dialog. Toggles and prefs work as today.
 */
export const SettingsScreen = ({navigation}: Props) => {
  const t = useStrings();
  const go = useGo();
  const app = useAppData();
  const {granted: cameraGranted} = useCameraAccess();
  const {color, pref, setPref} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [editing, setEditing] = useState(false);
  const [godownName, setGodownName] = useState('');
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [sheet, setSheet] = useState<'theme' | 'lang' | null>(null);

  const me = app.me;
  if (!me) {
    return null;
  }
  const pickerOnly = app.isPickerOnly();
  const manages = app.can('manage_users');

  const saveGodown = async () => {
    if (saving) {
      return;
    }
    setSaving(true);
    const err = await app.setGodownName(godownName.trim());
    setSaving(false);
    if (err) {
      app.say(err);
      return;
    }
    setEditing(false);
    app.say(t('settingsGodownSaved'));
  };

  const signOut = async () => {
    if (signingOut) {
      return;
    }
    const ok = await confirm({
      title: t('settingsSignOutTitle'),
      body: t('settingsSignOutBody'),
      ok: t('signOut'),
    });
    if (!ok) {
      return;
    }
    setSigningOut(true);
    try {
      await app.logout();
    } finally {
      setSigningOut(false);
    }
  };

  const themeLabel =
    pref === 'light' ? t('light') : pref === 'dark' ? t('dark') : t('settingsThemeSystem');
  const langLabel =
    LANGS.find(l => l.code === app.lang)?.label ?? app.lang;

  const optionRow = (
    label: string,
    selected: boolean,
    onSelect: () => void,
  ) => (
    <Pressable
      key={label}
      onPress={onSelect}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{selected}}
      android_ripple={rippleFor('row', color.divider)}
      style={state => [styles.option, pressedStyle('row')(state)]}>
      <T v="h3" numberOfLines={2} style={styles.optionText}>
        {label}
      </T>
      {selected ? (
        <Icon name="check" size={20} color={color.ink} />
      ) : (
        <View style={styles.optionSpacer} />
      )}
    </Pressable>
  );

  // Round 12: the shell is `Screen`. The godown-name row is the one input here,
  // so `keyboard` asks it for the avoidance view, and the 16 under the header
  /**
   * Sign out, FIXED, in `Screen`'s `footer` slot.
   *
   * It was the last thing in the body's scroll, so it was the one control on the
   * screen you had to scroll to reach — on a settings screen whose whole purpose
   * is that control, and at the bottom of a long list of toggles. It also moved
   * as you scrolled, so it was never where you last left it.
   *
   * The version line stays in the scroll: it is metadata about the build, not an
   * action, and it reads as the last line of the page rather than as a bar.
   */
  const signOutBar = (
    <BottomBar>
      <PrimaryButton
        variant="destructive"
        label={t('signOut')}
        onPress={signOut}
        busy={signingOut}
      />
    </BottomBar>
  );

  // hairline comes from the primitive rather than this file's own padding.
  return (
    <>
      <Screen
        keyboard
        bodyBottom={space.x0}
        footer={signOutBar}
        header={
          <AppHeader
            variant="child"
            title={t('settingsTitle')}
            onBack={() => navigation.goBack()}
            closeIcon="chevron-left"
          />
        }>
        <Card>
          <View style={styles.profile}>
            <View style={styles.avatar}>
              <T v="h3" align="center" numberOfLines={1}>
                {(me.name.trim()[0] ?? '?').toUpperCase()}
              </T>
            </View>
            <View style={styles.profileText}>
              <T v="h3" numberOfLines={2}>
                {me.name}
              </T>
              <T v="caption" color="secondary" numberOfLines={2}>
                {pickerOnly
                  ? `${t(roleKey(me.template))} · v${appVersion()}`
                  : me.email}
              </T>
            </View>
            <Pill
              text={t(roleKey(me.template)).toUpperCase()}
              tone="neutral"
            />
          </View>
        </Card>

        {!pickerOnly ? (
          <>
            <View style={styles.kicker}>
              <T v="section" numberOfLines={2}>
                {t('settingsScanning')}
              </T>
            </View>
            <Card gapless>
              <Row
                leading={
                  <View style={styles.icon}>
                    <Icon name="camera" size={20} color={color.ink} />
                  </View>
                }
                title={t('settingsCamera')}
                // Round 3 #14: a status tag, not a toggle — and the row opens
                // system Settings, where the permission actually lives. The tag
                // used to be a hardcoded ON, which disagreed with the scanner
                // on every phone that had refused: it now reads the live answer.
                trailing={
                  <Pill
                    text={cameraGranted ? t('settingsOn') : t('settingsOff')}
                    tone={cameraGranted ? 'ok' : 'neutral'}
                  />
                }
                onPress={() =>
                  Linking.openSettings().catch(() => {
                    app.say(t('somethingWrong'));
                  })
                }
              />
            </Card>
          </>
        ) : null}

        <View style={styles.kicker}>
               <T v="section" numberOfLines={2}>
                {t('settingsDisplay')}
              </T>
        </View>
        <Card gapless>
          <Row
            leading={
              <View style={styles.icon}>
                <Icon name="moon" size={20} color={color.ink} />
              </View>
            }
            title={t('theme')}
            sub={themeLabel}
            onPress={() => setSheet('theme')}
          />
          <View style={styles.hairline} />
          <Row
            leading={
              <View style={styles.icon}>
                <Icon name="globe" size={20} color={color.ink} />
              </View>
            }
            title={t('language')}
            sub={langLabel}
            onPress={() => setSheet('lang')}
          />
        </Card>

        {manages ? (
          <>
            <View style={styles.kicker}>
               <T v="section" numberOfLines={2}>
                {t('settingsGodown')}
              </T>
            </View>
            <Card gapless>
              {editing ? (
                <View style={styles.editBox}>
                  <Field
                    label={t('settingsGodownName')}
                    value={godownName}
                    onChange={setGodownName}
                    placeholder={app.godownName || t('settingsGodown')}
                    // One field on this screen, so the return key ends the
                    // edit rather than moving anywhere.
                    returnKey="text"
                    onSubmitEditing={saveGodown}
                    autoCapitalize="words"
                  />
                  <View style={styles.editActions}>
                    <TextButton
                      label={t('cancel')}
                      onPress={() => {
                        setEditing(false);
                        setGodownName('');
                      }}
                      disabled={saving}
                    />
                    <TextButton
                      label={t('save')}
                      onPress={saveGodown}
                      disabled={saving}
                    />
                  </View>
                </View>
              ) : (
                <Row
                  leading={
                    <View style={styles.icon}>
                      <Icon name="warehouse" size={20} color={color.ink} />
                    </View>
                  }
                  title={t('settingsGodown')}
                  sub={app.godownName || t('settingsGodown')}
                  onPress={() => {
                    setGodownName(app.godownName || '');
                    setEditing(true);
                  }}
                />
              )}
              <View style={styles.hairline} />
              <Row
                leading={
                  <View style={styles.icon}>
                    <Icon name="users" size={20} color={color.ink} />
                  </View>
                }
                title={t('settingsPeople')}
                sub={String(app.users.length)}
                onPress={() => go('Users')}
              />
            </Card>
          </>
        ) : null}

        <T v="caption" color="secondary" align="center" style={styles.version}>
          {appVersion()}
        </T>
        <BottomSheet
        visible={sheet !== null}
        onClose={() => setSheet(null)}
        title={
          sheet === 'theme'
            ? t('theme')
            : sheet === 'lang'
              ? t('language')
              : undefined
        }>
        {sheet === 'theme'
          ? ([
              {label: t('light'), value: 'light'},
              {label: t('dark'), value: 'dark'},
              {label: t('settingsThemeSystem'), value: 'system'},
            ] as Array<{label: string; value: ThemePref}>).map(o =>
              optionRow(o.label, pref === o.value, () => {
                setPref(o.value);
                setSheet(null);
              }),
            )
          : null}
        {sheet === 'lang' ? (
          <View style={styles.langChips}>
            {LANGS.map(l => (
              <Pressable
                key={l.code}
                accessibilityRole="button"
                accessibilityLabel={l.label}
                accessibilityState={{selected: app.lang === l.code}}
                onPress={() => {
                  void app.setLang(l.code).then(err => {
                    if (err) app.say(err);
                  });
                  setSheet(null);
                }}
                style={[styles.langChip, app.lang === l.code && styles.langChipSelected]}>
                <T v="caption" numberOfLines={2}>{l.label}</T>
              </Pressable>
            ))}
          </View>
        ) : null}
        </BottomSheet>
      </Screen>
    </>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  // Profile card body: 48 initial disc, text, role tag.
  profile: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: color.sunken,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
  },
  profileText: {flex: 1, minWidth: 0},
  // Section title: 15/20 ink, 24 above / 10 below the card (`6 — Settings`).
  kicker: {paddingTop: space.x6, paddingBottom: layout.cardGap},
  /** 20 px glyph in a 36 px sunken circle. */
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: color.sunken,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
  },
  /** Insets to the Row's content start: the card's 8 plus the Row's own 8. */
  hairline: {
    height: 1,
    backgroundColor: color.divider,
    marginHorizontal: space.x2,
  },
  editBox: {padding: space.x4},
  editActions: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    gap: space.x2,
    paddingTop: space.x2,
  },
  version: {paddingTop: space.x3},
  // Sheet option: 56 row, label left, check right.
  option: {
    minHeight: 56,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    paddingHorizontal: space.x4,
    borderTopWidth: 1,
    borderTopColor: color.divider,
  },
  optionText: {flex: 1, minWidth: 0},
  optionSpacer: {width: 20, height: 20},
  langChips: {flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.x2, padding: space.x4},
  langChip: {minHeight: 48, justifyContent: 'center' as const, borderRadius: 24, borderWidth: 1, borderColor: color.divider, paddingHorizontal: space.x4},
  langChipSelected: {backgroundColor: color.sunken, borderColor: color.ink},
});
