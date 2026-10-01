import React from 'react';
import {Segmented, Stack, Stepper} from '../primitives';

import type {CountMode} from '../../store/persist';
import type {Sku} from '../../store/types';
import {T} from '../T';
import {vibrateLight} from '../../utils/haptics';

export const QtyEditor: React.FC<{
  mode: CountMode;
  onMode: (mode: CountMode) => void;
  sku: Sku;
  qty: number;
  onQty: (n: number) => void;
  pack: number;
  onPack: (n: number) => void;
  boxes: number;
  onBoxes: (n: number) => void;
  max?: number;
}> = ({mode, onMode, sku, qty, onQty, pack, onPack, boxes, onBoxes, max}) => {
  const isBox = mode === 'box';
  const total = isBox ? boxes * pack : qty;
  const boxCap = max != null && pack >= 1 ? Math.floor(max / pack) : null;
  const clamped = max != null && total >= max && max > 0;
  const left = max != null ? max - total : 0;

  return (
    <Stack gap="x3">
      <Segmented
        options={[
          {label: 'Units', value: 'unit'},
          {label: 'Boxes', value: 'box'},
        ]}
        value={mode}
        onChange={v => {
          onMode(v as CountMode);
          vibrateLight();
        }}
      />
      {isBox ? (
        <>
          <Stack gap="x2">
            <T v="label" color="secondary">
              How many boxes?
            </T>
            <Stepper
              value={boxes}
              onChange={onBoxes}
              min={1}
              max={boxCap ?? 999999}
              big
            />
          </Stack>
          <Stack gap="x2">
            <T v="label" color="secondary">
              Units in each box — required
            </T>
            <Stepper value={pack} onChange={onPack} min={0} max={999999} big />
            {pack < 1 ? (
              <T v="caption" color="accent">
                Type how many units are inside one box.
              </T>
            ) : null}
          </Stack>
          <T v="bodyStrong" numeric>
            {pack >= 1
              ? `${boxes} ${boxes === 1 ? 'box' : 'boxes'} × ${pack} = ${total} units`
              : 'Type how many units are inside one box.'}
          </T>
        </>
      ) : (
        <>
          <Stack gap="x2">
            <T v="label" color="secondary">
              How many units?
            </T>
            <Stepper value={qty} onChange={onQty} min={1} max={max ?? 999999} big />
          </Stack>
          <T v="bodyStrong" numeric>
            {clamped
              ? `Only ${max} available`
              : `${qty} ${qty === 1 ? 'unit' : 'units'}${
                  max != null ? ` · ${left} left after this` : ''
                }`}
          </T>
        </>
      )}
      {sku.pack >= 1 && isBox && pack !== sku.pack ? (
        <T v="caption" color="secondary">
          {`Catalog pack is ${sku.pack}.`}
        </T>
      ) : null}
    </Stack>
  );
};