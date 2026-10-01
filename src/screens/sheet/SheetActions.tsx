import React from 'react';
import {StyleSheet, View} from 'react-native';

import type {SheetActionDef} from '../../store/selectors';
import {Card, PrimaryButton, SecondaryButton, Stack} from '../../ui/primitives';
import {T} from '../../ui/T';
import {ACTION_LABEL} from './shared';

/**
 * Sheet actions live ABOVE the lines: the decision is the point of this
 * screen. Primary action as a PrimaryButton, secondaries in a row.
 */
export const SheetActions = ({
  actions,
  busy,
  onAction,
}: {
  actions: SheetActionDef[];
  busy: boolean;
  onAction: (key: SheetActionDef['key']) => void;
}) => {
  const styles = useActionStyles();
  const primary = actions.find(a => a.primary);
  const secondary = actions.filter(a => !a.primary);
  if (actions.length === 0) return null;
  return (
    <Card>
      <Stack gap="x3">
        {primary ? (
          <PrimaryButton
            label={ACTION_LABEL[primary.key]}
            onPress={() => onAction(primary.key)}
            busy={busy}
            disabled={primary.disabled}
            tone={primary.key === 'received' || primary.key === 'assign' ? 'accent' : 'ink'}
          />
        ) : null}
        {secondary.length > 0 ? (
          <View style={styles.secondary}>
            {secondary.map(a => (
              <View key={a.key} style={styles.secCell}>
                <SecondaryButton
                  label={ACTION_LABEL[a.key]}
                  onPress={() => onAction(a.key)}
                  disabled={busy || a.disabled}
                />
              </View>
            ))}
          </View>
        ) : null}
        {secondary.map(a =>
          a.caption ? (
            <T key={`cap-${a.key}`} v="caption" color="secondary">
              {a.caption}
            </T>
          ) : null,
        )}
      </Stack>
    </Card>
  );
};

const useActionStyles = () => styles;

const styles = StyleSheet.create({
  secondary: {flexDirection: 'row', gap: 8},
  secCell: {flex: 1, minWidth: 0},
});