import React from 'react';
import {ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../../../navigation/types';
import {useTheme} from '../../../theme';
import {
  AppHeader,
  BottomBar,
  BottomSheet,
  BottomSheetAction,
  PrimaryButton,
  SecondaryButton,
  Stack,
  Toolbar,
} from '../../../ui/primitives';
import {useLayout} from '../../../ui/responsive';
import {T} from '../../../ui/T';
import {BehaviourGroups} from './groups/behaviour';
import {ContentGroups} from './groups/content';
import {ControlsGroups} from './groups/controls';
import {FoundationGroups} from './groups/foundation';
import {HeaderGroups} from './groups/headers';
import {MediaGroups} from './groups/media';
import {TypeGroups} from './groups/type';
import {insetStyles, useHeaderInsetProbe} from './insetProbe';
import {useGalleryState} from './state';

type Props = NativeStackScreenProps<RootStackParamList, 'Gallery'>;

/**
 * Dev-only mirror of the design's **Components and states** board.
 *
 * The board in `design/pages/02-system.html` is the contract. This screen
 * reproduces it group for group, in the same order, with the same titles and
 * the same sample content, so any divergence is a bug you can see by holding
 * the two side by side. Reference renders live in `design/renders/step1/`.
 *
 * Nothing here is product code. No screen imports it.
 *
 * IT IS SPLIT BY GROUP, not by eye: the board has eighteen groups and the file
 * that held all of them was four times the 300-line budget. What is left here
 * is the shell — the inset probe pinned to the window, the scroll, the group
 * order, and the two sheets — and each group file under `groups/` is one
 * region of the board with its own specimens and its own state slice.
 */
export const GalleryScreen = ({navigation}: Props) => {
  const {scheme, toggleTheme} = useTheme();
  const layout = useLayout();
  const s = useGalleryState();
  const inset = useHeaderInsetProbe();

  return (
    <View style={{flex: 1}}>
      {/* The probe itself: an `AppHeader` pinned to y=0 of the window, so its
          title's measured y-offset *is* the top inset — once, or not at all.
          `pointerEvents="none"` and zero opacity keep it out of the way; a
          `position: absolute` view does not affect layout, and opacity does
          not affect measurement. If a navigator ever draws its own header
          above us, this number grows by that header's height and the board
          below says so. */}
      <View pointerEvents="none" style={insetStyles.probe}>
        <AppHeader title="Godown" sub="Priya · Admin" titleRef={inset.titleRef} />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: layout.gutter,
          paddingBottom: 32,
        }}>
        {/* The board's own order. Every group below is a file, and the order
            here is the order on `02-system.html`. */}
        <FoundationGroups />
        <ControlsGroups s={s} />
        <HeaderGroups inset={inset} />
        <ContentGroups s={s} />
        <MediaGroups s={s} />
        <BehaviourGroups s={s} />
        <TypeGroups s={s} />

        <Toolbar>
          <T v="label" color="secondary">
            {`${scheme} · gutter ${layout.gutter} · ${layout.columns} cols`}
          </T>
        </Toolbar>
      </ScrollView>

      <BottomBar>
        <Stack direction="row" gap="x2">
          <View style={{flex: 1}}>
            <SecondaryButton
              label={scheme === 'dark' ? 'Light' : 'Dark'}
              onPress={toggleTheme}
            />
          </View>
          <View style={{flex: 1}}>
            <PrimaryButton label="Back" onPress={() => navigation.goBack()} />
          </View>
        </Stack>
      </BottomBar>

      <BottomSheet
        visible={s.sheetOpen}
        title="Cancel IN‑0043"
        detents={['content', 'half', 'full']}
        onClose={() => s.setSheetOpen(false)}>
        <Stack gap="x2">
          <T v="body">Drag me down, or press the Android back button.</T>
          <SecondaryButton label="Keep" onPress={() => s.setSheetOpen(false)} />
          <PrimaryButton
            label="Cancel sheet"
            variant="destructive"
            onPress={() => s.setSheetOpen(false)}
          />
        </Stack>
      </BottomSheet>

      {s.sheet ? (
        <BottomSheet title="Cancel IN‑0043" onClose={() => s.setSheet(false)}>
          <Stack gap="x2">
            <SecondaryButton label="Keep" onPress={() => s.setSheet(false)} />
            <PrimaryButton
              label="Cancel sheet"
              variant="destructive"
              onPress={() => s.setSheet(false)}
            />
            <BottomSheetAction
              label="Plain action"
              onPress={() => s.setSheet(false)}
            />
            <BottomSheetAction
              label="Destructive action"
              kind="accent"
              onPress={() => s.setSheet(false)}
            />
          </Stack>
        </BottomSheet>
      ) : null}
    </View>
  );
};

export default GalleryScreen;
