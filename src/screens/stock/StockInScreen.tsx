import React, {useCallback, useRef, useState} from 'react';
import {KeyboardAvoidingView, Platform, Text, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {skuPhotoUrl} from '../../lib/cloud';
import type {RootStackParamList} from '../../navigation/types';
import {useAppData, useAppUi} from '../../store/AppStore';
import type {Sku} from '../../store/types';
import {font, useThemedStyles, type Colors} from '../../theme';
import {EmptyWarn, PrimaryButton, Screen} from '../../ui/primitives';
import {CatalogPicker} from '../../ui/scan/CatalogPicker';
import {LinesList} from '../../ui/scan/LinesList';
import {ScanChrome} from '../../ui/scan/ScanChrome';
import {vibrateLight} from '../../utils/haptics';
import {InLineEditor, acceptInCode} from './InLineEditor';
import {
  closeInDraft,
  confirmRemoveLine,
  findFreshDraft,
  finishDoneSheet,
  finishInLine,
  useFlashBanner,
  useOfferDraft,
  useParamSheet,
  usePendingFirst,
  type PendingFirst,
} from './shared';

type Props = NativeStackScreenProps<RootStackParamList, 'StockIn'>;

export const StockInScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const ui = useAppUi();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();

  const appRef = useRef(app);
  appRef.current = app;

  const [sheetId, setSheetId] = useState<string | null>(null);
  const [editorSku, setEditorSku] = useState<Sku | null>(null);
  const [units, setUnits] = useState(1);
  const [boxes, setBoxes] = useState(1);
  const [pack, setPack] = useState(1);
  const [rackCode, setRackCode] = useState('');
  const [rackQuery, setRackQuery] = useState('');
  const [editorBusy, setEditorBusy] = useState(false);
  const [doneBusy, setDoneBusy] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const pendingBarcode = useRef('');
  const pendingFirst = useRef<PendingFirst | null>(null);
  const editorRef = useRef<Sku | null>(null);
  editorRef.current = editorSku;

  const canCreate = app.can('create_sheet');
  const paramSheetId = route.params?.sheetId;
  const paramRack = route.params?.rack;
  const sheet = sheetId ? app.sheetById(sheetId) : undefined;
  const liveLines = (sheet?.lines || []).filter(l => l.status !== 'cancelled');
  const lineUnits = liveLines.reduce((n, l) => n + l.qtyUnits, 0);
  const isBox = app.countMode === 'box';

  const paused = editorSku !== null || !!ui.actionSheet || !!ui.banner;

  const flashBanner = useFlashBanner(appRef as any);
  useParamSheet('in', paramSheetId, setSheetId, navigation, appRef as any, app.sheets as any);
  useOfferDraft('in', paramSheetId, sheetId, setSheetId, appRef as any, app.sheets as any);

  const openEditor = (sku: Sku) => {
    const a = appRef.current;
    const preset =
      paramRack && a.racks.some(r => r.code === paramRack) ? paramRack : '';
    pendingBarcode.current = '';
    setUnits(1);
    setBoxes(1);
    setPack(sku.pack >= 1 ? sku.pack : 1);
    setRackCode(preset);
    setRackQuery('');
    setEditorBusy(false);
    setEditorSku(sku);
    vibrateLight();
  };

  const closeEditor = () => {
    setEditorSku(null);
    setEditorBusy(false);
  };

  const openEditorRef = useRef(openEditor);
  openEditorRef.current = openEditor;

  const accept = (code: string) => {
    acceptInCode({appRef: appRef as any, editorRef: editorRef as any, actionSheet: ui.actionSheet, openEditor, flashBanner, pendingBarcode, navigation: navigation as any}, code);
  };

  const acceptRef = useRef(accept);
  acceptRef.current = accept;

  useFocusEffect(
    useCallback(() => {
      const code = pendingBarcode.current;
      if (!code) {
        return;
      }
      const sku = appRef.current.skuByBar(code);
      if (sku) {
        openEditorRef.current(sku);
      }
    }, []),
  );

  const finishAddLine = async (
    targetId: string,
    targetNumber: string,
    p: PendingFirst,
  ): Promise<void> => {
    await finishInLine(appRef as any, setEditorBusy, flashBanner, closeEditor, targetId, targetNumber, p);
  };

  const finishAddLineRef = useRef(finishAddLine);
  finishAddLineRef.current = finishAddLine;
  usePendingFirst('in', setSheetId, finishAddLineRef as any, pendingFirst, appRef as any, app.sheets as any);

  const addLine = async () => {
    if (!editorSku || editorBusy) {
      return;
    }
    const a = appRef.current;
    const rack = a.racks.find(r => r.code === rackCode);
    if (!rack) {
      return;
    }
    const qtyUnits = isBox ? boxes * pack : units;
    if (qtyUnits < 1) {
      return;
    }
    if (isBox && pack < 1) {
      return;
    }
    const current = sheetId ? a.sheetById(sheetId) : undefined;
    if (current) {
      const existing = (current.lines || []).find(
        l =>
          l.status === 'pending' &&
          l.skuId === editorSku.id &&
          l.rackId === rack.id &&
          l.packMode === isBox &&
          l.packQty === (isBox ? pack : editorSku.pack),
      );
      setEditorBusy(true);
      await finishAddLine(current.id, current.number, {
        beforeIds: [],
        skuId: editorSku.id,
        skuName: editorSku.name,
        rackId: rack.id,
        rackCode: rack.code,
        qtyUnits,
        packMode: isBox,
        packQty: isBox ? pack : editorSku.pack,
        boxCount: isBox ? boxes : null,
        beforeQty: existing?.qtyUnits || 0,
      });
      return;
    }
    const beforeIds = a.myDrafts().map(s => s.id);
    const args: PendingFirst = {
      beforeIds,
      skuId: editorSku.id,
      skuName: editorSku.name,
      rackId: rack.id,
      rackCode: rack.code,
      qtyUnits,
      packMode: isBox,
      packQty: isBox ? pack : editorSku.pack,
      boxCount: isBox ? boxes : null,
      beforeQty: 0,
    };
    setEditorBusy(true);
    const err = await a.createSheet({type: 'in'});
    if (err) {
      setEditorBusy(false);
      flashBanner('Not created', err);
      return;
    }
    const created = findFreshDraft(appRef as any, 'in', beforeIds);
    if (created) {
      setSheetId(created.id);
      await finishAddLine(created.id, created.number, args);
      return;
    }
    pendingFirst.current = args;
  };

  const removeLine = (lineId: string, name: string) => {
    confirmRemoveLine(appRef as any, removingId, setRemovingId, flashBanner, lineId, name);
  };

  const done = async () => {
    await finishDoneSheet(appRef as any, sheet as any, doneBusy, setDoneBusy, flashBanner, navigation as any);
  };

  const close = () => {
    closeInDraft(appRef as any, sheet as any, navigation);
  };

  if (!canCreate) {
    return (
      <Screen title="Stock In" onBack={() => navigation.goBack()}>
        <EmptyWarn text="You cannot create sheets." />
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.root, {paddingTop: insets.top}]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScanChrome
        title={`IN · ${sheet ? sheet.number : 'new'}`}
        sub={`${liveLines.length} lines · ${lineUnits} units`}
        paused={paused}
        hint={`Scan a box · ${isBox ? 'BOX' : 'UNIT'}`}
        onClose={close}
        onCode={code => acceptRef.current(code)}
      />
      {editorSku ? (
        <InLineEditor
          app={app}
          editorSku={editorSku}
          banner={ui.banner}
          units={units}
          boxes={boxes}
          pack={pack}
          rackCode={rackCode}
          rackQuery={rackQuery}
          editorBusy={editorBusy}
          onQty={setUnits}
          onBoxes={setBoxes}
          onPack={setPack}
          onRackCode={setRackCode}
          onRackQuery={setRackQuery}
          onAdd={() => {
            void addLine();
          }}
          onDiscard={closeEditor}
        />
      ) : (
        <>
          <CatalogPicker
            skus={app.skus}
            photoOf={s => skuPhotoUrl(s.imagePath)}
            onPick={s => accept(s.barcode)}
            right={s => app.totalOf(s.code)}
            ListHeaderComponent={
              <>
                {ui.banner ? (
                  <View style={styles.banner}>
                    <Text style={styles.bannerTitle}>{ui.banner.title}</Text>
                    <Text style={styles.bannerText}>{ui.banner.text}</Text>
                  </View>
                ) : null}
                <LinesList
                  lines={liveLines}
                  onRemove={removeLine}
                  busyLineId={removingId}
                />
              </>
            }
          />
          <View style={styles.footer}>
            <PrimaryButton
              label={
                doneBusy
                  ? 'WORKING…'
                  : `DONE · ${liveLines.length} ${liveLines.length === 1 ? 'LINE' : 'LINES'}`
              }
              onPress={() => {
                void done();
              }}
              disabled={liveLines.length === 0 || doneBusy}
            />
            <View style={{height: Math.max(insets.bottom, 8)}} />
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  banner: {backgroundColor: color.accent, paddingVertical: 12, paddingHorizontal: 16},
  bannerTitle: {fontFamily: font.extraBold, fontSize: 14, letterSpacing: 0.28, color: color.white},
  bannerText: {fontFamily: font.regular, fontSize: 12, color: color.white, marginTop: 2},
  footer: {backgroundColor: color.ground, paddingHorizontal: 18, paddingTop: 12, borderTopWidth: 1, borderTopColor: color.divider},
});
