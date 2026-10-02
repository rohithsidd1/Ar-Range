import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';

import {useTheme} from '../theme';
import {badge as badgeTokens, mono, space, status as statusTokens} from '../theme/tokens';
import {Icon, type IconName} from '../ui/Icon';
import {T} from '../ui/T';
import {useEdges} from './edges';
import {select, tapLight} from './haptics';
import {pressedStyle, rippleFor} from './press';

/**
 * TAB BAR — the renderer for `@react-navigation/bottom-tabs`.
 *
 * Built here rather than styled through `tabBarStyle` because the design's
 * bar has a per-item active treatment (green icon, green label and a 4 px
 * dot) that the navigator's option API cannot express.
 *
 * Anatomy from `08-responsive.html` and the Media group of the Components
 * board: 56 high plus the bottom inset, icon 22, label 11/14, active green
 * with a 4 px dot 2 below the label, and an 18 px red badge.
 */

export type TabBarProps = {
  state: {index: number; routes: Array<{key: string; name: string}>};
  descriptors: Record<string, {options: {tabBarLabel?: string; tabBarBadge?: number; title?: string}}>;
  navigation: {
    navigate: (name: string) => void;
    /** Returns the emitted event, whose `defaultPrevented` gates the switch. */
    emit: (
      event: 'tabPress',
      payload: {target: string; canPreventDefault: boolean},
    ) => {defaultPrevented: boolean};
  };
  /** icon name per route name. Routes without one fall back to `inbox`. */
  icons?: Record<string, IconName>;
};

const badgeAlert = badgeTokens.alert;

const ICON_FOR: Record<string, IconName> = {
  Home: 'home',
  Sheets: 'clipboard-list',
  Inbox: 'inbox',
  Stock: 'boxes',
  More: 'more-horizontal',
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
          height: 56 + edges.bottomInset,
          paddingBottom: edges.bottomInset,
          backgroundColor: color.paper,
          borderTopColor: color.divider,
        },
      ]}>
      {state.routes.map((route, index) => {
        const {options} = descriptors[route.key];
        const label =
          options.tabBarLabel ?? options.title ?? route.name;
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
              const event = navigation.emit('tabPress', {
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
            style={pressedStyle('row')}
            testID={`tab-${route.name}`}>
            <View style={tabStyles.item}>
              <View>
                <Icon
                  name={icons?.[route.name] ?? ICON_FOR[route.name] ?? 'inbox'}
                  size={22}
                  color={tint}
                />
                {badge != null && badge > 0 ? (
                  <View
                    style={[tabStyles.badge, {backgroundColor: badgeAlert}]}>
                    <T v="caption" color="inverse" align="center">
                      {badge > 99 ? '99+' : String(badge)}
                    </T>
                  </View>
                ) : null}
              </View>
              <T v="tab" color={on ? 'ok' : 'secondary'} align="center" numberOfLines={1}>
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
            </View>
          </Pressable>
        );
      })}
    </View>
  );
};

const tabStyles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderTopWidth: 1,
    paddingTop: space.x2,
  },
  item: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2},
  dot: {width: 4, height: 4, borderRadius: 2},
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
