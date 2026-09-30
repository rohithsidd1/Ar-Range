import React, {useState} from 'react';
import {Pressable, Text, View} from 'react-native';

import {font, useThemedStyles, type Colors} from '../theme';
import {EmptyWarn, Field} from './primitives';

export const ReasonSheet: React.FC<{
  title: string;
  body: string;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: (reason: string) => void;
  onKeep: () => void;
}> = ({title, body, confirmLabel, busy, onConfirm, onKeep}) => {
  const styles = useThemedStyles(makeStyles);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const confirm = () => {
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setError('Give a reason of at least 3 characters.');
      return;
    }
    onConfirm(trimmed);
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      <View style={styles.field}>
        <Field
          label="Reason"
          value={reason}
          onChangeText={t => {
            setReason(t);
            setError('');
          }}
          placeholder="What happened?"
          autoCapitalize="sentences"
        />
      </View>
      {error ? <EmptyWarn text={error} /> : null}
      <Pressable
        onPress={busy ? undefined : confirm}
        disabled={busy}
        style={[styles.confirm, busy && styles.confirmBusy]}>
        <Text style={styles.confirmTxt}>
          {busy ? 'WORKING…' : confirmLabel || 'CANCEL SHEET'}
        </Text>
      </Pressable>
      <Pressable
        onPress={busy ? undefined : onKeep}
        disabled={busy}
        style={styles.keep}>
        <Text style={styles.keepTxt}>KEEP</Text>
      </Pressable>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  wrap: {
    borderTopWidth: 2,
    borderTopColor: color.accent,
    backgroundColor: color.paper,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 20,
  },
  title: {
    fontFamily: font.extraBold,
    fontSize: 22,
    letterSpacing: -0.44,
    lineHeight: 24,
    color: color.ink,
  },
  body: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n800,
    marginTop: 6,
  },
  field: {marginTop: 14},
  confirm: {
    marginTop: 14,
    backgroundColor: color.accent,
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingVertical: 16,
    paddingHorizontal: 14,
  },
  confirmBusy: {backgroundColor: color.n700},
  confirmTxt: {
    fontFamily: font.extraBold,
    fontSize: 15,
    color: color.white,
    letterSpacing: -0.2,
  },
  keep: {
    minHeight: 48,
    justifyContent: 'center' as const,
    marginTop: 4,
  },
  keepTxt: {
    fontFamily: font.extraBold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: color.ink,
  },
});
