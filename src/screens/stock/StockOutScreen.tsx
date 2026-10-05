import React, {useState} from 'react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../../navigation/types';
import {useAppData, useAppUi} from '../../store/AppStore';
import {useLiveReload} from '../../store/useCloudRefresh';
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
import {tapLight} from '../../platform';
import {OutLineEditor} from './OutLineEditor';
import {RackPickerPanel} from './RackPickerPanel';
import {UnknownCodeCard} from './StockStates';
import {CloseDraftSheet, DraftResumeSheet} from './StockSheets';
import {StockBody} from './StockBody';
import {canFinish} from './shared';
import {useStockOut} from './useStockOut';
import {stockStrings as s} from './strings';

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
  const app = useAppData();
  const ui = useAppUi();
  const live = useLiveReload(true, 'sheets');
  const [query, setQuery] = useState('');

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
    identified,
    cells,
    editor,
    offer,
    clearOffer,
    continueDraft,
    accept,
    neverReceived,
    clearNeverReceived,
    openEditor,
    addLine,
    removeLine,
    finish,
    close,
    keepDraft,
    cancelAndLeave,
    closing,
    reservingSheets,
  } = flow;

  if (!app.can('create_sheet')) {
    return (
      <Screen
        keyboard
        header={
          <AppHeader
            variant="child"
            title={s.out}
            onBack={() => navigation.goBack()}
          />
        }>
        <EmptyState icon="alert-triangle" title={s.notAllowed} body={s.noSheets} />
      </Screen>
    );
  }

  const bar = (
    <BottomBar>
      <PrimaryButton
        label={s.done}
        secondLine={s.linesMeta(lines.length, lineUnits)}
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
    // the primitive's — see StockInScreen for the same change.
    <Screen keyboard>
      <StockBody
        direction="out"
        sheet={sheet}
        paused={!!identified || !!editor || !!ui.banner || !!neverReceived}
        plateBox={neverReceived ? 'bare' : 'full'}
        query={query}
        onQuery={setQuery}
        onClose={close}
        onCode={accept}
        onRackLabel={() => app.say(s.rackLabelOut)}
        banner={ui.banner ? ui.banner.text : null}
        refreshing={live.busy}
        onRefresh={live.onReload}
        body={
          neverReceived ? (
            <UnknownCodeCard
              code={neverReceived}
              icon="circle-x"
              iconColor="bad"
              title={s.neverReceived}
              actionLabel={null}
              onScanAgain={clearNeverReceived}
            />
          ) : identified ? (
            <RackPickerPanel
              sku={identified}
              cells={cells}
              selected={flow.preRack}
              reservingSheets={reservingSheets}
              onPick={code => openEditor(identified, code)}
            />
          ) : (
            <Stack gap="x3">
              <LinesList
                lines={lines}
                meta={s.linesMeta(lines.length, lineUnits)}
                title={s.lines}
                reserved
                skuByCode={app.skuByCode}
                onPressLine={line => removeLine(line.id, line.skuName)}
              />
              <CatalogPicker
                skus={app.skus}
                query={query}
                right={sku =>
                  app.racks.reduce(
                    (n, r) =>
                      n + (app.stock[r.code]?.[sku.code]?.available || 0),
                    0,
                  )
                }
                onPick={sku => {
                  tapLight();
                  accept(sku.barcode);
                }}
                emptyText={s.search}
                linesEmpty={lines.length === 0}
              />
            </Stack>
          )
        }
        bar={bar}
      />

      {editor ? (
        <OutLineEditor
          sku={editor.sku}
          mode={app.countMode}
          onMode={app.setCountMode}
          units={editor.units}
          boxes={editor.boxes}
          pack={editor.pack}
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

