import React, {useEffect, useMemo} from 'react';
import {View} from 'react-native';
import {NavigationContainer, useNavigation} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import type {NativeStackNavigationOptions} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {GestureHandlerRootView} from 'react-native-gesture-handler';

import {
  FLOW_ROUTES,
  type AuthStackParamList,
  type HomeStackParamList,
  type InboxStackParamList,
  type MoreStackParamList,
  type PickerStackParamList,
  type SheetsStackParamList,
  type StockStackParamList,
  type TabParamList,
} from './src/navigation/types';
import {installGlobalHandler} from './src/lib/report';
import {appVersion, isBelowMinVersion} from './src/lib/version';
import {recordTouch} from './src/store/useCloudRefresh';
import {
  navigateToPushTarget,
  routeForPush,
  type PushNavigation,
} from './src/push/routing';
import {ScanSourceProvider, useScanSource} from './src/scan/ScanSourceProvider';
import {AppStoreProvider, useAppData} from './src/store/AppStore';
import {isPickerOnly} from './src/store/selectors';
import {ErrorBoundary, withBoundary} from './src/ui/ErrorBoundary';
import {
  ThemeProvider,
  useTheme,
  useThemedStyles,
  type Colors,
} from './src/theme';
import {
  hideTabBar,
  stackScreenOptions,
  SystemBars,
  TabBar,
  tabScreenOptions,
} from './src/platform';
import {GlobalOverlays} from './src/ui/overlays';
import {SplashGate} from './src/ui/Splash';
import {UpdateRequired, UpdateRequiredBar} from './src/ui/UpdateRequired';
import {LoginScreen} from './src/screens/LoginScreen';
import {HomeScreen} from './src/screens/HomeScreen';
import {StockInScreen} from './src/screens/stock/StockInScreen';
import {StockOutScreen} from './src/screens/stock/StockOutScreen';
import {SheetsScreen} from './src/screens/SheetsScreen';
import {SheetDetailScreen} from './src/screens/sheet/SheetDetailScreen';
import {PickerHomeScreen} from './src/screens/PickerHomeScreen';
import {PickerLineScreen} from './src/screens/picker/PickerLineScreen';
import {InboxScreen} from './src/screens/inbox/InboxScreen';
import {NotificationsScreen} from './src/screens/NotificationsScreen';
import {RackQrScreen} from './src/screens/RackQrScreen';
import {RackLabelsScreen} from './src/screens/RackLabelsScreen';
import {RackDetailScreen} from './src/screens/RackDetailScreen';
import {FindScanScreen} from './src/screens/FindScanScreen';
import {SkuDetailScreen} from './src/screens/SkuDetailScreen';
import {MovementDetailScreen} from './src/screens/MovementDetailScreen';
import {SettingsScreen} from './src/screens/SettingsScreen';
import {UsersScreen} from './src/screens/UsersScreen';
import {UserDetailScreen} from './src/screens/UserDetailScreen';
import {CreateRackScreen} from './src/screens/CreateRackScreen';
import {CreateUserScreen} from './src/screens/CreateUserScreen';
import {CreateSkuScreen} from './src/screens/CreateSkuScreen';
import {EditRackScreen} from './src/screens/EditRackScreen';
import {MoreScreen} from './src/screens/MoreScreen';
import {StockScreen} from './src/screens/StockScreen';
import {GalleryScreen} from './src/screens/dev/GalleryScreen';

installGlobalHandler();

const Tab = createBottomTabNavigator<TabParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const HomeStack = createNativeStackNavigator<HomeStackParamList>();
const SheetsStack = createNativeStackNavigator<SheetsStackParamList>();
const InboxStack = createNativeStackNavigator<InboxStackParamList>();
const StockStack = createNativeStackNavigator<StockStackParamList>();
const MoreStack = createNativeStackNavigator<MoreStackParamList>();
const PickerStack = createNativeStackNavigator<PickerStackParamList>();

/**
 * The options every nested stack runs with: our header, never the
 * navigator's. Memoised so a re-render does not hand the navigator a fresh
 * options object to diff.
 */
const useStackOptions = (): NativeStackNavigationOptions => {
  const {color} = useTheme();
  return useMemo(() => stackScreenOptions(color), [color]);
};

const HomeB = withBoundary(HomeScreen, 'Home');
const StockInB = withBoundary(StockInScreen, 'StockIn');
const StockOutB = withBoundary(StockOutScreen, 'StockOut');
const SheetsB = withBoundary(SheetsScreen, 'Sheets');
const SheetDetailB = withBoundary(SheetDetailScreen, 'SheetDetail');
const PickerHomeB = withBoundary(PickerHomeScreen, 'PickerHome');
const PickerLineB = withBoundary(PickerLineScreen, 'PickerLine');
const InboxB = withBoundary(InboxScreen, 'Inbox');
const NotificationsB = withBoundary(NotificationsScreen, 'Notifications');
const RackQrB = withBoundary(RackQrScreen, 'RackQr');
const RackLabelsB = withBoundary(RackLabelsScreen, 'RackLabels');
const RackDetailB = withBoundary(RackDetailScreen, 'RackDetail');
const FindScanB = withBoundary(FindScanScreen, 'FindScan');
const SkuB = withBoundary(SkuDetailScreen, 'Sku');
const MoveDetailB = withBoundary(MovementDetailScreen, 'MoveDetail');
const SettingsB = withBoundary(SettingsScreen, 'Settings');
const UsersB = withBoundary(UsersScreen, 'Users');
const UserDetailB = withBoundary(UserDetailScreen, 'UserDetail');
const CreateRackB = withBoundary(CreateRackScreen, 'CreateRack');
const CreateUserB = withBoundary(CreateUserScreen, 'CreateUser');
const CreateSkuB = withBoundary(CreateSkuScreen, 'CreateSku');
const EditRackB = withBoundary(EditRackScreen, 'EditRack');
const GalleryB = withBoundary(GalleryScreen, 'Gallery');
const MoreB = withBoundary(MoreScreen, 'More');
const StockB = withBoundary(StockScreen, 'Stock');

/**
 * ROOT NAVIGATOR — three shells, chosen by who is signed in.
 *
 *   signed out  a single Login screen
 *   picker      one stack, no tabs
 *   staff       five tabs, each with its own native stack
 *
 * The staff shell is the design's shape: five equal tabs, each stack keeping
 * its own history so moving Home → Sheets → SheetDetail leaves Home's stack
 * untouched. Flow screens hide the tab bar (`FLOW_ROUTES`), because a flow has
 * one primary CTA and the bar is only noise.
 *
 * EVERY navigator in here is headerless, and it has to be said at every
 * level. `headerShown` is not inherited by a nested navigator from the
 * navigator above it: the five tab stacks were declared with no
 * `screenOptions` at all, while only the two top-level shells passed any, so
 * each tab stack fell back to the library default and drew React
 * Navigation's own header — the route name centred at 17 pt — above the
 * `AppHeader` the app draws itself. That is the `Home` above the real header
 * on the device, plus the gap under it. `useStackOptions` gives every nested
 * stack the same options, and `headerless.test.ts` fails if a `.Navigator`
 * ever loses them.
 */
function RootNavigator() {
  const app = useAppData();
  const {color} = useTheme();
  const stack = stackScreenOptions(color);
  // The picker never sees a tab bar, so its options must not carry one.
  const pickerStack = {...stack, tabBarStyle: undefined};

  if (!app.me) {
    return (
      <AuthStack.Navigator screenOptions={stack} initialRouteName="Login">
        <AuthStack.Screen name="Login" component={LoginScreen} />
      </AuthStack.Navigator>
    );
  }

  if (isPickerOnly(app.me)) {
    return (
      <PickerStack.Navigator screenOptions={pickerStack} initialRouteName="PickerHome">
        <PickerStack.Screen name="PickerHome" component={PickerHomeB} />
        <PickerStack.Screen name="PickerLine" component={PickerLineB} />
        <PickerStack.Screen name="Notifications" component={NotificationsB} />
        <PickerStack.Screen name="Settings" component={SettingsB} />
      </PickerStack.Navigator>
    );
  }

  return <StaffTabs />;
}

/**
 * Flow screens hide the tab bar: a flow has one primary CTA, so the bar is
 * only noise (design: "flowScreenOptions variant that hides the tab bar").
 *
 * `tabBarStyle` is not in `NativeStackNavigationOptions`' type, but
 * bottom-tabs reads it from the focused route's options at runtime, so the
 * cast is load-bearing rather than a way to dodge the compiler. Type it once
 * here so the 11 call sites stay clean.
 */
type FlowOptions = ReturnType<typeof stackScreenOptions> & {
  tabBarStyle?: {display: 'none'};
};

const flowOptions = (name: string): FlowOptions | undefined =>
  (FLOW_ROUTES as readonly string[]).includes(name)
    ? (hideTabBar as FlowOptions)
    : undefined;

function StaffTabs() {
  const app = useAppData();
  const {color} = useTheme();
  const tabs = useMemo(() => tabScreenOptions(color), [color]);
  // Tab badge: open issues + pending requests + picked-but-not-received OUT
  // sheets. Each term is already selected in the store.
  const badge =
    app.openIssues().length +
    app.pendingRequests().length +
    app.sheets.filter(s => s.type === 'out' && s.status === 'picked').length;

  return (
    // `tabScreenOptions` already carries `headerShown: false`; the bar itself
    // is rendered by `platform/tabbar`, which is why it is a `tabBar` prop.
    <Tab.Navigator
      tabBar={props => <TabBar {...props} />}
      screenOptions={tabs}>
      <Tab.Screen
        name="Home"
        component={HomeStackNav}
        options={{title: 'Home'}}
      />
      <Tab.Screen
        name="Sheets"
        component={SheetsStackNav}
        options={{title: 'Sheets'}}
      />
      <Tab.Screen
        name="Inbox"
        component={InboxStackNav}
        options={{title: 'Inbox', tabBarBadge: badge || undefined}}
      />
      <Tab.Screen
        name="Stock"
        component={StockStackNav}
        options={{title: 'Stock'}}
      />
      <Tab.Screen
        name="More"
        component={MoreStackNav}
        options={{title: 'More'}}
      />
    </Tab.Navigator>
  );
}

const HomeStackNav = () => {
  const stack = useStackOptions();
  return (
    <HomeStack.Navigator screenOptions={stack}>
      <HomeStack.Screen name="Home" component={HomeB} />
      <HomeStack.Screen name="SheetDetail" component={SheetDetailB} />
      <HomeStack.Screen name="Notifications" component={NotificationsB} />
      <HomeStack.Screen
        name="StockIn"
        component={StockInB}
        options={flowOptions('StockIn')}
      />
      <HomeStack.Screen
        name="StockOut"
        component={StockOutB}
        options={flowOptions('StockOut')}
      />
      <HomeStack.Screen name="Sku" component={SkuB} />
      <HomeStack.Screen name="RackDetail" component={RackDetailB} />
      <HomeStack.Screen name="MoveDetail" component={MoveDetailB} />
      </HomeStack.Navigator>
  );
};

const SheetsStackNav = () => {
  const stack = useStackOptions();
  return (
    <SheetsStack.Navigator screenOptions={stack}>
      <SheetsStack.Screen name="Sheets" component={SheetsB} />
      <SheetsStack.Screen name="SheetDetail" component={SheetDetailB} />
      <SheetsStack.Screen
        name="StockIn"
        component={StockInB}
        options={flowOptions('StockIn')}
      />
      <SheetsStack.Screen
        name="StockOut"
        component={StockOutB}
        options={flowOptions('StockOut')}
      />
      <SheetsStack.Screen name="Notifications" component={NotificationsB} />
      </SheetsStack.Navigator>
  );
};

const InboxStackNav = () => {
  const stack = useStackOptions();
  return (
    <InboxStack.Navigator screenOptions={stack}>
      <InboxStack.Screen name="Inbox" component={InboxB} />
      <InboxStack.Screen name="SheetDetail" component={SheetDetailB} />
      <InboxStack.Screen name="Sku" component={SkuB} />
      <InboxStack.Screen name="RackDetail" component={RackDetailB} />
      </InboxStack.Navigator>
  );
};

const StockStackNav = () => {
  const stack = useStackOptions();
  return (
    <StockStack.Navigator screenOptions={stack}>
      <StockStack.Screen name="Stock" component={StockB} />
      <StockStack.Screen name="RackDetail" component={RackDetailB} />
      <StockStack.Screen name="Sku" component={SkuB} />
      <StockStack.Screen name="MoveDetail" component={MoveDetailB} />
      <StockStack.Screen
        name="CreateRack"
        component={CreateRackB}
        options={flowOptions('CreateRack')}
      />
      <StockStack.Screen
        name="EditRack"
        component={EditRackB}
        options={flowOptions('EditRack')}
      />
      <StockStack.Screen
        name="CreateSku"
        component={CreateSkuB}
        options={flowOptions('CreateSku')}
      />
      <StockStack.Screen
        name="RackQr"
        component={RackQrB}
        options={flowOptions('RackQr')}
      />
      <StockStack.Screen
        name="RackLabels"
        component={RackLabelsB}
        options={flowOptions('RackLabels')}
      />
      <StockStack.Screen
        name="FindScan"
        component={FindScanB}
        // The scan plate is dark, so the status-bar glyphs invert.
        options={{
          ...flowOptions('FindScan'),
          contentStyle: {backgroundColor: '#161616'},
          statusBarStyle: 'light',
        }}
      />
      <StockStack.Screen
        name="StockIn"
        component={StockInB}
        options={flowOptions('StockIn')}
      />
      <StockStack.Screen
        name="StockOut"
        component={StockOutB}
        options={flowOptions('StockOut')}
      />
      </StockStack.Navigator>
  );
};

const MoreStackNav = () => {
  const stack = useStackOptions();
  return (
    <MoreStack.Navigator screenOptions={stack}>
      <MoreStack.Screen name="More" component={MoreB} />
      <MoreStack.Screen name="Users" component={UsersB} />
      <MoreStack.Screen name="UserDetail" component={UserDetailB} />
      <MoreStack.Screen
        name="CreateUser"
        component={CreateUserB}
        options={flowOptions('CreateUser')}
      />
      <MoreStack.Screen name="Settings" component={SettingsB} />
      <MoreStack.Screen
        name="RackLabels"
        component={RackLabelsB}
        options={flowOptions('RackLabels')}
      />
      <MoreStack.Screen name="Gallery" component={GalleryB} />
      </MoreStack.Navigator>
  );
};

function PendingRouteGate() {
  const app = useAppData();
  const navigation = useNavigation<PushNavigation>();
  const pending = app.pendingRoute;
  const ready = app.ready;
  useEffect(() => {
    if (!pending || !ready) return;
    const target = routeForPush(app, pending);
    app.setPendingRoute(null);
    if (!target) return;
    navigateToPushTarget(navigation, target);
  }, [pending, ready, app, navigation]);
  return null;
}

function AppContent() {
  const {ready: storeReady, minVersion, configNotice, refreshCloud} = useAppData();
  const {ready: themeReady} = useTheme();
  const scan = useScanSource();
  const styles = useThemedStyles(makeStyles);

  const ready = storeReady && themeReady && scan.ready;
  const blocked = isBelowMinVersion(appVersion(), minVersion);

  if (ready && blocked) {
    const reload = () => void refreshCloud();
    return (
      <View style={styles.root}>
        <UpdateRequired
          from={appVersion()}
          to={minVersion}
          onReload={reload}
          configNotice={configNotice}
        />
        <UpdateRequiredBar onReload={reload} />
      </View>
    );
  }

  return (
    <SplashGate ready={ready} version={appVersion()}>
      <ErrorBoundary screen="app">
        <View
          style={styles.root}
          onStartShouldSetResponderCapture={() => {
            recordTouch();
            return false;
          }}>
          <RootNavigator />
          <PendingRouteGate />
          <GlobalOverlays />
        </View>
      </ErrorBoundary>
    </SplashGate>
  );
}

function ThemedShell() {
  const {color, scheme} = useTheme();
  const dark = scheme === 'dark';
  // No <StatusBar barStyle> here on purpose. RN core's StatusBar and
  // react-native-screens demand opposite values of
  // UIViewControllerBasedStatusBarAppearance, so exactly one may drive the
  // status bar. Screens own it via `statusBarStyle` in RootNavigator's
  // baseOptions; SystemBars covers Android's edge-to-edge background.
  return (
    <>
      <SystemBars scheme={scheme} />
      <NavigationContainer
      theme={{
        dark,
        colors: {
          primary: color.accent,
          background: color.ground,
          card: color.ground,
          text: color.ink,
          border: color.divider,
          notification: color.accent,
        },
      }}>
        <AppContent />
      </NavigationContainer>
    </>
  );
}

export const App = () => {
  return (
    <GestureHandlerRootView style={{flex: 1}}>
      <SafeAreaProvider>
        <ThemeProvider>
          <ScanSourceProvider>
            <AppStoreProvider>
              <ThemedShell />
            </AppStoreProvider>
          </ScanSourceProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
});

export default App;
