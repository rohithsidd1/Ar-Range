import {PermissionsAndroid, Platform} from 'react-native';

export interface PushMessage {
  title?: string;
  body?: string;
  data?: Record<string, string>;
}

export interface PushHandlers {
  onToken: (token: string) => void;
  onMessage: (message: PushMessage) => void;
  onOpen: (data: Record<string, string>) => void;
}

type Messaging = {
  (): {
    requestPermission: () => Promise<unknown>;
    getToken: () => Promise<string | null>;
    onTokenRefresh: (cb: (token: string) => void) => void;
    onMessage: (cb: (remote: RemoteMessage) => void) => void;
    onNotificationOpenedApp: (cb: (remote: RemoteMessage) => void) => void;
    getInitialNotification: () => Promise<RemoteMessage | null>;
    deleteToken: () => Promise<void>;
  };
};

interface RemoteMessage {
  notification?: {title?: string; body?: string};
  data?: Record<string, unknown>;
}

const loadMessaging = (): Messaging | null => {
  if (Platform.OS !== 'android') {
    return null;
  }
  try {
    // Lazy so the Firebase module is never evaluated on iOS (it is not
    // linked there — see react-native.config.js).
    return require('@react-native-firebase/messaging').default as Messaging;
  } catch {
    return null;
  }
};

const toMessage = (remote: RemoteMessage): PushMessage => {
  const data: Record<string, string> = {};
  if (remote.data) {
    for (const [k, v] of Object.entries(remote.data)) {
      if (v != null) {
        data[k] = String(v);
      }
    }
  }
  return {
    title: remote.notification?.title,
    body: remote.notification?.body,
    data,
  };
};

export const isPushSupported = (): boolean => Platform.OS === 'android';

export const initPush = async (handlers: PushHandlers): Promise<boolean> => {
  if (Platform.OS !== 'android') {
    return false;
  }
  const messaging = loadMessaging();
  if (!messaging) {
    return false;
  }
  try {
    if (Number(Platform.Version) >= 33) {
      await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );
    }
    await messaging().requestPermission();
    const token: string | null = await messaging().getToken();
    if (token) {
      handlers.onToken(token);
    }
    messaging().onTokenRefresh((next: string) => handlers.onToken(next));
    messaging().onMessage(async (remote: RemoteMessage) => {
      handlers.onMessage(toMessage(remote));
    });
    messaging().onNotificationOpenedApp(async (remote: RemoteMessage) => {
      handlers.onOpen(toMessage(remote).data ?? {});
    });
    const initial = await messaging().getInitialNotification();
    if (initial) {
      handlers.onOpen(toMessage(initial).data ?? {});
    }
    return true;
  } catch {
    return false;
  }
};

export const clearToken = async (): Promise<void> => {
  if (Platform.OS !== 'android') {
    return;
  }
  const messaging = loadMessaging();
  if (!messaging) {
    return;
  }
  try {
    await messaging().deleteToken();
  } catch {
    // token already gone — nothing to do
  }
};
