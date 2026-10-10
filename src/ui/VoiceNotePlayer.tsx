import React, {useEffect, useRef} from 'react';
import {Pressable} from 'react-native';

import {formatVoiceSeconds, useVoiceNote} from '../media/useVoiceNote';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {pressedStyle, rippleFor} from '../platform';
import {Icon} from './Icon';
import {T} from './T';
import {useStrings} from '../i18n/useStrings';

export const VoiceNotePlayer: React.FC<{path: string}> = ({path}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const voice = useVoiceNote();
  const tr = useStrings();

  const stopRef = useRef(voice.stopPlay);
  stopRef.current = voice.stopPlay;
  useEffect(
    () => () => {
      void stopRef.current();
    },
    [],
  );

  const toggle = () => {
    if (voice.playing) {
      void voice.stopPlay();
    } else {
      void voice.play(path);
    }
  };

  const timing =
    voice.playing || voice.duration > 0
      ? formatVoiceSeconds(voice.playing ? voice.seconds : voice.duration)
      : '';

  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={voice.playing ? tr('stopVoice') : tr('playVoice')}
      android_ripple={rippleFor('pill', color.divider)}
      style={state => [styles.btn, pressedStyle('pill')(state)]}>
      <Icon
        name={voice.playing ? 'square' : 'play'}
        size={20}
        color={color.ink}
      />
      {timing ? (
        <T v="body" numeric>
          {timing}
        </T>
      ) : null}
    </Pressable>
  );
};

const makeStyles = (color: Colors) => ({
  btn: {
    borderWidth: 1,
    borderColor: color.divider,
    minWidth: 64,
    minHeight: 48,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: space.x2,
    paddingHorizontal: space.x3,
  },
});
