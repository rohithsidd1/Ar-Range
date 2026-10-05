import React from 'react';
import {View} from 'react-native';

import {useTheme} from '../../../../theme';
import {mono, radius, space} from '../../../../theme/tokens';
import {Banner, Card, FillBar, Numeral, OfflineState, OutlinedTag, PhotoFrame, Pill, PrimaryButton, RackTag, RoundButton, Row, SecondaryButton, Skeleton, Stack, Stat, StatRow, Toast, Toggle, toneForTag} from '../../../../ui/primitives';
import {T} from '../../../../ui/T';
import {BOARD_TAGS, Group, Spec} from '../board';
import type {GalleryState} from '../state';
import {AttentionRow, Hairline, LiveRow, SettingRow, Summary} from '../support';

const cardsStyles = {
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  tags: {flexDirection: 'row' as const, gap: space.x2},
  tagWrap: {flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.x2},
  iconWrap: {flexDirection: 'row' as const, flexWrap: 'wrap' as const},
  icon: {width: 76, alignItems: 'center' as const, paddingVertical: space.x2, gap: 2},
  /**
   * The 16 px inset ruler: an 8 px block (the card's own padding) then a rule
   * at the row content's left edge, so the total is readable on the board.
   */
  insetMark: {flexDirection: 'row' as const},
  insetPad: {width: space.x2, height: 4, backgroundColor: mono.border},
  insetMarkLine: {width: 1, height: 4, backgroundColor: mono.ink},
} as const;

const racksStyles = {
  wrongPill: {
    height: 52,
    paddingHorizontal: space.x4,
    borderRadius: radius.pill,
    borderWidth: 2,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    alignSelf: 'flex-start' as const,
    backgroundColor: mono.white,
  },
  gauges: {gap: space.x2},
} as const;

const feedbackStyles = {
  empty: {alignItems: 'center' as const, gap: space.x4, paddingVertical: space.x6},
  skeleton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
} as const;
/**
 * GROUPS 6–9 — CARDS AND ROWS, TAGS, RACKS AND FILL, FEEDBACK.
 *
 * What a list actually looks like: the card the rows sit in, the tag
 * vocabulary in full, the rack code and its fill gauge in both scales, and the
 * four ways the app says something went wrong or is not ready. The design's
 * rule that colour never travels alone is visible here — every `Pill`, every
 * `FillBar` and every `Banner` is shown with the word that gives it meaning.
 */
export const ContentGroups: React.FC<{s: GalleryState}> = ({s}) => {
  const {auto, setAuto, gun, setGun} = s;
  const {color} = useTheme();
  return (
    <>
      {/* ---- 6 Cards and rows ---- */}
      <Group title="Cards and rows">
        <Spec caption="list card, sheet">
          <Card onPress={() => {}}>
            <View style={cardsStyles.row}>
              <View style={{flex: 1}}>
                <T v="h3">IN‑0042</T>
                <T v="caption" color="secondary">
                  Lakshmi, 6 lines
                </T>
                <Stack direction="row" gap="x2" style={cardsStyles.tags}>
                  <Pill text="IN" tone="in" />
                  <Pill text="IN PROGRESS" tone="in" />
                </Stack>
              </View>
              <Numeral value={358} unit="units" />
            </View>
          </Card>
        </Spec>
        <Spec caption="list card, item with frame">
          <Card onPress={() => {}}>
            <View style={cardsStyles.row}>
              <PhotoFrame size={48} />
              <View style={{flex: 1}}>
                <T v="h3">Detergent powder 500 g</T>
                <T v="mono" color="secondary">
                  8901234500048
                </T>
                <Stack direction="row" gap="x2" style={cardsStyles.tags}>
                  <OutlinedTag text="C‑03" />
                  <FillBar level={1} showWord />
                </Stack>
              </View>
              <Numeral value={96} unit="units" />
            </View>
          </Card>
        </Spec>
        <Spec caption="stat cards (Home only)">
          <StatRow>
            <Stat label="Racks" value="148" unit="racks" />
            <Stat label="On hand" value="1,24,500" unit="units" tone="ok" />
            <Stat label="Moved" value="2,310" unit="units" />
          </StatRow>
        </Spec>
        <Spec caption="row, single line">
          <Card gapless>
            <Row
              title="Detergent powder 500 g"
              trailing={<Numeral value={96} unit="units" />}
              onPress={() => {}}
            />
          </Card>
        </Spec>
        <Spec caption="row, with sub and tags">
          <Card gapless>
            <Row
              title="Detergent powder 500 g"
              sub="8901234500048"
              trailing={<Numeral value={96} unit="units" />}
              onPress={() => {}}
            />
          </Card>
        </Spec>
        <Spec caption="row, picker scale">
          <Card gapless>
            <Row
              title="Detergent powder 500 g"
              sub="Rack B‑14"
              scale="picker"
              onPress={() => {}}
            />
          </Card>
        </Spec>
        <Spec caption="summary card (detail screens)">
          <Card>
            <Stack direction="row" gap="x4">
              <Summary label="Items" value="5" unit="items" />
              <Summary label="Reserved" value="48" unit="units" tone="warn" />
              <Summary label="Incoming" value="240" unit="units" />
            </Stack>
          </Card>
        </Spec>
        {/*
          Round 11 #3: the card's own inset, isolated. `Row` carries 8 of its
          own, so content sits 16 from the card edge in total — the number the
          list cards (More, Settings, Notifications, Users, Racks, Catalog) are
          all measured against. A hairline above and below shows where the row
          content starts.
        */}
        <Spec caption="card inset: 8 card + 8 row = 16">
          <Card gapless>
            <View style={cardsStyles.insetMark}>
              <View style={cardsStyles.insetPad} />
              <View style={cardsStyles.insetMarkLine} />
            </View>
            <Row title="Detergent powder 500 g" sub="8901234500048" />
            <View style={cardsStyles.insetMark}>
              <View style={cardsStyles.insetPad} />
              <View style={cardsStyles.insetMarkLine} />
            </View>
          </Card>
        </Spec>
        <Spec caption="setting rows">
          <Card>
            <SettingRow
              icon="scan-line"
              title="Scan with"
              sub="Auto"
              trailing={
                <Toggle value={auto} onChange={setAuto} label="Scan with Auto" />
              }
            />
            <Hairline />
            <SettingRow
              icon="info"
              title="Gun capture"
              trailing={
                <Toggle value={gun} onChange={setGun} label="Gun capture" />
              }
            />
          </Card>
        </Spec>
        <Spec caption="attention rows">
          <Card>
            <AttentionRow
              tone="red"
              title="Problems"
              sub="Oldest 11:42"
              count={2}
            />
            <Hairline />
            <AttentionRow tone="amber" title="Need picker" count={3} />
          </Card>
        </Spec>
      </Group>

      {/* ---- 7 Tags ---- */}
      <Group title="Tags (uppercase, single words)">
        <View style={cardsStyles.tagWrap}>
          {BOARD_TAGS.map(w => (
            <Pill key={w} text={w} tone={toneForTag(w)} />
          ))}
        </View>
        <Stack direction="row" gap="x2">
          <OutlinedTag text="IN‑0042" />
          <OutlinedTag text="ZONE C" />
        </Stack>
        <T v="caption" color="secondary">
          {`18 status words · outlined for non-status values`}
        </T>
      </Group>

      {/* ---- 8 Racks and fill ---- */}
      <Group title="Racks and fill">
        <Spec caption="rack, staff">
          <RackTag code="B‑12" />
        </Spec>
        <Spec caption="rack, picker">
          <RackTag code="B‑14" picker />
        </Spec>
        <Spec caption="rack with gauge and word">
          <Stack gap="x2">
            <RackTag code="B‑12" level={1} word="Low" />
            <RackTag code="B‑14" picker level={3} word="Half" />
          </Stack>
        </Spec>
        <Spec caption="wrong rack (you scanned)">
          <View
            style={[
              racksStyles.wrongPill,
              {borderColor: color.statusText.red},
            ]}>
            <T v="code" scale="picker" color="bad" align="center">
              C‑04
            </T>
          </View>
        </Spec>
        <Spec caption="gauges">
          <View style={racksStyles.gauges}>
            <FillBar level={0} showWord />
            <FillBar level={1} showWord />
            <FillBar level={2} showWord />
            <FillBar level={3} showWord />
            <FillBar level={4} showWord />
          </View>
        </Spec>
        <Spec caption="picker gauge">
          <Stack direction="row" gap="x2">
            <T v="body" scale="picker" color="secondary">
              Low
            </T>
            <FillBar level={1} />
          </Stack>
        </Spec>
      </Group>

      {/* ---- 9 Feedback ---- */}
      <Group title="Feedback">
        <Spec caption="banners">
          <Stack gap="x2">
            <Banner tone="in" text="Goes to Priya" />
            <Banner
              tone="warn"
              text="Offline"
              sub="Synced 10:52"
              action={{label: 'Retry', onPress: () => {}}}
            />
            <Banner tone="bad" text="Wrong item" sub="Toor dal 1 kg" />
            <Banner tone="ok" text="Sheet ready" sub="3 lines, 170 units" />
          </Stack>
        </Spec>
        <Spec caption="toast">
          <Toast text="Already recorded" overlay={false} />
        </Spec>
        <Spec caption="offline">
          <OfflineState synced="Synced 10:52" onRetry={() => {}} />
        </Spec>
        <Spec caption="bottom sheet">
          <SecondaryButton
            label="Open sheet"
            onPress={() => s.setSheet(true)}
          />
        </Spec>
        <Spec caption="empty">
          <Card>
            <View style={feedbackStyles.empty}>
              <RoundButton icon="inbox" label="Empty" onPress={() => {}} />
              <T v="h3" align="center">
                No racks yet
              </T>
              <PrimaryButton label="Create rack" onPress={() => {}} />
            </View>
          </Card>
        </Spec>
        <Spec caption="skeleton">
          <Card>
            <View style={feedbackStyles.skeleton}>
              <Skeleton h={40} w={40} />
              <Stack gap="x2" style={{flex: 1}}>
                <Skeleton h={14} w="60%" />
                <Skeleton h={14} w="40%" />
              </Stack>
              <Skeleton h={20} w={64} />
            </View>
          </Card>
        </Spec>
        <Spec caption="live">
          <Stack gap="x2">
            <LiveRow tone="ok" text="Live" icon="check" />
            <LiveRow tone="warn" text="Synced 11:04" icon="refresh-cw" />
            <LiveRow tone="bad" text="Offline" icon="alert-triangle" />
          </Stack>
        </Spec>
      </Group>
    </>
  );


};
