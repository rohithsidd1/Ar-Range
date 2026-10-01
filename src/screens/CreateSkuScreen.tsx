import React, {useEffect, useState} from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import {useSkuPhoto} from '../media/useSkuPhoto';
import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {Icon} from '../ui/Icon';
import {
  AppHeader,
  Banner,
  BottomBar,
  Card,
  EmptyState,
  Field,
  PrimaryButton,
  Stack,
  TextButton,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {SkuPhoto} from '../ui/SkuPhoto';
import {T} from '../ui/T';
import {vibrateLight} from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateSku'>;

/**
 * Inventory — CreateSku, all three modes (create / edit / request).
 * Flow screen: the single CTA lives in the BottomBar.
 */
export const CreateSkuScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const isRequest = route.params?.mode === 'request';
  const editCode = isRequest ? undefined : route.params?.editCode;
  const existing = editCode ? app.skuByCode(editCode) : undefined;
  const passedBarcode = route.params?.barcode;
  const [barcode, setBarcode] = useState(existing?.barcode || passedBarcode || '');
  const [name, setName] = useState(existing?.name || '');
  const [code, setCode] = useState(existing?.code || '');
  const [pack, setPack] = useState(existing ? String(existing.pack) : '1');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const photo = useSkuPhoto();
  const showPhotoPick = !isRequest && !existing;

  useEffect(() => {
    if (existing || !passedBarcode) return;
    setBarcode(passedBarcode);
    setError('');
  }, [existing, passedBarcode]);

  const title = isRequest ? 'Request item' : existing ? 'Edit item' : 'New item';
  const sub = isRequest ? 'Sent to your manager' : 'Catalog';

  const header = (
    <AppHeader title={title} sub={sub} onBack={() => navigation.goBack()} />
  );

  if (isRequest && !app.can('request_catalog') && !app.can('create_sku')) {
    return (
      <View style={styles.root}>
        {header}
        <EmptyState
          icon="alert-triangle"
          title="Not allowed"
          body="You cannot request items."
        />
      </View>
    );
  }
  if (!isRequest && existing && !app.can('edit_sku')) {
    return (
      <View style={styles.root}>
        {header}
        <EmptyState
          icon="alert-triangle"
          title="Not allowed"
          body="You cannot edit items."
        />
      </View>
    );
  }
  if (!isRequest && !existing && !app.can('create_sku')) {
    return (
      <View style={styles.root}>
        {header}
        <EmptyState
          icon="alert-triangle"
          title="Not allowed"
          body="You cannot create items."
        />
      </View>
    );
  }

  const sendRequest = async () => {
    if (busy) return;
    setBusy(true);
    const err = await app.requestCatalogItem({
      barcode,
      name,
      skuCode: code.trim() ? code.trim() : null,
      packQty: parseInt(pack, 10) || 1,
    });
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    app.say("Sent. You'll be told when it's approved.");
    navigation.goBack();
  };

  const save = async () => {
    if (busy) return;
    setBusy(true);
    const err = existing
      ? await app.updateSku({
          id: existing.id,
          name,
          pack: parseInt(pack, 10) || 0,
        })
      : await app.addSku({barcode, name, code, pack: parseInt(pack, 10) || 0});
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    if (!existing && photoUri) {
      const created = app.skuByBar(barcode.trim());
      if (created) {
        const up = await photo.upload(created.id, photoUri);
        if (!up.ok) {
          app.say(`Saved, but the photo failed: ${up.error}`);
          navigation.goBack();
          return;
        }
        const photoErr = await app.setSkuPhoto({sku: created.id, path: up.path});
        if (photoErr) app.say(`Saved, but the photo failed: ${photoErr}`);
      }
    }
    navigation.goBack();
  };

  const barcodeEditable = isRequest ? !passedBarcode : !existing;

  return (
    <View style={styles.root}>
      {header}
      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          contentContainerStyle={{
            paddingHorizontal: gutter,
            paddingBottom: space.x6,
          }}>
          <Card>
            <View style={styles.formRow}>
              {existing ? (
                <View style={styles.photoCol}>
                  <SkuPhoto sku={existing} size={96} editable />
                </View>
              ) : showPhotoPick ? (
                <View style={styles.photoCol}>
                  <Pressable
                    onPress={async () => {
                      const uri = await photo.pick();
                      if (uri) setPhotoUri(uri);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Add item photo"
                    android_ripple={{color: color.divider}}
                    style={state => [
                      styles.photoBox,
                      Platform.OS === 'ios' && state.pressed && {opacity: 0.72},
                    ]}>
                    {photoUri ? (
                      <Image source={{uri: photoUri}} style={styles.photoImg} />
                    ) : (
                      <>
                        <Icon name="image" size={24} color={color.n600} />
                        <T v="caption" color="secondary" align="center">
                          Add photo
                        </T>
                      </>
                    )}
                  </Pressable>
                  {photoUri ? (
                    <T v="caption" color="secondary">
                      Photo picked — uploads on save.
                    </T>
                  ) : null}
                </View>
              ) : null}
              <View style={styles.fieldsCol}>
                <Stack gap="x4">
                  <Field
                    label="Barcode"
                    value={barcode}
                    onChange={t => {
                      setBarcode(t);
                      setError('');
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={barcodeEditable}
                    aside={
                      barcodeEditable ? (
                        <TextButton
                          label="SCAN"
                          onPress={() => {
                            vibrateLight();
                            navigation.navigate('FindScan', {fill: 'CreateSku'});
                          }}
                        />
                      ) : undefined
                    }
                  />
                  <Field
                    label="Name"
                    value={name}
                    onChange={t => {
                      setName(t);
                      setError('');
                    }}
                  />
                  <Field
                    label="SKU code — optional"
                    value={code}
                    onChange={t => {
                      setCode(t.toUpperCase());
                      setError('');
                    }}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    editable={!existing}
                  />
                  <Field
                    label="Units in each box"
                    value={pack}
                    onChange={t => {
                      setPack(t.replace(/[^0-9]/g, ''));
                      setError('');
                    }}
                    keyboard="number-pad"
                  />
                </Stack>
              </View>
            </View>
          </Card>
          <T v="caption" color="secondary">
            {isRequest
              ? 'Your manager approves it into the catalog. The barcode stays blocked until then.'
              : existing
                ? 'Barcode and SKU code stay. Name and pack write to the catalog.'
                : 'Your own short name, like ARIEL-1KG. Leave blank to use the barcode.'}
          </T>
          {error ? <Banner tone="bad" text={error} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
      <BottomBar>
        <PrimaryButton
          label={isRequest ? 'SEND REQUEST' : 'SAVE ITEM'}
          onPress={isRequest ? sendRequest : save}
          busy={busy}
        />
      </BottomBar>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1},
  formRow: {flexDirection: 'row' as const, gap: space.x4},
  photoCol: {width: 96, gap: space.x2},
  photoBox: {
    width: 96,
    height: 96,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.n200,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: space.x1,
  },
  photoImg: {width: 96, height: 96},
  fieldsCol: {flex: 1, minWidth: 0},
});