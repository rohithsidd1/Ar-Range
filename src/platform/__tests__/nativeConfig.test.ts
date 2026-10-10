import fs from 'fs';
import path from 'path';

import {
  ROOT,
  code,
  read,
  walk,
} from './harness';

/**
 * STEP 11 — NATIVE CONFIG, and the rule that keeps it small.
 *
 * `Info.plist`, the manifest and the Android theme are not JS and cannot be
 * imported, so their invariants are assertions about the files — which is also
 * the only way to catch a usage string emptied by a well-meaning merge. The
 * last suite is the rule the whole layer exists for: `Platform.OS` decides
 * things in `src/platform` and nowhere else.
 */

describe('iOS Info.plist', () => {
  const plist = read('ios', 'ARRangeScanner', 'Info.plist');

  it('has every usage string, and none of them empty', () => {
    // A missing key shows the system's own "App needs access" dialog with no
    // explanation; an empty one is the same dialog with a blank body. Both
    // are App Store rejections, and neither shows up until a device asks.
    for (const key of [
      'NSCameraUsageDescription',
      'NSMicrophoneUsageDescription',
      'NSPhotoLibraryUsageDescription',
    ]) {
      const match = plist.match(
        new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`),
      );
      expect(match).not.toBeNull();
      expect(match?.[1].trim().length).toBeGreaterThan(20);
    }
  });

  it('has no location key, which the app never asks for', () => {
    expect(plist).not.toContain('NSLocation');
  });

  it('gives the status bar to react-native-screens and only to it', () => {
    // `YES` here is what makes `statusBarStyle` on a screen work, and what
    // makes RN core's `StatusBar` assert if anyone adds one. The two are
    // mutually exclusive; see statusBarOwnership.test.ts.
    expect(plist).toMatch(
      /<key>UIViewControllerBasedStatusBarAppearance<\/key>\s*<true\/>/,
    );
  });

  it('registers the fonts the app loads, Onest first', () => {
    expect(plist).toMatch(/<key>UIAppFonts<\/key>/);
    for (const f of [
      'Onest-Regular.ttf',
      'Onest-Medium.ttf',
      'Onest-SemiBold.ttf',
      'NotoSansTelugu-Regular.ttf',
      'NotoSansDevanagari-Regular.ttf',
    ]) {
      expect(plist).toContain(`<string>${f}</string>`);
    }
  });
});

describe('Android manifest and theme', () => {
  const manifest = read('android', 'app', 'src', 'main', 'AndroidManifest.xml');
  const styles = read('android', 'app', 'src', 'main', 'res', 'values', 'styles.xml');

  it('resizes the window for the keyboard', () => {
    // The pairing with `KeyboardShell`'s `height` behaviour: the window grows
    // and the shell takes the height, so the two never double the keyboard's
    // height.
    expect(manifest).toContain('android:windowSoftInputMode="adjustResize"');
  });

  it('keeps predictive back OFF and the launch task single', () => {
    // With predictive dispatch on, the system consumed back without
    // consulting the JS handler and without popping the native stack — back
    // on a pushed screen closed the app. Verified on-device.
    expect(manifest).toContain('android:enableOnBackInvokedCallback="false"');
    // A push arrives while the app is backgrounded, so a second instance
    // would drop it.
    expect(manifest).toContain('android:launchMode="singleTask"');
  });

  it('asks for the permissions the features use, and no more', () => {
    for (const p of [
      'CAMERA',
      'RECORD_AUDIO',
      'READ_MEDIA_IMAGES',
      'VIBRATE',
      'POST_NOTIFICATIONS',
      'INTERNET',
    ]) {
      expect(manifest).toContain(`android.permission.${p}`);
    }
    expect(manifest).not.toContain('ACCESS_FINE_LOCATION');
    // The camera is optional, so the app installs on a scanner-less device.
    expect(manifest).toMatch(
      /<uses-feature android:name="android\.hardware\.camera" android:required="false" \/>/,
    );
  });

  it('draws edge to edge from the theme, not from JS', () => {
    for (const item of [
      '<item name="android:statusBarColor">@android:color/transparent</item>',
      '<item name="android:navigationBarColor">@android:color/transparent</item>',
      '<item name="android:enforceStatusBarContrast">false</item>',
      '<item name="android:enforceNavigationBarContrast">false</item>',
    ]) {
      expect(styles).toContain(item);
    }
    // Light glyphs by default, matching the light surface every screen draws.
    expect(styles).toContain('<item name="android:windowLightStatusBar">true</item>');
  });

  it('opens on a white splash, so there is no dark flash before React', () => {
    expect(styles).toContain('<item name="android:windowBackground">#FFFFFF</item>');
  });

  it('applies the push plugin only when the config file is there', () => {
    const gradle = read('android', 'app', 'build.gradle');
    expect(gradle).toMatch(
      /if \(file\('google-services\.json'\)\.exists\(\)\) \{\s*apply plugin: "com\.google\.gms\.google-services"\s*\} else \{\s*println "Push disabled: android\/app\/google-services\.json not found"\s*\}/,
    );
  });
});

/* ------------------------------------------------------------------ */
/* The Platform.OS rule                                                */
/* ------------------------------------------------------------------ */

describe('Platform.OS lives in src/platform and nowhere else', () => {
  it('has no branch in src/screens, src/ui, or App.tsx', () => {
    // The rule the whole layer exists for: a screen must read the same on
    // both platforms, so only one file per behaviour may decide how.
    const offenders = [
      ...walk(path.join(ROOT, 'src', 'screens')),
      ...walk(path.join(ROOT, 'src', 'ui')),
      path.join(ROOT, 'App.tsx'),
    ]
      .filter(f => /Platform\.OS/.test(code(fs.readFileSync(f, 'utf8'))))
      .map(f => path.relative(ROOT, f));
    expect(offenders).toEqual([]);
  });

  it('and the branches that remain are all in the platform layer', () => {
    const offenders = walk(path.join(ROOT, 'src'))
      .map(f => ({rel: path.relative(ROOT, f), src: fs.readFileSync(f, 'utf8')}))
      .filter(({rel}) => !/^src[\\/]platform[\\/]/.test(rel))
      .filter(({src}) => /Platform\.OS/.test(code(src)))
      .map(({rel}) => rel)
      .sort();
    // `push/push.ts` is Android-only by design — FCM has no iOS client in
    // this build — and the two media/store files read the OS for a value the
    // server is told about (`platform:`) or for a native quirk (the recorder).
    expect(offenders).toEqual([
      'src/media/useVoiceNote.ts',
      'src/push/push.ts',
      'src/store/AppStore.tsx',
    ]);
  });
});
