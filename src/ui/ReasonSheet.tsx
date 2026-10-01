import React, {useState} from 'react';
import {View} from 'react-native';

import {useThemedStyles} from '../theme';
import {space} from '../theme/tokens';
import {Banner, Field, PrimaryButton, TextButton} from './primitives';
import {T} from './T';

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
      <T v="h2">{title}</T>
      <T v="body" color="secondary">
        {body}
      </T>
      <View style={styles.field}>
        <Field
          label="Reason"
          value={reason}
          onChange={t => {
            setReason(t);
            setError('');
          }}
          placeholder="What happened?"
          autoCapitalize="sentences"
          error={error || undefined}
        />
      </View>
      {error ? <Banner tone="warn" text={error} /> : null}
      <View style={styles.confirm}>
        <PrimaryButton
          label={busy ? 'Working…' : confirmLabel || 'Cancel sheet'}
          onPress={confirm}
          tone="accent"
          busy={busy}
        />
      </View>
      <TextButton label="Keep" onPress={onKeep} disabled={busy} />
    </View>
  );
};

const makeStyles = () => ({
  wrap: {
    gap: space.x3,
  },
  field: {marginTop: space.x1},
  confirm: {marginTop: space.x1},
});
