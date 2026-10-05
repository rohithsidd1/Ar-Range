import React from 'react';
import {View} from 'react-native';

import type {Lang} from '../../../../store/persist';
import {
  AppHeader,
  Card,
  Numeral,
  PillRow,
  PrimaryButton,
  RackTag,
  Row,
  SecondaryButton,
  SectionHeader,
  Stack,
  Stat,
  StatRow,
  TabBar,
  Tile,
} from '../../../../ui/primitives';
import {TextScale} from '../../../../ui/textScale';
import {T} from '../../../../ui/T';
import {FONT_BY_LANG, useLang} from '../../../../ui/useLang';
import {Group, Spec, galleryNarrow, styles} from '../board';
import {GALLERY_TABS, type GalleryState} from '../state';

/**
 * THE TYPE GROUPS — FONTS, AND TEXT AT THE 1.3 CEILING.
 *
 * Two groups, one idea: type is the one thing that cannot be pinned, because
 * it moves with the OS setting and with the language. The first group sets one
 * sentence in all three scripts so Onest and the Noto fallbacks can be compared
 * word for word — Onest carries no Telugu or Devanagari glyphs, so those lines
 * render entirely in the fallback. The second is the `360 × 800 at 130 % text`
 * board of `08-responsive.html` drawn as components: the ten specimens that
 * board's frames actually break, at the ceiling, in a 320 column so something
 * has to give.
 *
 * `TextScale` draws the whole group at 1.3 because it has to reach the `<T>`
 * inside every primitive, which no prop on this component could. Padding and
 * slots are untouched: at 130 % the frames grow the type and not the boxes.
 */
export const TypeGroups: React.FC<{s: GalleryState}> = ({s}) => {
  const {tab, setTab, fontLang, setFontLang} = s;
  const tabs = GALLERY_TABS;
  const langInfo = useLang();
  return (
    <>
      <Group title="Fonts" sub="Onest, with Noto for Telugu and Devanagari">
        {(['en', 'te', 'hi'] as Lang[]).map(l => (
          <Spec key={l} caption={LANG_LABEL[l]}>
            <T v="h3" scale="picker">
              {SAMPLE[l]}
            </T>
            <T v="body">{SAMPLE[l]}</T>
            <T v="caption" color="secondary">
              {`${FONT_BY_LANG_FOR(l)} · 16/20`}
            </T>
          </Spec>
        ))}
        <Stack direction="row" gap="x2">
          {(['en', 'te', 'hi'] as Lang[]).map(l => (
            <View key={l} style={{flex: 1}}>
              <SecondaryButton
                label={LANG_LABEL[l]}
                onPress={() => setFontLang(l)}
              />
            </View>
          ))}
        </Stack>
        <T v="caption" color="secondary">
          {`app language is ${langInfo.lang} (${langInfo.family}); the picker above is forced to ${fontLang} for comparison`}
        </T>
      </Group>

      {/* ---- 130 % text (Step 10) ---- */}
      {/*
        The `360 × 800 at 130 % text` board of `08-responsive.html`, rendered
        as components instead of screens. Ten of them, and they are the ten
        the board's frames actually break: the two things that truncate a
        label (the Home tile and a list-card row), the two that carry a
        number that must never be abbreviated (a stat card and a numeral), the
        rack code that has to stay readable on a label, the tag pair that has
        to stay legible, the tab/rail label, the header title, the button
        label and the section kicker.

        `TextScale` is what draws the whole group at 1.3 — it reaches the
        `<T>`s inside every primitive, which a prop on this component could
        not. Padding and slots are untouched, because at 130 % the frames grow
        the type and not the boxes: `7, Home, 130 %` keeps its 88-high tile,
        its 96-high stat card and its 20 gutter, and only the words inside
        them get bigger.
      */}
      <Group
        title="130 %"
        sub="text at the 1.3 ceiling · boxes unchanged, as the frames draw them">
        <TextScale value={1.3}>
          <Stack gap="x3">
            <Spec caption="Home tile — label truncates with a tail ellipsis">
              <View style={[styles.galleryRow, galleryNarrow]}>
                <View style={styles.galleryCell}>
                  <Tile icon="arrow-down-to-line" title="Stock In" tone="blue" onPress={() => {}} />
                </View>
                <View style={styles.galleryCell}>
                  <Tile icon="arrow-up-from-line" title="Stock Out" tone="red" onPress={() => {}} />
                </View>
              </View>
            </Spec>
            <Spec caption="stat row — three content-width cards, the third wraps">
              <View style={galleryNarrow}>
                <StatRow>
                  <Stat label="Racks" value="148" unit="racks" />
                  <Stat label="On hand" value="1,24,500" unit="units" tone="ok" />
                  <Stat label="Moved" value="2,310" unit="units" />
                </StatRow>
              </View>
            </Spec>
            <Spec caption="value + unit — never abbreviated, shrinks to 80 %">
              <Card gapless>
                <Row
                  title="Glucose biscuits 100 g"
                  sub="8901234500024"
                  trailing={<Numeral value={12450} unit="units" />}
                />
              </Card>
            </Spec>
            <Spec caption="rack code — 32 pt in a 52 pill, shrinks before it truncates">
              <Stack gap="x2">
                <RackTag code="B‑14" picker level={3} word="High" />
                <RackTag code="C‑03" picker />
              </Stack>
            </Spec>
            <Spec caption="tag pair — one per row when two would clip">
              <View style={galleryNarrow}>
                <PillRow
                  items={[
                    {text: 'IN', tone: 'in'},
                    {text: 'IN PROGRESS', tone: 'in'},
                  ]}
                />
              </View>
            </Spec>
            <Spec caption="header — title one line, caption under it">
              <View style={galleryNarrow}>
                <AppHeader title="My work" sub="Lakshmi · Live" />
              </View>
            </Spec>
            {/*
              Round 11: at the 1.3 ceiling the 4 px gap must still separate the
              title from the caption rather than collapsing into it, and the
              caption must not wrap into a second line the gap cannot hold.
              The caption is a single non-wrapping line at every scale.
            */}
            <Spec caption="header gap — 4 at 130 %, caption still one line">
              <View style={galleryNarrow}>
                <AppHeader
                  title="Notifications"
                  sub="Lakshmi · Live · 16:10"
                  syncState={{kind: 'live', clock: '16:10'}}
                />
              </View>
            </Spec>
            <Spec caption="button label — verb + object, second line a number">
              <PrimaryButton label="Go to B‑14" onPress={() => {}} />
            </Spec>
            <Spec caption="section kicker — caps, one line">
              <SectionHeader title="Needs attention" meta="4" />
            </Spec>
            <Spec caption="tab and rail labels — 11 pt, never below">
              <TabBar items={tabs} active={tab} onSelect={setTab} />
            </Spec>
            <Spec caption="picker scale — nothing below 15 outside tag and tab">
              <View style={galleryNarrow}>
                <Card scale="picker" gapless>
                  <Row
                    scale="picker"
                    title="Basmati rice 5 kg bag"
                    sub="6 boxes × 4"
                    trailing={<Numeral value={24} unit="units" />}
                  />
                </Card>
              </View>
            </Spec>
          </Stack>
        </TextScale>
      </Group>
    </>
  );
};

const LANG_LABEL: Record<Lang, string> = {en: 'English', te: 'Telugu', hi: 'Hindi'};

const FONT_BY_LANG_FOR = (l: Lang): string => FONT_BY_LANG[l];

/** One sentence, so the three scripts can be compared word for word. */
const SAMPLE: Record<Lang, string> = {
  en: 'Rack B-14 has 358 units on hand',
  te: 'రాక్ B-14లో 358 యూనిట్లు ఉన్నాయి',
  hi: 'रैक B-14 में 358 यूनिट उपलब्ध हैं',
};
