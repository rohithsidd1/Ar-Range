import React, {useState} from 'react';
import {Pressable} from 'react-native';

import {useThemedStyles, useTheme, type Colors} from '../../theme';
import {pressedStyle, rippleFor} from '../../platform';
import {Icon} from '../../ui/Icon';
import {BottomSheet, BottomSheetAction, Field} from '../../ui/primitives';
import {useStrings} from '../../i18n/useStrings';

/**
 * The rack code field. Uppercased as it is typed — the code is printed on a
 * label and read off a shelf, so `b-14` and `B-14` must never be two racks.
 * `10 — Code taken` reddens this field and nothing else, so the error is a
 * field prop rather than a screen banner.
 */
export const RackCodeField = ({
  value,
  onChange,
  error,
  editable = true,
}: {
  value: string;
  onChange: (t: string) => void;
  error?: string;
  editable?: boolean;
}) => {
  const t = useStrings();
  return <Field
    label={t('racksRackCode')}
    value={value}
    onChange={t => onChange(t.toUpperCase())}
    placeholder="B-14"
    autoCapitalize="characters"
    autoCorrect={false}
    error={error}
    disabled={!editable}
  />
};

/**
 * The zone field. `10 — New rack` draws it as a select with a chevron-down, so
 * it carries one: tapping it opens the zones this godown already uses.
 *
 * The field stays editable underneath. A rack may open a zone the app has
 * never seen, and the sheet only ever writes a value that already exists —
 * it is a shortcut, not a constraint.
 */
export const ZoneField = ({
  value,
  onChange,
  zones,
}: {
  value: string;
  onChange: (t: string) => void;
  zones: string[];
}) => {
  const t = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [open, setOpen] = useState(false);
  const others = zones.filter(z => z !== value);
  return (
    <>
      <Field
         label={t('racksZone')}
        value={value}
        onChange={onChange}
         placeholder={t('racksZone')}
        autoCapitalize="characters"
        trailing={
          others.length > 0 ? (
            <Pressable
              onPress={() => setOpen(true)}
              hitSlop={8}
              accessibilityRole="button"
               accessibilityLabel={t('racksPickZone')}
              android_ripple={rippleFor('pill', color.divider)}
              style={state => [styles.zoneBtn, pressedStyle('pill')(state)]}>
              <Icon name="chevron-down" size={20} color={color.ink} />
            </Pressable>
          ) : null
        }
      />
      <BottomSheet
      visible={open}
       title={t('racksPickZone')}
      onClose={() => setOpen(false)}
      detents={['content', 'full']}>
        {others.map(z => (
          <BottomSheetAction
            key={z}
            label={z}
            kind={z === value ? 'accent' : 'plain'}
            onPress={() => {
              onChange(z);
              setOpen(false);
            }}
          />
        ))}
      </BottomSheet>
    </>
  );
};

/** The free-text note. Its placeholder is the frame's `Optional`. */
export const NoteField = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (t: string) => void;
}) => {
  const t = useStrings();
  return <Field
    label={t('racksNote')}
    value={value}
    onChange={onChange}
    placeholder={t('racksOptional')}
    autoCapitalize="sentences"
  />
};

/** Every zone already in use in this godown, sorted. */
export const zonesOf = (racks: Array<{zone: string}>): string[] => {
  const seen = new Set<string>();
  racks.forEach(r => {
    if (r.zone) {
      seen.add(r.zone);
    }
  });
  return Array.from(seen).sort();
};

const makeStyles = (_color: Colors) => ({
  /** The 48 square the chevron-down sits in, inside the field's right edge. */
  zoneBtn: {
    width: 48,
    height: 48,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});
