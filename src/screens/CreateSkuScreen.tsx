import {useGo} from '../navigation/go';
import React, {useEffect, useState} from 'react';
import {Pressable, ScrollView, View} from 'react-native';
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
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {KeyboardShell, pressedStyle, scrollDefaults, tapLight} from '../platform';
import {SkuPhotoBlock} from './inventory/SkuPhotoBlock';
import {invStrings as s} from './inventory/strings';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateSku'>;

/**
 * CREATE / EDIT / REQUEST ITEM — one screen in three modes.
 *
 * Matched to `15 — New item` and `15 — Request item` in
 * `design/pages/06-staff-inventory.html` (renders:
 * `design/renders/step9/15-*.png`):
 *
 *   create   `15 — New item`      child header, the four fields, the photo
 *                                  pick, `Create item`
 *   edit     (no frame; the same form with the barcode locked and the
 *            existing photo in place) `Save item`
 *   request  `15 — Request item`  child header, a `Goes to <manager>` banner
 *                                  INSTEAD of the photo, `Send request`
 *
 * The fields are not in a card: the frame draws each label over its own 48
 * box on the body column, 16 apart. The barcode box carries the scan glyph
 * inside it, flush right, on its own 48 square — the same affordance the
 * search field uses.
 */
export const CreateSkuScreen = ({navigation, route}: Props) => {
  const go = useGo();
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
  const isEdit = !!existing;
  const showPhoto = !isRequest && !isEdit;

  useEffect(() => {
    if (existing || !passedBarcode) return;
    setBarcode(passedBarcode);
    setError('');
  }, [existing, passedBarcode]);

  const title = isRequest
    ? s.requestItemTitle
    : isEdit
      ? s.editItemTitle
      : s.createItemTitle;

  const header = (
    <AppHeader
      variant="child"
      title={title}
      onBack={() => navigation.goBack()}
      closeIcon="x"
    />
  );

  const deny = (body: string) => (
    <View style={styles.root}>
      {header}
      <EmptyState icon="alert-triangle" title={s.notAllowedTitle} body={body} />
    </View>
  );

  if (isRequest && !app.can('request_catalog') && !app.can('create_sku')) {
    return deny(s.notAllowedBody);
  }
  if (isEdit && !app.can('edit_sku')) {
    return deny(s.notAllowedBody);
  }
  if (!isRequest && !isEdit && !app.can('create_sku')) {
    return deny(s.notAllowedBody);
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
    app.say(s.itemRequested);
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
          app.say(`${s.saveItem}. ${up.error}`);
          navigation.goBack();
          return;
        }
        const photoErr = await app.setSkuPhoto({sku: created.id, path: up.path});
        if (photoErr) app.say(`${s.saveItem}. ${photoErr}`);
      }
    }
    navigation.goBack();
  };

  const barcodeEditable = isRequest ? !passedBarcode : !isEdit;
  const scanGlyph = (
    <Pressable
      onPress={() => {
        tapLight();
        go('FindScan', {fill: 'CreateSku'});
      }}
      hitSlop={0}
      accessibilityRole="button"
      accessibilityLabel={s.scanBarcode}
      style={state => [styles.fieldGlyph, pressedStyle('pill')(state)]}>
      <Icon name="scan-line" size={20} color={color.ink} />
    </Pressable>
  );

  return (
    <View style={styles.root}>
      {header}
      <KeyboardShell style={styles.body}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          {...scrollDefaults}
          contentContainerStyle={[
            styles.body,
            {paddingHorizontal: gutter, paddingBottom: space.x6},
          ]}>
          {/*
            `15 — Request item` opens with a card naming who approves the
            request, and drops the photo block: a floor manager is describing
            an item they cannot create, so a photo of it is not theirs to take.
          */}
          {isRequest ? (
            <Card gapless>
              <View style={styles.banner}>
                <View style={styles.bannerDisc}>
                  <Icon name="send" size={20} color={color.statusText.blue} />
                </View>
                <T v="h3" numberOfLines={1}>
                  {s.goesTo(s.yourManager)}
                </T>
              </View>
            </Card>
          ) : null}

          <Field
            label={s.barcode}
            value={barcode}
            onChange={t => {
              setBarcode(t);
              setError('');
            }}
            autoCapitalize="none"
            autoCorrect={false}
            editable={barcodeEditable}
            trailing={barcodeEditable ? scanGlyph : undefined}
          />
          <Field
            label={s.name}
            value={name}
            onChange={t => {
              setName(t);
              setError('');
            }}
          />
          <View style={styles.pair}>
            <View style={styles.pairCol}>
              <Field
                label={s.code}
                value={code}
                onChange={t => {
                  setCode(t.toUpperCase());
                  setError('');
                }}
                autoCapitalize="characters"
                autoCorrect={false}
                editable={!isEdit}
              />
            </View>
            <View style={styles.pairCol}>
              <Field
                label={s.perBoxField}
                value={pack}
                onChange={t => {
                  setPack(t.replace(/[^0-9]/g, ''));
                  setError('');
                }}
                keyboard="number-pad"
                returnKey="numeric"
              />
            </View>
          </View>

          {isEdit || showPhoto ? (
            <SkuPhotoBlock
              sku={existing}
              uri={photoUri}
              onPick={async () => {
                const uri = await photo.pick();
                if (uri) setPhotoUri(uri);
              }}
            />
          ) : null}

          {error ? <Banner tone="bad" text={error} /> : null}
        </ScrollView>
      </KeyboardShell>
      <BottomBar>
        <PrimaryButton
          label={isRequest ? s.sendRequest : isEdit ? s.saveItem : s.createItem}
          onPress={isRequest ? sendRequest : save}
          busy={busy}
        />
      </BottomBar>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {flex: 1, paddingTop: space.x4, gap: space.x4},
  /** `15 — New item`'s Code and Per box sit side by side, 12 apart. */
  pair: {flexDirection: 'row' as const, gap: space.x3},
  pairCol: {flex: 1, minWidth: 0},
  /** The scan glyph: a 48 square flush at the field's right edge. */
  fieldGlyph: {
    width: 48,
    height: 48,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  banner: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  /** The request banner's 36 px tinted circle. */
  bannerDisc: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: color.tint.blue,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});
