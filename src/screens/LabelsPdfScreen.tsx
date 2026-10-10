import React, {useCallback, useMemo, useState} from 'react';
import {InteractionManager, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {reportError} from '../lib/report';
import {generateAndShareLabelSheet, godownSlug} from '../media/labels';
import {useAppData} from '../store/AppStore';
import {useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  BottomBar,
  Card,
  ChipRow,
  EmptyState,
  PrimaryButton,
  Screen,
  SectionHeader,
  Stack,
} from '../ui/primitives';
import {SummaryCard} from './racks/RackCards';
import {RackLabelTile} from './racks/RackLabel';
import {zonesOf} from './racks/RackForm';
import {useStrings} from '../i18n/useStrings';

type Props = NativeStackScreenProps<RootStackParamList, 'RackLabels'>;

/** Six labels to an A4 page: two across, three down. */
const PER_PAGE = 6;

/**
 * ALL LABELS — `12 — All labels`
 * (`design/renders/step9/12-all-labels.png`).
 *
 * The header is the child form's, the zone chips are the frame's equal-share
 * group, and the body is a count of what will print followed by every page as it
 * will look — the PDF itself is built by `media/labels.ts`, which this screen does
 * not touch, so the preview has to show all of it.
 *
 * The button carries the page count as its second line, because the question
 * a manager asks before printing forty labels is how many sheets of paper
 * this is going to be.
 */
export const LabelsPdfScreen = ({navigation}: Props) => {
  const t = useStrings();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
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
  /**
   * EVERY page, not the first one.
   *
   * It used to be `active.slice(0, PER_PAGE)` under a heading that read "Page 1
   * of 3" — so thirteen of fourteen racks were in the PDF and on no part of the
   * screen, with nothing to swipe, scroll to or tap. The heading promised pages
   * the user could not reach. The frame only ever had six labels, so it never had
   * to answer this; a godown with three dozen racks does.
   *
   * Drawing them all is also the honest preview: `media/labels.ts` lays them out
   * in this order, two across and three down, so what is on screen is what comes
   * out of the printer, page for page.
   */
  const pageRows = useMemo(() => {
    const rows: typeof active[] = [];
    for (let i = 0; i < active.length; i += PER_PAGE) {
      rows.push(active.slice(i, i + PER_PAGE));
    }
    return rows;
  }, [active]);
  /** The chip that is on, for the empty state's copy. */
   const zoneLabel = zone === 'all' ? t('racksAllZones') : zone;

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
       const msg = err instanceof Error ? err.message : t('racksLabelsFailedBody');
       app.setBanner({title: t('racksLabelsFailed'), text: msg});
      reportError(err, {screen: 'LabelsPdf'});
    } finally {
      setBusy(false);
    }
   }, [busy, active, app, t]);

  /**
   * The Save bar, FIXED, in `Screen`'s `footer` slot.
   *
   * It was a child of `Screen`, so it was inside the body's scroll: it sat
   * directly under the preview with its hairline cutting across the card's bottom
   * edge — the card looked clipped — and everything below it was dead space that
   * scrolled instead of the bar staying put. A print action that costs paper
   * should not move when you scroll the preview.
   *
   * `BottomBar` keeps its own hairline and its bottom clearance, so the body does
   * not also need one: `bodyBottom` goes to 0, exactly as the stock screens do.
   */
  const saveBar = (
    <BottomBar>
      <PrimaryButton
         label={t('racksSavePdf')}
         secondLine={pages === 1 ? `1 ${t('racksPageOne')}` : t('racksPagesFmt', {n: pages})}
        onPress={() => void buildAndShare()}
        busy={busy}
        disabled={active.length === 0}
      />
    </BottomBar>
  );

  // Round 12: the shell is `Screen`, so the 16 under the header hairline is
  // the primitive's rather than a literal in this file's own scroll.
  return (
    <Screen
      bodyBottom={space.x0}
      footer={saveBar}
      header={
        <AppHeader
          variant="child"
           title={t('racksLabelsTitle')}
          closeIcon="chevron-left"
          onBack={() => navigation.goBack()}
        />
      }>
      <Stack gap="x3">
        <ChipRow
          equal
          items={[
             {label: t('racksAllZones'), value: 'all'},
            ...zones.map(z => ({label: z, value: z})),
          ]}
          selected={zone}
          onSelect={setZone}
        />
        {active.length === 0 ? (
          // WHICH empty state depends on WHY it is empty. A zone chip that filters
          // down to nothing is not a godown with no racks, and it used to show the
          // same one — "Archived racks are skipped. Create a rack to print its
          // label" — which is nonsense when the zone is simply empty and there is
          // nothing to create.
          <EmptyState
            icon="printer"
             title={zone === 'all' ? t('racksNoRacksToPrint') : t('racksNoRacksInZoneFmt', {zone: zoneLabel})}
             body={zone === 'all' ? t('racksNoRacksToPrintBody') : t('racksNoRacksInZoneBodyFmt', {zone: zoneLabel})}
          />
        ) : (
          <>
            <SummaryCard
              columns={[
                {
                   label: t('racksLabelsTitle'),
                  value: active.length.toLocaleString('en-IN'),
                   unit: t('racksLabelsCount'),
                },
                {
                   label: t('racksPagesLabel'),
                  value: pages.toLocaleString('en-IN'),
                   unit: t('racksPagesUnit'),
                },
              ]}
            />
            {/*
              `top={0}` and `bottom={0}`: each page heading is a top-level sibling
              in a `Stack gap="x3"`, not a group heading with cards under it. The
              row heading's own 14 above and 16 below stacked with the stack's 12
              to make 26 and 28 around a single line of text, which left
              `Page 1 of 1` marooned in the middle of the screen. The stack's 12
              is the whole gap now — `12 — All labels` puts about 16 above and
              below the line once its own 12 is counted.
            */}
            {pageRows.map((rows, pageIndex) => (
              <React.Fragment key={`page-${pageIndex}`}>
                <SectionHeader
                  row
                  top={space.x0}
                  bottom={space.x0}
                   title={t('racksPageOfFmt', {a: pageIndex + 1, b: pages})}
                />
                <Card gapless>
                  <View style={styles.grid}>
                    {rows.map(r => (
                      <RackLabelTile
                        key={r.code}
                        code={r.code}
                         zone={r.zone ? (/^zone\b/i.test(r.zone.trim()) ? r.zone.trim() : t('racksZoneFmt', {name: r.zone.trim()})) : t('racksNoZone')}
                        godown={app.godownName}
                        token={r.qrToken}
                      />
                    ))}
                  </View>
                </Card>
              </React.Fragment>
            ))}
          </>
        )}
      </Stack>
    </Screen>
  );
};

const makeStyles = (_color: Colors) => ({
  /** The frame's page grid: two across, 12 apart, centred in the card. */
  grid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'center' as const,
    gap: space.x3,
  },
});
