const fs = require('fs');
const path = require('path');

/**
 * Is Firebase actually configured for this checkout?
 *
 * Android's Firebase SDK reads its app options from string resources that the
 * `com.google.gms.google-services` Gradle plugin GENERATES from
 * `android/app/google-services.json`. With no such file the plugin is skipped
 * (see `android/app/build.gradle`) and the app ships with none of those
 * resources.
 *
 * That is fatal in combination with a linked native module, and the failure
 * lands exactly on sign-in:
 *
 *   `login()` -> `startPush()` -> `initPush()` -> `messaging().requestPermission()`
 *
 * `loadMessaging()` resolves the JS module happily, so `initPush`'s try/catch
 * never fires — and even if it did, a JS catch cannot stop the native module
 * throwing. The result is a hard native crash the moment a user signs in, with no
 * error message and no red box.
 *
 * So the native module must not be linked at all when there is nothing to
 * configure it with. `initPush` then returns false on its own: with no native
 * module the call throws a CATCHABLE "module not found" from JS, which its
 * existing try/catch already handles, and push is simply off.
 */
const hasFirebaseAndroidConfig = fs.existsSync(
  path.join(__dirname, 'android', 'app', 'google-services.json'),
);

module.exports = {
  project: {
    ios: {},
    android: {},
  },
  assets: ['./assets/fonts/'],
  dependencies: {
    // Push is Android-only until APNs is set up (SPEC §12): never link
    // Firebase into the iOS build, which has no GoogleService-Info.plist.
    //
    // Android gets the same treatment whenever
    // `android/app/google-services.json` is absent — a linked-but-unconfigured
    // Firebase module is worse than no module at all, because it cannot be
    // caught from JS. Drop a real `google-services.json` in and it links again.
    '@react-native-firebase/app': {
      platforms: {ios: null, android: hasFirebaseAndroidConfig ? undefined : null},
    },
    '@react-native-firebase/messaging': {
      platforms: {ios: null, android: hasFirebaseAndroidConfig ? undefined : null},
    },
  },
};