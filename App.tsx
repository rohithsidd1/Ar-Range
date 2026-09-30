import React, {useEffect} from 'react';
import {Platform, StatusBar, View} from 'react-native';
import {NavigationContainer, useNavigation} from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackNavigationProp,
} from '@react-navigation/native-stack';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {Camera} from 'react-native-vision-camera';

import type {RootStackParamList} from './src/navigation/types';
import {routeForPush} from './src/push/routing';
import {ScanSourceProvider, useScanSource} from './src/scan/ScanSourceProvider';
import {AppStoreProvider, useApp} from './src/store/AppStore';
import {isPickerOnly} from './src/store/selectors';
import {
  ThemeProvider,
  useTheme,
  useThemedStyles,
  type Colors,
} from './src/theme';
import {GlobalOverlays} from './src/ui/overlays';
import {SplashGate} from './src/ui/Splash';
import {LoginScreen} from './src/screens/LoginScreen';
import {HomeScreen} from './src/screens/HomeScreen';
import {StockInScreen} from './src/screens/StockInScreen';
import {StockOutScreen} from './src/screens/StockOutScreen';
import {SheetsScreen} from './src/screens/SheetsScreen';
import {SheetDetailScreen} from './src/screens/SheetDetailScreen';
import {PickerHomeScreen} from './src/screens/PickerHomeScreen';
import {PickerLineScreen} from './src/screens/PickerLineScreen';
import {InboxScreen} from './src/screens/InboxScreen';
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

const Stack = createNativeStackNavigator<RootStackParamList>();

function RootNavigator() {
  const {me} = useApp();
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
        <Stack.Screen name="PickerHome" component={PickerHomeScreen} />
        <Stack.Screen name="PickerLine" component={PickerLineScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
      </Stack.Navigator>
    );
  }
  return (
    <Stack.Navigator screenOptions={baseOptions} initialRouteName="Home">
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="StockIn" component={StockInScreen} />
      <Stack.Screen name="StockOut" component={StockOutScreen} />
      <Stack.Screen name="Sheets" component={SheetsScreen} />
      <Stack.Screen name="SheetDetail" component={SheetDetailScreen} />
      <Stack.Screen name="PickerHome" component={PickerHomeScreen} />
      <Stack.Screen name="Inbox" component={InboxScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="RackQr" component={RackQrScreen} />
      <Stack.Screen name="RackLabels" component={RackLabelsScreen} />
      <Stack.Screen name="Racks" component={RacksScreen} />
      <Stack.Screen name="RackDetail" component={RackDetailScreen} />
      <Stack.Screen name="Find" component={FindStockScreen} />
      <Stack.Screen
        name="FindScan"
        component={FindScanScreen}
        options={{
          contentStyle: {backgroundColor: color.scanBg},
          navigationBarColor: color.scanBg,
          statusBarStyle: 'light',
          statusBarColor: color.scanBg,
        }}
      />
      <Stack.Screen name="Catalog" component={CatalogScreen} />
      <Stack.Screen name="Sku" component={SkuDetailScreen} />
      <Stack.Screen name="History" component={HistoryScreen} />
      <Stack.Screen name="MoveDetail" component={MovementDetailScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="Users" component={UsersScreen} />
      <Stack.Screen name="UserDetail" component={UserDetailScreen} />
      <Stack.Screen name="CreateRack" component={CreateRackScreen} />
      <Stack.Screen name="CreateUser" component={CreateUserScreen} />
      <Stack.Screen name="CreateSku" component={CreateSkuScreen} />
      <Stack.Screen name="EditGodown" component={EditGodownScreen} />
      <Stack.Screen name="EditRack" component={EditRackScreen} />
    </Stack.Navigator>
  );
}

function PendingRouteGate() {
  const app = useApp();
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
  const {ready: storeReady} = useApp();
  const {ready: themeReady} = useTheme();
  const scan = useScanSource();
  const styles = useThemedStyles(makeStyles);
  const [camReady, setCamReady] = React.useState(false);

  useEffect(() => {
    if (!scan.ready) return;
    let active = true;
    (async () => {
      if (scan.useCamera) {
        try {
          await Camera.requestCameraPermission();
        } catch {
          // ignore
        }
      }
      if (active) setCamReady(true);
    })();
    return () => {
      active = false;
    };
  }, [scan.ready, scan.useCamera]);

  const ready = storeReady && camReady && themeReady && scan.ready;

  return (
    <SplashGate ready={ready}>
      <View style={styles.root}>
        <RootNavigator />
        <PendingRouteGate />
        <GlobalOverlays />
      </View>
    </SplashGate>
  );
}

function ThemedShell() {
  const {color, scheme} = useTheme();
  const dark = scheme === 'dark';
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    StatusBar.setBarStyle(dark ? 'light-content' : 'dark-content', false);
    StatusBar.setBackgroundColor(color.ground, false);
    StatusBar.setTranslucent(false);
  }, [color.ground, dark]);
  return (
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
      {Platform.OS === 'android' ? (
        <StatusBar
          barStyle={dark ? 'light-content' : 'dark-content'}
          backgroundColor={color.ground}
          animated={false}
          translucent={false}
        />
      ) : null}
      <AppContent />
    </NavigationContainer>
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
