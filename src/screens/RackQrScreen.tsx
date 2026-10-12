import React, {useRef, useState} from 'react';
import {View} from 'react-native';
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
  Screen,
  Stack,
} from '../ui/primitives';
import {T} from '../ui/T';
import {RackLabel} from './racks/RackLabel';
import {useStrings} from '../i18n/useStrings';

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
  const t = useStrings();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const [busy, setBusy] = useState(false);
  const [rotateOpen, setRotateOpen] = useState(false);
  const rotateBusy = useRef(false);
  const rack = app.racks.find(r => r.code === route.params.code);

  if (!rack) {
    return (
      <Screen
        header={
          <AppHeader
             title={t('racksZoneOne')}
            sub={route.params.code}
            onBack={() => navigation.goBack()}
          />
        }>
        <EmptyState
          icon="alert-triangle"
           title={t('racksGoneTitle')}
           body={t('racksGoneBody')}
        />
      </Screen>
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
       const msg = err instanceof Error ? err.message : t('racksLabelFailedBody');
       app.setBanner({title: t('racksLabelFailed'), text: msg});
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
     else app.say(t('racksNewCodeDoneFmt', {code: rack.code}));
  };

  // Round 12: the shell is `Screen`, so the 16 under the header hairline is the
  // primitive's rather than a literal in this file's own scroll. The print
  // pair is FIXED in `Screen`'s `footer` slot (with its divider) — as a
  // child it scrolled with the preview instead of staying put.
  const actionBar = (
    <BottomBar>
      <View style={styles.twoUp}>
        <View style={styles.half}>
          <PrimaryButton
            label={t('racksPrint')}
            icon="printer"
            variant="outline"
            onPress={() => void share()}
            busy={busy}
          />
        </View>
        <View style={styles.half}>
          <PrimaryButton
            label={t('racksSavePdf')}
            onPress={() => void share()}
            busy={busy}
          />
        </View>
      </View>
    </BottomBar>
  );
  return (
    <Screen
      bodyBottom={space.x0}
      footer={actionBar}
      header={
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
                     label: t('racksNewCode'),
                    onPress: () => setRotateOpen(true),
                  },
                ]
              : undefined
          }
        />
      }>
      <Stack gap="x3">
        <View style={styles.preview}>
          <RackLabel
            code={rack.code}
             zone={rack.zone ? (/^zone\b/i.test(rack.zone.trim()) ? rack.zone.trim() : t('racksZoneFmt', {name: rack.zone.trim()})) : t('racksNoZone')}
            godown={app.godownName}
            token={rack.qrToken}
          />
        </View>
        <Card gapless>
          <View style={styles.sizeRow}>
             <T v="caption" color="secondary" numberOfLines={2}>
               {t('racksSize')}
             </T>
            <View style={styles.sizeGap} />
             <T v="amount" numberOfLines={2}>
               {t('racksSizeValue')}
             </T>
          </View>
        </Card>
      </Stack>
      <BottomSheet
        visible={rotateOpen}
         title={t('racksNewCodeTitleFmt', {code: rack.code})}
        onClose={() => setRotateOpen(false)}>
        <View style={styles.sheetStack}>
           <Banner tone="bad" text={t('racksOldLabelStops')} />
          <View style={styles.twoUp}>
            <View style={styles.half}>
              <PrimaryButton
                 label={t('cancel')}
                variant="outline"
                onPress={() => setRotateOpen(false)}
              />
            </View>
            <View style={styles.half}>
              <PrimaryButton
                 label={t('racksNewCode')}
                variant="destructive"
                onPress={() => void rotate()}
              />
            </View>
          </View>
        </View>
      </BottomSheet>
    </Screen>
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
