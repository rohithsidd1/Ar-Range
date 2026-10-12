import React, {useState} from 'react';
import {Pressable, View} from 'react-native';

import {isAlreadyDone} from '../../lib/idempotent';
import {useAppData} from '../../store/AppStore';
import type {RackRequest, RackRequestScope} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {
  Banner,
  BottomSheet,
  BottomSheetAction,
  Card,
  ChipRow,
  Field,
  PrimaryButton,
  Stack,
} from '../../ui/primitives';
import {T} from '../../ui/T';
import {pressedStyle, rippleFor, success as hapticSuccess} from '../../platform';
import {atTime} from './shared';
import {useStrings} from '../../i18n/useStrings';

/**
 * `24 — Racks` panel — where an `allocate_rack` holder decides a request.
 *
 * The picker opens on the rack the requester proposed, because that is the
 * rack they asked for; the scope is theirs too, and both stay editable,
 * because the approver owns the final link. APPROVE writes either a catalog
 * link (Always) or a one-time override on the request's sheet (This sheet
 * only); REJECT asks for a reason first, which travels with the decision.
 */
export const RackRequestPanel = ({
  request,
  onClose,
}: {
  request: RackRequest;
  onClose: () => void;
}) => {
  const t = useStrings();
  const app = useAppData();
  const {color} = useTheme();
  const [rackId, setRackId] = useState<string | null>(
    request.proposedRackId ??
      app.racksFor(request.skuId)[0]?.id ??
      null,
  );
  const [scope, setScope] = useState<RackRequestScope>(request.scope);
  const [banner, setBanner] = useState('');
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);

  const approve = () => {
    if (!rackId) return;
    setBusy(true);
    setBanner('');
    void (async () => {
      const result = await app.approveRackRequestResult({
        request: request.id,
        rack: rackId,
        scope,
      });
      setBusy(false);
      if (result.error) {
        if (isAlreadyDone(result)) {
          hapticSuccess();
          app.say(t('inboxAlreadyDone'));
          onClose();
          return;
        }
        setBanner(`${t('inboxNotApproved')}: ${result.error}`);
        return;
      }
      app.say(request.skuName);
      onClose();
    })();
  };

  const reject = (why: string) => {
    setBusy(true);
    setBanner('');
    void (async () => {
      const result = await app.rejectRackRequestResult({
        request: request.id,
        reason: why,
      });
      setBusy(false);
      if (result.error) {
        if (isAlreadyDone(result)) {
          hapticSuccess();
          app.say(t('inboxAlreadyDone'));
          onClose();
          return;
        }
        setBanner(`${t('inboxNotRejected')}: ${result.error}`);
        return;
      }
      app.say(t('inboxRecentRejected'));
      onClose();
    })();
  };

  const racks = [...app.racks].sort((a, b) => a.code.localeCompare(b.code));
  const styles = useThemedStyles(makeStyles);

  return (
    <BottomSheet title={t('rackRequestPanelTitle')} onClose={onClose} detents={['content', 'full']}>
      <Stack gap="x4">
        {banner ? <Banner tone="bad" text={banner} /> : null}
        <Card gapless>
          <Stack gap="x2">
            <T v="h3" numberOfLines={2}>
              {request.skuName}
            </T>
            <T v="caption" color="secondary" numberOfLines={2}>
              {`${request.requesterName}, ${atTime(request.createdAt)}`}
            </T>
            <T v="body">{request.reason}</T>
          </Stack>
        </Card>

        <Stack gap="x2">
          <T v="caption" color="secondary">
            {t('rackRequestScope')}
          </T>
          <ChipRow
            items={[
              {label: t('rackScopeSheet'), value: 'one_time'},
              {label: t('rackScopeAlways'), value: 'permanent'},
            ]}
            selected={scope}
            onSelect={v => setScope(v as RackRequestScope)}
          />
        </Stack>

        <Stack gap="x2">
          <T v="caption" color="secondary">
            {t('rackRequestPickRack')}
          </T>
          <View style={row}>
            {racks.map(r => {
              const on = r.id === rackId;
              const linked = app.isLinked(request.skuId, r.id);
              return (
                <Pressable
                  key={r.id}
                  onPress={() => setRackId(on ? null : r.id)}
                  accessibilityRole="button"
                  accessibilityLabel={r.code}
                  accessibilityState={{selected: on}}
                  android_ripple={rippleFor('pill', color.divider)}
                  style={state => [
                    chip,
                    {
                      backgroundColor: on ? color.ink : color.paper,
                      borderColor: on ? color.ink : color.divider,
                    },
                    pressedStyle('pill')(state),
                  ]}>
                  <T v="btn" color={on ? 'inverse' : 'primary'} numberOfLines={2}>
                    {r.code}
                    {linked ? ` · ${t('stockRackLinked')}` : ''}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </Stack>

        <View style={styles.sheetFooter}>
          <PrimaryButton
            label={t('inboxApprove')}
            onPress={approve}
            busy={busy}
            disabled={!rackId}
          />
          <BottomSheetAction
            label={`${t('inboxReject')}…`}
            kind="accent"
            onPress={() => setRejecting(true)}
          />
        </View>
      </Stack>

      {rejecting ? (
        <BottomSheet title={t('inboxRejectTitle')} onClose={() => setRejecting(false)}>
          <T v="body" color="secondary">
            {t('inboxRejectBodyFmt', {name: request.skuName})}
          </T>
          <RejectForm busy={busy} onReject={reject} />
        </BottomSheet>
      ) : null}
    </BottomSheet>
  );
};

/** The reason travels with the rejection, so it cannot be left empty. */
const RejectForm = ({
  busy,
  onReject,
}: {
  busy: boolean;
  onReject: (why: string) => void;
}) => {
  const t = useStrings();
  const [why, setWhy] = useState('');
  return (
    <Stack gap="x3">
      <Field
        label={t('inboxRejectReason')}
        value={why}
        onChange={setWhy}
        placeholder={t('inboxRejectPlaceholder')}
      />
      <PrimaryButton
        label={t('inboxRejectCta')}
        onPress={() => onReject(why.trim())}
        busy={busy}
        disabled={busy || why.trim().length < 3}
      />
    </Stack>
  );
};

/** The chip row's geometry: wrapped, 8-gapped, 48-high pills. */
const row = {
  flexDirection: 'row' as const,
  flexWrap: 'wrap' as const,
  gap: space.x2,
};

const makeStyles = (color: Colors) => ({
  /** Sheet footer: divider above the commit actions. */
  sheetFooter: {
    borderTopWidth: 1,
    borderTopColor: color.divider,
    paddingTop: space.x3,
    gap: space.x2,
  },
});

const chip = {
  minWidth: 101,
  minHeight: 48,
  borderRadius: 999,
  borderWidth: 1,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  paddingHorizontal: space.x2,
};
