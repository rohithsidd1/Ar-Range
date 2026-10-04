import React from 'react';
import {View} from 'react-native';

import {mono, space} from '../../../../theme/tokens';
import {
  Card,
  FinderPlate,
  GunPlate,
  PhotoFrame,
  Progress,
  Stack,
  TabBar,
} from '../../../../ui/primitives';
import {Icon, iconNames} from '../../../../ui/Icon';
import {T} from '../../../../ui/T';
import {Group, Spec} from '../board';
import {GALLERY_TABS, type GalleryState} from '../state';
import {VoiceRow} from '../support';

const cardsStyles = {
  iconWrap: {flexDirection: 'row' as const, flexWrap: 'wrap' as const},
  icon: {width: 76, alignItems: 'center' as const, paddingVertical: space.x2, gap: 2},
} as const;

const mediaStyles = {
  qr: {
    width: 96,
    height: 96,
    borderRadius: 12,
    backgroundColor: mono.ink,
  },
} as const;
/**
 * GROUPS 10 AND 12 — MEDIA, SCANNING, NAVIGATION, AND THE ICON SET.
 *
 * The parts of the app that show something from the world: a photo frame, the
 * finder plate in its three states, the gun plate, a voice row, a printed
 * label, and the tab bar. The icon wall is the board's own closing group — the
 * whitelist, drawn at the design's 20 px and 1.75 stroke — so a name that is
 * used but not whitelisted, or the reverse, is visible in one place.
 */
export const MediaGroups: React.FC<{s: GalleryState}> = ({s}) => {
  const {tab, setTab} = s;
  const tabs = GALLERY_TABS;
  return (
    <>
      {/* ---- 10 Media, scanning, navigation ---- */}
      <Group title="Media, scanning, navigation">
        <Spec caption="photo frames, 48 staff and 64 picker">
          <Stack direction="row" gap="x2">
            <PhotoFrame size={48} />
            <PhotoFrame size={64} />
          </Stack>
        </Spec>
        <Spec caption="photo frame, 96 and editable">
          <Stack direction="row" gap="x2">
            <PhotoFrame size={96} />
            <PhotoFrame size={64} editable onPress={() => {}} />
          </Stack>
        </Spec>
        <Spec caption="finder, live">
          <FinderPlate hint="Point at a barcode" state="live" />
        </Spec>
        <Spec caption="finder, paused">
          <FinderPlate hint="Paused" state="paused" />
        </Spec>
        <Spec caption="finder, read">
          <FinderPlate hint="B‑14" state="read" />
        </Spec>
        <Spec caption="gun, listening">
          <GunPlate title="Gun" listening hint="Press the trigger" />
        </Spec>
        <Spec caption="gun, off">
          <GunPlate title="Gun" listening={false} hint="Pair in Bluetooth" />
        </Spec>
        <Spec caption="voice, recording">
          <VoiceRow recording />
        </Spec>
        <Spec caption="voice, player">
          <VoiceRow />
        </Spec>
        <Spec caption="progress">
          <Progress value={0.34} />
        </Spec>
        <Spec caption="label (PDF)">
          <Card>
            <Stack direction="row" gap="x3">
              <View style={mediaStyles.qr} />
              <View style={{flex: 1}}>
                <T v="h2">B‑12</T>
                <T v="body">Zone B</T>
                <T v="caption" color="secondary">
                  Kompally
                </T>
              </View>
            </Stack>
          </Card>
        </Spec>
        <Spec caption="tab bar">
          <TabBar items={tabs} active={tab} onSelect={setTab} />
        </Spec>
      </Group>

      {/* ---- Icons (not a board group, kept last) ---- */}
      <Group title="Icons" sub={`${iconNames.length} names · 20 · stroke 1.75`}>
        <View style={cardsStyles.iconWrap}>
          {iconNames.map(n => (
            <View key={n} style={cardsStyles.icon}>
              <Icon name={n} size={20} />
              <T v="caption" color="secondary" numberOfLines={1}>
                {n}
              </T>
            </View>
          ))}
        </View>
      </Group>
    </>
  );


};
