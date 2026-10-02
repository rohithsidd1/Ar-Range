import {hiddenFor} from '../../platform/navigation';
import {FLOW_ROUTES} from '../types';

/**
 * TAB-BAR HIDING — decided per tab from the focused nested route.
 *
 * A flow screen has one primary CTA, so the bar is noise there and only
 * there. The old approach cast `tabBarStyle` onto native-stack screens, where
 * no tab navigator ever reads it — the Step 3 caveat, and the bar stayed up
 * over every flow. `hiddenFor` runs in the `Tab.Screen` options function
 * instead, against the route the nested stack is actually showing, and the
 * custom renderer returns null for `display: 'none'`.
 */

type FakeRoute = {
  key: string;
  name: string;
  state?: {
    routes: Array<{name: string; key?: string}>;
    index: number;
  };
};

const tabRoute = (tab: string, focused: string): FakeRoute => ({
  key: `${tab}-key`,
  name: tab,
  state: {
    routes: [{name: tab}, {name: focused}],
    index: 1,
  },
});

const rootRoute = (tab: string): FakeRoute => ({
  key: `${tab}-key`,
  name: tab,
  state: {routes: [{name: tab}], index: 0},
});

describe('hiddenFor', () => {
  it('hides the bar over every flow route', () => {
    for (const screen of FLOW_ROUTES) {
      expect(hiddenFor(tabRoute('Stock', screen))).toEqual({display: 'none'});
    }
  });

  it('hides StockIn no matter which tab hosts it', () => {
    // StockIn renders in Home, Sheets and Stock stacks alike.
    for (const tab of ['Home', 'Sheets', 'Stock']) {
      expect(hiddenFor(tabRoute(tab, 'StockIn'))).toEqual({display: 'none'});
    }
  });

  it('keeps the bar on tab roots', () => {
    for (const tab of ['Home', 'Sheets', 'Inbox', 'Stock', 'More']) {
      expect(hiddenFor(rootRoute(tab))).toBeUndefined();
    }
  });

  it('keeps the bar on non-flow screens', () => {
    expect(hiddenFor(tabRoute('Home', 'SheetDetail'))).toBeUndefined();
    expect(hiddenFor(tabRoute('Home', 'Sku'))).toBeUndefined();
    expect(hiddenFor(tabRoute('Stock', 'RackDetail'))).toBeUndefined();
    expect(hiddenFor(tabRoute('More', 'Users'))).toBeUndefined();
    expect(hiddenFor(tabRoute('More', 'Gallery'))).toBeUndefined();
  });

  it('keeps the bar when the nested state is missing or unknown', () => {
    expect(hiddenFor({key: 'Home-key', name: 'Home'})).toBeUndefined();
    expect(hiddenFor(tabRoute('Home', 'NoSuchScreen'))).toBeUndefined();
  });

  it('returns a plain object the tab options can spread', () => {
    // `display: 'none'` is the only key; anything else would leak into the
    // focused tab's style and reshape the bar when it comes back.
    expect(Object.keys(hiddenFor(tabRoute('Stock', 'CreateRack'))!)).toEqual([
      'display',
    ]);
  });
});
