import React, {useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useScanSource} from '../scan/ScanSourceProvider';
import {useAppData} from '../store/AppStore';
import {LANGS} from '../i18n/strings';
import {useStrings} from '../i18n/useStrings';
import {appVersion} from '../lib/version';
import {ROLE_LABEL} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {Chip, Screen, SearchBar} from '../ui/primitives';
import {BrandMark} from '../ui/BrandMark';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export const SettingsScreen = ({navigation}: Props) => {
  const app = useAppData();
  const tr = useStrings();
  const scan = useScanSource();
  const {color, scheme, toggleTheme} = useTheme();
  const dark = scheme === 'dark';
  const styles = useThemedStyles(makeStyles);
  const [q, setQ] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const me = app.me;
  if (!me) return null;
  const pickerOnly = app.isPickerOnly();
  const rows = [
    {
      label: 'Profile',
      sub: pickerOnly
        ? `${me.name} · ${ROLE_LABEL[me.template]} · v${appVersion()}`
        : `${me.email} · ${ROLE_LABEL[me.template]} · v${appVersion()}`,
      fg: color.ink,
      onPress: () => app.say('Name and password are managed by admin.'),
    },
    pickerOnly
      ? null
      : {
          label: 'Godown',
          sub: app.godownName || 'Godown',
          fg: color.ink,
          onPress: () =>
            app.can('manage_users')
              ? navigation.navigate('EditGodown')
              : app.say('Admin only.'),
        },
    app.can('manage_users')
      ? {
          label: 'Users & permissions',
          sub: `${app.users.length} people`,
          fg: color.ink,
          onPress: () => navigation.navigate('Users'),
        }
      : null,
    pickerOnly
      ? null
      : {
          label: 'Camera permission',
          sub: scan.useCamera
            ? 'Used when the viewfinder is on'
            : 'Not used. Hardware is the source.',
          fg: color.ink,
          onPress: () =>
            app.say(
              scan.useCamera
                ? 'Camera is the active scan source on this device.'
                : `${scan.activeLabel} is the active source. Camera stays off.`,
            ),
        },
    {
      label: signingOut ? 'Signing out…' : 'Sign out',
      sub: 'Return to login',
      fg: color.accent700,
      onPress: async () => {
        if (signingOut) return;
        setSigningOut(true);
        try {
          await app.logout();
        } finally {
          setSigningOut(false);
        }
      },
    },
    pickerOnly
      ? {
          label: 'Theme',
          sub: dark ? 'Dark now · tap for light' : 'Light now · tap for dark',
          fg: color.ink,
          onPress: () => {
            toggleTheme();
            app.say(dark ? 'Light mode on.' : 'Dark mode on.');
          },
        }
      : null,
  ].filter(Boolean) as Array<{
    label: string;
    sub: string;
    fg: string;
    onPress: () => void;
  }>;
  const visible = rows.filter(s => hit(q, s.label, s.sub));
  const showSource = hit(
    q,
    'Scan source',
    'Zebra imager',
    'Bluetooth gun',
    'Camera',
    'Hardware',
    'Auto',
    scan.activeLabel,
  );

  const sourceHelp =
    scan.preference === 'camera'
      ? 'Viewfinder only. The trigger is ignored.'
      : scan.preference === 'hardware'
        ? 'Trigger only. Camera stays off.'
        : scan.zebra
          ? 'Zebra imager wins. Camera stays off.'
          : scan.hidLive
            ? 'A gun was heard this session. Camera stays off.'
            : 'Camera until a Zebra imager or a gun is present.';

  return (
    <Screen title="Settings" live onBack={() => navigation.goBack()}>
      <View style={styles.head}>
        <BrandMark size={44} style={styles.headMark} />
        <View style={{flex: 1, minWidth: 0}}>
          <Text style={styles.name}>{me.name}</Text>
          <Text style={styles.meta}>
            {me.email} · {ROLE_LABEL[me.template]}
          </Text>
        </View>
      </View>
      <SearchBar
        value={q}
        onChangeText={setQ}
        placeholder="Search settings"
      />
      {showSource ? (
        <View style={styles.source}>
          <Text style={styles.sourceKicker}>Scan source</Text>
          <Text style={styles.sourceActive}>{scan.activeLabel}</Text>
          <Text style={styles.sourceHelp}>{sourceHelp}</Text>
          <View style={styles.chips}>
            <Chip
              label="Auto"
              on={scan.preference === 'auto'}
              onPress={() => scan.setPreference('auto')}
            />
            <Chip
              label="Camera"
              on={scan.preference === 'camera'}
              onPress={() => scan.setPreference('camera')}
            />
            <Chip
              label="Hardware"
              on={scan.preference === 'hardware'}
              onPress={() => scan.setPreference('hardware')}
            />
          </View>
          {scan.model ? <Text style={styles.sourceModel}>{scan.model}</Text> : null}
          <View style={styles.chips}>
            <Chip
              label="Bluetooth gun capture"
              on={scan.hidCapture}
              onPress={() => scan.setHidCapture(!scan.hidCapture)}
            />
          </View>
        </View>
      ) : null}
      <View style={styles.source}>
        <Text style={styles.sourceKicker}>{tr('language')}</Text>
        <View style={styles.chips}>
          {LANGS.map(l => (
            <Chip
              key={l.code}
              label={l.label}
              on={app.lang === l.code}
              onPress={() => app.setLang(l.code)}
            />
          ))}
        </View>
      </View>
      {visible.map(s => (
        <Pressable
          key={s.label}
          onPress={s.onPress}
          style={({pressed}) => [
            styles.row,
            pressed && {backgroundColor: color.n200},
          ]}>
          <View style={{flex: 1}}>
            <Text style={[styles.label, {color: s.fg}]}>{s.label}</Text>
            <Text style={styles.sub}>{s.sub}</Text>
          </View>
          <Text style={styles.chev}>›</Text>
        </Pressable>
      ))}
      {visible.length === 0 && !showSource ? (
        <Text style={styles.empty}>No settings match.</Text>
      ) : null}
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  head: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  headMark: {marginLeft: -4},
  name: {
    fontFamily: font.extraBold,
    fontSize: 24,
    letterSpacing: -0.48,
    color: color.ink,
  },
  meta: {fontFamily: font.regular, fontSize: 12, color: color.n700},
  row: {
    minHeight: 48,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  label: {fontFamily: font.extraBold, fontSize: 15},
  sub: {fontFamily: font.regular, fontSize: 11, color: color.n700},
  chev: {fontFamily: font.regular, fontSize: 16, color: color.n600},
  empty: {
    padding: 18,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
  source: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  sourceKicker: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.99,
    textTransform: 'uppercase',
    color: color.n700,
  },
  sourceActive: {
    marginTop: 4,
    fontFamily: font.extraBold,
    fontSize: 22,
    letterSpacing: -0.3,
    color: color.ink,
  },
  sourceHelp: {
    marginTop: 6,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  sourceModel: {
    marginTop: 10,
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n600,
  },
});
