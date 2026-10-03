import React, {useRef, useState} from 'react';
import {ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {reportError} from '../lib/report';
import {generateAndShareSingleLabel, type RackForLabel} from '../media/labels';
import {useAppData} from '../store/AppStore';
import {useThemedStyles, type Colors} from '../theme';
import {layout, slots, space} from '../theme/tokens';
import {
  AppHeader,
  Banner,
  BottomBar,
  BottomSheet,
  Card,
  EmptyState,
  PrimaryButton,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {scrollDefaults} from '../platform';
import {RackLabel} from './racks/RackLabel';
import {racksStrings as s} from './racks/strings';

type Props = NativeStackScreenProps<RootStackParamList, 'RackQr'>;

/**
 * RACK LABEL — `11 — Label` and `11 — New code`
 * (`design/renders/step9/11-*.png`).
 *
 * The preview is the label itself: the 320 x 213 print object with its QR,
 * the code, the zone and the godown. Under it one summary row, then the two
 * pills — Print on white, Save PDF on ink — because the label is only useful
 * once it is on paper or in a file.
 *
 * The header's right button rotates the label's QR token. That is
 * destructive in a way nothing else on this screen is: the old label stops
 * scanning, so it asks first, in a sheet, before it writes.
 */
export const RackQrScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const [busy, setBusy] = useState(false);
  const [rotateOpen, setRotateOpen] = useState(false);
  const rotateBusy = useRef(false);
  const rack = app.racks.find(r => r.code === route.params.code);

  if (!rack) {
    return (
      <View style={styles.root}>
        <AppHeader
          title="Rack"
          sub={route.params.code}
          onBack={() => navigation.goBack()}
        />
        <EmptyState
          icon="alert-triangle"
          title={s.rackGoneTitle}
          body={s.rackGoneBody}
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
      const msg = err instanceof Error ? err.message : s.labelFailedBody;
      app.setBanner({title: s.labelFailed, text: msg});
      reportError(err, {screen: 'RackQr'});
    } finally {
      setBusy(false);
    }
  };

  const rotate = async () => {
    if (rotateBusy.current) return;
    rotateBusy.current = true;
    setRotateOpen(false);
    const err = await app.rotateRackQr({rack: rack.id});
    rotateBusy.current = false;
    if (err) app.say(err);
    else app.say(s.newCodeDone(rack.code));
  };

  return (
    <View style={styles.root}>
      <AppHeader
        variant="child"
        title={rack.code}
        closeIcon="chevron-left"
        onBack={() => navigation.goBack()}
        actions={
          app.can('edit_rack')
            ? [
                {
                  icon: 'refresh-cw',
                  label: s.newCode,
                  onPress: () => setRotateOpen(true),
                },
              ]
            : undefined
        }
      />
      <ScrollView
        {...scrollDefaults}
        contentContainerStyle={[
          styles.body,
          {paddingHorizontal: gutter, paddingBottom: space.x6},
        ]}>
        <View style={styles.preview}>
          <RackLabel
            code={rack.code}
            zone={rack.zone ? s.zoneGroup(rack.zone) : s.noZone}
            godown={app.godownName}
            token={rack.qrToken}
          />
        </View>
        <Card gapless>
          <View style={styles.sizeRow}>
            <T v="caption" color="secondary" numberOfLines={1}>
              {s.size}
            </T>
            <View style={styles.sizeGap} />
            <T v="amount" numberOfLines={1}>
              {s.sizeValue}
            </T>
          </View>
        </Card>
      </ScrollView>
      <BottomBar>
        <View style={styles.twoUp}>
          <View style={styles.half}>
            <PrimaryButton
              label={s.print}
              icon="printer"
              variant="outline"
              onPress={() => void share()}
              busy={busy}
            />
          </View>
          <View style={styles.half}>
            <PrimaryButton
              label={s.savePdf}
              onPress={() => void share()}
              busy={busy}
            />
          </View>
        </View>
      </BottomBar>
      <BottomSheet
        visible={rotateOpen}
        title={s.newCodeTitle(rack.code)}
        onClose={() => setRotateOpen(false)}>
        <View style={styles.sheetStack}>
          <Banner tone="bad" text={s.oldLabelStops} />
          <View style={styles.twoUp}>
            <View style={styles.half}>
              <PrimaryButton
                label={s.cancel}
                variant="outline"
                onPress={() => setRotateOpen(false)}
              />
            </View>
            <View style={styles.half}>
              <PrimaryButton
                label={s.newCode}
                variant="destructive"
                onPress={() => void rotate()}
              />
            </View>
          </View>
        </View>
      </BottomSheet>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {gap: layout.cardGap},
  /** The frame centres the label with 12 above and below it. */
  preview: {alignItems: 'center' as const, paddingVertical: space.x3},
  sizeRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
    minHeight: slots.summaryValue,
  },
  sizeGap: {flex: 1},
  twoUp: {flexDirection: 'row' as const, gap: space.x3},
  half: {flex: 1, minWidth: 0},
  sheetStack: {gap: space.x4},
});
