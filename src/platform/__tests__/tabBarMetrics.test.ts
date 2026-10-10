import fs from 'fs';
import path from 'path';

import {TAB_ORDER} from '../../navigation/types';
import {
  TAB_BAR_ICON,
  TAB_BAR_ITEMS,
  TAB_BAR_LABEL_GAP,
  TAB_BAR_HEIGHT,
  tabBarHeight,
  tabStyles,
} from '../tabMetrics';

/**
 * THE TAB BAR DIVIDES THE ROW, AND THE LABELS DO NOT TOUCH.
 *
 * On the device the five labels overlapped into one word — "HomeSheetsInbox
 * StockMore". The bar is a row and the item is a flex child of it, so the item
 * must be a flex child: `flex: 1 1 0` with `min-width: 0`. It was not. The
 * `flex: 1` sat on a `View` *inside* the `Pressable`, and a flex child of a row
 * that is not itself a flex child gets its content width — so each tab sized
 * to the intrinsic width of its own label, the five together overflowed the bar,
 * and the text ran into its neighbour. Five labels at 11 pt plus five 22 px
 * icons is about as much as a 412 px row holds, which is exactly why the design
 * gives the item `min-width: 0` and `flex-basis: 0` and lets the label
 * truncate.
 *
 * The geometry lives in `tabMetrics.ts` because `tabbar.tsx` renders icons
 * through `lucide-react-native`, which jest cannot parse — so the styles the
 * renderer applies have to be assertable from a module it *can* import.
 */

describe('tab bar metrics, as drawn in the design frame', () => {
  it('is 56 high plus the bottom inset', () => {
    expect(TAB_BAR_HEIGHT).toBe(56);
    expect(tabBarHeight(0)).toBe(56);
    // A 34 px home indicator makes it 90.
    expect(tabBarHeight(34)).toBe(90);
  });

  it('hangs the label 4 px under the icon', () => {
    expect(TAB_BAR_LABEL_GAP).toBe(4);
    expect(tabStyles.label.marginTop).toBe(TAB_BAR_LABEL_GAP);
  });

  it('uses a 22 px icon and draws no active dot', () => {
    expect(TAB_BAR_ICON).toBe(22);
    // Selection is the icon's and the label's colour and nothing else. The dot
    // was a third signal for one fact, and its metrics are gone with it.
    expect(tabStyles).not.toHaveProperty('dot');
  });

  it('gives the Gallery specimen the same orange, and the same absence of a dot', () => {
    // A specimen that disagreed with the shell's bar would keep the old design
    // alive on paper — the Gallery is where the design gets reviewed.
    const primitives = fs.readFileSync(
      path.join(__dirname, '..', '..', 'ui', 'primitives.tsx'),
      'utf8',
    );
    const specimen = primitives.slice(
      primitives.indexOf('export const TabBar'),
      primitives.indexOf('/* ------', primitives.indexOf('export const TabBar')),
    );
    expect(specimen).toMatch(/color=\{on \? color\.statusIcon\.amber : color\.n700\}/);
    expect(specimen).toMatch(/color=\{on \? 'warn' : 'secondary'\}/);
    expect(specimen).not.toContain('tabBarStyles.dot');
    expect(specimen).not.toContain('statusText.green');
  });

  it('names the five tabs the shell actually has', () => {
    expect(TAB_BAR_ITEMS).toEqual(TAB_ORDER);
  });
});

describe('the tab item takes an equal share of the row', () => {
  const item = tabStyles.item as Record<string, unknown>;

  it('is a flex child of the bar, with a zero basis', () => {
    // The defect: none of these were on the pressable before.
    expect(item.flex).toBe(1);
    expect(item.flexBasis).toBe('0%');
    expect(item.flexShrink).toBe(1);
  });

  it('may shrink below its label width, or the labels touch', () => {
    // min-width: 0 is what lets a long label truncate instead of pushing its
    // neighbours out of the bar.
    expect(item.minWidth).toBe(0);
  });

  it('centres its icon and label column', () => {
    expect(item.flexDirection).toBeUndefined(); // the default is column
    expect(item.alignItems).toBe('center');
    expect(item.justifyContent).toBe('center');
  });

  it('gives the label a single line that is allowed to shrink', () => {
    const label = tabStyles.label as Record<string, unknown>;
    expect(label.flexShrink).toBe(1);
    expect(label.marginTop).toBe(4);
  });

  it('anchors the badge to the icon, not to the item', () => {
    expect(tabStyles.iconHolder.position).toBe('relative');
    expect(tabStyles.badge.position).toBe('absolute');
  });
});

describe('the bar itself', () => {
  const bar = tabStyles.bar as Record<string, unknown>;

  it('is a row whose items stretch to its full height', () => {
    // `flex-start` with a padding hack left the items hugging the top; the
    // bar's height is the item height plus the inset, so items stretch and
    // centre their own column.
    expect(tabStyles.bar.flexDirection).toBe('row');
    expect(tabStyles.bar.alignItems).toBe('stretch');
    expect(bar.paddingTop).toBeUndefined();
  });

  it('carries a hairline top border and no top padding of its own', () => {
    expect(tabStyles.bar.borderTopWidth).toBe(1);
    expect(Object.keys(bar)).not.toContain('padding');
  });
});

describe('the renderer applies the item style to the pressable', () => {
  // `tabbar.tsx` cannot be imported (lucide), so this reads the source. The
  // mistake it guards against is moving the flex back onto a wrapper `View`.
  const fs = require('fs') as typeof import('fs');
  const path = require('path') as typeof import('path');
  const src = fs.readFileSync(
    path.join(__dirname, '..', 'tabbar.tsx'),
    'utf8',
  );

  it('styles the Pressable with tabStyles.item, not a wrapper view', () => {
    expect(src).toMatch(
      /<Pressable[\s\S]*?style=\{press => \[tabStyles\.item, pressedStyle\('row'\)\(press\)\]\}/,
    );
    expect(src).not.toMatch(/<View style=\{tabStyles\.item\}>/);
  });

  it('keeps the label on one line and draws no dot under it', () => {
    expect(src).toMatch(/numberOfLines=\{1\}[\s\S]*?style=\{tabStyles\.label\}/);
    expect(src).not.toContain('tabStyles.dot');
    // ...and the active colour is the palette's orange, not its green: the icon
    // takes `status.amber.icon` (orange for graphics) and the label the `warn`
    // tone (orange for text). Green also means "healthy" everywhere else.
    expect(src).toMatch(/const tint = on \? statusTokens\.amber\.icon : mono\.textSecondary;/);
    expect(src).toMatch(/color=\{on \? 'warn' : 'secondary'\}/);
    expect(src).not.toMatch(/statusTokens\.green/);
  });

  it('sizes the bar from the shared metric', () => {
    expect(src).toContain('height: tabBarHeight(edges.bottomInset)');
    expect(src).not.toMatch(/height:\s*56\s*\+/);
  });

  it('anchors the badge to the icon holder', () => {
    expect(src).toMatch(/<View style=\{tabStyles\.iconHolder\}>/);
  });
});
