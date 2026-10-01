import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  Text,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {clockLabel, useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {stamp} from '../store/persist';
import {ageLabel, draftAgeMinutes, isStaleDraft} from '../store/selectors';
import type {Sheet} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {Chip, Kicker, Screen, SearchBar} from '../ui/primitives';
import {hit} from '../utils/search';

type Props = NativeStackScreenProps<RootStackParamList, 'Sheets'>;

type BoardChip = 'all' | 'in' | 'out' | 'mine' | 'needs' | 'desk';

const chipForParam = (
  filter: 'in' | 'out' | 'mine' | undefined,
): BoardChip => {
  if (filter === 'in' || filter === 'out' || filter === 'mine') return filter;
  return 'all';
};

const statusLabel = (status: Sheet['status']): string => {
  if (status === 'in_progress') return 'IN PROGRESS';
  return status.toUpperCase();
};

const atTime = (iso: string | null): string => {
  if (!iso) return '';
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms)) return '';
  return clockLabel(ms);
};

const atDay = (iso: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  return stamp(d).day;
};

export const SheetsScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const renderCount = useRef(0);
  useEffect(() => {
    if (__DEV__) {
      renderCount.current += 1;
      console.log(`[SheetsScreen] render #${renderCount.current}`);
    }
  });
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [chip, setChip] = useState<BoardChip>(
    chipForParam(route.params?.filter),
  );
  const [q, setQ] = useState('');
  const [showEarlier, setShowEarlier] = useState(false);

  useEffect(() => {
    setChip(chipForParam(route.params?.filter));
  }, [route.params?.filter]);

  const live = useLiveReload(true, 'sheets');

  const me = app.me;
  const derived = app.derived;
  const issues = app.issues;

  const renderSheetRow = useCallback(
    (s: Sheet) => {
      const d = derived(s);
      const pendingRacks = [
        ...new Set(
          s.lines.filter(l => l.status === 'pending').map(l => l.rackCode),
        ),
      ];
      const rackBit =
        pendingRacks.slice(0, 3).join(', ') +
        (pendingRacks.length > 3 ? ` +${pendingRacks.length - 3}` : '');
      const hasIssue = issues.some(
        i => i.sheetId === s.id && i.status === 'open',
      );
      const stale = isStaleDraft(s);
      const age = draftAgeMinutes(s);
      const pillFill =
        s.status === 'picked'
          ? color.accent
          : s.status === 'in_progress'
            ? color.ink
            : 'transparent';
      const pillText =
        s.status === 'picked' || s.status === 'in_progress'
          ? color.white
          : color.ink;
      return (
        <Pressable
          onPress={() => navigation.navigate('SheetDetail', {id: s.id})}
          style={({pressed}) => [
            styles.rowPress,
            pressed && {backgroundColor: color.n200},
          ]}>
          <View
            style={[
              styles.numWrap,
              {
                borderLeftColor:
                  s.type === 'out' ? color.accent : color.ink,
              },
            ]}>
            <Text style={styles.num}>{s.number}</Text>
            <Text style={styles.numSub}>
              {d.totalLines} {d.totalLines === 1 ? 'line' : 'lines'} ·{' '}
              {d.totalUnits} units{rackBit ? ` · ${rackBit}` : ''}
            </Text>
            <Text style={styles.numSub}>
              by {s.createdByName} · {atTime(s.createdAt)} · started{' '}
              {ageLabel(age)}
            </Text>
          </View>
          <View style={styles.rowRight}>
            <View style={styles.pillRow}>
              <View
                style={[
                  styles.pill,
                  {
                    backgroundColor: pillFill,
                    borderColor:
                      s.status === 'picked' || s.status === 'in_progress'
                        ? pillFill
                        : color.divider,
                  },
                ]}>
                <Text style={[styles.pillTxt, {color: pillText}]}>
                  {statusLabel(s.status)}
                </Text>
              </View>
              {stale ? (
                <View style={styles.staleTag}>
                  <Text style={styles.staleTxt}>STALE</Text>
                </View>
              ) : null}
              {hasIssue ? <Text style={styles.issueBang}>!</Text> : null}
            </View>
            <Text style={styles.picker} numberOfLines={1}>
              {s.assignedToName || '—'}
            </Text>
          </View>
        </Pressable>
      );
    },
    [derived, issues, color, navigation, styles],
  );

  if (!me) return null;

  const today = stamp().day;
  const canSeeAllDrafts =
    app.can('manage_users') || app.can('approve_catalog');

  const matchChip = (s: Sheet): boolean => {
    if (chip === 'in') return s.type === 'in';
    if (chip === 'out') return s.type === 'out';
    if (chip === 'mine') return s.createdBy === me.id;
    if (chip === 'needs') return s.status === 'open';
    if (chip === 'desk') return s.type === 'out' && s.status === 'picked';
    return true;
  };

  const matchQuery = (s: Sheet): boolean => {
    if (!q.trim()) return true;
    return hit(
      q,
      s.number,
      s.createdByName,
      s.assignedToName || '',
      ...s.lines.map(l => l.rackCode),
      ...s.lines.map(l => l.skuName),
    );
  };

  const visible = app.sheets.filter(s => matchChip(s) && matchQuery(s));
  const inVisible = (pred: (s: Sheet) => boolean) =>
    visible.filter(pred);

  const drafts = inVisible(s => s.status === 'draft').filter(s =>
    canSeeAllDrafts ? true : s.createdBy === me.id,
  );
  const open = inVisible(s => s.status === 'open');
  const assigned = inVisible(s => s.status === 'assigned');
  const inProgress = inVisible(s => s.status === 'in_progress');
  const atDesk = inVisible(s => s.type === 'out' && s.status === 'picked');
  const doneToday = inVisible(
    s => s.status === 'completed' && atDay(s.completedAt) === today,
  );
  const cancelledToday = inVisible(
    s => s.status === 'cancelled' && atDay(s.cancelledAt) === today,
  );
  const earlier = inVisible(
    s =>
      (s.status === 'completed' || s.status === 'cancelled') &&
      atDay(s.status === 'completed' ? s.completedAt : s.cancelledAt) !==
        today,
  );

  type Row = Sheet | {toggle: true; count: number};

  const sections: Array<{title: string; data: Row[]}> = [];
  const push = (title: string, rows: Sheet[]) => {
    if (rows.length > 0) {
      sections.push({title: `${title} · ${rows.length}`, data: rows});
    }
  };
  push('Drafts', drafts);
  push('Needs a picker', open);
  push('Assigned', assigned);
  push('In progress', inProgress);
  push('At the desk', atDesk);
  push('Done today', doneToday);
  push('Cancelled today', cancelledToday);
  if (earlier.length > 0) {
    sections.push({
      title: `Earlier · ${earlier.length}`,
      data: showEarlier ? earlier : [{toggle: true, count: earlier.length}],
    });
  }

  const renderItem = ({item}: {item: Row}) => {
    if ('toggle' in item) {
      return (
        <Pressable
          onPress={() => setShowEarlier(true)}
          style={styles.earlierBtn}>
          <Text style={styles.earlierTxt}>SHOW {item.count} EARLIER</Text>
        </Pressable>
      );
    }
    return renderSheetRow(item);
  };

  const renderSectionHeader = ({section}: {section: {title: string}}) => (
    <Kicker pad>{section.title}</Kicker>
  );

  const keyExtractor = (item: Row, index: number) =>
    'toggle' in item ? `toggle-${index}` : item.id;

  const header = (
    <>
      {app.can('assign_sheet') ? (
        <View>
          <Kicker pad>Pickers</Kicker>
          {app.pickers.length === 0 ? (
            <Text style={styles.noPickers}>
              No pickers yet. Ask your manager to create one.
            </Text>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pickerStrip}>
              {app.pickers.map(p => {
                const free = p.activeSheetId == null;
                return (
                  <View
                    key={p.userId}
                    style={[styles.pickerChip, !free && styles.pickerBusy]}>
                    <View
                      style={[
                        styles.dot,
                        {
                          backgroundColor: free
                            ? color.fill.green
                            : color.n400,
                        },
                      ]}
                    />
                    <Text
                      style={[
                        styles.pickerChipTxt,
                        !free && styles.pickerBusyTxt,
                      ]}>
                      {free
                        ? `${p.name} · free`
                        : `${p.name} · ${p.activeSheetNumber || 'busy'}`}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>
      ) : null}
      <SearchBar
        value={q}
        onChangeText={setQ}
        placeholder="Number, creator, picker, rack or item"
      />
      <View style={styles.chips}>
        <Chip label="All" on={chip === 'all'} onPress={() => setChip('all')} />
        <Chip label="IN" on={chip === 'in'} onPress={() => setChip('in')} />
        <Chip label="OUT" on={chip === 'out'} onPress={() => setChip('out')} />
        <Chip
          label="Mine"
          on={chip === 'mine'}
          onPress={() => setChip('mine')}
        />
        <Chip
          label="Needs picker"
          on={chip === 'needs'}
          onPress={() => setChip('needs')}
        />
        <Chip
          label="At desk"
          on={chip === 'desk'}
          onPress={() => setChip('desk')}
        />
      </View>
    </>
  );

  return (
    <Screen
      title="Sheets"
      sub={`${app.activeSheets().length} active`}
      live
      list
      liveState={live}
      onBack={() => navigation.goBack()}>
      <SectionList
        sections={sections}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        keyExtractor={keyExtractor}
        initialNumToRender={12}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {q || chip !== 'all'
              ? 'No sheets match.'
              : 'No sheets yet. Create one from Stock In or Stock Out.'}
          </Text>
        }
        refreshControl={
          <RefreshControl
            refreshing={live.busy}
            onRefresh={live.onReload}
            tintColor={color.accent}
            colors={[color.accent]}
            progressBackgroundColor={color.ground}
            title="Release for live stock"
            titleColor={color.n700}
          />
        }
      />
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  noPickers: {
    paddingHorizontal: 18,
    paddingBottom: 12,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
  pickerStrip: {
    flexDirection: 'row' as const,
    gap: 8,
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  pickerChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.paper,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  pickerBusy: {opacity: 0.6},
  pickerChipTxt: {fontFamily: font.regular, fontSize: 12, color: color.ink},
  pickerBusyTxt: {color: color.n700},
  dot: {width: 8, height: 8},
  chips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  row: {
    minHeight: 48,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
  },
  rowPress: {
    minHeight: 48,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
  },
  numWrap: {
    flex: 1,
    minWidth: 0,
    borderLeftWidth: 4,
    paddingLeft: 10,
  },
  num: {
    fontFamily: font.extraBold,
    fontSize: 20,
    letterSpacing: -0.4,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  numSub: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  rowRight: {alignItems: 'flex-end' as const, maxWidth: '38%' as const},
  pillRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  pill: {
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  pillTxt: {
    fontFamily: font.extraBold,
    fontSize: 10,
    letterSpacing: 0.8,
    fontVariant: ['tabular-nums' as const],
  },
  issueBang: {
    fontFamily: font.extraBold,
    fontSize: 14,
    color: color.accent,
  },
  staleTag: {
    backgroundColor: color.accent,
    paddingVertical: 3,
    paddingHorizontal: 6,
  },
  staleTxt: {
    fontFamily: font.extraBold,
    fontSize: 9,
    letterSpacing: 0.6,
    color: color.white,
  },
  picker: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    marginTop: 2,
  },
  earlierBtn: {
    marginHorizontal: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: color.divider,
    paddingVertical: 12,
    alignItems: 'center' as const,
  },
  earlierTxt: {
    fontFamily: font.extraBold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: color.ink,
  },
  empty: {
    padding: 18,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
});
