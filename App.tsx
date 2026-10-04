import React, {useEffect, useMemo} from 'react';
import {View} from 'react-native';
import {
  createNavigationContainerRef,
  NavigationContainer,
  useNavigation,
} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import type {NativeStackNavigationOptions} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {GestureHandlerRootView} from 'react-native-gesture-handler';

import {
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
  hiddenFor,
  stackScreenOptions,
  ScreenBars,
  TabBar,
  tabScreenOptions,
  useRootBack,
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
import {PickerProblemScreen} from './src/screens/picker/PickerProblemScreen';
import {PickerSettingsScreen} from './src/screens/picker/PickerSettingsScreen';
import {PickerMessagesScreen} from './src/screens/picker/PickerMessagesScreen';
import {InboxScreen} from './src/screens/inbox/InboxScreen';
import {NotificationsScreen} from './src/screens/NotificationsScreen';
import {RackQrScreen} from './src/screens/RackQrScreen';
import {LabelsPdfScreen} from './src/screens/LabelsPdfScreen';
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
import {GalleryScreen} from './src/screens/dev/gallery/GalleryScreen';

installGlobalHandler();

/**
 * The container ref. Android's back key has to read the navigation state to
 * know whether a press can pop, and the handler sits above both shells — so it
 * reads the one thing both shells share, the root state. See
 * `platform/back.ts`.
 */
const rootNav = createNavigationContainerRef();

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
const PickerProblemB = withBoundary(PickerProblemScreen, 'PickerProblem');
const PickerSettingsB = withBoundary(PickerSettingsScreen, 'Settings');
const PickerMessagesB = withBoundary(PickerMessagesScreen, 'Notifications');
const InboxB = withBoundary(InboxScreen, 'Inbox');
const NotificationsB = withBoundary(NotificationsScreen, 'Notifications');
const RackQrB = withBoundary(RackQrScreen, 'RackQr');
const RackLabelsB = withBoundary(LabelsPdfScreen, 'RackLabels');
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
 * The navigator shell, derived as a PRIMITIVE from the store.
 *
 * `me` gets a fresh object identity on every 20 s poll (`loadGodown` maps new
 * row objects), so branching on the object — or keying a navigator on it —
 * remounts the whole tree and resets navigation state (back lands on Home).
 * This selector reduces the store to 'login' | 'picker' | 'staff', memoised
 * on `me?.id` plus the picker flag, so a refresh with the same user returns
 * the same string and the navigator element identity never changes.
 */
export type ShellMode = 'login' | 'picker' | 'staff';
export const shellModeFor = (
  meId: string | null | undefined,
  pickerOnly: boolean,
): ShellMode => (!meId ? 'login' : pickerOnly ? 'picker' : 'staff');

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
  // Memoised on the palette only: a store refresh must not hand the
  // navigator a fresh options object (let alone a fresh tree) to diff.
  const stack = useMemo(() => stackScreenOptions(color), [color]);
  // The picker never sees a tab bar, so its options must not carry one.
  const pickerStack = useMemo(() => ({...stack, tabBarStyle: undefined}), [stack]);
  // Primitive mode, memoised on the user id + role flag — NOT on the `me`
  // object, which gets a fresh identity on every 20 s poll. One stable
  // navigator per mode; never keyed on an object.
  const pickerOnly = app.me ? isPickerOnly(app.me) : false;
  const mode = useMemo(
    () => shellModeFor(app.me?.id, pickerOnly),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [app.me?.id, pickerOnly],
  );

  if (mode === 'login') {
    return (
      <AuthStack.Navigator screenOptions={stack} initialRouteName="Login">
        <AuthStack.Screen name="Login" component={LoginScreen} />
      </AuthStack.Navigator>
    );
  }

  if (mode === 'picker') {
    return (
      <PickerStack.Navigator screenOptions={pickerStack} initialRouteName="PickerHome">
        <PickerStack.Screen name="PickerHome" component={PickerHomeB} />
        <PickerStack.Screen name="PickerLine" component={PickerLineB} />
        <PickerStack.Screen name="PickerProblem" component={PickerProblemB} />
        <PickerStack.Screen name="Notifications" component={PickerMessagesB} />
        <PickerStack.Screen name="Settings" component={PickerSettingsB} />
      </PickerStack.Navigator>
    );
  }

  return <StaffTabs />;
}

/**
 * Flow screens hide the tab bar: a flow has one primary CTA, so the bar is
 * only noise. Hiding is decided per tab from the *focused nested route*
 * (`hiddenFor`), because a `tabBarStyle` cast on a native-stack screen never
 * reaches the tab navigator — that was the Step 3 caveat, and the 11 casts
 * are gone. The custom renderer returns null for `display: 'none'`, which is
 * the half `BottomTabView` does not do for a custom `tabBar` on its own.
 */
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
        name="HomeTab"
        component={HomeStackNav}
        options={({route}) => ({title: 'Home', tabBarStyle: hiddenFor(route)})}
      />
      <Tab.Screen
        name="SheetsTab"
        component={SheetsStackNav}
        options={({route}) => ({title: 'Sheets', tabBarStyle: hiddenFor(route)})}
      />
      <Tab.Screen
        name="InboxTab"
        component={InboxStackNav}
        options={({route}) => ({
          title: 'Inbox',
          tabBarBadge: badge || undefined,
          tabBarStyle: hiddenFor(route),
        })}
      />
      <Tab.Screen
        name="StockTab"
        component={StockStackNav}
        options={({route}) => ({title: 'Stock', tabBarStyle: hiddenFor(route)})}
      />
      <Tab.Screen
        name="MoreTab"
        component={MoreStackNav}
        options={({route}) => ({title: 'More', tabBarStyle: hiddenFor(route)})}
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
      />
      <HomeStack.Screen
        name="StockOut"
        component={StockOutB}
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
      />
      <SheetsStack.Screen
        name="StockOut"
        component={StockOutB}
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
      />
      <StockStack.Screen
        name="EditRack"
        component={EditRackB}
      />
      <StockStack.Screen
        name="CreateSku"
        component={CreateSkuB}
      />
      <StockStack.Screen
        name="RackQr"
        component={RackQrB}
      />
      <StockStack.Screen
        name="RackLabels"
        component={RackLabelsB}
      />
      <StockStack.Screen name="FindScan" component={FindScanB} />
      <StockStack.Screen
        name="StockIn"
        component={StockInB}
      />
      <StockStack.Screen
        name="StockOut"
        component={StockOutB}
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
      />
      <MoreStack.Screen name="Settings" component={SettingsB} />
      <MoreStack.Screen
        name="RackLabels"
        component={RackLabelsB}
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
  const {ready: storeReady, minVersion, configNotice, refreshCloud, me} =
    useAppData();
  const {ready: themeReady} = useTheme();
  /*
    Android back. One handler for whichever shell is mounted: the staff tabs
    answer the press with "go to Home" once there is nowhere left to pop, the
    picker's single stack answers it with exit. Everything else returns false
    and belongs to the native stack. A bottom sheet claims the press first —
    it is above the navigator and not part of its history — see
    platform/back.ts.
  */
  useRootBack(rootNav, {shell: isPickerOnly(me) ? 'stack' : 'tabs'});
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
  // status bar. On iOS that is the per-screen `statusBarStyle` in
  // RootNavigator's options; on Android the window flag is app-wide, so
  // `ScreenBars` applies whichever surface the focused screen declared —
  // see platform/systemBars.tsx. `scheme` is only the fallback for the moment
  // before the first screen mounts.
  return (
    <>
      <ScreenBars scheme={scheme} />
      <NavigationContainer
        ref={rootNav}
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
