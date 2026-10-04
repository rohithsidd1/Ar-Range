import {StyleSheet} from 'react-native';

/**
 * TAB BAR METRICS — the bar's geometry, in a module a test can import.
 *
 * `tabbar.tsx` renders icons through `lucide-react-native`, whose untranspiled
 * `.mjs` jest cannot parse, so the renderer itself is untestable. The numbers
 * a layout bug lives in therefore live here, next to the values they are
 * measured against, and `tabBarMetrics.test.ts` pins them.
 *
 * EVERYTHING BELOW IS MEASURED, NOT CHOSEN — off the Home phone frame in
 * `design/pages/05-staff-sheets-stock.html` (`Home at 412 × 915`):
 *
 *   nav    display:flex, white, 1 px top border, `padding: 0 0 8px`
 *   item   flex: 1 1 0, min-width: 0, column, centred, height 56
 *   icon   22 × 22, in a relatively-positioned holder (the badge hangs off it)
 *   label  500 11/14, margin-top 4, nowrap
 *   dot    4 × 4, radius 2, margin-top 2 — green when the tab is active
 *
 * `flex: 1 1 0` and `min-width: 0` belong on the **pressable**, and that is
 * the fix for the labels running together on the device: the wrapper `View`
 * inside the pressable carried `flex: 1` while the pressable did not, so each
 * one sized to its label's intrinsic width and the five of them ran into each
 * other — "HomeSheetsInboxStockMore". A flex child of a row that is not
 * itself a flex child gets its content width, not a share of the row.
 */

/** Bar height, before the bottom inset. */
export const TAB_BAR_HEIGHT = 56;

/** Icon-to-label gap, and dot-to-label gap, as drawn in the frame. */
export const TAB_BAR_LABEL_GAP = 4;
export const TAB_BAR_DOT_GAP = 2;

/** Icon box, and the active dot. */
export const TAB_BAR_ICON = 22;
export const TAB_BAR_DOT = 4;

/** The design's own five-item ordering, as a sanity check on the renderer. */
export const TAB_BAR_ITEMS = ['HomeTab', 'SheetsTab', 'InboxTab', 'StockTab', 'MoreTab'];

/** Total bar height for a measured bottom inset. */
export const tabBarHeight = (bottomInset: number): number =>
  TAB_BAR_HEIGHT + bottomInset;

export const tabStyles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    // The bar is exactly the item height plus the bottom inset, so items
    // stretch to fill it and centre their own column.
    alignItems: 'stretch',
    borderTopWidth: 1,
  },
  /** The measured item: an equal share of the row, free to shrink below its
   *  label's intrinsic width, holding a centred icon / label / dot column. */
  item: {
    flex: 1,
    flexBasis: '0%',
    flexShrink: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /** The badge hangs off the icon, so the icon needs an anchor of its own. */
  iconHolder: {position: 'relative'},
  label: {marginTop: TAB_BAR_LABEL_GAP, flexShrink: 1},
  dot: {
    width: TAB_BAR_DOT,
    height: TAB_BAR_DOT,
    borderRadius: TAB_BAR_DOT / 2,
    marginTop: TAB_BAR_DOT_GAP,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
