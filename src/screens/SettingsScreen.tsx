import {useGo} from '../navigation/go';
import React, {useState} from 'react';
import {Linking, ScrollView, Switch, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useScanSource} from '../scan/ScanSourceProvider';
import {useAppData} from '../store/AppStore';
import {LANGS} from '../i18n/strings';
import {useStrings} from '../i18n/useStrings';
import {appVersion} from '../lib/version';
import {ROLE_LABEL} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {Icon} from '../ui/Icon';
import {
  AppHeader,
  Card,
  Field,
  Row,
  SecondaryButton,
  SectionHeader,
  Segmented,
  Stack,
  TextButton,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

/**
 * Staff shell — Settings. Sections: Account · Godown · People ·
 * Scanning · Appearance · Dev · sign out. A settings page, not a
 * flow screen: no BottomBar.
 *
 * Picker variant: `<SettingsScreen picker />` (or the thin
 * `PickerSettingsScreen` wrapper) applies the picker type scale and the
 * 72-high rows. Same content, larger touch targets.
 */
export const SettingsScreen = ({navigation, picker = false}: Props & {picker?: boolean}) => {
  const go = useGo();
  const app = useAppData();
  const tr = useStrings();
  const scale = picker ? 'picker' : 'staff';
  const scan = useScanSource();
  const {color, pref, setPref} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const [editing, setEditing] = useState(false);
  const [godownName, setGodownName] = useState('');
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const me = app.me;
  if (!me) return null;
  const pickerOnly = app.isPickerOnly();

  const saveGodown = async () => {
    if (saving) return;
    setSaving(true);
    const err = await app.setGodownName(godownName.trim());
    setSaving(false);
    if (err) {
      app.say(err);
      return;
    }
    setEditing(false);
    app.say('Godown name saved.');
  };

  const scanStatus = scan.useCamera
    ? 'Used when the viewfinder is on'
    : 'Not used. Hardware is the source.';

  return (
    <View style={styles.root}>
      <AppHeader title={tr('settingsTitle')} onBack={() => navigation.goBack()} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{paddingHorizontal: gutter, paddingBottom: space.x6}}>
        {/* Account */}
        <SectionHeader title={tr('accountSection')} />
        <Card scale={scale}>
          <Row scale={scale}
            leading={<Icon name="user" size={24} color={color.ink} />}
            title={me.name}
            sub={
              pickerOnly
                ? `${ROLE_LABEL[me.template]} · v${appVersion()}`
                : `${me.email} · ${ROLE_LABEL[me.template]} · v${appVersion()}`
            }
          />
        </Card>

        {/* Godown */}
        {app.can('manage_users') ? (
          <>
            <SectionHeader title={tr('godownSection')} />
            <Card scale={scale}>
              <Stack gap="x3">
                {editing ? (
                  <>
                    <Field
                      label="Godown name"
                      value={godownName}
                      onChange={setGodownName}
                      placeholder={app.godownName || 'Godown'}
                      autoCapitalize="words"
                    />
                    <Stack gap="x2">
                      <TextButton
                        label={tr('cancel')}
                        onPress={() => {
                          setEditing(false);
                          setGodownName('');
                        }}
                        disabled={saving}
                      />
                      <TextButton label={tr('saveBtn')} onPress={saveGodown} disabled={saving} />
                    </Stack>
                  </>
                ) : (
                  <Row scale={scale}
                    title={tr('godownNameRow')}
                    sub={app.godownName || 'Godown'}
                    trailing={
                      <TextButton
                        label={tr('renameBtn')}
                        onPress={() => {
                          setGodownName(app.godownName || '');
                          setEditing(true);
                        }}
                      />
                    }
                  />
                )}
              </Stack>
            </Card>
          </>
        ) : null}

        {/* People */}
        {app.can('manage_users') ? (
          <>
            <SectionHeader title={tr('peopleSection')} />
            <Card scale={scale}>
              <Row scale={scale}
                title={tr('usersRow')}
                sub={`${app.users.length} ${app.users.length === 1 ? 'person' : 'people'}`}
                onPress={() => go('Users')}
              />
            </Card>
          </>
        ) : null}

        {/* Scanning */}
        {!pickerOnly ? (
          <>
            <SectionHeader title={tr('scanningSection')} />
            <Card scale={scale}>
              <Stack gap="x4">
                <Stack gap="x2">
                  <T v="label" scale={scale} color="secondary">
                    {tr('scanSourceLabel')}
                  </T>
                  <T v="caption" scale={scale} color="secondary">
                    {scanStatus}
                  </T>
                  <Segmented
                    options={[
                      {label: 'Auto', value: 'auto'},
                      {label: 'Camera', value: 'camera'},
                      {label: 'Gun', value: 'hardware'},
                    ]}
                    value={scan.preference}
                    onChange={v => scan.setPreference(v as 'auto' | 'camera' | 'hardware')}
                  />
                </Stack>
                <Row scale={scale}
                  title="Bluetooth gun capture"
                  sub="Listen for HID scans from a paired gun"
                  trailing={
                    <Switch
                      value={scan.hidCapture}
                      onValueChange={scan.setHidCapture}
                      trackColor={{true: color.ink, false: color.n200}}
                      accessibilityLabel="Bluetooth gun capture"
                    />
                  }
                />
                <Row scale={scale}
                  title="Camera permission"
                  sub={scanStatus}
                  trailing={
                    scan.useCamera ? undefined : (
                      <TextButton
                        label={tr('openSettingsBtn')}
                        onPress={() => void Linking.openSettings()}
                      />
                    )
                  }
                />
              </Stack>
            </Card>
          </>
        ) : null}

        {/* Appearance */}
        <SectionHeader title={tr('appearanceSection')} />
        <Card scale={scale}>
          <Stack gap="x4">
            <Stack gap="x2">
              <T v="label" scale={scale} color="secondary">
                {tr('theme')}
              </T>
              <Segmented
                options={[
                  {label: 'Light', value: 'light'},
                  {label: 'Dark', value: 'dark'},
                  {label: 'System', value: 'system'},
                ]}
                value={pref}
                onChange={v => setPref(v as 'light' | 'dark' | 'system')}
              />
            </Stack>
            <Stack gap="x2">
              <T v="label" scale={scale} color="secondary">
                {tr('language')}
              </T>
              <Segmented
                options={LANGS.map(l => ({
                  label: l.code === 'en' ? 'EN' : l.code === 'te' ? 'తె' : 'हि',
                  value: l.code,
                }))}
                value={app.lang}
                onChange={v => app.setLang(v as 'en' | 'te' | 'hi')}
              />
            </Stack>
          </Stack>
        </Card>

        {/* Dev */}
        {__DEV__ ? (
          <>
            <SectionHeader title="Dev" />
            <Card scale={scale}>
              <Row scale={scale}
                title="Design gallery"
                sub="Every primitive, every state"
                onPress={() => go('Gallery')}
              />
            </Card>
          </>
        ) : null}

        <View style={styles.signOut}>
          <SecondaryButton
            label={tr('signOutBtn')}
            icon="log-out"
            onPress={async () => {
              if (signingOut) return;
              setSigningOut(true);
              try {
                await app.logout();
              } finally {
                setSigningOut(false);
              }
            }}
            busy={signingOut}
          />
        </View>
      </ScrollView>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  signOut: {marginTop: space.x6},
});