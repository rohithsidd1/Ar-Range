import {useGo} from '../navigation/go';
import React from 'react';
import {ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveTypeLabel, useAppData} from '../store/AppStore';
import {useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  Card,
  EmptyState,
  Numeral,
  Pill,
  Row,
  SectionHeader,
  Stack,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';

type Props = NativeStackScreenProps<RootStackParamList, 'MoveDetail'>;

/** Inventory — MovementDetail. Read-only immutable record; no BottomBar. */
export const MovementDetailScreen = ({navigation, route}: Props) => {
  const go = useGo();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const m = app.movements.find(x => x.id === route.params.id);

  if (!m) {
    return (
      <View style={styles.root}>
        <AppHeader title="Movement" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-triangle"
          title="Movement not found"
          body="It is not in the loaded rows."
        />
      </View>
    );
  }

  const typeLabel = m.type === 'adjust' ? 'Adjust' : moveTypeLabel(m.type);
  const reason =
    m.type === 'adjust' && m.note.startsWith('Adjust: ')
      ? m.note.slice('Adjust: '.length)
      : null;
  const sheetNumber =
    m.sheetNumber ||
    (m.sheetId ? app.sheetById(m.sheetId)?.number ?? null : null);

  return (
    <View style={styles.root}>
      <AppHeader
        title={typeLabel}
        sub={`${m.day} · ${m.time}`}
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingBottom: space.x6,
        }}>
        <Card>
          <Stack gap="x2">
            <Pill
              text={typeLabel}
              tone={m.type === 'out' ? 'out' : m.type === 'adjust' ? 'neutral' : 'in'}
            />
            <Numeral value={m.qty} unit={m.box ? 'boxes' : 'units'} size="lg" />
            <T v="caption" color="secondary">
              {`${m.before} → ${m.after} on ${m.rack}`}
            </T>
          </Stack>
        </Card>

        <SectionHeader title="Record" />
        <Card>
          <Stack gap="x3">
            <Row title="Item" sub={m.name} />
            <Row title="Barcode" sub={m.barcode} />
            <Row title="Rack" sub={m.rack} />
            <Row title="Mode" sub={m.box ? 'Box' : 'Unit'} />
            <Row title="By" sub={m.actor} />
            <Row
              title="Sheet"
              sub={sheetNumber || '—'}
              onPress={
                m.sheetId && sheetNumber
                  ? () =>
                      go('SheetDetail', {id: m.sheetId as string})
                  : undefined
              }
            />
            <Row title="Note" sub={reason || m.note || '—'} />
          </Stack>
        </Card>

        <T v="caption" color="secondary">
          Movements are append-only. No edit, no delete — corrections are
          written as a reversing row.
        </T>
      </ScrollView>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
});