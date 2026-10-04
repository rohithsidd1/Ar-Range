import React, {useCallback, useEffect, useRef} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {TrueSheet} from '@lodev09/react-native-true-sheet';

import {useTheme, useThemedStyles, type Colors} from '../theme';
import {radius, space} from '../theme/tokens';
import {Icon} from '../ui/Icon';
import {T} from '../ui/T';
import {useEdges} from './edges';
import {pressedStyle, rippleFor} from './press';
import {scrollDefaults} from './scroll';
import {SHEET_SIZES, sheetSizeIndex, type Detent} from './sheetSizes';

/**
 * BOTTOM SHEET — on the TrueSheet native module.
 *
 * The hand-rolled `Animated` + `PanResponder` sheet never rendered usable on
 * the device (sliver or blank scrim: it measured its detent before children
 * laid out and sat inline under the tab bar). The native sheet owns
 * measurement, the scrim, the drag and the keyboard instead: content-fitted
 * `auto` and full `large` sizes, the Material sheet on Android.
 *
 * Anatomy, measured from `04-shared.html` and the Components board:
 *   - grab handle 36 x 4, 8 from the top
 *   - 28 top radius
 *   - scrim tap to close
 *
 * THE PROPS ARE UNCHANGED, so no screen changes: `visible` presents and
 * dismisses the native sheet, `onClose` fires on scrim / drag / back
 * dismiss, `detents` picks the opening size (confirm/choice sheets open
 * `auto`, form sheets — anything ending at `full` — open `large`), and both
 * sizes stay draggable once open.
 *
 * BACK CLOSES THE SHEET FIRST. A sheet is not part of the navigator's
 * history, so a hardware back press must not pop the screen behind it. The
 * native sheet consumes the back press itself while presented (`dismissible`)
 * and reports it through `onDismiss`, which is `onClose`.
 */

/** Ordered shortest to tallest lives in `sheetSizes.ts`, beside its test. */
export type {Detent};

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** Ordered shortest to tallest. Defaults to `['content']`. */
  detents?: Detent[];
  children: React.ReactNode;
}

const SIZES: Array<'auto' | 'large'> = [...SHEET_SIZES];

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
  const sheetRef = useRef<TrueSheet>(null);
  const scrollRef = useRef<ScrollView>(null);
  /**
   * Whether the NATIVE view has mounted at least once — and it never goes back
   * to false.
   *
   * TrueSheet is declared once for the wrapper's lifetime and driven
   * imperatively, so `onMount` fires EXACTLY ONCE. Clearing this flag on
   * dismissal (as round 4's version did) meant the second open of the same
   * sheet queued a `present()` that no `onMount` would ever flush: the sheet
   * came back for nobody, and the X button looked dead because it was the same
   * broken path one step later.
   */
  const nativeReadyRef = useRef(false);
  const pendingRef = useRef<number | null>(null);
  // True while a declarative `visible: false` is animating out, so the
  // resulting `onDismiss` is recognised as our own echo (see `onDismiss`).
  const closingRef = useRef(false);

  const present = useCallback((index: number) => {
    if (nativeReadyRef.current) {
      void sheetRef.current?.present(index);
    } else {
      pendingRef.current = index;
    }
  }, []);

  const onMount = useCallback(() => {
    nativeReadyRef.current = true;
    if (pendingRef.current !== null) {
      void sheetRef.current?.present(pendingRef.current);
      pendingRef.current = null;
    }
  }, []);

  const onDismiss = useCallback(() => {
    // Two ways out, and they must not both reach the caller:
    //
    //   native (scrim tap, drag, Android back) — the native sheet dismissed
    //     itself, so the app has to hear about it: `onClose()`.
    //   declarative (`visible` went false) — we already called `dismiss()` and
    //     the caller has already closed itself. The dismissal we now hear is
    //     the ECHO of our own call, and calling `onClose()` again would fire a
    //     second time (a toast, a navigate) for one user action.
    if (closingRef.current) {
      closingRef.current = false;
      return;
    }
    onClose();
  }, [onClose]);

  // Declarative `visible`, imperative native sheet. `detents` is the
  // caller's opening-size declaration; changing it while open must not
  // re-present from under the user's drag.
  useEffect(() => {
    if (visible) {
      closingRef.current = false;
      present(sheetSizeIndex(detents));
    } else {
      pendingRef.current = null;
      closingRef.current = true;
      void sheetRef.current?.dismiss();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  return (
    <TrueSheet
      ref={sheetRef}
      sizes={SIZES}
      dismissible
      grabber={false}
      backgroundColor={color.paper}
      cornerRadius={radius.sheetTop}
      // The ONE scroll root, handed to the native sheet so a drag scrolls the
      // content instead of fighting it. A second ScrollView inside this one
      // (which four call sites used to add) is invisible to the native side
      // and its drag never resolves — the "UI on UI" report.
      scrollRef={scrollRef}
      contentContainerStyle={styles.content}
      onMount={onMount}
      onDismiss={onDismiss}>
      {/* Fixed head: the handle and the title never scroll away, and they are
          NOT inside the scroll root, so the content below is one column. */}
      <View style={styles.head}>
        <View style={styles.handleWrap}>
          <View style={[styles.handle, {backgroundColor: color.divider}]} />
        </View>
        {title ? (
          <View style={styles.titleRow}>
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
      </View>
      <ScrollView
        ref={scrollRef}
        // Per-OS defaults FIRST: `contentInsetAdjustmentBehavior: 'never'` in
        // particular — the sheet already carries the bottom inset itself, and
        // 'automatic' would add it a second time.
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        // The native sheet drags this scroll view; without this the two
        // gesture systems contend and long sheets (12-row choosers, the line
        // editor) will not move.
        nestedScrollEnabled
        contentContainerStyle={[
          styles.body,
          {paddingBottom: Math.max(edges.bottomInset, space.x4)},
        ]}>
        {children}
      </ScrollView>
    </TrueSheet>
  );
};

const makeStyles = (color: Colors) =>
  StyleSheet.create({
    content: {
      paddingTop: space.x2,
    },
    /** Fixed head above the scroll root: handle, then the title row. */
    head: {paddingHorizontal: space.x5},
    handleWrap: {
      alignItems: 'center',
      paddingTop: space.x2,
      paddingBottom: space.x2,
    },
    handle: {width: 36, height: 4, borderRadius: 2, backgroundColor: color.divider},
    titleRow: {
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
    /**
     * The content column. `paddingHorizontal` is the sheet's gutter; the
     * bottom padding is applied inline so it can carry the safe-area inset.
     *
     * NO `flexGrow` / `height` / `minHeight` here: the native `auto` size
     * measures this container's INTRINSIC height, and a flex-grown child
     * reports a hypothetical size instead, which is how a sheet ends up
     * clipped or measuring 0.
     */
    body: {paddingHorizontal: space.x5},
  });
