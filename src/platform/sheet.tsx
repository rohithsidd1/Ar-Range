import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Animated,
  Dimensions,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import {useTheme, useThemedStyles, type Colors} from '../theme';
import {radius, space} from '../theme/tokens';
import {Icon} from '../ui/Icon';
import {T} from '../ui/T';
import {registerBackHandler} from './back';
import {useEdges} from './edges';
import {tapLight} from './haptics';
import {KeyboardShell} from './keyboard';
import {pressedStyle, rippleFor} from './press';
import {scrollDefaults} from './scroll';
import {
  clampSheetHeight,
  detentHeight,
  settleDetent,
  shouldDismiss,
  translateFor,
  type Detent,
} from './sheetMath';

/**
 * BOTTOM SHEET — drag-to-dismiss, on the platform's own primitives.
 *
 * `Animated` + `PanResponder` rather than a gesture library, because the
 * design's sheet is a single pan on the body with a spring settle, and that
 * is about 60 lines of `Animated.spring`. The spring is the design's 220 ms
 * `cubic-bezier(.2,.8,.2,1)`, approximated with a stiff spring so it lands
 * without overshoot on the short travel the design uses.
 *
 * Anatomy, measured from `04-shared.html` and the Components board:
 *   - grab handle 36 x 4, 8 from the top
 *   - 28 top radius
 *   - scrim `rgba(17,17,17,0.40)`, tap to close
 *   - the app's only shadow
 *
 * BACK CLOSES THE SHEET FIRST. A sheet is not part of the navigator's
 * history, so a hardware back press must not pop the screen behind it — the
 * sheet goes, and a second press reaches the screen. That is `resolveBack`'s
 * first rule, and it is why the handler lives here and not on the navigator.
 * `registerBackHandler` is the JS side of Android's
 * `android:enableOnBackInvokedCallback`, so the gesture animates with the
 * platform's own predictive back on Android 13+.
 *
 * THE BODY IS A `KeyboardShell`. Three of the sheets carry a `Field` — the
 * adjust-counts reason, the sheet reason, and the picker's problem note — and
 * on iOS a sheet with no keyboard avoidance puts its input behind the
 * keyboard. The shell moves the sheet up; it never insets it (see
 * `keyboard.tsx`).
 */

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** Ordered shortest to tallest. Defaults to `['content']`. */
  detents?: Detent[];
  children: React.ReactNode;
}

const SPRING = {tension: 260, friction: 26, useNativeDriver: true} as const;
const DISMISS_SPRING = {tension: 300, friction: 32, useNativeDriver: true} as const;

export const BottomSheet: React.FC<BottomSheetProps> = ({
  visible,
  onClose,
  title,
  detents = ['content'],
  children,
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const edges = useEdges();
  const [contentHeight, setContentHeight] = useState(0);
  // Whether onLayout has reported at least once. Until async children
  // measure, the sheet holds at the 'half' detent instead of settling on a
  // zero content height (which presented as a sliver). Round 3 #2.
  const [measured, setMeasured] = useState(false);
  // Re-read on rotation so the detent fractions follow the new window.
  const [windowHeight] = useState(() => Dimensions.get('window').height);
  const translate = useRef(new Animated.Value(0)).current;
  // Where the sheet is resting, in pixels from its fully-open position.
  const restHeight = useRef(0);
  const dragging = useRef(false);

  const measuredTarget = useMemo(
    () =>
      clampSheetHeight(
        detentHeight(detents[detents.length - 1], windowHeight, contentHeight),
      ),
    [detents, windowHeight, contentHeight],
  );
  // Unmeasured: hold at 'half' so the body is presentable while children
  // render. Measured: the content detent, clamped to the 240 minimum.
  const target = measured ? measuredTarget : detentHeight('half', windowHeight);

  const settleTo = useCallback(
    (height: number, dismissing = false) => {
      restHeight.current = height;
      Animated.spring(translate, {
        toValue: translateFor(height, windowHeight),
        ...(dismissing ? DISMISS_SPRING : SPRING),
      }).start();
    },
    [translate, windowHeight],
  );

  // Open/close. Opens at the holding detent; the measured re-settle below
  // springs to the content height once onLayout reports.
  useEffect(() => {
    if (visible) {
      setMeasured(false);
      const h = detentHeight('half', windowHeight);
      translate.setValue(translateFor(h, windowHeight));
      restHeight.current = h;
      Animated.spring(translate, {
        toValue: translateFor(h, windowHeight),
        ...SPRING,
      }).start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Re-settle when the window or the content changes size.
  useEffect(() => {
    if (visible) settleTo(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, windowHeight, contentHeight]);

  // Android hardware back: the sheet closes before the screen behind it pops.
  useEffect(
    () =>
      visible
        ? registerBackHandler(() => {
            onClose();
            return true;
          })
        : undefined,
    [visible, onClose],
  );

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    setMeasured(true);
    setContentHeight(prev => (Math.abs(prev - h) > 1 ? h : prev));
  }, []);

  const pan = useMemo(
    () =>
      PanResponder.create({
        // Only claim the gesture once it is clearly vertical, so a horizontal
        // scroll inside the sheet is not stolen.
        onMoveShouldSetPanResponder: (_e, g) =>
          !dragging.current && Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderGrant: () => {
          dragging.current = true;
          translate.stopAnimation();
        },
        onPanResponderMove: (_e, g) => {
          const base = translateFor(restHeight.current, windowHeight);
          // Rubber-band when dragging past the top detent.
          const dy = g.dy < 0 ? g.dy * 0.25 : g.dy;
          translate.setValue(Math.max(0, base + dy));
        },
        onPanResponderRelease: (_e, g) => {
          dragging.current = false;
          const dragged = windowHeight - (restHeight.current - g.dy);
          if (shouldDismiss(dragged, windowHeight, detents, contentHeight)) {
            tapLight();
            onClose();
            return;
          }
          const settled = settleDetent(detents, dragged, windowHeight, contentHeight);
          settleTo(clampSheetHeight(detentHeight(settled, windowHeight, contentHeight)));
        },
        onPanResponderTerminate: () => {
          dragging.current = false;
          settleTo(restHeight.current);
        },
      }),
    [translate, windowHeight, detents, contentHeight, onClose, settleTo],
  );

  if (!visible) return null;

  // Full-screen Modal, above the tab bar and every screen chrome: an inline
  // absoluteFill tree under the tab navigator could never clear it, which is
  // why the scrim showed but the sheet stayed a sliver behind the bar.
  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={onClose}>
    <View style={styles.root} pointerEvents="box-none">
      <Pressable
        style={[styles.scrim, {backgroundColor: color.scrim}]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close sheet"
        android_ripple={rippleFor('card', 'transparent')}
      />
      <Animated.View
        {...pan.panHandlers}
        style={[
          styles.sheet,
          {
            backgroundColor: color.paper,
            // Never a sliver: the body holds at least the 240 minimum even
            // before content measures.
            minHeight: clampSheetHeight(
              detentHeight('content', windowHeight, contentHeight),
            ),
            paddingBottom: Math.max(edges.bottomInset, space.x4),
            transform: [{translateY: translate}],
          },
        ]}>
        <View style={styles.handleWrap}>
          <View style={[styles.handle, {backgroundColor: color.divider}]} />
        </View>
        {title ? (
          <View style={styles.head}>
            <T v="h2" numberOfLines={2} style={styles.headTitle}>
              {title}
            </T>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close"
              android_ripple={rippleFor('icon', color.divider)}
              style={s => [styles.close, pressedStyle('icon')(s)]}>
              <Icon name="x" size={20} color={color.ink} />
            </Pressable>
          </View>
        ) : null}
        <KeyboardShell>
          <ScrollView
            onLayout={onLayout}
            keyboardShouldPersistTaps="handled"
            {...scrollDefaults}
            contentContainerStyle={styles.body}>
            {children}
          </ScrollView>
        </KeyboardShell>
      </Animated.View>
    </View>
    </Modal>
  );
};

const makeStyles = (color: Colors) =>
  StyleSheet.create({
    root: {...StyleSheet.absoluteFillObject, justifyContent: 'flex-end'},
    scrim: {...StyleSheet.absoluteFillObject},
    sheet: {
      borderTopLeftRadius: radius.sheetTop,
      borderTopRightRadius: radius.sheetTop,
      paddingHorizontal: space.x5,
      paddingTop: space.x2,
      maxHeight: '100%',
      // The app's only shadow.
      shadowColor: color.ink,
      shadowOffset: {width: 0, height: -8},
      shadowOpacity: 0.16,
      shadowRadius: 32,
      elevation: 16,
    },
    handleWrap: {
      alignItems: 'center',
      paddingTop: space.x2,
      paddingBottom: space.x2,
    },
    handle: {width: 36, height: 4, borderRadius: 2, backgroundColor: color.divider},
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space.x3,
      paddingBottom: space.x2,
    },
    headTitle: {flex: 1},
    close: {
      width: 40,
      height: 40,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: color.divider,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {paddingBottom: space.x4},
  });
