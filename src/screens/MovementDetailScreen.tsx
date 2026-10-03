import {useGo} from '../navigation/go';
import React from 'react';
import {ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {moveQtyLabel, moveTypeLabel, useAppData} from '../store/AppStore';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {layout, space} from '../theme/tokens';
import {Icon} from '../ui/Icon';
import {AppHeader, Card, EmptyState, Pill} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {scrollDefaults} from '../platform';
import {CountCard} from './inventory/ItemCards';
import {invStrings as s} from './inventory/strings';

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
export const MovementDetailScreen = ({navigation, route}: Props) => {
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const m = app.movements.find(x => x.id === route.params.id);

  if (!m) {
    return (
      <View style={styles.root}>
        <AppHeader title={s.history} onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-triangle"
          title={s.movementGoneTitle}
          body={s.movementGoneBody}
        />
      </View>
    );
  }

  const qty = moveQtyLabel(m);
  const type = moveTypeLabel(m.type);
  const tone = m.type === 'out' ? 'out' : m.type === 'adjust' ? 'warn' : 'in';
  const reason =
    m.type === 'adjust' && m.note.startsWith(s.adjustNotePrefix)
      ? m.note.slice(s.adjustNotePrefix.length)
      : null;
  const sheet = m.sheetId ? app.sheetById(m.sheetId) : undefined;

  return (
    <View style={styles.root}>
      <AppHeader
        variant="inverted"
        title={`${qty} ${m.name}`}
        onBack={() => navigation.goBack()}
        tags={[type, m.rack]}
        tagTones={[tone, 'outline']}
        sub={s.actorTime(m.actor, m.time)}
        metaIcon="user"
        trailing={`${m.after.toLocaleString('en-IN')} ${s.units}`}
      />
      <ScrollView
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.body,
          {paddingHorizontal: gutter, paddingBottom: space.x6},
        ]}>
        {/*
          Before / After. The AFTER value carries the movement's own state
          colour — green for an inward, amber for an adjustment, red for an
          outward — because the two numbers are the whole point of the screen.
        */}
        <CountCard
          columns={[
            {label: s.before, value: m.before},
            {label: s.after, value: m.after, tone: tone === 'warn' ? 'warn' : tone === 'out' ? 'bad' : 'ok'},
          ]}
        />

        {reason ? (
          <Card gapless>
            <View style={styles.note}>
              <T v="caption" color="secondary" numberOfLines={1}>
                {s.reason}
              </T>
              <T v="h3" numberOfLines={3}>
                {reason}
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
          <Card
            onPress={() => go('SheetDetail', {id: sheet.id})}
            chevron={false}>
            <View style={styles.sheetRow}>
              <View style={styles.sheetMain}>
                <T v="h3" numberOfLines={1}>
                  {sheet.number}
                </T>
                <T v="caption" color="secondary" numberOfLines={1}>
                  {s.lines(sheet.lines.length)}
                </T>
              </View>
              <Pill text={sheetTag(sheet.status)} tone={sheetTone(sheet.status)} />
              <Icon name="chevron-right" size={20} color={color.n600} />
            </View>
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
};

/** `19 — Stock in` closes on a green DONE; the in-flight sheets read In. */
const sheetTag = (status: string) =>
  status === 'completed' ? s.done : status === 'in_progress' ? s.inProgress : s.filterIn;

const sheetTone = (status: string) =>
  status === 'completed' ? ('ok' as const) : ('in' as const);

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /** `19 —*` pads its body 12 at the top and gaps at 10, like the other
   *  detail screens; there are no group titles here to bring their own 14. */
  body: {paddingTop: space.x3, gap: layout.cardGap},
  /** The reason card: a 13/18 label over the note itself. */
  note: {gap: space.x1},
  sheetRow: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x2},
  sheetMain: {flex: 1, minWidth: 0},
});