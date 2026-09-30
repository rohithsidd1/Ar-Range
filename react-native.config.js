module.exports = {
  project: {
    ios: {},
    android: {},
  },
  assets: ['./assets/fonts/'],
  dependencies: {
    // Push is Android-only until APNs is set up (SPEC §12): never link
    // Firebase into the iOS build, which has no GoogleService-Info.plist.
    '@react-native-firebase/app': {platforms: {ios: null}},
    '@react-native-firebase/messaging': {platforms: {ios: null}},
  },
};
