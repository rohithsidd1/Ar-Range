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
import {OutLineEditor} from './OutLineEditor';
import {RackPickerPanel} from './RackPickerPanel';
import {confirm, tapLight} from '../../platform';
import {AddItemsSheet} from './AddItemsSheet';
import {AddAnotherItem, PickerChips} from './StockPieces';
import {UnknownCodeCard} from './StockStates';
import {CloseDraftSheet, DraftResumeSheet} from './StockSheets';
import {ReadyCard} from './StockStates';
import {StockBody, StockHeader} from './StockBody';
import {canFinish} from './shared';
import {useStockOut} from './useStockOut';
import {useStrings} from '../../i18n/useStrings';
import {ModeToggle} from './ParcelPanel';

type Props = NativeStackScreenProps<RootStackParamList, 'StockOut'>;

/**
 * Stock Out — `21 — *` (`design/renders/step8/21-*.png`).
 *
 * The same frame as Stock In with an OUT tag, and one difference the frames
 * make plain: once an item is identified the finder gives way to the item's
 * identity card and the rack tiles, because the next decision is *which rack*
 * and that list is too long to sit behind a sheet. Nothing else about the
 * screen changes — same caption row, same block, same lines, same two-line
 * `Done` pill.
 *
 * A code the catalog has never held is refused inline (`21 — Never
 * received`): items are not created on the way out, and the frame says so
 * rather than offering a request.
 */
export const StockOutScreen = ({navigation, route}: Props) => {
  const t = useStrings();
  const app = useAppData();
  const ui = useAppUi();
  const styles = useThemedStyles(makeStyles);
  const live = useLiveReload(true, 'sheets');
  const [query, setQuery] = useState('');
  /**
   * The catalog sheet. It is a SHEET because it is a mode, not content, and
   * because the lines it would sit beside are destructive: a line card's tap
   * removes that line and a catalog card's tap adds one, so as siblings in one
   * scroll they were the same card with the same gesture and opposite outcomes.
   * The `Lines` heading's `+` is the only door between them.
   */
  const [browsing, setBrowsing] = useState(false);

  const flow = useStockOut(
    navigation,
    route.params?.sheetId,
    route.params?.sku,
    route.params?.rack,
  );
  const {
    sheet,
    lines,
    lineUnits,
    busy,
    assignBusy,
    assigning,
    picker,
    setPicker,
    free,
    identified,
    cells,
    editor,
    offer,
    clearOffer,
    continueDraft,
    accept,
    neverReceived,
    clearNeverReceived,
    closeTiles,
    openEditor,
    addLine,
    removeLine,
    finish,
    assign,
    close,
    keepDraft,
    cancelAndLeave,
    closing,
    reservingSheets,
    counterMode,
    setCounterMode,
    counterSku,
    counterBusy,
    handoverBusy,
    reserveAndTakeOver,
    handOverAndClose,
  } = flow;

  if (!app.can('create_sheet')) {
    return (
      <Screen
        keyboard
        header={
          <AppHeader
            variant="child"
             title={t('stockOut')}
            onBack={() => navigation.goBack()}
          />
        }>
         <EmptyState icon="alert-triangle" title={t('stockNotAllowed')} body={t('stockNoSheets')} />
      </Screen>
    );
  }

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

  const picked = free.find(p => p.userId === picker)?.name ?? '';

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
        disabled={!canFinish(sheet)}
      />
    </BottomBar>
  );

  return (
    // Round 13: `Screen` is the shell, so the 16 under the chrome's top bar is
    // the primitive's. Round 14: the header and the bar are the shell's `header`
    // and `footer`, so neither takes the body's gutter or bottom clearance on
    // top of its own. See StockInScreen.
    <Screen
      keyboard
      scroll={false}
      bodyBottom={0}
      footer={bar}
      header={<StockHeader direction="out" sheet={sheet} onClose={close} onDelete={onDeleteDraft} />}>
      <StockBody
        sheet={sheet}
        paused={!!identified || !!editor || !!ui.banner || !!neverReceived}
        plateBox={neverReceived ? 'bare' : 'full'}
        query={query}
        onQuery={setQuery}
        onCode={accept}
         onRackLabel={() => app.say(t('stockRackLabelOut'))}
        onSearchFocus={focused => focused && setBrowsing(true)}
        banner={ui.banner ? ui.banner.text : null}
        refreshing={live.busy}
        onRefresh={live.onReload}
        body={
          neverReceived ? (
            <UnknownCodeCard
              code={neverReceived}
              icon="circle-x"
              iconColor="bad"
               title={t('stockNeverReceived')}
              actionLabel={null}
              onScanAgain={clearNeverReceived}
            />
          ) : identified ? (
            <>
              <ModeToggle
                value={counterMode ? 'counter' : 'standard'}
                locked={!!editor}
                onChange={(v) => setCounterMode(v === 'counter')}
                direction="out"
              />
              <RackPickerPanel
                sku={identified}
                cells={cells}
                selected={flow.preRack}
                reservingSheets={reservingSheets}
                onPick={code => openEditor(identified, code)}
                onClose={closeTiles}
                preRack={flow.preRack}
              />
            </>
          ) : (
            <Stack gap="x3">
              {assigning ? (
                <>
                  <ReadyCard lines={lines.length} units={lineUnits} />
                  <PickerChips
                    pickers={free}
                    selected={picker}
                    onPick={setPicker}
                  />
                </>
              ) : null}
              {lines.length === 0 ? (
                /*
                  Nothing counted yet, so there is no list of rows that DELETE:
                  the catalog can sit in the body without anything destructive
                  beside it. The search field above filters this list, which is
                  how a sheet starts — `21 — Start` with no lines.
                */
                <CatalogPicker
                  skus={app.skus}
                  query={query}
                  right={sku =>
                    app.racks.reduce(
                      (n, r) => n + (app.stock[r.code]?.[sku.code]?.available || 0),
                      0,
                    )
                  }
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
                    reserved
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
        visible={browsing && !editor && !identified}
        onClose={() => setBrowsing(false)}
        skus={app.skus}
        query={query}
        onQuery={setQuery}
        right={sku =>
          app.racks.reduce(
            (n, r) => n + (app.stock[r.code]?.[sku.code]?.available || 0),
            0,
          )
        }
        lineCount={lines.length}
        lineUnits={lineUnits}
        onPick={sku => {
          // The sheet hands over to the rack tiles: it goes down, and the
          // decision it was leading to takes its place. Never a sheet on a
          // sheet — `RackPickerPanel` is inline by design.
          setBrowsing(false);
          accept(sku.barcode);
        }}
      />

      {editor ? (
        <OutLineEditor
          sku={editor.sku}
          mode={app.countMode}
          onMode={app.setCountMode}
          units={editor.units}
          boxes={editor.boxes}
          pack={editor.pack}
          onPack={editor.setPackQty}
          rackCode={editor.rack}
          rackLevel={editor.level}
          rackWord={editor.word}
          available={editor.available}
          editorBusy={busy}
          onQty={flow.setUnits}
          onBoxes={flow.setBoxes}
          onAdd={() => {
            void addLine();
          }}
          onDiscard={editor.discard}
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

      {closing && sheet ? (
        <CloseDraftSheet
          sheet={sheet}
          busy={busy}
          onKeep={keepDraft}
          onRelease={() => {
            void cancelAndLeave();
          }}
        />
      ) : null}
    </Screen>
  );
};

const makeStyles = (_color: Colors) => ({
  pair: {flexDirection: 'row' as const, gap: space.x3},
  cell: {flex: 1, minWidth: 0},
});
