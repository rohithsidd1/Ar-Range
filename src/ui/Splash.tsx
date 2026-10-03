import React, {useEffect, useRef, useState} from 'react';
import {Animated, Easing, StyleSheet, View} from 'react-native';

import {useTheme} from '../theme';
import {mono, space} from '../theme/tokens';
import {Icon} from './Icon';
import {T} from './T';

/**
 * SPLASH — the launch veil.
 *
 * Matched to `1 — Splash` in `design/pages/04-shared.html`
 * (render: `design/renders/step6/01-splash.png`): the 48 ink disc with the
 * warehouse glyph beside the 24/30 `AR Range` wordmark, the 120 x 4
 * two-segment progress track 32 below it, and the 13/18 version centred
 * at the bottom.
 *
 * The platform timings live in `src/platform` rather than here; this file is
 * only the visual.
 */

const ENTER_MS = 780;
const HOLD_MS = 1680;
const EXIT_MS = 460;
const EXIT_PAUSE_MS = 220;
const MARK_FROM = 0.9;

type Props = {
  ready: boolean;
  children: React.ReactNode;
  /** Shown bottom-centre. Omitted when unknown. */
  version?: string;
};

export const SplashGate = ({ready, children, version}: Props) => {
  const {color} = useTheme();  const [veilOn, setVeilOn] = useState(true);
  const markOpacity = useRef(new Animated.Value(0)).current;
  const markScale = useRef(new Animated.Value(MARK_FROM)).current;
  const progress = useRef(new Animated.Value(0.4)).current;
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
        duration: ENTER_MS + 80,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
      Animated.timing(progress, {
        toValue: 1,
        duration: ENTER_MS + 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
  }, [markOpacity, markScale, progress]);

  useEffect(() => {
    if (!ready || !veilOn) return;
    const remain = Math.max(0, HOLD_MS - (Date.now() - born.current));
    const t = setTimeout(() => {
      Animated.timing(veil, {
        toValue: 0,
        duration: EXIT_MS,
        easing: Easing.inOut(Easing.cubic),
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
          <Animated.View style={{opacity: markOpacity}}>
            <Animated.View style={{transform: [{scale: markScale}]}}>
              <View style={styles.lockup}>
                <View style={[styles.disc, {backgroundColor: color.ink}]}>
                  <Icon name="warehouse" size={24} color={color.onInk} />
                </View>
                <T v="h1">AR Range</T>
              </View>
            </Animated.View>
            {/* Boot track. The fill grows via `scaleX`, NOT `width`: the
                native driver only accepts `transform` and `opacity`, and
                animating `width` throws "Style property 'width' is not
                supported by native animated module" at mount. Scaling from
                the left edge keeps the growth on the UI thread. */}
            <View style={[styles.track, {backgroundColor: color.n200}]}>
              <Animated.View
                style={[
                  styles.trackFill,
                  {
                    backgroundColor: mono.ink,
                    transform: [
                      {scaleX: progress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, 1],
                      })},
                    ],
                  },
                ]}
              />
            </View>
          </Animated.View>
          {version ? (
            <T v="caption" color="secondary" style={styles.version}>
              {version}
            </T>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1},
  veil: {alignItems: 'center', justifyContent: 'center'},
  lockup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.x3,
  },
  /** 48 ink disc carrying the 24 warehouse glyph. */
  disc: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: {
    flexDirection: 'row',
    width: 120,
    height: 4,
    borderRadius: 2,
    marginTop: space.x7,
    overflow: 'hidden',
  },
  /** Full-width, scaled down from the left so the growth reads as a fill. */
  trackFill: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    transformOrigin: 'left center',
  },
  version: {position: 'absolute', bottom: space.x6},
});
