import React from 'react';
import {Pressable, View} from 'react-native';

import {useTheme} from '../theme';
import {badge as badgeTokens, status as statusTokens} from '../theme/tokens';
import {Icon, type IconName} from '../ui/Icon';
import {T} from '../ui/T';
import {useEdges} from './edges';
import {select, tapLight} from './haptics';
import {TAB_BAR_ICON, tabBarHeight, tabStyles} from './tabMetrics';
import {pressedStyle, rippleFor} from './press';

/**
 * TAB BAR — the renderer for `@react-navigation/bottom-tabs`.
 *
 * Built here rather than styled through `tabBarStyle` because the bar has a
 * per-item active treatment — an ORANGE icon and label — that the navigator's
 * option API cannot express.
 *
 * THE ACTIVE COLOUR, and the dot that is not there any more.
 *
 * Selection used to be green (`status.green`) plus a 4 px dot under the label,
 * which is three signals for one fact and put the bar's only colour next to the
 * green that also means "healthy" everywhere else in the app. It is now the
 * palette's own orange and nothing else: the icon takes `status.amber.icon` —
 * the amber the design reserves for orange GRAPHICS — and the label takes the
 * `warn` tone, which is `statusText.amber`, the orange it reserves for orange
 * TEXT. Two tokens, one meaning, chosen from the two the palette documents for
 * those two jobs rather than picked by eye.
 *
 * `docs/DESIGN.md` says "there is no brand accent" and that colour appears only
 * as a status tint, so this is a deliberate departure and worth naming: it is the
 * first accent in the app. It is legal under the design's own rule — "every
 * coloured element also carries an icon or a word" — because the selected tab is
 * an icon and a word.
 *
 * Round 4 removed the flow-screen hiding: details sit above the tabs at the
 * root, so the bar is covered by structure and never needs to hide itself.
 */

/**
 * The props bottom-tabs hands its tab bar. Typed loosely on purpose: the
 * library's own types are wider than we consume (`tabBarLabel` may be a
 * render function), and narrowing them here would make the renderer
 * unusable. We only read `tabBarBadge`, a string `tabBarLabel`, `title`,
 * `state.index` and the `tabPress` event.
 */
export type TabBarProps = {
  state: {index: number; routes: Array<{key: string; name: string}>};
  descriptors: Record<
    string,
    {
      options: {
        tabBarLabel?: unknown;
        tabBarBadge?: string | number;
        title?: string;
      };
    }
  >;
  navigation: {
    navigate: (name: string) => void;
    /**
     * The real bottom-tabs signature: a single options object, not
     * `(event, payload)`. Returns the emitted event, whose
     * `defaultPrevented` is what gates the switch.
     */
    // `type` is the library's own event union; we only ever pass 'tabPress',
    // and widening it here keeps the renderer's prop type honest without
    // importing the library's generics into a presentational module.
    emit: (options: {
      type: 'tabPress';
      target: string;
      canPreventDefault: true;
      data?: undefined;
    }) => {defaultPrevented: boolean};
  };
  /** icon name per route name. Routes without one fall back to `inbox`. */
  icons?: Record<string, IconName>;
};

const badgeAlert = badgeTokens.alert;

const ICON_FOR: Record<string, IconName> = {
  HomeTab: 'home',
  SheetsTab: 'clipboard-list',
  InboxTab: 'inbox',
  StockTab: 'boxes',
  MoreTab: 'more-horizontal',
};

export const TabBar: React.FC<TabBarProps> = ({
  state,
  descriptors,
  navigation,
  icons,
}) => {
  const {color} = useTheme();
  const edges = useEdges();
  return (
    <View
      style={[
        tabStyles.bar,
        {
          height: tabBarHeight(edges.bottomInset),
          paddingBottom: edges.bottomInset,
          backgroundColor: color.paper,
          borderTopColor: color.divider,
        },
      ]}>
      {state.routes.map((route, index) => {
        const {options} = descriptors[route.key];
        const label =
          typeof options.tabBarLabel === 'string'
            ? options.tabBarLabel
            : (options.title ?? route.name);
        const on = index === state.index;
        // The orange the palette holds for graphics; the label below takes the
        // matching text amber through the `warn` tone. Inactive uses the
        // themed secondary (not a fixed light-mode grey) so dark mode keeps
        // contrast.
        const tint = on ? statusTokens.amber.icon : color.n700;
        const badge = options.tabBarBadge;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{selected: on}}
            accessibilityLabel={label}
            onPress={() => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!on && !event.defaultPrevented) {
                select();
                navigation.navigate(route.name);
              } else {
                tapLight();
              }
            }}
            android_ripple={rippleFor('row', color.divider)}
            style={press => [tabStyles.item, pressedStyle('row')(press)]}
            testID={`tab-${route.name}`}>
            <View style={tabStyles.iconHolder}>
              <Icon
                name={icons?.[route.name] ?? ICON_FOR[route.name] ?? 'inbox'}
                size={TAB_BAR_ICON}
                color={tint}
              />
              {typeof badge === 'number' && badge > 0 ? (
                <View style={[tabStyles.badge, {backgroundColor: badgeAlert}]}>
                  <T v="caption" color="inverse" align="center">
                    {badge > 99 ? '99+' : String(badge)}
                  </T>
                </View>
              ) : null}
            </View>
            <T
              v="tab"
              color={on ? 'warn' : 'secondary'}
              align="center"
              numberOfLines={1}
              style={tabStyles.label}>
              {label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
};
