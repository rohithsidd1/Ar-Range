import React, {useEffect, useRef, useState} from 'react';
import {Animated, Easing, Platform, StyleSheet, View} from 'react-native';

import {useTheme} from '../theme';
import {BrandMark} from './BrandMark';

const ENTER_MS = Platform.OS === 'ios' ? 780 : 320;
const HOLD_MS = Platform.OS === 'ios' ? 1680 : 500;
const EXIT_MS = Platform.OS === 'ios' ? 460 : 240;
const EXIT_PAUSE_MS = Platform.OS === 'ios' ? 220 : 0;
const MARK_FROM = Platform.OS === 'ios' ? 0.9 : 0.96;

type Props = {
  ready: boolean;
  children: React.ReactNode;
};

export const SplashGate = ({ready, children}: Props) => {
  const {color} = useTheme();
  const [veilOn, setVeilOn] = useState(true);
  const markOpacity = useRef(new Animated.Value(0)).current;
  const markScale = useRef(new Animated.Value(MARK_FROM)).current;
  const veil = useRef(new Animated.Value(1)).current;
  const born = useRef(Date.now());

  useEffect(() => {
    Animated.parallel([
      Animated.timing(markOpacity, {
        toValue: 1,
        duration: ENTER_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(markScale, {
        toValue: 1,
        duration: Platform.OS === 'ios' ? ENTER_MS + 80 : ENTER_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [markOpacity, markScale]);

  useEffect(() => {
    if (!ready || !veilOn) return;
    const remain = Math.max(0, HOLD_MS - (Date.now() - born.current));
    const t = setTimeout(() => {
      Animated.timing(veil, {
        toValue: 0,
        duration: EXIT_MS,
        easing:
          Platform.OS === 'ios'
            ? Easing.inOut(Easing.cubic)
            : Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({finished}) => {
        if (finished) setVeilOn(false);
      });
    }, remain + EXIT_PAUSE_MS);
    return () => clearTimeout(t);
  }, [ready, veil, veilOn]);

  return (
    <View style={[styles.root, {backgroundColor: color.ground}]}>
      {ready ? children : null}
      {veilOn ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFillObject,
            styles.veil,
            {backgroundColor: color.ground, opacity: veil},
          ]}>
          <Animated.View
            style={{
              opacity: markOpacity,
              transform: [{scale: markScale}],
            }}>
            <BrandMark size={88} />
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1},
  veil: {alignItems: 'center', justifyContent: 'center'},
});
