import React from 'react';
import {StyleSheet, View} from 'react-native';

import {mono} from '../../../../theme/tokens';
import {
  AppHeader,
  ChildHeader,
  HEADER_CAPTION_SIZE,
  HEADER_TITLE_SIZE,
  headerLineHeight,
  InvertedHeader,
  Screen,
  SecondaryButton,
  Stack,
} from '../../../../ui/primitives';
import {T} from '../../../../ui/T';
import {space} from '../../../../theme/tokens';
import {Group, Spec} from '../board';
import type {InsetProbe} from '../insetProbe';

/**
 * GROUPS 5–5b — HEADERS, AND THE INSET MEASURED OFF ONE.
 *
 * The three header variants the app draws (`AppHeader` root, child and
 * inverted) and the measurement that proves the top safe-area inset is applied
 * exactly once. The probe itself is mounted by the screen, because it has to be
 * pinned to the top of the *window*; this group only reads the numbers it
 * produced.
 */
export const HeaderGroups: React.FC<{inset: InsetProbe}> = ({inset}) => {
  return (
    <>
      {/* ---- 5 Headers ---- */}
      <Group title="Headers">
        <Spec caption="root">
          <AppHeader
            title="Sheets"
            sub="Priya, Admin"
            syncState={{kind: 'live', clock: '10:52'}}
            actions={[{icon: 'plus', label: 'Add', onPress: () => {}}]}
          />
        </Spec>
        <Spec caption="root, with back and bell">
          <AppHeader
            title="Godown"
            sub="Priya, Admin"
            onBack={() => {}}
            bell={{count: 4, onPress: () => {}}}
          />
        </Spec>
        <Spec caption="child">
          <ChildHeader label="STOCK IN" onClose={() => {}} onMore={() => {}} />
        </Spec>
        <Spec caption="child, through AppHeader">
          <AppHeader
            variant="child"
            title="STOCK IN"
            metaLeft="IN‑0042"
            metaRight="3 lines"
            onBack={() => {}}
          />
        </Spec>
        {/*
          Round 11 #2: the 16 px between the header's bottom edge and the
          first scrolling element, in a `Screen` in both of its modes — list
          (right) and scroll (below it, collapsed to its measurements).
        */}
        <Spec caption="Screen body top, list mode">
          <Screen title="Sheets" sub="Priya · Admin" list compact={false}>
            <View style={headerStyles.bodyProbe}>
              <View style={headerStyles.bodyPad} />
              <T v="mono">{`body top = ${space.x4} px`}</T>
            </View>
          </Screen>
        </Spec>
        <Spec caption="inverted">
          <InvertedHeader
            title="IN‑0042"
            tags={['IN', 'IN PROGRESS']}
            meta="Lakshmi, since 10:24"
            trailing="358 units"
            onBack={() => {}}
            onMore={() => {}}
          />
        </Spec>
      </Group>

      {/* ---- Header inset: measured, not asserted ---- */}
      {/*
          Round 11 #1: the title-to-caption gap is a token, so it can be read
          here rather than inferred from a render. 4 px between the title and
          the caption/sync line, 12 below the header's last line.
        */}
      <Group
        title="Header gap"
        sub="title to caption, the line boxes, and the bottom pad">
        <Spec caption="root, with the 4 px ruler drawn in">
          <Stack gap="x2">
            {/*
              Round 13: the ruler is drawn INSIDE a real header, so what it is
              compared against is the header's own gap and not a mock-up of it.
              The specimen below is an `AppHeader` with the red 4 px rule laid
              over the same span the header's column gap occupies — if the two
              ever drift apart, the rule is visibly the wrong height.

              This is the check that matters after Round 12: tightening the line
              boxes was not enough, because the caption was clearing the bottom
              of a 40-high row sized by the round buttons rather than the bottom
              of the text. The header is now a column, and the row's buttons
              align to its top.
            */}
            <View style={headerStyles.gapFrame}>
              <AppHeader title="Sheets" sub="Priya, Admin" />
              <View style={headerStyles.gapOverlay} pointerEvents="none" />
            </View>
            <T v="mono">
              {`gap = ${space.x1} px · title box = ${headerLineHeight(
                HEADER_TITLE_SIZE.staff,
              )} · caption box = ${headerLineHeight(
                HEADER_CAPTION_SIZE.staff,
              )}`}
            </T>
            <T v="caption" color="secondary">
              The red rule spans the header's own title-to-caption gap. The
              boxes are each font size plus 4 — the design's `root` role is
              24/30, right everywhere else but 6 px of slack under this title.
            </T>
          </Stack>
        </Spec>
        <Spec caption="picker, 28 on a 32 box">
          <Stack gap="x2">
            <T v="mono">
              {`title = ${HEADER_TITLE_SIZE.picker} · box = ${headerLineHeight(
                HEADER_TITLE_SIZE.picker,
              )}`}
            </T>
          </Stack>
        </Spec>
      </Group>

      <Group
        title="Header inset"
        sub="the top safe-area inset, applied exactly once">
        <Spec caption="AppHeader title, measured in the window">
          <Stack gap="x2">
            <T v="mono">{`title y  = ${inset.y === null ? '—' : `${inset.y} px`}`}</T>
            <T v="mono">{`top inset = ${inset.inset} px`}</T>
            <T
              v="mono"
              color={inset.delta === 0 ? 'ok' : 'bad'}>
              {inset.delta === null
                ? 'measuring…'
                : inset.delta === 0
                  ? 'inset applied exactly once'
                  : `OFFSET BY ${inset.delta} px — the inset is applied twice, or a header sits above it`}
            </T>
            <T v="caption" color="secondary">
              An `AppHeader` pinned to the top of this window; the Gallery
              reads where its title actually landed.
            </T>
            <SecondaryButton label="Measure again" onPress={inset.measure} />
          </Stack>
        </Spec>
      </Group>
    </>
  );
};

/** The 16 px gap band, drawn so the board reads as a ruler not a specimen. */
const headerStyles = StyleSheet.create({
  bodyProbe: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bodyPad: {width: 16, height: 12, backgroundColor: mono.border},
  /** The real header, with the 4 px gap marked over it. */
  gapFrame: {position: 'relative'},
  /**
   * The ruler. It sits `titleLine` down from the header's top inset and is
   * `space.x1` tall — exactly the span the header's column gap occupies — so
   * if the gap changes and this does not, the two no longer line up.
   */
  gapOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 28 + space.x1,
    height: space.x1,
    backgroundColor: 'rgba(198, 40, 40, 0.5)',
  },
});
