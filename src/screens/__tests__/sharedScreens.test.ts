import fs from 'fs';
import path from 'path';

/**
 * STEP 6 — SHARED SCREENS, PINNED FROM THE PIXELS.
 *
 * `design/pages/04-shared.html` defines every state of Login, Notifications,
 * Settings, More, Splash, Update and the crash screen. These screens cannot
 * be rendered in jest (store, theme, icon set), so — like `homeActions` —
 * the structure is read from source. What matters here is exactly what
 * source can show: which states each screen can draw, and what guards them.
 */

const read = (f: string): string =>
  fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const login = read('LoginScreen.tsx');
const notifications = read('NotificationsScreen.tsx');
const settings = read('SettingsScreen.tsx');

describe('Login — every frame has a state', () => {
  it('disables SIGN IN until both fields are filled', () => {
    // The default frame shows the pill enabled only once both fields carry
    // text; an enabled empty form is one forgotten prop away.
    expect(login).toMatch(/disabled=\{!canSubmit\}/);
    expect(login).toMatch(
      /const canSubmit = email\.trim\(\)\.length > 0 && password\.length > 0;/,
    );
  });

  it('reads the session flags the store raises', () => {
    expect(login).toMatch(/sessionExpired \? \(/);
    expect(login).toMatch(/accountDisabled \? \(/);
  });

  it('routes the login error to the frame it belongs to', () => {
    // Wrong credentials redden the password box; a dead connection raises
    // the banner; anything else keeps the old banner behaviour.
    expect(login).toMatch(/error=\{wrongPassword \? s\.wrongPassword : undefined\}/);
    expect(login).toMatch(/offline \? \(/);
    expect(login).toMatch(/otherError \? <Banner/);
  });

  it('keeps its copy in the strings map', () => {
    // Step 10: the frame's English words stay in `en` beside the screen, and
    // each field now resolves through the shared strings map so a Telugu or
    // Hindi picker reads its own sign-in screen.
    expect(login).toMatch(/const en = \{/);
    expect(login).toMatch(/wrongPassword: 'Wrong password'/);
    expect(login).toMatch(/footer: 'No account\? Ask your manager\.'/);
    expect(login).toMatch(/export const loginStrings = \(\) => \(\{/);
    expect(login).toMatch(/sharedTr\(key\)/);
    // The product's own name is never translated.
    expect(login).toMatch(/brand: en\.brand/);
  });
});

describe('Notifications — the New / Earlier cards', () => {
  it('groups unread into New and read into Earlier', () => {
    expect(notifications).toMatch(
      /const fresh = rows\.filter\(n => !n\.readAt\);/,
    );
    expect(notifications).toMatch(
      /const earlier = rows\.filter\(n => n\.readAt\);/,
    );
  });

  it('marks the unread rows with the red dot', () => {
    // The dot is the only thing that tells New from Earlier inside the
    // card, so its render is pinned to the read flag.
    expect(notifications).toMatch(/\{\s*!item\.readAt \? <View style=\{styles\.dot\} \/> : null\s*\}/);
    expect(notifications).toMatch(/dot: \{[\s\S]*?backgroundColor: color\.badgeAlert/);
  });

  it('routes taps through the push router, as today', () => {
    expect(notifications).toMatch(/routeForPush\(app, \{/);
    expect(notifications).toMatch(/navigateToPushTarget\(navigation, target\);/);
  });

  it('keeps its copy in the strings map', () => {
    expect(notifications).toMatch(/export const notificationStrings = \{/);
    expect(notifications).toMatch(/empty: 'All caught up'/);
  });
});

describe('Settings — the manager card', () => {
  it('hides People without manage_users', () => {
    // The People row lives in the Godown card, which the whole section
    // hinges on — a dropped gate would leak the user list to the floor.
    expect(settings).toMatch(/const manages = app\.can\('manage_users'\);/);
    expect(settings).toMatch(/\{manages \? \(/);
    expect(settings).toMatch(/title=\{s\.people\}/);
  });

  it('confirms sign-out through the platform dialog', () => {
    expect(settings).toMatch(/await confirm\(\{/);
    expect(settings).toMatch(/if \(!ok\) \{\s*return;\s*\}/);
  });

  it('opens sheets for scan source, theme and language', () => {
    expect(settings).toMatch(/setSheet\('scan'\)/);
    expect(settings).toMatch(/setSheet\('theme'\)/);
    expect(settings).toMatch(/setSheet\('lang'\)/);
    expect(settings).toMatch(/<BottomSheet/);
  });

  it('keeps its copy in the strings map', () => {
    expect(settings).toMatch(/export const settingsStrings = \{/);
    expect(settings).toMatch(/cameraOff: 'Camera is off'/);
  });
});
