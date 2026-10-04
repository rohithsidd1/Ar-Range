import React, {useState} from 'react';
import {Image, ScrollView, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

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
import {useLayout} from '../../ui/responsive';
import {T} from '../../ui/T';
import {success as hapticSuccess} from '../../platform';
import {atTime} from './shared';
import {inboxStrings as s} from './strings';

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
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const {gutter} = useLayout();
  const photo = useSkuPhoto();
  const [name, setName] = useState(request.name);
  const [code, setCode] = useState(request.skuCode);
  const [pack, setPack] = useState(String(request.packQty));
  const [codeError, setCodeError] = useState('');
  const [banner, setBanner] = useState('');
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  const approve = () => {
    const packQty = parseInt(pack, 10) || 0;
    setBusy(true);
    setCodeError('');
    void (async () => {
      const res = await app.approveCatalogRequest({
        request: request.id,
        name: name.trim() || null,
        skuCode: code.trim() || null,
        packQty: packQty || null,
      });
      setBusy(false);
      if (res.error) {
        if (isAlreadyDone(res.error)) {
          hapticSuccess();
          app.say(s.alreadyDone);
          onClose();
          return;
        }
        if (/sku code/i.test(res.error)) {
          setCodeError(res.error);
          return;
        }
        setBanner(`${s.notApproved} · ${res.error}`);
        return;
      }
      if (res.sku && photoUri) {
        const up = await photo.upload(res.sku.id, photoUri);
        const photoErr = up.ok
          ? await app.setSkuPhoto({sku: res.sku.id, path: up.path})
          : up.error;
        if (photoErr) {
          app.say(`${s.photoFailed} · ${photoErr}`);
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
      const err = await app.rejectCatalogRequest({request: request.id, reason: why});
      setBusy(false);
      if (err) {
        if (isAlreadyDone(err)) {
          hapticSuccess();
          app.say(s.alreadyDone);
          onClose();
          return;
        }
        setBanner(`${s.notRejected} · ${err}`);
        return;
      }
      app.say(s.recentRejected);
      onClose();
    })();
  };

  return (
    <BottomSheet title={s.approveTitle} onClose={onClose}>
      <ScrollView
        style={sheetBody}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingBottom: Math.max(insets.bottom, space.x4),
        }}>
        <Stack gap="x4">
          {banner ? <Banner tone="bad" text={banner} /> : null}
          <Card>
            <Stack gap="x2">
              <T v="mono">{request.barcode}</T>
              <T v="caption" color="secondary" numberOfLines={1}>
                {`${request.requestedByName} · ${atTime(request.createdAt)}`}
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
                {photoUri ? s.photoAdded : s.photoAdd}
              </T>
            </View>

            <Field label={s.name} value={name} onChange={setName} />
            <Field
              label={s.code}
              value={code}
              onChange={t => {
                setCode(t.toUpperCase());
                setCodeError('');
              }}
              autoCapitalize="characters"
              error={codeError || undefined}
            />
            <Field
              label={s.perBoxLabel}
              value={pack}
              onChange={t => setPack(t.replace(/[^0-9]/g, ''))}
              keyboard="number-pad"
              returnKey="numeric"
            />

            <PrimaryButton
              label={s.approve.toUpperCase()}
              onPress={approve}
              busy={busy}
            />
            <BottomSheetAction
              label={`${s.reject}…`}
              kind="accent"
              onPress={() => setRejecting(true)}
            />
          </Stack>
        </Stack>
      </ScrollView>

      {rejecting ? (
        <BottomSheet title={s.rejectTitle} onClose={() => setRejecting(false)}>
          <T v="body" color="secondary">
            {s.rejectBody(request.name)}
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
  const [why, setWhy] = useState('');
  return (
    <Stack gap="x3">
      <Field
        label={s.rejectReason}
        value={why}
        onChange={setWhy}
        placeholder={s.rejectPlaceholder}
      />
      <PrimaryButton
        label={s.rejectCta.toUpperCase()}
        onPress={() => onReject(why.trim())}
        busy={busy}
        disabled={busy || why.trim().length < 3}
      />
    </Stack>
  );
};

const sheetBody = {maxHeight: 620};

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
});
