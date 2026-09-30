import React, {useEffect, useRef} from 'react';
import {Pressable, Text} from 'react-native';

import {formatVoiceSeconds, useVoiceNote} from '../media/useVoiceNote';
import {font, useThemedStyles, type Colors} from '../theme';

export const VoiceNotePlayer: React.FC<{path: string}> = ({path}) => {
  const styles = useThemedStyles(makeStyles);
  const voice = useVoiceNote();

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

  const label = voice.playing
    ? `■ ${formatVoiceSeconds(voice.seconds)}`
    : voice.duration > 0
      ? `▶ ${formatVoiceSeconds(voice.duration)}`
      : '▶';

  return (
    <Pressable
      onPress={toggle}
      accessibilityLabel={voice.playing ? 'Stop voice note' : 'Play voice note'}
      style={styles.btn}>
      <Text style={styles.txt}>{label}</Text>
    </Pressable>
  );
};

const makeStyles = (color: Colors) => ({
  btn: {
    borderWidth: 1,
    borderColor: color.divider,
    minWidth: 64,
    minHeight: 48,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 12,
  },
  txt: {
    fontFamily: font.extraBold,
    fontSize: 14,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
});
