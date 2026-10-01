import React, {useCallback, useMemo, useState} from 'react';
import {InteractionManager, ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import QRCode from 'react-native-qrcode-svg';
import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {generateAndShareLabelSheet, godownSlug} from '../media/labels';
import {useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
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
import {T} from '../ui/T';
import {reportError} from '../lib/report';

type Props = NativeStackScreenProps<RootStackParamList, 'RackLabels'>;

type ZoneFilter = 'all' | string;

// Print-stable mini label (same rationale as RackQrScreen's CARD).
const PRINT = {
  paper: '#ffffff',
  ink: '#201e1d',
  grey: '#605d5d',
  faint: '#bab6b6',
};

const miniStyles: Record<string, object> = {
  cell: {
    flexBasis: '31%' as const,
    aspectRatio: 1,
    backgroundColor: PRINT.paper,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: PRINT.faint,
  },
  code: {color: PRINT.ink, marginTop: space.x2},
  zone: {color: PRINT.grey},
  godown: {color: PRINT.faint},
  foot: {color: PRINT.faint, marginTop: space.x1},
};

const MiniLabel = ({token, code, zone, godown}: {
  token: string;
  code: string;
  zone: string;
  godown: string;
}) => (
  <View style={miniStyles.cell}>
    <QRCode value={`ARR-RACK:${token}`} size={90} ecl="M" />
    <T v="h3" style={miniStyles.code}>
      {code}
    </T>
    <T v="caption" style={miniStyles.zone}>
      {zone || 'No zone'}
    </T>
    <T v="caption" style={miniStyles.godown}>
      {godown}
    </T>
    <T v="label" style={miniStyles.foot}>
      ARR-RACK
    </T>
  </View>
);

/** Inventory — LabelsPdf. Flow screen: the CTA lives in the BottomBar. */
export const LabelsPdfScreen = ({navigation}: Props) => {
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const [zoneFilter, setZoneFilter] = useState<ZoneFilter>('all');
  const [busy, setBusy] = useState(false);

  const zones = useMemo(() => {
    const set = new Set<string>();
    app.racks.forEach(r => {
      if (r.zone) set.add(r.zone);
    });
    return Array.from(set).sort();
  }, [app.racks]);

  const activeRacks = useMemo(() => {
    const base =
      zoneFilter === 'all' ? app.racks : app.racks.filter(r => r.zone === zoneFilter);
    return base.filter(r => !r.archivedAt);
  }, [app.racks, zoneFilter]);

  const pages = Math.ceil(activeRacks.length / 6) || 1;
  const previewRacks = activeRacks.slice(0, 6);

  const buildAndShare = useCallback(async () => {
    if (busy || activeRacks.length === 0) return;
    setBusy(true);
    try {
      await InteractionManager.runAfterInteractions();
      await generateAndShareLabelSheet(
        activeRacks.map(r => ({
          code: r.code,
          qrToken: r.qrToken,
          zone: r.zone || '',
          note: r.note || '',
          archivedAt: r.archivedAt,
        })),
        {name: app.godownName, slug: godownSlug(app.godownName)},
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not generate labels.';
      app.setBanner({title: 'Labels failed', text: msg});
      reportError(err, {screen: 'LabelsPdf'});
    } finally {
      setBusy(false);
    }
  }, [busy, activeRacks, app]);

  return (
    <View style={styles.root}>
      <AppHeader
        title="Rack labels"
        sub={`${activeRacks.length} racks · ${pages} ${pages === 1 ? 'page' : 'pages'} · 6 per page`}
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingBottom: space.x6,
        }}>
        {zones.length > 0 ? (
          <ChipRow
            items={[
              {label: 'All', value: 'all'},
              ...zones.map(z => ({label: z, value: z})),
            ]}
            selected={zoneFilter}
            onSelect={setZoneFilter}
          />
        ) : null}

        {activeRacks.length > 0 ? (
          <>
            <SectionHeader title="Page 1 preview" meta="A4 · 2 × 3" />
            <Card>
              <View style={styles.previewGrid}>
                {previewRacks.map(r => (
                  <MiniLabel
                    key={r.code}
                    token={r.qrToken}
                    code={r.code}
                    zone={r.zone || ''}
                    godown={app.godownName}
                  />
                ))}
              </View>
            </Card>
          </>
        ) : (
          <EmptyState
            icon="printer"
            title="No racks to print"
            body="Archived racks are skipped. Create a rack to print its label."
          />
        )}
      </ScrollView>
      <BottomBar>
        <PrimaryButton
          label="SAVE / PRINT PDF"
          icon="printer"
          onPress={() => void buildAndShare()}
          busy={busy}
          disabled={activeRacks.length === 0}
        />
      </BottomBar>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  previewGrid: {flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.x2},
});

export const RackLabelsScreen = LabelsPdfScreen;