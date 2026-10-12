import React, {useState} from 'react';
import {Image, View} from 'react-native';

import {isAlreadyDone} from '../../lib/idempotent';
import {useSkuPhoto} from '../../media/useSkuPhoto';
import {useAppData} from '../../store/AppStore';
import type {CatalogRequest} from '../../store/types';
import {useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {
  Banner,
  BottomSheet,
  BottomSheetAction,
  Card,
  Field,
  PhotoFrame,
  PrimaryButton,
  Stack,
} from '../../ui/primitives';
import {T} from '../../ui/T';
import {success as hapticSuccess} from '../../platform';
import {RackMultiSelect} from '../inventory/RackMultiSelect';
import {atTime} from './shared';
import {useStrings} from '../../i18n/useStrings';

/**
 * `24 — Approve` — the sheet a manager approves a request from.
 *
 * The request's own words come first — barcode, who asked and when, and what
 * they said — and the three fields that decide whether it can join the
 * catalog sit under it, each filled with what was asked and editable in place.
 * A photo is optional and can be taken here, because a request raised from a
 * phone camera rarely carries one and an item with no picture is an item
 * nobody can find on a rack.
 *
 * The photo is uploaded after the SKU lands, so a failed upload still leaves
 * the item in the catalog and says so, rather than reporting a rollback that
 * never happened.
 */
export const ReviewPanel = ({
  request,
  onClose,
}: {
  request: CatalogRequest;
  onClose: () => void;
}) => {
  const t = useStrings();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const photo = useSkuPhoto();
  const [name, setName] = useState(request.name);
  const [code, setCode] = useState(request.skuCode);
  const [pack, setPack] = useState(String(request.packQty));
  const [codeError, setCodeError] = useState('');
  const [banner, setBanner] = useState('');
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [rackSel, setRackSel] = useState<string[]>([]);

  const approve = () => {
    const packQty = parseInt(pack, 10) || 0;
    setBusy(true);
    setCodeError('');
    void (async () => {
      const res = await app.approveCatalogRequest({
        request: request.id,
        racks: rackSel,
        name: name.trim() || null,
        skuCode: code.trim() || null,
        packQty: packQty || null,
      });
      setBusy(false);
      if (res.error) {
        if (isAlreadyDone(res)) {
          hapticSuccess();
           app.say(t('inboxAlreadyDone'));
          onClose();
          return;
        }
        if (res.code === 'SKU_TAKEN') {
          setCodeError(res.error);
          return;
        }
         setBanner(`${t('inboxNotApproved')}: ${res.error}`);
        return;
      }
      if (res.sku && photoUri) {
        const up = await photo.upload(res.sku.id, photoUri);
        const photoErr = up.ok
          ? await app.setSkuPhoto({sku: res.sku.id, path: up.path})
          : up.error;
        if (photoErr) {
           app.say(`${t('inboxPhotoFailed')}: ${photoErr}`);
          onClose();
          return;
        }
      }
      app.say(name.trim() || request.name);
      onClose();
    })();
  };

  const reject = (why: string) => {
    void (async () => {
      setBusy(true);
      const result = await app.rejectCatalogRequestResult({request: request.id, reason: why});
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

  return (
     <BottomSheet title={t('inboxApproveTitle')} onClose={onClose} detents={['content', 'full']}>
      <Stack gap="x4">
        {banner ? <Banner tone="bad" text={banner} /> : null}
        <Card>
          <Stack gap="x2">
            <T v="mono">{request.barcode}</T>
             <T v="caption" color="secondary" numberOfLines={2}>
               {`${request.requestedByName}, ${atTime(request.createdAt)}`}
            </T>
            {request.note ? <T v="body">{request.note}</T> : null}
          </Stack>
        </Card>

        <Stack gap="x3">
          <View style={styles.photoRow}>
            <PhotoFrame
              size={96}
              editable
              icon="image"
              onPress={async () => {
                const uri = await photo.pick();
                if (uri) {
                  setPhotoUri(uri);
                }
              }}
            />
            {photoUri ? (
              <Image source={{uri: photoUri}} style={styles.shot} />
            ) : null}
            <T v="caption" color="secondary" align="center">
               {t(photoUri ? 'inboxPhotoAdded' : 'inboxPhotoAdd')}
            </T>
          </View>

           <Field label={t('inboxName')} value={name} onChange={setName} />
          <Field
             label={t('inboxCode')}
            value={code}
            onChange={t => {
              setCode(t.toUpperCase());
              setCodeError('');
            }}
            autoCapitalize="characters"
            error={codeError || undefined}
          />
          <Field
             label={t('inboxPerBoxLabel')}
            value={pack}
            onChange={t => setPack(t.replace(/[^0-9]/g, ''))}
            keyboard="number-pad"
            returnKey="numeric"
          />

          <T v="caption" color="secondary">
            {t('invPickRacks')}
          </T>
          <RackMultiSelect
            racks={app.racks}
            selected={rackSel}
            onToggle={id =>
              setRackSel(prev =>
                prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id],
              )
            }
          />
          {rackSel.length === 0 ? (
            <T v="caption" color="secondary">
              {t('invRacksRequired')}
            </T>
          ) : null}

          {/* Fixed-like bottom bar with divider: the commit actions sit under
              a hairline, separated from the form, so they read as the sheet's
              footer rather than another row in the scroll. */}
          <View style={styles.sheetFooter}>
            <PrimaryButton
              label={t('inboxApprove')}
              onPress={approve}
              busy={busy}
              disabled={rackSel.length === 0}
            />
            <BottomSheetAction
              label={`${t('inboxReject')}…`}
              kind="accent"
              onPress={() => setRejecting(true)}
            />
          </View>
        </Stack>
      </Stack>

      {rejecting ? (
         <BottomSheet title={t('inboxRejectTitle')} onClose={() => setRejecting(false)}>
          <T v="body" color="secondary">
             {t('inboxRejectBodyFmt', {name: request.name})}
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


const makeStyles = (color: Colors) => ({
  photoRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  shot: {
    width: 96,
    height: 96,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: color.divider,
  },
  /** Sheet footer: divider above the commit actions. */
  sheetFooter: {
    borderTopWidth: 1,
    borderTopColor: color.divider,
    paddingTop: space.x3,
    gap: space.x2,
  },
});
