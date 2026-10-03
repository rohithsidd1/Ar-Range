import React, {useCallback, useMemo, useState} from 'react';
import {InteractionManager, ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {reportError} from '../lib/report';
import {generateAndShareLabelSheet, godownSlug} from '../media/labels';
import {useAppData} from '../store/AppStore';
import {useThemedStyles, type Colors} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  AppHeader,
  BottomBar,
  Card,
  ChipRow,
  EmptyState,
  PrimaryButton,
  SectionHeader,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {scrollDefaults} from '../platform';
import {SummaryCard} from './racks/RackCards';
import {RackLabelTile} from './racks/RackLabel';
import {zonesOf} from './racks/RackForm';
import {racksStrings as s} from './racks/strings';

type Props = NativeStackScreenProps<RootStackParamList, 'RackLabels'>;

/** Six labels to an A4 page: two across, three down. */
const PER_PAGE = 6;

/**
 * ALL LABELS — `12 — All labels`
 * (`design/renders/step9/12-all-labels.png`).
 *
 * The header is the child form's, the zone chips are the frame's equal-share
 * group, and the body is a count of what will print followed by page one as it
 * will look. Only page one is drawn: the PDF itself is built by
 * `media/labels.ts`, which this screen does not touch.
 *
 * The button carries the page count as its second line, because the question
 * a manager asks before printing forty labels is how many sheets of paper
 * this is going to be.
 */
export const LabelsPdfScreen = ({navigation}: Props) => {
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const [zone, setZone] = useState('all');
  const [busy, setBusy] = useState(false);

  const zones = useMemo(() => zonesOf(app.racks), [app.racks]);

  const active = useMemo(
    () =>
      app.racks
        .filter(r => !r.archivedAt)
        .filter(r => (zone === 'all' ? true : r.zone === zone)),
    [app.racks, zone],
  );

  const pages = Math.max(1, Math.ceil(active.length / PER_PAGE));
  const preview = active.slice(0, PER_PAGE);

  const buildAndShare = useCallback(async () => {
    if (busy || active.length === 0) return;
    setBusy(true);
    try {
      await InteractionManager.runAfterInteractions();
      await generateAndShareLabelSheet(
        active.map(r => ({
          code: r.code,
          qrToken: r.qrToken,
          zone: r.zone || '',
          note: r.note || '',
          archivedAt: r.archivedAt,
        })),
        {name: app.godownName, slug: godownSlug(app.godownName)},
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : s.labelsFailedBody;
      app.setBanner({title: s.labelsFailed, text: msg});
      reportError(err, {screen: 'LabelsPdf'});
    } finally {
      setBusy(false);
    }
  }, [busy, active, app]);

  return (
    <View style={styles.root}>
      <AppHeader
        variant="child"
        title={s.labelsTitle}
        closeIcon="chevron-left"
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.body,
          {paddingHorizontal: gutter, paddingBottom: space.x6},
        ]}>
        <ChipRow
          equal
          items={[
            {label: 'All', value: 'all'},
            ...zones.map(z => ({label: z, value: z})),
          ]}
          selected={zone}
          onSelect={setZone}
        />
        {active.length === 0 ? (
          <EmptyState
            icon="printer"
            title={s.noRacksToPrint}
            body={s.noRacksToPrintBody}
          />
        ) : (
          <>
            <SummaryCard
              columns={[
                {
                  label: s.labelsTitle,
                  value: active.length.toLocaleString('en-IN'),
                  unit: s.labelsCount,
                },
                {
                  label: s.pagesLabel,
                  value: pages.toLocaleString('en-IN'),
                  unit: s.pagesUnit,
                },
              ]}
            />
            <SectionHeader row title={s.pageOf(1, pages)} />
            <Card gapless>
              <View style={styles.grid}>
                {preview.map(r => (
                  <RackLabelTile
                    key={r.code}
                    code={r.code}
                    zone={r.zone ? s.zoneGroup(r.zone) : s.noZone}
                    godown={app.godownName}
                    token={r.qrToken}
                  />
                ))}
              </View>
            </Card>
          </>
        )}
      </ScrollView>
      <BottomBar>
        <PrimaryButton
          label={s.savePdf}
          secondLine={s.pages(pages)}
          onPress={() => void buildAndShare()}
          busy={busy}
          disabled={active.length === 0}
        />
      </BottomBar>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {gap: layout.cardGap},
  /** The frame's page grid: two across, 12 apart, centred in the card. */
  grid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'center' as const,
    gap: space.x3,
  },
});
