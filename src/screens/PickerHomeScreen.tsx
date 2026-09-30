import React from 'react';
import {Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useApp} from '../store/AppStore';
import {ROLE_LABEL} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {OutlineButton, PrimaryButton, Screen} from '../ui/primitives';
import {vibrateLight} from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'PickerHome'>;

export const PickerHomeScreen = ({navigation}: Props) => {
  const app = useApp();
  const {scheme, toggleTheme} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const me = app.me;
  if (!me) return null;
  const sheet = app.myActiveSheet();
  const dark = scheme === 'dark';

  return (
    <Screen
      title="My work"
      live
      bell={{
        count: app.unreadCount,
        onPress: () => navigation.navigate('Notifications'),
      }}>
      <View style={styles.plate}>
        <Text style={styles.name} numberOfLines={1}>
          {me.name}
        </Text>
        <Text style={styles.role}>{ROLE_LABEL[me.template]}</Text>
      </View>
      {sheet ? (
        <View style={styles.sheet}>
          <Text style={styles.number} numberOfLines={1}>
            {sheet.number}
          </Text>
          <Text style={styles.meta}>
            {app.derived(sheet).totalLines} lines ·{' '}
            {app.derived(sheet).totalUnits} units
            {app.derived(sheet).firstRackCode
              ? ` · starts at ${app.derived(sheet).firstRackCode}`
              : ''}
          </Text>
          <View style={{height: 18}} />
          <PrimaryButton
            label="Open sheet"
            onPress={() => app.say('Built in Prompt 8')}
          />
        </View>
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Nothing assigned yet</Text>
          <Text style={styles.emptySub}>
            Wait for a sheet. This screen refreshes on its own.
          </Text>
        </View>
      )}
      <View style={styles.bottom}>
        <OutlineButton
          label="SETTINGS"
          meta={ROLE_LABEL[me.template]}
          onPress={() => navigation.navigate('Settings')}
        />
        <View style={{height: 12}} />
        <OutlineButton
          label={dark ? 'LIGHT' : 'DARK'}
          meta={dark ? 'Dark now · tap for light' : 'Light now · tap for dark'}
          onPress={() => {
            const next = dark ? 'light' : 'dark';
            toggleTheme();
            vibrateLight();
            app.say(next === 'dark' ? 'Dark mode on.' : 'Light mode on.');
          }}
        />
      </View>
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  plate: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  name: {
    fontFamily: font.extraBold,
    fontSize: 26,
    lineHeight: 28,
    letterSpacing: -0.5,
    color: color.ink,
  },
  role: {
    fontFamily: font.regular,
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: color.n700,
    marginTop: 2,
  },
  sheet: {
    paddingHorizontal: 18,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  number: {
    fontFamily: font.extraBold,
    fontSize: 40,
    lineHeight: 40,
    letterSpacing: -1,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  meta: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
    marginTop: 6,
    fontVariant: ['tabular-nums' as const],
  },
  empty: {
    paddingHorizontal: 18,
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  emptyTitle: {
    fontFamily: font.extraBold,
    fontSize: 32,
    lineHeight: 32,
    letterSpacing: -0.8,
    color: color.ink,
  },
  emptySub: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
    marginTop: 8,
  },
  bottom: {
    paddingHorizontal: 18,
    paddingTop: 18,
  },
});
