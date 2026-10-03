import React from 'react';
import {View} from 'react-native';

import {space} from '../theme/tokens';
import {sharedTr} from '../i18n/langStore';
import {BottomBar, Card, EmptyState, PrimaryButton} from './primitives';
import {T} from './T';

/**
 * Copy for this screen, in the active language.
 *
 * `3 — Update needed` is the one screen a picker cannot argue with: App blocks
 * on the minimum version before it mounts a navigator, so there is no store and
 * nothing to read a language out of. A Telugu picker whose phone is too old is
 * told why in Telugu, through the module cache `loadPrefs` fills — see
 * `src/i18n/langStore.ts`.
 */
const KEYS = {
  title: 'updateNeededTitle',
  reload: 'reloadWord',
} as const;

export const updateStrings = () => ({
  title: sharedTr(KEYS.title),
  reload: sharedTr(KEYS.reload),
});

/**
 * UPDATE REQUIRED — the blocking "you are too old" screen.
 *
 * Matched to `3 — Update needed` in `design/pages/04-shared.html`
 * (render: `design/renders/step6/03-update-needed.png`):
 *
 *   - the 64 disc with the rotate glyph, centred (the empty-state block)
 *   - title at 16/22, sub 13/18 secondary reading `from → to`
 *   - one bordered card low on the screen: who/when above (13/18), the
 *     16/22 note below
 *   - a full-width ink pill with the reload glyph in the bottom bar
 *
 * The card carries the changelog. With nothing to say it is omitted entirely
 * rather than rendered empty, because an empty bordered card reads as a bug.
 */
export const UpdateRequired: React.FC<{
  /** `1.3.2` — the running version. */
  from: string;
  /** `1.4.0` — the minimum version the build requires. */
  to: string;
  onReload: () => void;
  /** Optional release-note card. */
  note?: {author: string; date: string; text: string} | null;
  /** Config warning. Shown instead of the note, since it outranks it. */
  configNotice?: string | null;
  // `onReload` stays on the props: App owns the reload and hands it to the
  // bar below; the card itself never fires it.
}> = ({from, to, note, configNotice}) => (
  <View style={styles.root}>
    <EmptyState
      icon="rotate-ccw"
      title={updateStrings().title}
      body={`${from} → ${to}`}
    />

    {configNotice ? (
      <Card gapless>
        <T v="body">{configNotice}</T>
      </Card>
    ) : note ? (
      <Card gapless>
        <T v="caption" color="secondary">
          {`${note.author}, ${note.date}`}
        </T>
        <T v="h3">{note.text}</T>
      </Card>
    ) : null}
  </View>
);

/** The CTA lives in the bottom bar, like every other flow screen. */
export const UpdateRequiredBar: React.FC<{onReload: () => void}> = ({
  onReload,
}) => (
  <BottomBar>
    <PrimaryButton
      label={updateStrings().reload}
      icon="rotate-ccw"
      onPress={onReload}
    />
  </BottomBar>
);

const styles = {
  root: {
    flex: 1,
    paddingHorizontal: space.x5,
    justifyContent: 'space-between' as const,
  },
};
