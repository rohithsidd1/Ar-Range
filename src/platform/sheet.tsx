import React, {useCallback, useEffect, useRef} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {TrueSheet, type TrueSheetProps} from '@lodev09/react-native-true-sheet';

import {useTheme, useThemedStyles, type Colors} from '../theme';
import {radius, space} from '../theme/tokens';
import {Icon} from '../ui/Icon';
import {T} from '../ui/T';
import {useEdges} from './edges';
import {pressedStyle, rippleFor} from './press';
import {scrollDefaults} from './scroll';
import {SHEET_SIZES, sheetSizeIndex, type Detent} from './sheetSizes';

/**
 * BOTTOM SHEET — on the TrueSheet native module (v2).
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
 *
 * AGAINST THE v2 API — read from the installed `.d.ts`, not memory. v2
 * declares the sizes prop as `sizes?: SheetSize[]` (`SheetSize = 'auto' |
 * number | `${number}%` | 'small' | 'medium' | 'large'` — there is NO
 * `detents` prop on `<TrueSheet>`), and every other prop used here exists
 * there too: `dismissible`, `grabber`, `backgroundColor`, `cornerRadius`,
 * `scrollRef`, `contentContainerStyle`, `onMount`, `onDismiss`, plus
 * `present(index?)` / `dismiss()`. v2 provides NO scroll component — the
 * package exports `TrueSheet`, its types and `TrueSheetGrabber` only — so a
 * scrollable sheet is a plain RN `ScrollView` handed over as `scrollRef`
 * ("the main scrollable ref that Sheet should handle on IOS").
 *
 * ONE CHILD, ONE LAYER, AND NO SCROLLVIEW IN AN AUTO-SIZED SHEET.
 * TrueSheet's content container is NATIVE-MEASURED: it reports a content
 * height (`onContentLayout`) and the native view sizes and positions the
 * sheet from it. Two consequences, both measured in the native sources:
 *
 *   - Two independent children (a fixed head, then a separate scroll root)
 *     are two layers measured apart, and the head draws OVER the body — the
 *     "two overlapping layers" report. So TrueSheet gets exactly one child:
 *     a single column holding the handle, the title row and the body.
 *   - On iOS the native sheet pins the `scrollRef` view to fill the sheet's
 *     content box on appear (`TrueSheetView.viewControllerWillAppear`), and
 *     an `auto` detent resolves to `min(contentHeight, maxDetent)`. A custom
 *     ScrollView inside an `auto`-sized sheet therefore has no bounded height
 *     of its own: it either stretches over the head or reports a hypothetical
 *     size instead of an intrinsic one. So an `auto` sheet renders NO scroll
 *     view — a plain `View` body, measured intrinsically — and `scrollRef`
 *     stays unmounted (`null`), which is also what keeps the native pin off.
 *     A `large` sheet has a bounded size, so it renders the one scroll root
 *     and passes `scrollRef`, and the native side coordinates the drag.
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

/**
 * The native sizes every sheet offers, in v2 terms: content-fitted, then
 * full. Typed against the installed `TrueSheetProps`, so a library upgrade
 * that renames `sizes` (or drops a value) fails the compile here instead of
 * silently passing an unknown prop to the native view.
 */
const SIZES: TrueSheetProps['sizes'] = [...SHEET_SIZES];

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
   * Whether this sheet opens content-fitted (`auto`, index 0) or full
   * (`large`, index 1) — the same answer `present()` below is given, from
   * the same `detents` prop, so the body and the opening size can never
   * disagree.
   *
   * The body follows the size because v2 gives scrollable content no
   * component of its own: an `auto` sheet renders a plain `View` (a scroll
   * view has no bounded height inside a content-fitted sheet — it stretches
   * over the head or reports a hypothetical size), while a `large` sheet
   * renders the one scroll root and hands it over as `scrollRef`.
   */
  const large = sheetSizeIndex(detents) === 1;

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
      // The ONE scroll root, and only `large` sheets mount it (see below), so
      // this ref is `null` for `auto` sheets and the native side is handed
      // nothing to pin. Handed to the native sheet so a drag scrolls the
      // content instead of fighting it. A second ScrollView inside this one
      // (which four call sites used to add) is invisible to the native side
      // and its drag never resolves — the "UI on UI" report.
      scrollRef={scrollRef}
      contentContainerStyle={styles.content}
      onMount={onMount}
      onDismiss={onDismiss}>
      {/*
        ONE CHILD, ONE LAYER — and the body follows the opening size.

        TrueSheet does not lay its children out like a normal React tree: its
        content container is a NATIVE-MEASURED box. The native view reports a
        content height from `onContentLayout` (`TrueSheet.tsx`) and positions
        and sizes the sheet from that number, and on Android the children are
        re-parented into the dialog's `RootSheetView`.

        Handing it TWO independent children — a fixed head and a separate
        scroll root — therefore gives the native sheet two layers it measures
        and positions on their own, and the head floats OVER the body instead
        of sitting above it: the "two overlapping layers" report, on both
        platforms.

        So the handle, the title row and the body are siblings inside ONE
        column here. The native side still measures exactly one thing, the
        head still never scrolls away, and there is nothing left to overlap.

        The body itself is size-dependent, because v2 provides no scroll
        component: `auto` sheets (choice and confirm sheets, anything not
        ending at `full`) render a plain `View` — a scroll view has no bounded
        height inside a content-fitted sheet, so it either stretches over the
        head (iOS pins the `scrollRef` view to the content box on appear) or
        reports a hypothetical size that breaks the `auto` measurement. With
        no scroll view mounted, `scrollRef` stays `null` and the native pin
        stays off. `large` sheets (forms, anything ending at `full`) have a
        bounded size, so they render the one scroll root and hand it over as
        `scrollRef`, and the native side coordinates the drag.
      */}
      <View style={styles.column}>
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
        {large ? (
          <ScrollView
            ref={scrollRef}
            // Per-OS defaults FIRST: `contentInsetAdjustmentBehavior: 'never'`
            // in particular — the sheet already carries the bottom inset itself,
            // and 'automatic' would add it a second time.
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
        ) : (
          // Content-fitted sheets have no scroll root at all: intrinsic height,
          // measured once, nothing to overlap and nothing to pin.
          <View
            style={[
              styles.body,
              {paddingBottom: Math.max(edges.bottomInset, space.x4)},
            ]}>
            {children}
          </View>
        )}
      </View>
    </TrueSheet>
  );
};

const makeStyles = (color: Colors) =>
  StyleSheet.create({
    /**
     * TrueSheet's own content container — the box the native sheet measures.
     *
     * `flexShrink: 0` is the load-bearing part. The container sits inside a
     * native box that is given the CURRENT detent's height, so a shrinkable
     * container is compressed against that height and its column overflows it
     * — which is the other way this sheet used to draw one layer on top of
     * another. The column's own intrinsic height is what must be reported.
     */
    content: {flexShrink: 0},
    /**
     * THE single layer: handle, then the title row, then the scroll root.
     * The gutter lives here rather than on the head and the body separately,
     * because there is only one child now and its padding IS the sheet's.
     */
    column: {paddingHorizontal: space.x5, paddingTop: space.x2},
    handleWrap: {
      alignItems: 'center',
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
     * The scroll root's content column.
     *
     * NO `flexGrow` / `height` / `minHeight` here, and no horizontal padding:
     * the native `auto` size measures this column's INTRINSIC height, and a
     * flex-grown child reports a hypothetical size instead, which is how a
     * sheet ends up clipped or measuring 0.
     */
    body: {},
  });
