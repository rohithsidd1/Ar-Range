import React from 'react';
import {Pressable, StyleSheet, View, type ViewStyle} from 'react-native';
import type {BottomTabNavigationOptions} from '@react-navigation/bottom-tabs';

import {useTheme} from '../theme';
import {badge as badgeTokens, mono, status as statusTokens} from '../theme/tokens';
import {Icon, type IconName} from '../ui/Icon';
import {T} from '../ui/T';
import {useEdges} from './edges';
import {select, tapLight} from './haptics';
import {TAB_BAR_ICON, tabBarHeight, tabStyles} from './tabMetrics';
import {pressedStyle, rippleFor} from './press';

/**
 * TAB BAR — the renderer for `@react-navigation/bottom-tabs`.
 *
 * Built here rather than styled through `tabBarStyle` because the design's bar
 * has a per-item active treatment (green icon, green label, 4 px dot) that
 * the navigator's option API cannot express. The geometry is in
 * `tabMetrics.ts`, measured off the design's Home phone frame.
 *
 * Hiding is honoured here too: `BottomTabView` does not apply `tabBarStyle`
 * to a custom `tabBar`, so a `display: 'none'` from `hiddenFor` would change
 * nothing on its own. The renderer reads the focused tab's own style and
 * returns null, which is what takes the bar off a flow screen.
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
        /** Set by `hiddenFor` on the focused tab; `display: 'none'` hides us. */
        tabBarStyle?: BottomTabNavigationOptions['tabBarStyle'];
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

  // The flow-screen half of `hiddenFor`: a custom `tabBar` is rendered
  // directly by `BottomTabView` with no style applied, so the renderer hides
  // itself when the focused tab's own options say so.
  const focused = state.routes[state.index];
  // The style we set is always a plain object, but the option type admits
  // animated values, so the read goes through a cast.
  const focusedStyle = focused
    ? (StyleSheet.flatten(
        descriptors[focused.key]?.options.tabBarStyle,
      ) as ViewStyle | undefined)
    : undefined;
  if (focusedStyle?.display === 'none') {
    return null;
  }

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
        const tint = on ? statusTokens.green.text : mono.textSecondary;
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
              color={on ? 'ok' : 'secondary'}
              align="center"
              numberOfLines={1}
              style={tabStyles.label}>
              {label}
            </T>
            <View
              style={[
                tabStyles.dot,
                {
                  backgroundColor: on ? statusTokens.green.text : 'transparent',
                },
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
};
