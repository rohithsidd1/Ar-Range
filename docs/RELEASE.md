# AR Range — Release

## Android

### Keystore (one per app, forever)

```bash
keytool -genkeypair -v \
  -keystore arrange-upload.keystore \
  -alias arrange-upload \
  -keyalg RSA -keysize 2048 -validity 10000
```

Store `arrange-upload.keystore` somewhere safe (password manager). **Never
commit it** — `.gitignore` already excludes `*.keystore`.

### Signing config

Put these in `~/.gradle/gradle.properties` (never in the project):

```properties
ARRANGE_UPLOAD_STORE_FILE=/absolute/path/to/arrange-upload.keystore
ARRANGE_UPLOAD_STORE_PASSWORD=...
ARRANGE_UPLOAD_KEY_ALIAS=arrange-upload
ARRANGE_UPLOAD_KEY_PASSWORD=...
```

`android/app/build.gradle` reads them via `project.hasProperty(...)` into
`signingConfigs.release`. If any of the four is missing, the release build
falls back to the debug keystore and prints
`WARNING: release build signed with DEBUG keystore — do not distribute`.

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

- **Team**: Xcode → `ARRangeScanner` target → Signing & Capabilities →
  select your team.
- **Bundle id**: `com.arrangescanner` (match `app.json` + the Xcode
  project). Change it once, now, before TestFlight.
- **Version**: `MARKETING_VERSION 2.1`, `CURRENT_PROJECT_VERSION 4` are set
  in `project.pbxproj` for all configs, and Android is `versionCode 3` /
  `versionName "2.1"`. Bump the project version on every upload; the marketing
  version when you ship. `package.json`'s `version` is what Settings shows and
  what `app_config.min_version` is compared against, so move all three
  together.
- **Push**: Firebase pods are excluded from the iOS build
  (`react-native.config.js`); in-app notifications work, APNs is deferred.

### TestFlight (when ready)

1. `npm run ios --configuration Release` or Archive from Xcode.
2. App Store Connect → Apps → AR Range → TestFlight → add the build.
3. Add internal testers; they install via the TestFlight app.
4. External testers need a one-time beta review — start with internal.

## Pre-flight checklist

- [ ] `npm run lint` — 0 errors
- [ ] `npx tsc --noEmit` — clean
- [ ] `supabase/verify/006_smoke.sql` passes on the target project
- [ ] `npm run race` passes (two FMs, no double reservation)
- [ ] `docs/TEST-PLAN.md` — all 26 scenarios pass on device
