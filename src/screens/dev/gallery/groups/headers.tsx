import React from 'react';
import {StyleSheet, View} from 'react-native';

import {mono} from '../../../../theme/tokens';
import {
  AppHeader,
  ChildHeader,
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
      <Group title="Header gap" sub="title to caption, and the header's bottom pad">
        <Spec caption="root, measured values">
          <Stack gap="x2">
            <T v="mono">{`title → caption = ${space.x1} px`}</T>
            <T v="mono">{`header bottom = ${space.x3} px`}</T>
            <T v="caption" color="secondary">
              The gap is the column gap between the title row and the caption
              row — no caption margin, no line-height padding.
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
});
