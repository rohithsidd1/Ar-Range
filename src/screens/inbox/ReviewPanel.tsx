import React, {useState} from 'react';
import {Image, Pressable, ScrollView} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {useSkuPhoto} from '../../media/useSkuPhoto';
import {isAlreadyDone} from '../../lib/idempotent';
import {useAppData} from '../../store/AppStore';
import type {CatalogRequest} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {Icon} from '../../ui/Icon';
import {
  BottomSheet,
  BottomSheetAction,
  Banner,
  Card,
  Field,
  PrimaryButton,
  Stack,
} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {T} from '../../ui/T';
import {success as hapticSuccess} from '../../platform';
import {atTime} from './shared';
import {pressedStyle} from '../../platform';

/** Approve or reject a catalog request — BottomSheet. */
export const ReviewPanel = ({
  request,
  onClose,
}: {
  request: CatalogRequest;
  onClose: () => void;
}) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const {gutter} = useLayout();
  const photo = useSkuPhoto();
  const [name, setName] = useState(request.name);
  const [skuCode, setSkuCode] = useState(request.skuCode);
  const [pack, setPack] = useState(String(request.packQty));
  const [skuError, setSkuError] = useState('');
  const [banner, setBanner] = useState('');
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  const approve = () => {
    const packQty = parseInt(pack, 10) || 0;
    setBusy(true);
    setSkuError('');
    void (async () => {
      const res = await app.approveCatalogRequest({
        request: request.id,
        name: name.trim() || null,
        skuCode: skuCode.trim() || null,
        packQty: packQty || null,
      });
      setBusy(false);
      if (res.error) {
        if (isAlreadyDone(res.error)) {
          hapticSuccess();
          app.say('Already recorded');
          onClose();
          return;
        }
        if (/sku code/i.test(res.error)) setSkuError(res.error);
        else setBanner(`Not approved · ${res.error}`);
        return;
      }
      if (res.sku && photoUri) {
        const up = await photo.upload(res.sku.id, photoUri);
        if (!up.ok) {
          app.say(`Added, but the photo failed: ${up.error}`);
          onClose();
          return;
        }
        const photoErr = await app.setSkuPhoto({sku: res.sku.id, path: up.path});
        if (photoErr) {
          app.say(`Added, but the photo failed: ${photoErr}`);
          onClose();
          return;
        }
      }
      app.say(
        `${name.trim() || request.name} added. ${request.requestedByName} has been told.`,
      );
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
          app.say('Already recorded');
          onClose();
          return;
        }
        setBanner(`Not rejected · ${err}`);
        return;
      }
      app.say('Request rejected.');
      onClose();
    })();
  };

  return (
    <BottomSheet title="Item request" onClose={onClose}>
      <ScrollView
        style={{maxHeight: 620}}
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
              <T v="caption" color="secondary">
                {`by ${request.requestedByName} · ${atTime(request.createdAt)}`}
              </T>
              {request.note ? <T v="body">{request.note}</T> : null}
            </Stack>
          </Card>
          <Stack gap="x4">
            <Field label="Name" value={name} onChange={setName} />
            <Field
              label="SKU code"
              value={skuCode}
              onChange={t => {
                setSkuCode(t.toUpperCase());
                setSkuError('');
              }}
              autoCapitalize="characters"
              error={skuError || undefined}
            />
            <Field
              label="Units in each box"
              value={pack}
              onChange={t => setPack(t.replace(/[^0-9]/g, ''))}
              keyboard="number-pad"
            />
            <Pressable
              onPress={async () => {
                const uri = await photo.pick();
                if (uri) setPhotoUri(uri);
              }}
              accessibilityRole="button"
              accessibilityLabel="Add item photo"
              android_ripple={{color: color.divider}}
              style={({pressed}) => [
                styles.photoBox,
                pressedStyle('icon')({pressed}),
              ]}>
              {photoUri ? (
                <Image source={{uri: photoUri}} style={styles.photoImg} />
              ) : (
                <Stack gap="x2" style={styles.photoEmpty}>
                  <Icon name="image" size={32} color={color.n600} />
                  <T v="caption" color="secondary" align="center">
                    {`Add photo (${photoUri ? '' : 'optional'})`.trim()}
                  </T>
                </Stack>
              )}
            </Pressable>
            <PrimaryButton label="APPROVE" onPress={approve} busy={busy} />
            <BottomSheetAction
              label="Reject…"
              kind="accent"
              onPress={() => setRejecting(true)}
            />
          </Stack>
        </Stack>
      </ScrollView>
      {rejecting ? (
        <BottomSheet
          title="Reject request?"
          onClose={() => setRejecting(false)}>
          <T v="body" color="secondary">
            {`${request.name} stays out of the catalog. The requester is told why.`}
          </T>
          <RejectForm busy={busy} onReject={reject} />
        </BottomSheet>
      ) : null}
    </BottomSheet>
  );
};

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
        label="Reason"
        value={why}
        onChange={setWhy}
        placeholder="What should change?"
      />
      <PrimaryButton
        label="REJECT REQUEST"
        onPress={() => onReject(why.trim())}
        busy={busy}
        disabled={why.trim().length < 3}
      />
    </Stack>
  );
};

const makeStyles = (color: Colors) => ({
  photoBox: {
    height: 96,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.sunken,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  photoImg: {width: 96, height: 96},
  photoEmpty: {alignItems: 'center' as const},
});