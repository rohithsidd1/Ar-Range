# InWhen — Release

## Android

### Keystore (one per app, forever)

```bash
keytool -genkeypair -v \
  -keystore inwhen-upload.keystore \
  -alias inwhen-upload \
  -keyalg RSA -keysize 2048 -validity 10000
```

Store `inwhen-upload.keystore` somewhere safe (password manager). **Never
commit it** — `.gitignore` already excludes `*.keystore`.

### Signing config

Put these in `~/.gradle/gradle.properties` (never in the project):

```properties
INWHEN_UPLOAD_STORE_FILE=/absolute/path/to/inwhen-upload.keystore
INWHEN_UPLOAD_STORE_PASSWORD=...
INWHEN_UPLOAD_KEY_ALIAS=inwhen-upload
INWHEN_UPLOAD_KEY_PASSWORD=...
```

`android/app/build.gradle` reads them via `project.hasProperty(...)` into
`signingConfigs.release`. If any of the four is missing, the release build
falls back to the debug keystore and prints
`WARNING: release build signed with DEBUG keystore — do not distribute`.

### Debug keystore

`android/app/debug.keystore` is the default React Native debug keystore
(committed on purpose). Debug builds sign with it automatically; release
builds use it only as a fallback with a warning (see above).

### Push (google-services.json)

`com.google.gms.google-services` is applied only when
`android/app/google-services.json` exists. Without it the build prints
`Push disabled: android/app/google-services.json not found` and the app
runs without push (in-app notifications still work). See
`docs/PUSH-SETUP.md`.

### Build

```bash
cd android && ./gradlew bundleRelease
```

Output: `android/app/build/outputs/bundle/release/app-release.aab` — upload
to Play Internal Testing. For a quick device install:
`./gradlew assembleDebug` (debug keystore is committed-safe and auto-
generated).

## iOS

- **Team**: Xcode → `InWhen` target → Signing & Capabilities →
  select your team.
- **Bundle id**: `com.inwhen.app` (match `app.json` + the Xcode
  project). Change it once, now, before TestFlight.
- **Version**: `MARKETING_VERSION 2.2.0`, `CURRENT_PROJECT_VERSION 5` are set
  in `project.pbxproj` for all configs, and Android is `versionCode 5` /
  `versionName "2.2.0"`. Bump the project version on every upload; the marketing
  version when you ship. `package.json`'s `version` is what Settings shows and
  what `app_config.min_version` is compared against, so move all three
  together.
- **Push**: Firebase pods are excluded from the iOS build
  (`react-native.config.js`); in-app notifications work, APNs is deferred.

### TestFlight (when ready)

1. `npm run ios --configuration Release` or Archive from Xcode.
2. App Store Connect → Apps → InWhen → TestFlight → add the build.
3. Add internal testers; they install via the TestFlight app.
4. External testers need a one-time beta review — start with internal.

## Pre-flight checklist

- [ ] `npm run lint` — 0 errors
- [ ] `npx tsc --noEmit` — clean
- [ ] `supabase/verify/006_smoke.sql` passes on the target project
- [ ] `npm run race` passes (two FMs, no double reservation)
- [ ] `docs/TEST-PLAN.md` — all 26 scenarios pass on device
