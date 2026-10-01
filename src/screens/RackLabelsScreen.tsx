import React, {useRef, useState} from 'react';
import {ScrollView, Text, View} from 'react-native';
import Share from 'react-native-share';
import ViewShot, {captureRef} from 'react-native-view-shot';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {font, useThemedStyles, type Colors} from '../theme';
import {EmptyWarn, PrimaryButton, Screen} from '../ui/primitives';
import {RackLabelCard} from './RackQrScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'RackLabels'>;

export const RackLabelsScreen = ({navigation}: Props) => {
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const shotRef = useRef<ViewShot>(null);
  const [busy, setBusy] = useState(false);
  const racks = [...app.racks].sort((a, b) => a.code.localeCompare(b.code));

  if (!app.can('edit_rack')) {
    return (
      <Screen
        title="Rack labels"
        live
        onBack={() => navigation.goBack()}>
        <EmptyWarn text="Only a manager prints labels." />
      </Screen>
    );
  }

  const shareAll = async () => {
    if (busy || racks.length === 0) {
      return;
    }
    setBusy(true);
    try {
      const uri = await captureRef(shotRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
        snapshotContentContainer: true,
      });
      const file = uri.startsWith('file://') ? uri : `file://${uri}`;
      await Share.open({url: file, type: 'image/png'});
    } catch (err) {
      if (err instanceof Error && /cancel/i.test(err.message)) {
        // user dismissed the sheet — not an error
      } else {
        app.say('Could not share the labels.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      title="Rack labels"
      sub={`${racks.length} racks`}
      live
      onBack={() => navigation.goBack()}>
      {racks.length > 40 ? (
        <Text style={styles.warn}>
          {racks.length} labels in one image — the file will be large.
        </Text>
      ) : null}
      <ViewShot
        ref={shotRef}
        options={{format: 'png', quality: 1, snapshotContentContainer: true}}
        style={styles.shot}>
        <ScrollView
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}>
          {racks.map(r => (
            <View key={r.id} style={styles.cardWrap}>
              <RackLabelCard
                code={r.code}
                zone={r.zone}
                godown={app.godownName}
                token={r.qrToken}
              />
            </View>
          ))}
        </ScrollView>
      </ViewShot>
      {racks.length === 0 ? (
        <EmptyWarn text="No racks to print." />
      ) : (
        <View style={styles.pad}>
          <PrimaryButton
            label={busy ? 'WORKING…' : 'SHARE ALL'}
            onPress={() => void shareAll()}
            disabled={busy}
          />
        </View>
      )}
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  warn: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.accent700,
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  shot: {flex: 1, backgroundColor: color.ground},
  list: {alignItems: 'center' as const, paddingVertical: 18, gap: 18},
  cardWrap: {
    backgroundColor: '#ffffff', // white print card, intentional
  },
  pad: {paddingHorizontal: 18, paddingVertical: 12},
});
