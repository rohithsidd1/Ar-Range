import React, {useEffect, useRef, useState} from 'react';
import {KeyboardAvoidingView, Platform, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {RootStackParamList} from '../../navigation/types';
import {useAppData, useAppUi} from '../../store/AppStore';
import type {Sku} from '../../store/types';
import {useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {
  AppHeader,
  Banner,
  BottomBar,
  EmptyState,
  PrimaryButton,
  Stack,
} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {CatalogPicker} from '../../ui/scan/CatalogPicker';
import {LinesList} from '../../ui/scan/LinesList';
import {ScanChrome} from '../../ui/scan/ScanChrome';
import {vibrateError, vibrateLight} from '../../utils/haptics';
import {OutLineEditor, addOutLine, finishOutLine} from './OutLineEditor';
import {RackPickerPanel} from './RackPickerPanel';
import {
  closeOutDraft,
  confirmRemoveLine,
  finishDoneSheet,
  useFlashBanner,
  useOfferDraft,
  useParamSheet,
  usePendingFirst,
  type PendingFirst,
} from './shared';

type Props = NativeStackScreenProps<RootStackParamList, 'StockOut'>;

/** Stock Out — a flow screen, so the single CTA lives in the BottomBar. */
export const StockOutScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const ui = useAppUi();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const insets = useSafeAreaInsets();

  const appRef = useRef(app);
  appRef.current = app;

  const [sheetId, setSheetId] = useState<string | null>(null);
  const [pickerSku, setPickerSku] = useState<Sku | null>(null);
  const [editor, setEditor] = useState<{sku: Sku; rackCode: string} | null>(
    null,
  );
  const [units, setUnits] = useState(1);
  const [boxes, setBoxes] = useState(1);
  const [pack, setPack] = useState(1);
  const [editorBusy, setEditorBusy] = useState(false);
  const [doneBusy, setDoneBusy] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const pendingFirst = useRef<PendingFirst | null>(null);
  const skuOpened = useRef(false);
  const editorRef = useRef(false);

  const canCreate = app.can('create_sheet');
  const paramSheetId = route.params?.sheetId;
  const paramSku = route.params?.sku;
  const paramRack = route.params?.rack;
  const sheet = sheetId ? app.sheetById(sheetId) : undefined;
  const liveLines = (sheet?.lines || []).filter(l => l.status !== 'cancelled');
  const lineUnits = liveLines.reduce((n, l) => n + l.qtyUnits, 0);
  const isBox = app.countMode === 'box';

  const panelOpen = pickerSku !== null || editor !== null;
  editorRef.current = panelOpen;
  const paused = panelOpen || !!ui.actionSheet || !!ui.banner;

  const preRack =
    paramRack && app.racks.some(r => r.code === paramRack) ? paramRack : '';

  const flashBanner = useFlashBanner(appRef as any);
  useParamSheet('out', paramSheetId, setSheetId, navigation, appRef as any, app.sheets as any);
  useOfferDraft('out', paramSheetId, sheetId, setSheetId, appRef as any, app.sheets as any);

  const openPicker = (sku: Sku) => {
    setEditor(null);
    setPickerSku(sku);
    vibrateLight();
  };

  const openEditor = (sku: Sku, rackCode: string) => {
    setUnits(1);
    setBoxes(1);
    setPack(sku.pack >= 1 ? sku.pack : 1);
    setEditorBusy(false);
    setEditor({sku, rackCode});
    vibrateLight();
  };

  const accept = (code: string) => {
    const a = appRef.current;
    if (editorRef.current || ui.actionSheet) {
      return;
    }
    vibrateLight();
    const sku = a.skuByBar(code);
    if (!sku) {
      vibrateError();
      flashBanner(
        'Refused · unknown code',
        `${code} was never received. Items are not created on the way out.`,
      );
      return;
    }
    openPicker(sku);
  };

  const acceptRef = useRef(accept);
  acceptRef.current = accept;

  useEffect(() => {
    if (skuOpened.current || !paramSku) {
      return;
    }
    const sku = appRef.current.skuByBar(paramSku);
    if (!sku) {
      return;
    }
    skuOpened.current = true;
    setPickerSku(sku);
  }, [app.skus, paramSku]);

  const finishAddLine = async (
    targetId: string,
    targetNumber: string,
    p: PendingFirst,
  ): Promise<void> => {
    await finishOutLine({appRef: appRef as any, editor, editorBusy, isBox, units, boxes, pack, sheetId, setEditorBusy, setEditor, setSheetId, pendingFirst, flashBanner}, targetId, targetNumber, p);
  };

  const finishAddLineRef = useRef(finishAddLine);
  finishAddLineRef.current = finishAddLine;
  usePendingFirst('out', setSheetId, finishAddLineRef as any, pendingFirst, appRef as any, app.sheets as any);

  const addLine = async () => {
    await addOutLine({appRef: appRef as any, editor, editorBusy, isBox, units, boxes, pack, sheetId, setEditorBusy, setEditor, setSheetId, pendingFirst, flashBanner});
  };

  const removeLine = (lineId: string, name: string) => {
    confirmRemoveLine(appRef as any, removingId, setRemovingId, flashBanner, lineId, name);
  };

  const done = async () => {
    await finishDoneSheet(appRef as any, sheet as any, doneBusy, setDoneBusy, flashBanner, navigation as any);
  };

  const close = () => {
    closeOutDraft(appRef as any, sheet as any, navigation, flashBanner);
  };

  if (!canCreate) {
    return (
      <View style={styles.root}>
        <AppHeader title="Stock out" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-triangle"
          title="Not allowed"
          body="You cannot create sheets."
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.root, {paddingTop: insets.top}]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScanChrome
        title={`OUT · ${sheet ? sheet.number : 'new'}`}
        sub={`${liveLines.length} lines · ${lineUnits} units`}
        paused={paused}
        pausedReason="Close a panel to resume scanning."
        hint="Scan an item to take out"
        onClose={close}
        onCode={code => acceptRef.current(code)}
        onRackLabel={() => app.say("That's a rack label. Scan an item.")}
      />
      {editor ? (
        <OutLineEditor
          app={app}
          editor={editor}
          units={units}
          boxes={boxes}
          pack={pack}
          editorBusy={editorBusy}
          onQty={setUnits}
          onBoxes={setBoxes}
          onPack={setPack}
          onAdd={() => {
            void addLine();
          }}
          onDiscard={() => setEditor(null)}
        />
      ) : pickerSku ? (
        <RackPickerPanel
          app={app}
          pickerSku={pickerSku}
          preRack={preRack}
          onOpenEditor={openEditor}
          onClose={() => setPickerSku(null)}
        />
      ) : (
        <>
          <CatalogPicker
            skus={app.skus}
            onPick={s => accept(s.barcode)}
            right={s =>
              app.racks.reduce(
                (n, r) => n + (app.stock[r.code]?.[s.code]?.available || 0),
                0,
              )
            }
            rightSub={s => {
              const avail = app.racks.reduce(
                (n, r) => n + (app.stock[r.code]?.[s.code]?.available || 0),
                0,
              );
              const onHand = app.totalOf(s.code);
              return avail !== onHand ? `on hand ${onHand}` : null;
            }}
            contentContainerStyle={{
              paddingHorizontal: gutter,
              paddingBottom: space.x6,
            }}
            ListHeaderComponent={
              <Stack gap="x4">
                {ui.banner ? (
                  <Banner tone="bad" text={`${ui.banner.title} · ${ui.banner.text}`} />
                ) : null}
                <LinesList
                  lines={liveLines}
                  onRemove={removeLine}
                  busyLineId={removingId}
                />
              </Stack>
            }
          />
          <BottomBar>
            <PrimaryButton
              label={`Done · ${liveLines.length} ${
                liveLines.length === 1 ? 'line' : 'lines'
              }`}
              tone="accent"
              onPress={() => {
                void done();
              }}
              busy={doneBusy}
              disabled={liveLines.length === 0}
            />
          </BottomBar>
        </>
      )}
    </KeyboardAvoidingView>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
});
