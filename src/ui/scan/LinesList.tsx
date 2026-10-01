import React from 'react';
import {View} from 'react-native';

import type {SheetLine} from '../../store/types';
import {space} from '../../theme/tokens';
import {
  Card,
  Numeral,
  Row,
  SectionHeader,
  Stack,
  TextButton,
} from '../primitives';
import {T} from '../T';

export const LinesList: React.FC<{
  lines: SheetLine[];
  onRemove: (lineId: string, name: string) => void;
  busyLineId?: string | null;
}> = ({lines, onRemove, busyLineId}) => {
  if (lines.length === 0) return null;
  return (
    <View>
      <SectionHeader
        title="Lines on this sheet"
        meta={`${lines.length}`}
      />
      <Stack gap="x3">
        {lines.map(l => (
          <Card key={l.id} gapless>
            <Row
              title={l.skuName}
              sub={
                l.packMode && l.boxCount
                  ? `${l.boxCount} ${l.boxCount === 1 ? 'box' : 'boxes'} × ${l.packQty} = ${l.qtyUnits}`
                  : `${l.qtyUnits} units`
              }
              trailing={
                <View style={styles.trailing}>
                  <Numeral value={l.qtyUnits} unit="units" />
                  <T v="caption" color="secondary" align="right">
                    {`→ ${l.rackCode}`}
                  </T>
                  <TextButton
                    label={busyLineId === l.id ? 'Working' : 'Remove'}
                    disabled={!!busyLineId}
                    onPress={() => onRemove(l.id, l.skuName)}
                  />
                </View>
              }
            />
          </Card>
        ))}
      </Stack>
    </View>
  );
};

const styles = {
  trailing: {alignItems: 'flex-end' as const, gap: space.x1},
};