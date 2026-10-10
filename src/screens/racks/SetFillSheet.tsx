import React, {useRef} from 'react';

import type {Rack} from '../../store/types';
import {useAppData} from '../../store/AppStore';
import {BottomSheetAction} from '../../ui/primitives';
import {useStrings} from '../../i18n/useStrings';

/**
 * THE SET FILL SHEET — the five levels the gauge can take.
 *
 * `setRackFill` is a deliberate, human judgement ("eyes, not numbers"), so the
 * sheet asks for it rather than letting a stray tap rewrite a rack's fill.
 * The frame has no sheet of its own: the gauge in `9 — Rack detail`'s header
 * is the only fill control it draws, and it opens this.
 */
export const SetFillSheet = ({
  rack,
  onClose,
}: {
  rack: Rack;
  onClose: () => void;
}) => {
  const t = useStrings();
  const words = ['fillEmpty', 'fillLow', 'fillHalf', 'fillHigh', 'fillFull'].map(t);
  const app = useAppData();
  const busy = useRef(false);

  const set = async (level: 0 | 1 | 2 | 3 | 4) => {
    if (busy.current) return;
    busy.current = true;
    onClose();
    const err = await app.setRackFill({rack: rack.id, level});
    busy.current = false;
     app.say(err || t('racksFillSetFmt', {word: words[level]}));
  };

  return (
    <>
       {words.map((word, level) => (
        <BottomSheetAction
          key={word}
          label={word}
          kind={level === rack.fillLevel ? 'accent' : 'plain'}
          onPress={() => void set(level as 0 | 1 | 2 | 3 | 4)}
        />
      ))}
    </>
  );
};
