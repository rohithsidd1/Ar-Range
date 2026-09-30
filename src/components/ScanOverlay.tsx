import React from 'react';
import { View, StyleSheet, Animated, Text, TouchableOpacity } from 'react-native';

interface ScanOverlayProps {
  scanning: boolean;
  onCancel?: () => void;
  title?: string;
  hint?: string;
  formats?: string;
}

export const ScanOverlay: React.FC<ScanOverlayProps> = ({
  scanning,
  onCancel,
  title = 'Align the code within the frame',
  hint = 'Hold steady - we will do the rest',
  formats,
}) => {
  const anim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (!scanning) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 1500, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 1500, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [scanning, anim]);

  const lineTop = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [4, 244],
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View style={styles.overlay}>
        <View style={styles.top} />
        <View style={styles.middleRow}>
          <View style={styles.side} />
          <View style={styles.frame}>
            <View style={[styles.corner, styles.topLeft]} />
            <View style={[styles.corner, styles.topRight]} />
            <View style={[styles.corner, styles.bottomLeft]} />
            <View style={[styles.corner, styles.bottomRight]} />
            {scanning && (
              <Animated.View
                style={[
                  styles.scanLine,
                  {
                    transform: [
                      {
                        translateY: lineTop as any,
                      },
                    ],
                  },
                ]}
              />
            )}
          </View>
          <View style={styles.side} />
        </View>
        <View style={styles.bottom} />
      </View>

      <View style={styles.header} pointerEvents="box-none">
        {onCancel ? (
          <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
            <Text style={styles.cancelText}>Close</Text>
          </TouchableOpacity>
        ) : null}
        <Text style={styles.titleText}>{title}</Text>
        <View style={styles.placeholder} />
      </View>

      <View style={styles.footer} pointerEvents="box-none">
        {formats ? (
          <View style={styles.chip}>
            <Text style={styles.chipText}>Scanning: {formats}</Text>
          </View>
        ) : null}
        <Text style={styles.hint}>{hint}</Text>
      </View>
    </View>
  );
};

const FRAME = 280;
const DIM = 56;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
  },
  top: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  middleRow: {
    flexDirection: 'row',
    height: FRAME,
  },
  side: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  bottom: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  frame: {
    width: FRAME,
    height: FRAME,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: DIM,
    height: DIM,
    borderColor: '#22d3ee',
    borderWidth: 6,
  },
  topLeft: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0 },
  topRight: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0 },
  bottomLeft: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0 },
  bottomRight: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0 },
  scanLine: {
    position: 'absolute',
    left: 8,
    right: 8,
    height: 3,
    borderRadius: 2,
    top: 4,
    backgroundColor: '#22d3ee',
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingTop: 56,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 999,
  },
  cancelText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  titleText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    flex: 1,
    marginHorizontal: 12,
  },
  placeholder: {
    width: 80,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 48,
    alignItems: 'center',
  },
  chip: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 12,
  },
  chipText: {
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '500',
  },
  hint: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
  },
});
