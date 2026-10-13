import {useGo} from '../../navigation/go';
import React, {useState} from 'react';
import {View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../../navigation/types';
import {useAppData, useAppUi} from '../../store/AppStore';
import {useLiveReload} from '../../store/useCloudRefresh';
import {useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {
  AppHeader,
  BottomBar,
  EmptyState,
  PrimaryButton,
  Stack,
  Screen,
} from '../../ui/primitives';
import {CatalogPicker} from '../../ui/scan/CatalogPicker';
import {LinesList} from '../../ui/scan/LinesList';
import {InLineEditor} from './InLineEditor';
import {ModeToggle, ParcelOpener, ParcelProgress} from './ParcelPanel';
import {RackRequestSheet} from './RackRequestSheet';
import {AddAnotherItem, PickerChips, RefusalCard} from './StockPieces';
import {confirm, tapLight} from '../../platform';
import {AddItemsSheet} from './AddItemsSheet';
import {BacklogAddPanel} from './BacklogPanel';
import {ReadyCard} from './StockStates';
import {DraftResumeSheet} from './StockSheets';
import {StockBody, StockHeader} from './StockBody';
import {useStockIn} from './useStockIn';
import {useStrings} from '../../i18n/useStrings';

type Props = NativeStackScreenProps<RootStackParamList, 'StockIn'>;

/**
 * Stock In — `20 — *` (`design/renders/step8/20-*.png`).
 *
 * The child-header frame: caption row, scan block, lines, one bottom bar. The
 * bar's pill is the two-line one the frames draw — `Done` over
 * `3 lines, 170 units` — disabled while the sheet is empty.
 *
 * `Done` opens the sheet and stays put: `20 — Done, assign` draws the picker
 * chooser inline, not on a new screen, so the CTA hands over to that state and
 * only an actual assignment moves on to the sheet detail.
 *
 * The behaviour is the old screen's — the same store actions, the same
 * draft-resume offer and the same close rule (an inward draft keeps its lines;
 * only an outward one offers to release them). All of it lives in
 * `useStockIn`; this file is the frame.
 */
export const StockInScreen = ({navigation, route}: Props) => {
  const t = useStrings();
  const go = useGo();
  const app = useAppData();
  const ui = useAppUi();
  const styles = useThemedStyles(makeStyles);
  const live = useLiveReload(true, 'sheets');
  const [query, setQuery] = useState('');
  /**
   * The search field, so `Add another item` can hand the user to it. The field
   * is the ONLY way into the catalog once the sheet has a line, so it has to be
   * reachable from the body as well as from under the plate.
   */
  /**
   * The catalog sheet. It is a SHEET because it is a mode, not content, and
   * because the lines it would sit beside are destructive: a line card's tap
   * removes that line and a catalog card's tap adds one, so as siblings in one
   * scroll they were the same card with the same gesture and opposite outcomes.
   * The `Lines` heading's `+` is the only door between them.
   */
  const [browsing, setBrowsing] = useState(false);

  const flow = useStockIn(
    navigation,
    route.params?.sheetId,
    route.params?.rack,
    !!ui.banner,
  );
  const {
    sheet,
    lines,
    lineUnits,
    busy,
    assignBusy,
    assigning,
    picker,
    free,
    offer,
    clearOffer,
    continueDraft,
    accept,
    refusal,
    clearRefusal,
    editor,
    requesting,
    closeRackRequest,
    submitRackRequest,
    addLine,
    removeLine,
    finish,
    assign,
    close,
    canFinish,
    scanMode,
    setScanMode,
    opener,
    setOpenerExpected,
    closeOpener,
    openParcelFromOpener,
    activeParcel,
    parcelScanned,
    sealParcel,
    sealBusy,
    cancelParcel,
  } = flow;

  if (!app.can('create_sheet')) {
    return (
      <Screen
        keyboard
        header={
          <AppHeader
            variant="child"
             title={t('stockIn')}
            onBack={() => navigation.goBack()}
          />
        }>
         <EmptyState icon="alert-triangle" title={t('stockNotAllowed')} body={t('stockNoSheets')} />
      </Screen>
    );
  }

  const picked = free.find(p => p.userId === picker)?.name ?? '';
  const [deletingDraft, setDeletingDraft] = useState(false);
  const deleteCurrentDraft = () => {
    const target = sheet;
    if (!target || target.status !== 'draft' || target.createdBy !== app.meId || deletingDraft) return;
    void (async () => {
      const ok = await confirm({
        title: t('sheetsDeleteDraftTitleFmt', {number: target.number}),
        body: t('sheetsDeleteDraftBody'),
        ok: t('sheetsDeleteDraft'),
        cancel: t('cancel'),
        destructive: true,
      });
      if (!ok) return;
      setDeletingDraft(true);
      const err = await app.deleteDraft({sheet: target.id});
      setDeletingDraft(false);
      if (err) {
        app.say(err);
        return;
      }
      app.say(t('sheetsDeleteDraftDoneFmt', {number: target.number}));
      navigation.goBack();
    })();
  };
  const onDeleteDraft =
    sheet?.status === 'draft' && sheet.createdBy === app.meId ? deleteCurrentDraft : undefined;

  const bar = assigning ? (
    <BottomBar>
      <View style={styles.pair}>
        <View style={styles.cell}>
          <PrimaryButton
            variant="outline"
             label={t('stockLeave')}
            onPress={() => navigation.goBack()}
          />
        </View>
        <View style={styles.cell}>
          <PrimaryButton
             label={t('stockAssignFmt', {name: picked})}
            onPress={() => {
              void assign();
            }}
            busy={assignBusy}
            disabled={!picker}
          />
        </View>
      </View>
    </BottomBar>
  ) : (
    <BottomBar>
      <PrimaryButton
         label={t('stockDone')}
         secondLine={t(lines.length === 1 ? 'stockLinesMetaOneFmt' : 'stockLinesMetaFmt', {n: lines.length, units: lineUnits.toLocaleString('en-IN')})}
        onPress={() => {
          void finish();
        }}
        busy={busy}
        disabled={!canFinish}
      />
    </BottomBar>
  );

  return (
    // Round 13: the shell is `Screen`, so `BodyTop` puts the 16 between the
    // chrome's own top bar and the first scan element. Round 14: the header and
    // the bar are the shell's `header` and `footer`, so both are full-bleed and
    // keep their own single gutter — drawn inside the body they took the
    // shell's 20 on each side on top of their own, and the bar also picked up
    // the bottom clearance, so the sides read 40 and the `Done` row sat 50 px
    // clear of the bar's hairline. `bodyBottom={0}` for the same reason: the
    // body is the scroll, which clears its own last row.
    <Screen
      keyboard
      scroll={false}
      bodyBottom={0}
      footer={bar}
      header={<StockHeader direction="in" sheet={sheet} onClose={close} onDelete={onDeleteDraft} />}>
      <StockBody
        sheet={sheet}
        paused={!!editor || !!ui.banner || !!refusal || assigning || !!opener}
        plateBox={refusal ? 'bare' : 'full'}
        query={query}
        onQuery={setQuery}
        onCode={accept}
         onRackLabel={() => app.say(t('stockRackLabelIn'))}
        onSearchFocus={focused => focused && setBrowsing(true)}
        banner={ui.banner ? ui.banner.text : null}
        refreshing={live.busy}
        onRefresh={live.onReload}
        body={
          refusal ? (
            <RefusalCard
              code={refusal.code}
              at={refusal.at}
              requested={refusal.requested}
              canCreateSku={app.can('create_sku')}
              canRequest={app.can('request_catalog')}
              onPickItem={mode => {
                const barcode = refusal.code;
                clearRefusal();
                go(
                  'CreateSku',
                  mode === 'create' ? {barcode} : {barcode, mode: 'request'},
                );
              }}
              onScanAgain={clearRefusal}
            />
          ) : (
            <Stack gap="x3">
              {!assigning ? (
                <ModeToggle
                  value={scanMode}
                  locked={!!activeParcel || !!editor}
                  onChange={setScanMode}
                />
              ) : null}
              {activeParcel ? (
                <ParcelProgress
                  id={activeParcel.id}
                  scanned={parcelScanned}
                  expected={activeParcel.expected}
                  sealBusy={sealBusy}
                  onSeal={() => {
                    void sealParcel();
                  }}
                  onCancel={() => {
                    void cancelParcel();
                  }}
                />
              ) : null}
              {sheet && (route.params?.backlogIds?.length ?? 0) > 0 ? (
                <BacklogAddPanel
                  sheetId={sheet.id}
                  itemIds={route.params?.backlogIds ?? []}
                  onRequestRack={sku => flow.openRackRequest(sku)}
                />
              ) : null}
              {assigning ? (
                <>
                  <ReadyCard lines={lines.length} units={lineUnits} />
                  <PickerChips
                    pickers={free}
                    selected={picker}
                    onPick={flow.setPicker}
                  />
                </>
              ) : null}
              {lines.length === 0 ? (
                /*
                  Nothing counted yet, so there is no list of rows that DELETE:
                  the catalog can sit in the body without anything destructive
                  beside it. The search field above filters this list, which is
                  how a sheet starts — `20 — Scanning` with no lines.
                */
                <CatalogPicker
                  skus={app.skus}
                  query={query}
                  right={sku => app.totalOf(sku.code)}
                  onPick={sku => {
                    tapLight();
                    accept(sku.barcode);
                  }}
                   emptyText={t('stockSearch')}
                />
              ) : (
                <>
                  <LinesList
                    lines={lines}
                     meta={t(lines.length === 1 ? 'stockLinesMetaOneFmt' : 'stockLinesMetaFmt', {n: lines.length, units: lineUnits.toLocaleString('en-IN')})}
                     title={t('stockLines')}
                    skuByCode={app.skuByCode}
                    onPressLine={line => removeLine(line.id, line.skuName)}
                    onAddItem={() => setBrowsing(true)}
                     addLabel={t('stockAddItem')}
                  />
                  {/* The same add at the other end of the list. */}
                  <AddAnotherItem onPress={() => setBrowsing(true)} />
                </>
              )}
            </Stack>
          )
        }
      />

      <AddItemsSheet
        visible={browsing && !editor}
        onClose={() => setBrowsing(false)}
        skus={app.skus}
        query={query}
        onQuery={setQuery}
        right={sku => app.totalOf(sku.code)}
        lineCount={lines.length}
        lineUnits={lineUnits}
        onPick={sku => {
          // The sheet hands over: it goes down and the editor comes up in its
          // place, so there is never a sheet on a sheet.
          setBrowsing(false);
          accept(sku.barcode);
        }}
      />

      {requesting ? (
        <RackRequestSheet
          sku={requesting}
          remainingRacks={app.racks.filter(
            r => !editor?.racks.some(c => c.code === r.code),
          )}
          busy={busy}
          onSubmit={submitRackRequest}
          onClose={closeRackRequest}
        />
      ) : editor ? (
        <InLineEditor
          sku={editor.sku}
          mode={app.countMode}
          onMode={app.setCountMode}
          units={editor.units}
          boxes={editor.boxes}
          pack={editor.pack}
          onPack={editor.setPackQty}
          rackCode={editor.rack}
          racks={editor.racks}
          requested={editor.requested}
          requestable={editor.requestable}
          onRequestRack={editor.onRequestRack}
          existingQty={editor.existingQty}
          editorBusy={busy}
          onQty={editor.setUnits}
          onBoxes={editor.setBoxes}
          onRackCode={editor.setRack}
          onAdd={() => {
            void addLine();
          }}
          onDiscard={editor.discard}
          parcel={editor.parcelTag}
        />
      ) : opener ? (
        <ParcelOpener
          outerCode={opener.outerCode}
          expected={opener.expected}
          onExpected={setOpenerExpected}
          onStart={openParcelFromOpener}
          onClose={closeOpener}
        />
      ) : null}

      {offer ? (
        <DraftResumeSheet
          sheet={offer}
          onContinue={() => {
            continueDraft(offer.id);
            clearOffer();
          }}
          onStartNew={clearOffer}
        />
      ) : null}
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /** `Leave` / `Assign Lakshmi`, the two-up `20 — Done, assign` draws. */
  pair: {flexDirection: 'row' as const, gap: space.x3},
  cell: {flex: 1, minWidth: 0},
});
