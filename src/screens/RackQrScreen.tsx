import React, {useRef, useState} from 'react';
import {Alert, Pressable, Text, View} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {reportError} from '../lib/report';
import {generateAndShareSingleLabel, type RackForLabel} from '../media/labels';
import {font, useThemedStyles, type Colors} from '../theme';
import {EmptyWarn, PrimaryButton, Screen} from '../ui/primitives';

type Props = NativeStackScreenProps<RootStackParamList, 'RackQr'>;

const CARD_W = 320;
const CARD_H = 400;

// Print-stable palette: the label must look identical in both themes,
// so these stay fixed instead of following color.ink/n700/n400.
const CARD = {
  paper: '#ffffff',
  ink: '#201e1d',
  grey: '#605d5d',
  faint: '#bab6b6',
};

export const RackLabelCard = ({
  code,
  zone,
  godown,
  token,
}: {
  code: string;
  zone: string;
  godown: string;
  token: string;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.card}>
      <QRCode value={`ARR-RACK:${token}`} size={240} ecl="M" />
      <Text style={styles.cardCode}>{code}</Text>
      <Text style={styles.cardZone}>{zone || 'No zone'}</Text>
      <Text style={styles.cardGodown}>{godown}</Text>
      <Text style={styles.cardFoot}>ARR-RACK</Text>
    </View>
  );
};

export const RackQrScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const [busy, setBusy] = useState(false);
  const rotateBusy = useRef(false);
  const rack = app.racks.find(r => r.code === route.params.code);

  if (!rack) {
    return (
      <Screen
        title="Rack label"
        sub={route.params.code}
        onBack={() => navigation.goBack()}>
        <EmptyWarn text="That rack is gone." />
      </Screen>
    );
  }

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await (generateAndShareSingleLabel as (rack: RackForLabel, godownName: string) => Promise<'shared' | 'cancelled'>)(
        {
          code: rack.code,
          qrToken: rack.qrToken,
          zone: rack.zone || '',
          note: rack.note || '',
        },
        app.godownName,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not share the label.';
      app.setBanner({title: 'Label failed', text: msg});
      reportError(err, {screen: 'RackQr'});
    } finally {
      setBusy(false);
    }
  };

  const rotate = () => {
    if (rotateBusy.current) return;
    Alert.alert(
      'New code?',
      `Old labels for ${rack.code} will stop working.`,
      [
        {text: 'KEEP', style: 'cancel'},
        {
          text: 'NEW CODE',
          style: 'destructive',
          onPress: async () => {
            rotateBusy.current = true;
            const err = await app.rotateRackQr({rack: rack.id});
            rotateBusy.current = false;
            if (err) {
              app.say(err);
            } else {
              app.say(`New label code for ${rack.code}.`);
            }
          },
        },
      ],
    );
  };

  return (
    <Screen
      title="Rack label"
      sub={rack.code}
      live
      onBack={() => navigation.goBack()}>
      <View style={styles.center}>
        <QRCode value={`ARR-RACK:${rack.qrToken}`} size={240} ecl="M" />
        <Text style={styles.cardCode}>{rack.code}</Text>
        <Text style={styles.cardZone}>{rack.zone || 'No zone'}</Text>
        <Text style={styles.cardGodown}>{app.godownName}</Text>
        <Text style={styles.cardFoot}>ARR-RACK</Text>
      </View>
      <View style={styles.pad}>
        <PrimaryButton
          label={busy ? 'BUILDING…' : 'SAVE / PRINT PDF'}
          onPress={() => void share()}
          disabled={busy}
        />
        {app.can('edit_rack') ? (
          <Pressable onPress={rotate} style={styles.newCode}>
            <Text style={styles.newCodeTxt}>NEW CODE</Text>
          </Pressable>
        ) : null}
      </View>
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  center: {alignItems: 'center' as const, paddingVertical: 24},
  shot: {width: CARD_W, height: CARD_H, backgroundColor: CARD.paper},
  card: {
    width: CARD_W,
    height: CARD_H,
    backgroundColor: CARD.paper,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: 24,
  },
  cardCode: {
    fontFamily: font.extraBold,
    fontSize: 40,
    letterSpacing: -0.8,
    color: CARD.ink,
    marginTop: 12,
    fontVariant: ['tabular-nums' as const],
  },
  cardZone: {
    fontFamily: font.regular,
    fontSize: 14,
    color: CARD.grey,
    marginTop: 2,
  },
  cardGodown: {
    fontFamily: font.regular,
    fontSize: 12,
    color: CARD.grey,
    marginTop: 2,
  },
  cardFoot: {
    fontFamily: font.regular,
    fontSize: 9,
    letterSpacing: 2,
    color: CARD.faint,
    marginTop: 8,
  },
  pad: {paddingHorizontal: 18, paddingBottom: 8, gap: 4},
  newCode: {
    minHeight: 48,
    justifyContent: 'center' as const,
  },
  newCodeTxt: {
    fontFamily: font.extraBold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: color.accent700,
  },
});
