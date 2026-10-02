import React, {useEffect} from 'react';
import {StatusBar, View} from 'react-native';
import {NavigationContainer, useNavigation} from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackNavigationProp,
} from '@react-navigation/native-stack';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {GestureHandlerRootView} from 'react-native-gesture-handler';

import type {RootStackParamList} from './src/navigation/types';
import {installGlobalHandler} from './src/lib/report';
import {appVersion, isBelowMinVersion} from './src/lib/version';
import {recordTouch} from './src/store/useCloudRefresh';
import {routeForPush} from './src/push/routing';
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
import {applyEdgeToEdge, SystemBars} from './src/platform';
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
import {RacksScreen} from './src/screens/RacksScreen';
import {RackDetailScreen} from './src/screens/RackDetailScreen';
import {FindStockScreen} from './src/screens/FindStockScreen';
import {FindScanScreen} from './src/screens/FindScanScreen';
import {CatalogScreen} from './src/screens/CatalogScreen';
import {SkuDetailScreen} from './src/screens/SkuDetailScreen';
import {HistoryScreen} from './src/screens/HistoryScreen';
import {MovementDetailScreen} from './src/screens/MovementDetailScreen';
import {SettingsScreen} from './src/screens/SettingsScreen';
import {UsersScreen} from './src/screens/UsersScreen';
import {UserDetailScreen} from './src/screens/UserDetailScreen';
import {CreateRackScreen} from './src/screens/CreateRackScreen';
import {CreateUserScreen} from './src/screens/CreateUserScreen';
import {CreateSkuScreen} from './src/screens/CreateSkuScreen';
import {EditGodownScreen} from './src/screens/EditGodownScreen';
import {EditRackScreen} from './src/screens/EditRackScreen';
import {GalleryScreen} from './src/screens/dev/GalleryScreen';

installGlobalHandler();

const Stack = createNativeStackNavigator<RootStackParamList>();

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
const RacksB = withBoundary(RacksScreen, 'Racks');
const RackDetailB = withBoundary(RackDetailScreen, 'RackDetail');
const FindB = withBoundary(FindStockScreen, 'Find');
const FindScanB = withBoundary(FindScanScreen, 'FindScan');
const CatalogB = withBoundary(CatalogScreen, 'Catalog');
const SkuB = withBoundary(SkuDetailScreen, 'Sku');
const HistoryB = withBoundary(HistoryScreen, 'History');
const MoveDetailB = withBoundary(MovementDetailScreen, 'MoveDetail');
const SettingsB = withBoundary(SettingsScreen, 'Settings');
const UsersB = withBoundary(UsersScreen, 'Users');
const UserDetailB = withBoundary(UserDetailScreen, 'UserDetail');
const CreateRackB = withBoundary(CreateRackScreen, 'CreateRack');
const CreateUserB = withBoundary(CreateUserScreen, 'CreateUser');
const CreateSkuB = withBoundary(CreateSkuScreen, 'CreateSku');
const EditGodownB = withBoundary(EditGodownScreen, 'EditGodown');
const EditRackB = withBoundary(EditRackScreen, 'EditRack');
const GalleryB = withBoundary(GalleryScreen, 'Gallery');

function RootNavigator() {
  const {me} = useAppData();
  const {color, scheme} = useTheme();
  const baseOptions = {
    headerShown: false,
    contentStyle: {backgroundColor: color.ground},
    animation: 'none',
    navigationBarColor: color.ground,
    statusBarStyle: scheme === 'dark' ? 'light' : 'dark',
    statusBarColor: color.ground,
    statusBarAnimation: 'none',
  } as const;
  if (!me) {
    return (
      <Stack.Navigator screenOptions={baseOptions} initialRouteName="Login">
        <Stack.Screen name="Login" component={LoginScreen} />
      </Stack.Navigator>
    );
  }
  if (isPickerOnly(me)) {
    return (
      <Stack.Navigator screenOptions={baseOptions} initialRouteName="PickerHome">
        <Stack.Screen name="PickerHome" component={PickerHomeB} />
        <Stack.Screen name="PickerLine" component={PickerLineB} />
        <Stack.Screen name="Notifications" component={NotificationsB} />
        <Stack.Screen name="Settings" component={SettingsB} />
      </Stack.Navigator>
    );
  }
  return (
    <Stack.Navigator screenOptions={baseOptions} initialRouteName="Home">
      <Stack.Screen name="Home" component={HomeB} />
      <Stack.Screen name="StockIn" component={StockInB} />
      <Stack.Screen name="StockOut" component={StockOutB} />
      <Stack.Screen name="Sheets" component={SheetsB} />
      <Stack.Screen name="SheetDetail" component={SheetDetailB} />
      {/* PickerHome is intentionally absent: a staff user never enters the
          picker shell. It is reachable only in the picker-only stack above,
          and via a picker's own device. */}
      <Stack.Screen name="Inbox" component={InboxB} />
      <Stack.Screen name="Notifications" component={NotificationsB} />
      <Stack.Screen name="RackQr" component={RackQrB} />
      <Stack.Screen name="RackLabels" component={RackLabelsB} />
      <Stack.Screen name="Racks" component={RacksB} />
      <Stack.Screen name="RackDetail" component={RackDetailB} />
      <Stack.Screen name="Find" component={FindB} />
      <Stack.Screen
        name="FindScan"
        component={FindScanB}
        options={{
          contentStyle: {backgroundColor: color.scanBg},
          navigationBarColor: color.scanBg,
          statusBarStyle: 'light',
          statusBarColor: color.scanBg,
        }}
      />
      <Stack.Screen name="Catalog" component={CatalogB} />
      <Stack.Screen name="Sku" component={SkuB} />
      <Stack.Screen name="History" component={HistoryB} />
      <Stack.Screen name="MoveDetail" component={MoveDetailB} />
      <Stack.Screen name="Settings" component={SettingsB} />
      <Stack.Screen name="Users" component={UsersB} />
      <Stack.Screen name="UserDetail" component={UserDetailB} />
      <Stack.Screen name="CreateRack" component={CreateRackB} />
      <Stack.Screen name="CreateUser" component={CreateUserB} />
      <Stack.Screen name="CreateSku" component={CreateSkuB} />
      <Stack.Screen name="EditGodown" component={EditGodownB} />
      <Stack.Screen name="EditRack" component={EditRackB} />
      <Stack.Screen name="Gallery" component={GalleryB} />
    </Stack.Navigator>
  );
}

function PendingRouteGate() {
  const app = useAppData();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const pending = app.pendingRoute;
  const ready = app.ready;
  useEffect(() => {
    if (!pending || !ready) return;
    const target = routeForPush(app, pending);
    app.setPendingRoute(null);
    if (!target) return;
    switch (target.screen) {
      case 'PickerHome':
        navigation.navigate('PickerHome');
        break;
      case 'PickerLine':
        navigation.navigate('PickerLine', target.params);
        break;
      case 'SheetDetail':
        navigation.navigate('SheetDetail', target.params);
        break;
      case 'Inbox':
        navigation.navigate('Inbox', target.params);
        break;
      case 'Sku':
        navigation.navigate('Sku', target.params);
        break;
      case 'Catalog':
        navigation.navigate('Catalog');
        break;
    }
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
  // Android draws edge to edge, so the bar background must stay transparent
  // and only the glyph style is set. Driven by the platform layer.
  useEffect(() => {
    applyEdgeToEdge(dark);
  }, [dark]);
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
        {/* The bar glyph style is owned by the platform layer; this only
            controls the in-app status bar's own background. */}
        <StatusBar
          barStyle={dark ? 'light-content' : 'dark-content'}
          backgroundColor={color.ground}
          animated={false}
          translucent={false}
        />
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
