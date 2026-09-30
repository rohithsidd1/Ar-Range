import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import {useAppUi} from '../store/AppStore';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';

export const GlobalOverlays = () => {
  const {toast, actionSheet, setActionSheet} = useAppUi();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <>
      {actionSheet ? (
        <View style={styles.sheetRoot}>
          <Pressable style={styles.sheetDim} onPress={() => setActionSheet(null)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{actionSheet.title}</Text>
            <Text style={styles.sheetBody}>{actionSheet.body}</Text>
            <View style={styles.sheetActions}>
              {actionSheet.actions.map(a => (
                <Pressable
                  key={a.label}
                  onPress={a.onPress}
                  style={[
                    styles.sheetBtn,
                    a.kind === 'accent' && styles.sheetBtnAccent,
                  ]}>
                  <Text
                    style={[
                      styles.sheetBtnText,
                      a.kind === 'accent' && {color: color.white},
                    ]}>
                    {a.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      ) : null}
      {toast ? (
        <View pointerEvents="none" style={styles.toastWrap}>
          <View style={styles.toast}>
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        </View>
      ) : null}
    </>
  );
};

const makeStyles = (color: Colors) => ({
  sheetRoot: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    justifyContent: 'flex-end' as const,
  },
  sheetDim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(20,18,18,0.5)',
  },
  sheet: {
    backgroundColor: color.ground,
    borderTopWidth: 2,
    borderTopColor: color.accent,
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 40,
  },
  sheetTitle: {
    fontFamily: font.extraBold,
    fontSize: 22,
    letterSpacing: -0.44,
    lineHeight: 24,
    color: color.ink,
  },
  sheetBody: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n800,
    marginTop: 6,
  },
  sheetActions: {
    marginTop: 16,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.divider,
    gap: 1,
  },
  sheetBtn: {
    backgroundColor: color.ground,
    minHeight: 48,
    justifyContent: 'center' as const,
    padding: 16,
  },
  sheetBtnAccent: {backgroundColor: color.accent},
  sheetBtnText: {
    fontFamily: font.extraBold,
    fontSize: 15,
    color: color.ink,
  },
  toastWrap: {
    position: 'absolute' as const,
    left: 18,
    right: 18,
    bottom: 96,
    zIndex: 30,
  },
  toast: {
    backgroundColor: color.ink,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  toastText: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.onInk,
  },
});
