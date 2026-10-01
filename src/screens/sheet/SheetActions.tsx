import React from 'react';
import {Pressable, Text, View} from 'react-native';

import type {SheetActionDef} from '../../store/selectors';
import {font, useThemedStyles, type Colors} from '../../theme';
import {PrimaryButton} from '../../ui/primitives';
import {ReasonSheet} from '../../ui/ReasonSheet';
import {ACTION_LABEL} from './shared';

export const SheetActions = ({
  actions,
  busy,
  cancelOpen,
  sheetNumber,
  onAction,
  onConfirmCancel,
  onKeepCancel,
}: {
  actions: SheetActionDef[];
  busy: boolean;
  cancelOpen: boolean;
  sheetNumber: string;
  onAction: (key: SheetActionDef['key']) => void;
  onConfirmCancel: (reason: string) => void;
  onKeepCancel: () => void;
}) => {
  const styles = useThemedStyles(makeStyles);
  const primary = actions.find(a => a.primary);
  const secondary = actions.filter(a => !a.primary);
  return (
    <>
      {actions.length > 0 ? (
        <View style={styles.actions}>
          {primary ? (
            <PrimaryButton
              label={busy ? 'WORKING…' : ACTION_LABEL[primary.key]}
              onPress={() => onAction(primary.key)}
              disabled={busy || primary.disabled}
            />
          ) : null}
          {secondary.length > 0 ? (
            <View style={styles.secondary}>
              {secondary.map(a => (
                <Pressable
                  key={a.key}
                  onPress={busy || a.disabled ? undefined : () => onAction(a.key)}
                  disabled={busy || a.disabled}
                  style={[
                    styles.secBtn,
                    (busy || a.disabled) && styles.secBtnOff,
                  ]}>
                  <Text
                    style={[
                      styles.secTxt,
                      (busy || a.disabled) && styles.secTxtOff,
                    ]}>
                    {busy ? 'WORKING…' : ACTION_LABEL[a.key]}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {secondary.map(a =>
            a.caption ? (
              <Text key={`cap-${a.key}`} style={styles.caption}>
                {a.caption}
              </Text>
            ) : null,
          )}
        </View>
      ) : null}

      {cancelOpen ? (
        <ReasonSheet
          title={`Cancel ${sheetNumber}?`}
          body="Reserved stock is released. The number stays consumed."
          confirmLabel="CANCEL SHEET"
          busy={busy}
          onConfirm={onConfirmCancel}
          onKeep={onKeepCancel}
        />
      ) : null}
    </>
  );
};

const makeStyles = (color: Colors) => ({
  actions: {paddingHorizontal: 18, paddingTop: 18},
  secondary: {
    flexDirection: 'row' as const,
    gap: 8,
    marginTop: 8,
  },
  secBtn: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 6,
  },
  secBtnOff: {borderColor: color.n400, opacity: 0.55},
  secTxt: {
    fontFamily: font.extraBold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: color.ink,
    textAlign: 'center' as const,
  },
  secTxtOff: {color: color.n600},
  caption: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    marginTop: 6,
  },
});
