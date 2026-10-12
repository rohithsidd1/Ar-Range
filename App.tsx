import React, {useEffect, useMemo} from 'react';
import {View} from 'react-native';
import {
  createNavigationContainerRef,
  NavigationContainer,
  useNavigation,
} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {GestureHandlerRootView} from 'react-native-gesture-handler';

import {
  type AuthStackParamList,
  type PickerStackParamList,
  type StaffRootParamList,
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
import {AppStoreProvider, useAppData, useSession, useWork} from './src/store/AppStore';
import {useStrings} from './src/i18n/useStrings';
import {isPickerOnly} from './src/store/selectors';
import {ErrorBoundary, withBoundary} from './src/ui/ErrorBoundary';
import {
  ThemeProvider,
  useTheme,
  useThemedStyles,
  type Colors,
} from './src/theme';
import {
  stackScreenOptions,
  ScreenBars,
  TabBar,
  tabScreenOptions,
  useRootBack,
  type BackRef,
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
import {BacklogScreen} from './src/screens/BacklogScreen';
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
const RootStack = createNativeStackNavigator<StaffRootParamList>();
const PickerStack = createNativeStackNavigator<PickerStackParamList>();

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
const BacklogB = withBoundary(BacklogScreen, 'Backlog');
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
 *   staff       tabs inside one root stack (`StaffRoot`)
 *
 * EVERY navigator in here is headerless, and it has to be said at every
 * level. `headerShown` is not inherited by a nested navigator from the
 * navigator above it, so each of the four navigators declares its own
 * options and `headerless.test.ts` fails if one ever loses them.
 */
function RootNavigator() {
  const app = useSession();
  const {color} = useTheme();
  // Memoised on the palette only: a store refresh must not hand the
  // navigator a fresh options object (let alone a fresh tree) to diff.
  const stack = useMemo(() => stackScreenOptions(color), [color]);
  // Primitive mode, memoised on the user id + role flag — NOT on the `me`
  // object, which gets a fresh identity on every 20 s poll. One stable
  // navigator per mode; never keyed on an object.
  const pickerOnly = app.me ? isPickerOnly(app.me) : false;
  const mode = useMemo(
    () => shellModeFor(app.me?.id, pickerOnly),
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
      <PickerStack.Navigator screenOptions={stack} initialRouteName="PickerHome">
        <PickerStack.Screen name="PickerHome" component={PickerHomeB} />
        <PickerStack.Screen name="PickerLine" component={PickerLineB} />
        <PickerStack.Screen name="PickerProblem" component={PickerProblemB} />
        <PickerStack.Screen name="Notifications" component={PickerMessagesB} />
        <PickerStack.Screen name="Settings" component={PickerSettingsB} />
      </PickerStack.Navigator>
    );
  }

  return <StaffRoot />;
}

/**
 * STAFF ROOT — tabs inside one root stack (round 4).
 *
 * `Tabs` holds ONLY the five roots. Every other screen is registered once at
 * the root, so a detail opened from any tab pushes above the tabs: back pops
 * to the tab that opened it, tab state is preserved, and no screen exists in
 * two stacks at once. The bar needs no hiding logic — a root screen covers it
 * by structure.
 */
function StaffRoot() {
  const {color} = useTheme();
  const stack = useMemo(() => stackScreenOptions(color), [color]);

  return (
    <RootStack.Navigator screenOptions={stack} initialRouteName="Tabs">
      <RootStack.Screen name="Tabs" component={StaffTabs} />
      <RootStack.Screen name="SheetDetail" component={SheetDetailB} />
      <RootStack.Screen name="Notifications" component={NotificationsB} />
      <RootStack.Screen name="StockIn" component={StockInB} />
      <RootStack.Screen name="StockOut" component={StockOutB} />
      <RootStack.Screen name="Backlog" component={BacklogB} />
      <RootStack.Screen name="Sku" component={SkuB} />
      <RootStack.Screen name="RackDetail" component={RackDetailB} />
      <RootStack.Screen name="MoveDetail" component={MoveDetailB} />
      <RootStack.Screen name="Users" component={UsersB} />
      <RootStack.Screen name="UserDetail" component={UserDetailB} />
      <RootStack.Screen name="CreateUser" component={CreateUserB} />
      <RootStack.Screen name="Settings" component={SettingsB} />
      <RootStack.Screen name="RackLabels" component={RackLabelsB} />
      <RootStack.Screen name="CreateRack" component={CreateRackB} />
      <RootStack.Screen name="EditRack" component={EditRackB} />
      <RootStack.Screen name="CreateSku" component={CreateSkuB} />
      <RootStack.Screen name="RackQr" component={RackQrB} />
      <RootStack.Screen name="FindScan" component={FindScanB} />
      <RootStack.Screen name="Gallery" component={GalleryB} />
    </RootStack.Navigator>
  );
}

function StaffTabs() {
  const app = useWork();
  const t = useStrings();
  const {lang} = useSession();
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
    // No per-tab hiding: details live at the root above us.
    <Tab.Navigator
      // Remount tabs on language change so bottom-nav labels (which live in
      // navigator options / descriptors) re-resolve in the new language.
      // Without the key the navigator caches descriptors and the bar keeps
      // the old words while every screen already switched.
      key={lang}
      initialRouteName="HomeTab"
      tabBar={props => <TabBar {...props} />}
      screenOptions={tabs}>
      <Tab.Screen name="HomeTab" component={HomeB} options={{title: t('homeWord')}} />
      <Tab.Screen name="SheetsTab" component={SheetsB} options={{title: t('navSheets')}} />
      <Tab.Screen
        name="InboxTab"
        component={InboxB}
        options={{title: t('navInbox'), tabBarBadge: badge || undefined}}
      />
      <Tab.Screen name="StockTab" component={StockB} options={{title: t('navStock')}} />
      <Tab.Screen name="MoreTab" component={MoreB} options={{title: t('navMore')}} />
    </Tab.Navigator>
  );
}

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
  const {ready: storeReady, minVersion, configNotice, me} = useSession();
  const {refreshCloud} = useWork();
  const {ready: themeReady} = useTheme();
  /*
    Android back. One handler for whichever shell is mounted: the staff tabs
    answer the press with "go to Home" once there is nowhere left to pop, the
    picker's single stack answers it with exit. Everything else returns false
    and belongs to the native stack. A bottom sheet claims the press first —
    it is above the navigator and not part of its history — see
    platform/back.ts.
  */
  // The container ref's overloaded `navigate` is wider than the two shapes
  // the root back handler ever calls; the cast narrows it once, here.
  useRootBack(rootNav as unknown as BackRef, {shell: isPickerOnly(me) ? 'stack' : 'tabs'});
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
