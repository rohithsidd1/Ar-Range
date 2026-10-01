import React, {useRef, useState} from 'react';
import {ScrollView, View} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {reportError} from '../lib/report';
import {
  generateAndShareSingleLabel,
  type RackForLabel,
} from '../media/labels';
import {useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  BottomBar,
  BottomSheet,
  BottomSheetAction,
  EmptyState,
  PrimaryButton,
  Stack,
  TextButton,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';

type Props = NativeStackScreenProps<RootStackParamList, 'RackQr'>;

const CARD_W = 320;
const CARD_H = 400;

/**
 * Print-stable palette: the label must look identical in both themes,
 * so these stay fixed instead of following color.ink/n700/n400.
 * (Whitelisted in the no-hardcoded-hex test alongside media/labels.ts.)
 */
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
}) => (
  <View style={labelStyles.card}>
    <QRCode value={`ARR-RACK:${token}`} size={240} ecl="M" />
    <T v="display" style={labelStyles.code}>
      {code}
    </T>
    <T v="caption" style={labelStyles.zone}>
      {zone || 'No zone'}
    </T>
    <T v="caption" style={labelStyles.godown}>
      {godown}
    </T>
    <T v="label" style={labelStyles.foot}>
      ARR-RACK
    </T>
  </View>
);

const labelStyles = {
  card: {
    width: CARD_W,
    height: CARD_H,
    backgroundColor: CARD.paper,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: 24,
  },
  code: {color: CARD.ink, marginTop: space.x3},
  zone: {color: CARD.grey, marginTop: 2},
  godown: {color: CARD.grey, marginTop: 2},
  foot: {color: CARD.faint, marginTop: space.x2},
};

/** Inventory — RackQr. Flow screen: the CTA lives in the BottomBar. */
export const RackQrScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const [busy, setBusy] = useState(false);
  const [rotateSheet, setRotateSheet] = useState(false);
  const rotateBusy = useRef(false);
  const rack = app.racks.find(r => r.code === route.params.code);

  if (!rack) {
    return (
      <View style={styles.root}>
        <AppHeader
          title="Rack label"
          sub={route.params.code}
          onBack={() => navigation.goBack()}
        />
        <EmptyState
          icon="alert-triangle"
          title="That rack is gone"
          body="It may have been archived."
        />
      </View>
    );
  }

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await (
        generateAndShareSingleLabel as (
          rack: RackForLabel,
          godownName: string,
        ) => Promise<'shared' | 'cancelled'>
      )(
        {
          code: rack.code,
          qrToken: rack.qrToken,
          zone: rack.zone || '',
          note: rack.note || '',
        },
        app.godownName,
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not share the label.';
      app.setBanner({title: 'Label failed', text: msg});
      reportError(err, {screen: 'RackQr'});
    } finally {
      setBusy(false);
    }
  };

  const rotate = async () => {
    if (rotateBusy.current) return;
    setRotateSheet(false);
    rotateBusy.current = true;
    const err = await app.rotateRackQr({rack: rack.id});
    rotateBusy.current = false;
    if (err) app.say(err);
    else app.say(`New label code for ${rack.code}.`);
  };

  return (
    <View style={styles.root}>
      <AppHeader
        title="Rack label"
        sub={rack.code}
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{paddingHorizontal: gutter, paddingBottom: space.x6}}>
        <View style={styles.previewWrap}>
          <RackLabelCard
            code={rack.code}
            zone={rack.zone || ''}
            godown={app.godownName}
            token={rack.qrToken}
          />
        </View>
      </ScrollView>
      <BottomBar>
        <Stack gap="x2">
          <PrimaryButton
            label="SAVE / PRINT PDF"
            icon="printer"
            onPress={() => void share()}
            busy={busy}
          />
          {app.can('edit_rack') ? (
            <TextButton label="NEW CODE" onPress={() => setRotateSheet(true)} />
          ) : null}
        </Stack>
      </BottomBar>
      {rotateSheet ? (
        <BottomSheet title="New code?" onClose={() => setRotateSheet(false)}>
          <T v="body" color="secondary">
            {`Old labels for ${rack.code} will stop working.`}
          </T>
          <BottomSheetAction label="NEW CODE" kind="accent" onPress={rotate} />
          <BottomSheetAction label="KEEP" onPress={() => setRotateSheet(false)} />
        </BottomSheet>
      ) : null}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  previewWrap: {alignItems: 'center' as const, paddingVertical: space.x5, maxWidth: 360},
});