import {useGo} from '../navigation/go';
import React from 'react';
import {View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveQtyLabel, moveTypeLabel, useAppData} from '../store/AppStore';
import {useThemedStyles} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  Card,
  EmptyState,
  Pill,
  Screen,
  Stack,
} from '../ui/primitives';
import {T} from '../ui/T';
import {CountCard} from './inventory/ItemCards';
import {useStrings} from '../i18n/useStrings';
import type {Sheet} from '../store/types';

type Props = NativeStackScreenProps<RootStackParamList, 'MoveDetail'>;

/**
 * MOVEMENT DETAIL — one immutable movement record.
 *
 * Matched to `19 — Adjust` and `19 — Stock in` in
 * `design/pages/06-staff-inventory.html` (renders:
 * `design/renders/step9/19-*.png`):
 *
 *   adjust  `19 — Adjust`     ink header `−12 Sunflower oil`, an amber ADJUST
 *                             tag and the rack, then Before/After and the
 *                             reason. No third card — there is no sheet.
 *   in      `19 — Stock in`   ink header `+96 Detergent`, a blue IN tag and
 *                             the rack, then Before/After and the sheet card.
 *
 * Both frames put the signed quantity in the TITLE, not in a body card, so
 * the header alone answers "which movement is this" and the body answers
 * "what did it do".
 */
/** The server writes adjustment notes with this English marker; it is data. */
const ADJUST_PREFIX = 'Adjust: ';

const STATUS_KEY: Record<Sheet['status'], string> = {
  draft: 'statusDraft',
  open: 'statusNeedsPicker',
  assigned: 'statusAssigned',
  in_progress: 'statusInProgress',
  picked: 'statusAtDesk',
  completed: 'statusDone',
  cancelled: 'statusCancelled',
};

export const MovementDetailScreen = ({navigation, route}: Props) => {
  const go = useGo();
  const app = useAppData();
  const t = useStrings();
  const styles = useThemedStyles(makeStyles);
  const m = app.movements.find(x => x.id === route.params.id);

  if (!m) {
    return (
      <Screen header={<AppHeader title={t('invHistory')} onBack={() => navigation.goBack()} />}>
        <EmptyState
          icon="alert-triangle"
          title={t('invMovementGoneTitle')}
          body={t('invMovementGoneBody')}
        />
      </Screen>
    );
  }

  const qty = moveQtyLabel(m);
  const type = moveTypeLabel(m.type);
  const tone = m.type === 'out' ? 'out' : m.type === 'adjust' ? 'warn' : 'in';
  const reason =
    m.type === 'adjust' && m.note.startsWith(ADJUST_PREFIX)
      ? m.note.slice(ADJUST_PREFIX.length)
      : null;
  const sheet = m.sheetId ? app.sheetById(m.sheetId) : undefined;

  // Round 12: the inverted header goes in through `Screen`'s `header` slot, so
  // the 16 under it is the primitive's and not a literal in a scroll this file
  // used to own.
  const headerNode = (
    <AppHeader
      variant="inverted"
        title={`${qty} ${m.name}`}
        onBack={() => navigation.goBack()}
        tags={[type, m.rack]}
        tagTones={[tone, 'outline']}
        sub={t('invActorTimeFmt', {actor: m.actor, time: m.time})}
        metaIcon="user"
        trailing={`${m.after.toLocaleString('en-IN')} ${t('units')}`}
      />
  );

  return (
    <Screen bodyBottom={space.x6} header={headerNode}>
      <Stack gap="x3">
        {/*
          Before / After. The AFTER value carries the movement's own state
          colour — green for an inward, amber for an adjustment, red for an
          outward — because the two numbers are the whole point of the screen.
        */}
        <CountCard
          columns={[
            {label: t('invBefore'), value: m.before},
            {label: t('invAfter'), value: m.after, tone: tone === 'warn' ? 'warn' : tone === 'out' ? 'bad' : 'ok'},
          ]}
        />

        {reason ? (
          <Card gapless>
            <View style={styles.note}>
              <T v="caption" color="secondary" numberOfLines={2}>
                {t('invReason')}
              </T>
              <T v="h3" numberOfLines={3}>
                {reason}
              </T>
            </View>
          </Card>
        ) : null}

        {(m.type === 'backlog_in' || m.type === 'backlog_out') && m.note ? (
          <Card gapless>
            <View style={styles.note}>
              <T v="caption" color="secondary" numberOfLines={2}>
                {t('invDeskMove')}
              </T>
              <T v="h3" numberOfLines={3}>
                {m.note}
              </T>
            </View>
          </Card>
        ) : null}

        {/*
          `19 — Stock in` closes with the sheet card: the number, its line
          count and its status tag, opening `23 —` on tap. An adjustment has
          no sheet, so the card is simply absent.
        */}
        {sheet ? (
          <Card onPress={() => go('SheetDetail', {id: sheet.id})}>
            <View style={styles.sheetRow}>
              <View style={styles.sheetMain}>
                <T v="h3" numberOfLines={1}>
                  {sheet.number}
                </T>
                 <T v="caption" color="secondary" numberOfLines={2}>
                   {sheet.lines.length === 1
                     ? t('invLineOneFmt', {n: 1})
                     : t('invLinesFmt', {n: sheet.lines.length})}
                </T>
              </View>
              <Pill
                 text={t(STATUS_KEY[sheet.status])}
                tone={sheetTone(sheet.status)}
              />
            </View>
          </Card>
        ) : null}
      </Stack>
    </Screen>
  );
};

const sheetTone = (status: string) =>
  status === 'completed' ? ('ok' as const) : ('in' as const);

const makeStyles = () => ({
  /** The reason card: a 13/18 label over the note itself. */
  note: {gap: space.x1},
  sheetRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x2},
  sheetMain: {flex: 1, minWidth: 0},
});
