import React from 'react';
import {Pressable, View} from 'react-native';

import {
  confirm as confirmDialog,
  hapticsEnabled as hapticsOn,
  pressRadius,
  pressedStyle,
  rippleFor,
  select as hapticSelect,
  setHapticsEnabled,
  success as hapticSuccess,
  error as hapticError,
  tapLight,
  type Detent,
} from '../../../../platform';
import {mono, radius, space} from '../../../../theme/tokens';
import {Field, PrimaryButton, SecondaryButton, Stack} from '../../../../ui/primitives';
import {T} from '../../../../ui/T';
import {Group} from '../board';
import type {GalleryState} from '../state';

const behaviourStyles = {
  press: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: space.x2,
  },
  pill: {borderRadius: 999, borderWidth: 1, borderColor: mono.ink},
  card: {borderRadius: radius.card, borderWidth: 1, borderColor: mono.border},
  row: {borderBottomWidth: 1, borderBottomColor: mono.border, paddingHorizontal: 0},
  icon: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: mono.border,
    minHeight: 40,
    maxWidth: 56,
  },
  spacer: {height: space.x6},
} as const;
/**
 * THE BEHAVIOUR GROUPS — press, haptics, sheet, confirm, keyboard.
 *
 * These five are the platform layer made touchable: hold a pill and see the
 * iOS dim against the Android ripple, tap the haptic keys, drag the sheet down
 * or press the Android back key to close it, answer a native confirm, and type
 * into a field at the bottom of a scroll so the keyboard shell can be seen
 * doing its job. Nothing here is a specimen image — each group is the real
 * component, driven by real state.
 */
export const BehaviourGroups: React.FC<{s: GalleryState}> = ({s}) => {
  const {detent, setDetent, setSheetOpen, confirmed, setConfirmed, draft, setDraft} = s;
  return (
    <>
      {/* ---- Behaviours: the platform layer ---- */}
      <Group title="Press feedback" sub="hold each to see it">
        <Stack direction="row" gap="x3">
          {(['pill', 'card', 'row', 'icon'] as const).map(shape => (
            <Pressable
              key={shape}
              accessibilityRole="button"
              accessibilityLabel={shape}
              android_ripple={rippleFor(shape, mono.border)}
              style={state => [
                behaviourStyles.press,
                shape === 'pill' && behaviourStyles.pill,
                shape === 'card' && behaviourStyles.card,
                shape === 'row' && behaviourStyles.row,
                shape === 'icon' && behaviourStyles.icon,
                pressedStyle(shape)(state),
              ]}>
              <T v="caption" align="center">
                {shape}
              </T>
            </Pressable>
          ))}
        </Stack>
        <T v="caption" color="secondary">
          {`ripple radius · pill ${pressRadius.pill} / card ${pressRadius.card} / icon ${pressRadius.icon} / row ${pressRadius.row}`}
        </T>
        <T v="caption" color="secondary">
          iOS dims to 0.72; Android gets a bounded ripple masked to the shape.
        </T>
      </Group>

      <Group title="Haptics" sub="iOS Taptic Engine / Android vibrate">
        <Stack direction="row" gap="x2">
          <View style={{flex: 1}}>
            <SecondaryButton label="Tap" onPress={tapLight} />
          </View>
          <View style={{flex: 1}}>
            <PrimaryButton label="Success" onPress={hapticSuccess} />
          </View>
          <View style={{flex: 1}}>
            <PrimaryButton
              label="Error"
              variant="destructive"
              onPress={hapticError}
            />
          </View>
        </Stack>
        <SecondaryButton label="Select" onPress={hapticSelect} />
        <SecondaryButton
          label="Turn haptics off (pref)"
          onPress={() => setHapticsEnabled(!hapticsOn())}
        />
        <T v="caption" color="secondary">
          {`currently ${hapticsOn() ? 'on' : 'off'} · Android patterns come from tokens`}
        </T>
      </Group>

      <Group title="Sheet" sub="drag down to dismiss, Android back closes">
        <Stack direction="row" gap="x2">
          {(['content', 'half', 'full'] as Detent[]).map(d => (
            <View key={d} style={{flex: 1}}>
              <SecondaryButton
                label={d}
                onPress={() => {
                  setDetent(d);
                  setSheetOpen(true);
                }}
              />
            </View>
          ))}
        </Stack>
        <T v="caption" color="secondary">
          {`current detent: ${detent} · handle 36×4 · radius 28 · spring 220 ms`}
        </T>
      </Group>

      <Group title="Confirm" sub="native Alert, promise-returning">
        <Stack direction="row" gap="x2">
          <View style={{flex: 1}}>
            <SecondaryButton
              label="Normal"
              onPress={async () => {
                const yes = await confirmDialog({
                  title: 'Publish this sheet?',
                  body: 'Everyone on the floor will see it.',
                  ok: 'Publish',
                  cancel: 'Not yet',
                });
                setConfirmed(yes ? 'published' : 'cancelled');
              }}
            />
          </View>
          <View style={{flex: 1}}>
            <PrimaryButton
              label="Destructive"
              variant="destructive"
              onPress={async () => {
                const yes = await confirmDialog({
                  title: 'Cancel IN-0043?',
                  body: 'Three lines will be returned to stock.',
                  ok: 'Cancel sheet',
                  cancel: 'Keep',
                  destructive: true,
                });
                setConfirmed(yes ? 'cancelled' : 'kept');
              }}
            />
          </View>
        </Stack>
        <T v="caption" color="secondary">
          {`last result: ${confirmed ?? 'none yet'}`}
        </T>
      </Group>

      <Group title="Keyboard shell" sub="a field at the bottom of a scroll">
        <Field
          label="Note"
          value={draft}
          onChange={setDraft}
          placeholder="Type to raise the keyboard"
        />
        <View style={behaviourStyles.spacer} />
        <View style={behaviourStyles.spacer} />
        <View style={behaviourStyles.spacer} />
        <SecondaryButton label="Bottom" onPress={() => {}} />
      </Group>
    </>
  );


};
