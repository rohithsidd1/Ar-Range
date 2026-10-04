import React from 'react';
import {View} from 'react-native';

import {onInk, pickerType, radius, staffType} from '../../../../theme/tokens';
import {useLayout} from '../../../../ui/responsive';
import {T} from '../../../../ui/T';
import {
  Group,
  PALETTE,
  PICKER_ROLES,
  STATUS_PALETTE,
  TYPE_ROLES,
  groupStyles,
  paletteStyles,
  typeStyles,
} from '../board';

/**
 * GROUPS 0–1 — PALETTE AND TYPE.
 *
 * The two groups that prove the tokens rather than a component: every colour
 * the app can draw with its hex, and every role in both scales with its size,
 * line height and weight. A token that moves shows up here as a changed number
 * next to its name, which is why they are the first two groups on the board
 * and the first two files here.
 */
export const FoundationGroups: React.FC = () => {
  const layout = useLayout();
  return (
    <>
      {/* ---- Palette ---- */}
      <Group title="Palette">
        <T v="caption" color="secondary">
          {`mono · gutter ${layout.gutter} · card r${radius.card} · input r${radius.input}`}
        </T>
        <View style={paletteStyles.row}>
          {PALETTE.map(c => (
            <View key={c.name} style={paletteStyles.cell}>
              <View
                style={[
                  groupStyles.swatch,
                  {backgroundColor: c.hex},
                ]}
              />
              <T v="caption" color="secondary" numberOfLines={1}>
                {c.name}
              </T>
              <T v="mono" color="secondary" numberOfLines={1}>
                {c.hex.toUpperCase()}
              </T>
            </View>
          ))}
        </View>
        <T v="caption" color="secondary">
          status
        </T>
        <View style={paletteStyles.row}>
          {STATUS_PALETTE.map(c => (
            <View key={c.name} style={paletteStyles.cell}>
              <View
                style={[
                  groupStyles.swatch,
                  {
                    backgroundColor: c.tint,
                    borderColor: c.tint,
                  },
                ]}
              />
              <T v="caption" color="secondary" numberOfLines={1}>
                {c.name}
              </T>
              <T v="mono" color="secondary" numberOfLines={1}>
                {c.text.toUpperCase()}
              </T>
              <T v="mono" color="secondary" numberOfLines={1}>
                {c.tint.toUpperCase()}
              </T>
            </View>
          ))}
        </View>
        <T v="caption" color="secondary">
          onInk {onInk.text.toUpperCase()} · secondary{' '}
          {onInk.secondary.toUpperCase()}
        </T>
      </Group>

      {/* ---- Type ---- */}
      <Group title="Type" sub="Onest 400/500/600 · staff and picker scales">
        <View>
          <T v="label" color="primary">
            STAFF SCALE
          </T>
          {TYPE_ROLES.map(k => {
            const spec = staffType[k];
            return (
              <View key={k} style={typeStyles.row}>
                <T v="body">{k}</T>
                <T v="mono" color="secondary">
                  {`${spec.size}/${spec.lineHeight} ${spec.weight}${
                    'uppercase' in spec && spec.uppercase ? ' CAPS' : ''
                  }`}
                </T>
              </View>
            );
          })}
        </View>
        <View>
          <T v="label" color="primary">
            PICKER SCALE
          </T>
          {PICKER_ROLES.map(k => {
            const spec = pickerType[k];
            return (
              <View key={k} style={typeStyles.row}>
                <T v="body" scale="picker">
                  {k}
                </T>
                <T v="mono" color="secondary">
                  {`${spec.size}/${spec.lineHeight} ${spec.weight}`}
                </T>
              </View>
            );
          })}
        </View>
        <T v="caption" color="secondary">
          {`<T v="..."> roles resolve per scale · hero→pcount · h1→root · label→child · caption→cap`}
        </T>
        <View style={typeStyles.row}>
          <T v="body">legacy v2 roles</T>
          <T v="caption" color="secondary" numberOfLines={1}>
            staff only shown
          </T>
        </View>
      </Group>
    </>
  );
};
