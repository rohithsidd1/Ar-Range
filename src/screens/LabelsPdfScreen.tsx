import React, {useCallback, useMemo, useState} from 'react';
import {InteractionManager, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import QRCode from 'react-native-qrcode-svg';
import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {generateAndShareLabelSheet, godownSlug} from '../media/labels';
import {useThemedStyles, type Colors} from '../theme';
import {Chip, EmptyWarn, PrimaryButton, Screen} from '../ui/primitives';
import {reportError} from '../lib/report';

type Props = NativeStackScreenProps<RootStackParamList, 'RackLabels'>;

type ZoneChip = 'all' | string;

export const LabelsPdfScreen = ({navigation}: Props) => {
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const [zoneFilter, setZoneFilter] = useState<ZoneChip>('all');
  const [busy, setBusy] = useState(false);

  const zones = useMemo(() => {
    const set = new Set<string>();
    app.racks.forEach(r => {
      if (r.zone) set.add(r.zone);
    });
    return Array.from(set).sort();
  }, [app.racks]);

  const filtered = useMemo(() => {
    if (zoneFilter === 'all') return app.racks;
    return app.racks.filter(r => r.zone === zoneFilter);
  }, [app.racks, zoneFilter]);

  const activeRacks = filtered.filter(r => !r.archivedAt);
  const pages = Math.ceil(activeRacks.length / 6) || 1;

  const previewRacks = activeRacks.slice(0, 6);

  const buildAndShare = useCallback(async () => {
    if (busy || activeRacks.length === 0) {
      return;
    }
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
      const msg = err instanceof Error ? err.message : 'Could not generate labels.';
      app.setBanner({title: 'Labels failed', text: msg});
      reportError(err, {screen: 'LabelsPdf'});
    } finally {
      setBusy(false);
    }
  }, [busy, activeRacks, app]);

  return (
    <Screen title="Labels PDF" live onBack={() => navigation.goBack()}>
      <View style={styles.summary}>
        <Text style={styles.summaryText}>
          {activeRacks.length} racks · {pages} A4 page{pages > 1 ? 's' : ''} · 6 per page
        </Text>
      </View>

      <View style={styles.chipRow}>
        <Chip
          label="All"
          on={zoneFilter === 'all'}
          onPress={() => setZoneFilter('all')}
        />
        {zones.map(z => (
          <Chip
            key={z}
            label={z}
            on={zoneFilter === z}
            onPress={() => setZoneFilter(z)}
          />
        ))}
      </View>

      {activeRacks.length > 0 ? (
        <>
          <View style={styles.previewWrap}>
            <Text style={styles.previewTitle}>Page 1 preview</Text>
            <View style={styles.previewGrid}>
              {previewRacks.map(r => (
                <View key={r.code} style={styles.previewCell}>
                  <QRCode value={`ARR-RACK:${r.qrToken}`} size={120} ecl="M" />
                  <Text style={styles.previewCode}>{r.code}</Text>
                  <Text style={styles.previewZone}>{r.zone || 'No zone'}</Text>
                  <Text style={styles.previewGodown}>{app.godownName}</Text>
                  <Text style={styles.previewFoot}>ARR-RACK</Text>
                </View>
              ))}
            </View>
          </View>
          <PrimaryButton
            label={busy ? 'BUILDING…' : 'SAVE / PRINT PDF'}
            onPress={() => void buildAndShare()}
            disabled={busy || activeRacks.length === 0}
          />
        </>
      ) : (
        <EmptyWarn text="No racks to print." />
      )}
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  summary: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: color.paper,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  summaryText: {
    fontFamily: 'System',
    fontSize: 14,
    color: color.ink,
  },
  chipRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  previewWrap: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  previewTitle: {
    fontFamily: 'System',
    fontSize: 14,
    fontWeight: '600' as const,
    color: color.ink,
    marginBottom: 12,
  },
  previewGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 12,
    justifyContent: 'center' as const,
  },
  previewCell: {
    width: 140,
    aspectRatio: 1,
    backgroundColor: '#ffffff',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    gap: 4,
  },
  previewCode: {
    fontFamily: 'System',
    fontSize: 18,
    fontWeight: '700' as const,
    marginTop: 8,
  },
  previewZone: {
    fontFamily: 'System',
    fontSize: 11,
    color: '#666',
  },
  previewGodown: {
    fontFamily: 'System',
    fontSize: 9,
    color: '#999',
  },
  previewFoot: {
    fontFamily: 'System',
    fontSize: 8,
    letterSpacing: 1.5,
    color: '#bbb',
    marginTop: 4,
  },
});

export const RackLabelsScreen = LabelsPdfScreen;