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
import {tapLight} from '../../platform';
import {InLineEditor} from './InLineEditor';
import {PickerChips, RefusalCard} from './StockPieces';
import {ReadyCard} from './StockStates';
import {DraftResumeSheet} from './StockSheets';
import {StockBody} from './StockBody';
import {useStockIn} from './useStockIn';
import {stockStrings as s} from './strings';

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
  const go = useGo();
  const app = useAppData();
  const ui = useAppUi();
  const styles = useThemedStyles(makeStyles);
  const live = useLiveReload(true, 'sheets');
  const [query, setQuery] = useState('');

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
    addLine,
    removeLine,
    finish,
    assign,
    close,
    canFinish,
  } = flow;

  if (!app.can('create_sheet')) {
    return (
      <Screen
        keyboard
        header={
          <AppHeader
            variant="child"
            title={s.in}
            onBack={() => navigation.goBack()}
          />
        }>
        <EmptyState icon="alert-triangle" title={s.notAllowed} body={s.noSheets} />
      </Screen>
    );
  }

  const picked = free.find(p => p.userId === picker)?.name ?? '';

  const bar = assigning ? (
    <BottomBar>
      <View style={styles.pair}>
        <View style={styles.cell}>
          <PrimaryButton
            variant="outline"
            label={s.leave}
            onPress={() => {
              void finish();
            }}
          />
        </View>
        <View style={styles.cell}>
          <PrimaryButton
            label={s.assign(picked)}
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
        label={s.done}
        secondLine={s.linesMeta(lines.length, lineUnits)}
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
    // chrome's own top bar and the first scan element — Stock In's DRAFT tag was
    // the case where the first component still touched the hairline, because
    // this screen hands the shell a custom body and every branch of the old
    // padding missed it.
    <Screen keyboard footer={null}>
      <StockBody
        direction="in"
        sheet={sheet}
        paused={!!editor || !!ui.banner || !!refusal || assigning}
        plateBox={refusal ? 'bare' : 'full'}
        query={query}
        onQuery={setQuery}
        onClose={close}
        onCode={accept}
        onRackLabel={() => app.say(s.rackLabelIn)}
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
              <LinesList
                lines={lines}
                meta={s.linesMeta(lines.length, lineUnits)}
                title={s.lines}
                skuByCode={app.skuByCode}
                onPressLine={line => removeLine(line.id, line.skuName)}
              />
              <CatalogPicker
                skus={app.skus}
                query={query}
                right={sku => app.totalOf(sku.code)}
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
        <InLineEditor
          sku={editor.sku}
          mode={app.countMode}
          onMode={app.setCountMode}
          units={editor.units}
          boxes={editor.boxes}
          pack={editor.pack}
          rackCode={editor.rack}
          racks={editor.racks}
          existingQty={editor.existingQty}
          editorBusy={busy}
          onQty={editor.setUnits}
          onBoxes={editor.setBoxes}
          onRackCode={editor.setRack}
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
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  /** `Leave` / `Assign Lakshmi`, the two-up `20 — Done, assign` draws. */
  pair: {flexDirection: 'row' as const, gap: space.x3},
  cell: {flex: 1, minWidth: 0},
});
