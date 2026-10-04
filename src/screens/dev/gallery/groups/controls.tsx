import React from 'react';
import {View} from 'react-native';

import {buttonMetrics} from '../../../../theme/tokens';
import {ChipRow, CountBox, CounterKeys, Field, PrimaryButton, RoundButton, SearchField, SecondaryButton, Stepper, Stack, TertiaryButton, Tile, Toggle, OutlinedTag} from '../../../../ui/primitives';
import {Group, Spec} from '../board';
import {insetStyles} from '../insetProbe';
import {supportStyles} from '../support';
import type {GalleryState} from '../state';

/**
 * GROUPS 2–4 — BUTTONS, ROUND BUTTONS, INPUTS, SELECTION.
 *
 * Every control in every state the board draws. The groups are interactive
 * because a specimen that cannot be typed into proves nothing about focus
 * rings or selection: the search field, the field, the chip rows and the
 * stepper all hold real state, which `GalleryState` owns.
 */
export const ControlsGroups: React.FC<{s: GalleryState}> = ({s}) => {
  const {q, setQ, field, setField, chip, setChip, seg, setSeg, step, setStep} = s;
  return (
    <>
      {/* ---- 1 Buttons ---- */}
      <Group title="Buttons">
        <Spec caption="primary">
          <PrimaryButton label="Assign picker" onPress={() => {}} />
        </Spec>
        <Spec caption={`primary, ${buttonMetrics.primaryHeight}, and the two-line pill`}>
          <PrimaryButton label="Done" onPress={() => {}} />
          <PrimaryButton
            label="3 lines"
            secondLine="170 units"
            onPress={() => {}}
          />
        </Spec>
        <Spec caption={`picker ${buttonMetrics.pickerHeight}`}>
          <PrimaryButton label="Go to B‑14" picker onPress={() => {}} />
        </Spec>
        <Spec caption={`tile ${buttonMetrics.tileHeight} (Home quick action)`}>
          <Stack direction="row" gap="x3">
            <View style={insetStyles.cell}>
              <Tile
                icon="arrow-down-to-line"
                title="Stock in"
                meta="2 sheets"
                onPress={() => {}}
              />
            </View>
            <View style={insetStyles.cell}>
              <Tile
                icon="arrow-up-from-line"
                title="Stock out"
                meta="1 sheet"
                onPress={() => {}}
              />
            </View>
          </Stack>
        </Spec>
        <Spec caption="secondary">
          <SecondaryButton label="Take back" onPress={() => {}} />
        </Spec>
        <Spec caption="tertiary">
          <TertiaryButton
            label="Report a problem"
            icon="alert-triangle"
            onPress={() => {}}
          />
        </Spec>
        <Spec caption="destructive">
          <PrimaryButton
            label="Cancel sheet"
            variant="destructive"
            onPress={() => {}}
          />
        </Spec>
        <Spec caption="disabled">
          <PrimaryButton label="Confirm count" onPress={() => {}} disabled />
        </Spec>
        <Spec caption="busy">
          <PrimaryButton label="Saving" onPress={() => {}} busy />
        </Spec>
        <Spec caption="two-up">
          <Stack direction="row" gap="x2">
            <View style={{flex: 1}}>
              <SecondaryButton label="Take back" onPress={() => {}} />
            </View>
            <View style={{flex: 1}}>
              <PrimaryButton label="Assign picker" onPress={() => {}} />
            </View>
          </Stack>
        </Spec>
        <Spec caption="two-up, as Home draws its quick actions">
          <Stack direction="row" gap="x3">
            <View style={insetStyles.cell}>
              <PrimaryButton label="STOCK IN" onPress={() => {}} />
            </View>
            <View style={insetStyles.cell}>
              <PrimaryButton label="STOCK OUT" onPress={() => {}} />
            </View>
          </Stack>
        </Spec>
      </Group>

      {/* ---- 2 Round buttons ---- */}
      <Group title="Round buttons">
        <Spec caption="round primary">
          <RoundButton
            icon="plus"
            label="Add"
            filled
            onPress={() => {}}
          />
        </Spec>
        <Spec caption="round secondary">
          <RoundButton icon="search" label="Search" onPress={() => {}} />
        </Spec>
        <Spec caption="with badge">
          <Stack direction="row" gap="x2">
            <RoundButton icon="bell" label="Bell" onPress={() => {}} />
            <OutlinedTag text="4" />
          </Stack>
        </Spec>
        <Spec caption="grey (sheet close)">
          <RoundButton icon="x" label="Close" muted onPress={() => {}} />
        </Spec>
        <Spec caption="on ink">
          <View style={supportStyles.inkSwatch}>
            <RoundButton icon="info" label="More" onInk onPress={() => {}} />
          </View>
        </Spec>
      </Group>

      {/* ---- 3 Inputs ---- */}
      <Group title="Inputs">
        <Spec caption="search">
          <SearchField
            value=""
            onChange={setQ}
            placeholder="Name or barcode"
            onScan={() => {}}
          />
        </Spec>
        <Spec caption="search, value">
          <SearchField
            value={q}
            onChange={setQ}
            placeholder="Name or barcode"
          />
        </Spec>
        <Spec caption="field">
          <Field
            label="Rack code"
            value={field}
            onChange={setField}
            placeholder="e.g. B‑12"
          />
        </Spec>
        <Spec caption="focus">
          <Field label="Name" value="Jaggery cubes 1 kg" onChange={setField} />
        </Spec>
        <Spec caption="error">
          <Field
            label="Rack code"
            value="B‑12"
            onChange={setField}
            error="B‑12 exists"
          />
        </Spec>
        <Spec caption="disabled">
          <Field
            label="Email"
            value="priya@kompally.in"
            onChange={setField}
            disabled
          />
        </Spec>
      </Group>

      {/* ---- 4 Selection ---- */}
      <Group title="Selection">
        <Spec caption="chips">
          <ChipRow
            items={[
              {label: 'All', value: 'all'},
              {label: 'In', value: 'in'},
              {label: 'Out', value: 'out'},
              {label: 'Mine', value: 'mine'},
            ]}
            selected={chip}
            onSelect={setChip}
          />
        </Spec>
        <Spec caption="chips, counts">
          <ChipRow
            items={[
              {label: 'Problems', value: 'p', count: 2},
              {label: 'Requests', value: 'r', count: 1},
              {label: 'Desk', value: 'd', count: 1},
            ]}
            selected={seg}
            onSelect={setSeg}
          />
        </Spec>
        <Spec caption="toggle">
          <Stack direction="row" gap="x4">
            <Toggle value onChange={() => {}} label="On" />
            <Toggle value={false} onChange={() => {}} label="Off" />
          </Stack>
        </Spec>
        <Spec caption="stepper">
          <Stepper value={step} onChange={setStep} min={0} max={99} />
        </Spec>
        <Spec caption="stepper, with unit">
          <Stepper
            value={step}
            onChange={setStep}
            min={0}
            max={99}
            unit="units"
          />
        </Spec>
        <Spec caption="counter keys, picker">
          <CounterKeys
            keys={['1', '2', '3', '4']}
            onKey={() => {}}
          />
        </Spec>
        <Spec caption="count box, picker">
          <CountBox value="18" unit="units" />
        </Spec>
      </Group>
    </>
  );
};
