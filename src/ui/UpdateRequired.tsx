import React from 'react';
import {View} from 'react-native';

import {space} from '../theme/tokens';
import {BottomBar, Card, PrimaryButton, RoundButton} from './primitives';
import {T} from './T';

/**
 * UPDATE REQUIRED — the blocking "you are too old" screen.
 *
 * Matched to `3 — Update needed` in `design/pages/04-shared.html`
 * (render: `design/renders/step2/3-update-needed.png`):
 *
 *   - a 40 disc carrying a rotate-ccw glyph, centred
 *   - title at `h3` (18/24), sub 15/20 secondary reading `from → to`
 *   - one bordered card low on the screen: who/when above, the note below
 *   - a full-width ink pill in the bottom bar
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
}> = ({from, to, onReload, note, configNotice}) => (
  <View style={styles.root}>
    <View style={styles.centre}>
      <RoundButton icon="rotate-ccw" label="Update" onPress={onReload} />
      <T v="h3" align="center">
        Update needed
      </T>
      <T v="body" align="center" color="secondary">
        {`${from} → ${to}`}
      </T>
    </View>

    {configNotice ? (
      <Card gapless>
        <T v="body">{configNotice}</T>
      </Card>
    ) : note ? (
      <Card gapless>
        <T v="caption" color="secondary">
          {`${note.author}, ${note.date}`}
        </T>
        <T v="body">{note.text}</T>
      </Card>
    ) : null}
  </View>
);

/** The CTA lives in the bottom bar, like every other flow screen. */
export const UpdateRequiredBar: React.FC<{onReload: () => void}> = ({
  onReload,
}) => (
  <BottomBar>
    <PrimaryButton label="Reload" icon="rotate-ccw" onPress={onReload} />
  </BottomBar>
);

const styles = {
  root: {
    flex: 1,
    paddingHorizontal: space.x5,
    justifyContent: 'space-between' as const,
  },
  centre: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: space.x3,
  },
};
