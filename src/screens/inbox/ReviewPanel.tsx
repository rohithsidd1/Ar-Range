import React, {useState} from 'react';
import {Alert, Pressable, Text, View} from 'react-native';

import {useSkuPhoto} from '../../media/useSkuPhoto';
import {isAlreadyDone} from '../../lib/idempotent';
import {useAppData, useAppUi} from '../../store/AppStore';
import type {CatalogRequest} from '../../store/types';
import {useThemedStyles} from '../../theme';
import {Field, PrimaryButton} from '../../ui/primitives';
import {ReasonSheet} from '../../ui/ReasonSheet';
import {vibrateSuccess} from '../../utils/haptics';
import {atTime, BackRow, makeStyles} from './shared';

export const ReviewPanel = ({
  request,
  onClose,
}: {
  request: CatalogRequest;
  onClose: () => void;
}) => {
  const app = useAppData();
  const ui = useAppUi();
  const styles = useThemedStyles(makeStyles);
  const photo = useSkuPhoto();
  const [name, setName] = useState(request.name);
  const [skuCode, setSkuCode] = useState(request.skuCode);
  const [pack, setPack] = useState(String(request.packQty));
  const [skuError, setSkuError] = useState('');
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  const approve = () => {
    const packQty = parseInt(pack, 10) || 0;
    Alert.alert('Approve?', `Create ${name.trim() || request.name} in the catalog?`, [
      {text: 'CANCEL', style: 'cancel'},
      {
        text: 'APPROVE',
        onPress: async () => {
          setBusy(true);
          setSkuError('');
          const res = await app.approveCatalogRequest({
            request: request.id,
            name: name.trim() || null,
            skuCode: skuCode.trim() || null,
            packQty: packQty || null,
          });
          setBusy(false);
          if (res.error) {
            if (isAlreadyDone(res.error)) {
              vibrateSuccess();
              app.say('Already recorded');
              onClose();
              return;
            }
            if (/sku code/i.test(res.error)) {
              setSkuError(res.error);
            } else {
              app.setBanner({title: 'Not approved', text: res.error});
            }
            return;
          }
          if (res.sku && photoUri) {
            const up = await photo.upload(res.sku.id, photoUri);
            if (!up.ok) {
              app.say(`Added, but the photo failed: ${up.error}`);
              onClose();
              return;
            }
            const photoErr = await app.setSkuPhoto({
              sku: res.sku.id,
              path: up.path,
            });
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
        },
      },
    ]);
  };

  const reject = (reason: string) => {
    void (async () => {
      setBusy(true);
      const err = await app.rejectCatalogRequest({
        request: request.id,
        reason,
      });
      setBusy(false);
      if (err) {
        if (isAlreadyDone(err)) {
          vibrateSuccess();
          app.say('Already recorded');
          onClose();
          return;
        }
        app.setBanner({title: 'Not rejected', text: err});
        return;
      }
      app.say('Request rejected.');
      onClose();
    })();
  };

  return (
    <>
      <BackRow onBack={onClose} />
      {ui.banner ? (
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>{ui.banner.title}</Text>
          <Text style={styles.bannerText}>{ui.banner.text}</Text>
        </View>
      ) : null}
      <View style={styles.panelHead}>
        <Text style={styles.barcode}>{request.barcode}</Text>
        <Text style={styles.meta}>
          by {request.requestedByName} · {atTime(request.createdAt)}
        </Text>
        {request.note ? <Text style={styles.note}>{request.note}</Text> : null}
      </View>
      <View style={styles.form}>
        <Field label="Name" value={name} onChangeText={setName} />
        <View style={{height: 14}} />
        <Field
          label="SKU code"
          value={skuCode}
          onChangeText={t => {
            setSkuCode(t.toUpperCase());
            setSkuError('');
          }}
          autoCapitalize="characters"
        />
        {skuError ? <Text style={styles.skuError}>{skuError}</Text> : null}
        <View style={{height: 14}} />
        <Field
          label="Units in each box"
          value={pack}
          onChangeText={t => setPack(t.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
        />
        <View style={{height: 14}} />
        <Pressable
          onPress={async () => {
            const uri = await photo.pick();
            if (uri) setPhotoUri(uri);
          }}
          style={styles.photoBtn}>
          <Text style={styles.photoTxt}>
            {photoUri ? 'CHANGE PHOTO' : 'ADD PHOTO'}
          </Text>
        </Pressable>
        <View style={{height: 14}} />
        <PrimaryButton
          label={busy ? 'WORKING…' : 'APPROVE'}
          onPress={approve}
          disabled={busy}
        />
        <View style={{height: 8}} />
        <Pressable
          onPress={busy ? undefined : () => setRejecting(true)}
          disabled={busy}
          style={styles.rejectBtn}>
          <Text style={styles.rejectTxt}>REJECT</Text>
        </Pressable>
      </View>
      {rejecting ? (
        <ReasonSheet
          title="Reject request?"
          body={`${request.name} stays out of the catalog. The requester is told why.`}
          confirmLabel="REJECT REQUEST"
          busy={busy}
          onConfirm={reject}
          onKeep={() => setRejecting(false)}
        />
      ) : null}
    </>
  );
};
