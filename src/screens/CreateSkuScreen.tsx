import {useGo} from '../navigation/go';
import React, {useEffect, useState} from 'react';
import {Pressable, View} from 'react-native';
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
  Screen,
  Stack,
} from '../ui/primitives';
import {T} from '../ui/T';
import {pressedStyle, tapLight} from '../platform';
import {SkuPhotoBlock} from './inventory/SkuPhotoBlock';
import {RackMultiSelect} from './inventory/RackMultiSelect';
import {useStrings} from '../i18n/useStrings';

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
  const t = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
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
  const isCreate = !isRequest && !isEdit;
  const [selectedRacks, setSelectedRacks] = useState<string[]>([]);

  useEffect(() => {
    if (existing || !passedBarcode) return;
    setBarcode(passedBarcode);
    setError('');
  }, [existing, passedBarcode]);

  const title = isRequest
    ? t('invRequestItemTitle')
    : isEdit
      ? t('invEditItemTitle')
      : t('invCreateItemTitle');

  const header = (
    <AppHeader
      variant="child"
      title={title}
      onBack={() => navigation.goBack()}
      closeIcon="x"
    />
  );

  const deny = (body: string) => (
    <Screen keyboard header={header}>
      <EmptyState icon="alert-triangle" title={t('invNotAllowedTitle')} body={body} />
    </Screen>
  );

  if (isRequest && !app.can('request_catalog') && !app.can('create_sku')) {
    return deny(t('invNotAllowedBody'));
  }
  if (isEdit && !app.can('edit_sku')) {
    return deny(t('invNotAllowedBody'));
  }
  if (!isRequest && !isEdit && !app.can('create_sku')) {
    return deny(t('invNotAllowedBody'));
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
    app.say(t('invItemRequested'));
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
      : await app.addSku({
          barcode,
          name,
          code,
          pack: parseInt(pack, 10) || 0,
          racks: selectedRacks,
        });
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
          app.say(t('invPhotoSaveErrorFmt', {reason: up.error}));
          navigation.goBack();
          return;
        }
        const photoErr = await app.setSkuPhoto({sku: created.id, path: up.path});
        if (photoErr) app.say(t('invPhotoSaveErrorFmt', {reason: photoErr}));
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
      accessibilityLabel={t('invScanBarcode')}
      style={state => [styles.fieldGlyph, pressedStyle('pill')(state)]}>
      <Icon name="scan-line" size={20} color={color.ink} />
    </Pressable>
  );

  /**
   * The action bar, FIXED, in `Screen`'s `footer` slot.
   *
   * It was a child of `Screen`, so it was inside the body's scroll: it sat
   * directly under the photo block with its hairline cutting across that block's
   * bottom border, and the rest of the screen below it was dead surface. On a
   * form, the button that commits the form is the one control that must not move
   * — a floor manager filling four fields should not have to scroll to reach
   * `Create item`, and the button should not slide out from under their thumb
   * when they do.
   *
   * `BottomBar` carries its own hairline and bottom clearance, so the body does
   * not also need one: `bodyBottom` goes to `space.x0`, as on the stock screens.
   */
  const actionBar = (
    <BottomBar>
      <PrimaryButton
        label={isRequest ? t('invSendRequest') : isEdit ? t('invSaveItem') : t('invCreateItem')}
        onPress={isRequest ? sendRequest : save}
        busy={busy}
        disabled={isCreate && selectedRacks.length === 0}
      />
    </BottomBar>
  );

  // Round 12: the shell is `Screen`. `keyboard` because this form is mostly
  // `Field`s, and the 16 under the header hairline comes from the primitive.
  return (
    <Screen keyboard bodyBottom={space.x0} footer={actionBar} header={header}>
      <Stack gap="x4">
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
                <T v="h3" numberOfLines={2} style={styles.bannerText}>
                  {t('invGoesToFmt', {who: t('invYourManager')})}
                </T>
              </View>
            </Card>
          ) : null}

          <Field
            label={t('invBarcode')}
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
            label={t('invName')}
            value={name}
            onChange={t => {
              setName(t);
              setError('');
            }}
          />
          <View style={styles.pair}>
            <View style={styles.pairCol}>
              <Field
                label={t('invCode')}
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
                label={t('invPerBoxField')}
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

          {isCreate ? (
            <View>
              <T v="caption" color="secondary">
                {t('invPickRacks')}
              </T>
              <RackMultiSelect
                racks={app.racks}
                selected={selectedRacks}
                onToggle={id =>
                  setSelectedRacks(prev =>
                    prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id],
                  )
                }
              />
              {selectedRacks.length === 0 ? (
                <T v="caption" color="secondary">
                  {t('invRacksRequired')}
                </T>
              ) : null}
            </View>
          ) : null}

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
      </Stack>
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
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
  bannerText: {flex: 1, minWidth: 0},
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
