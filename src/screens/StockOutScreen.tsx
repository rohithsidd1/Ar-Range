import React, {useEffect, useRef, useState} from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {skuPhotoUrl} from '../lib/cloud';
import type {RootStackParamList} from '../navigation/types';
import {clockLabel, useAppData, useAppUi} from '../store/AppStore';
import type {Sheet, Sku} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {EmptyWarn, PrimaryButton, Screen} from '../ui/primitives';
import {CatalogPicker, SkuThumb} from '../ui/scan/CatalogPicker';
import {SkuPhoto} from '../ui/SkuPhoto';
import {LinesList} from '../ui/scan/LinesList';
import {QtyEditor} from '../ui/scan/QtyEditor';
import {ScanChrome} from '../ui/scan/ScanChrome';
import {vibrateError, vibrateLight, vibrateSuccess} from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'StockOut'>;

type PendingFirst = {
  beforeIds: string[];
  skuId: string;
  skuName: string;
  rackId: string;
  rackCode: string;
  qtyUnits: number;
  packMode: boolean;
  packQty: number;
  boxCount: number | null;
  beforeQty: number;
};

const byCreatedDesc = (a: Sheet, b: Sheet) =>
  b.createdAt.localeCompare(a.createdAt);

export const StockOutScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const ui = useAppUi();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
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
  const offeredRef = useRef(false);
  const paramResolved = useRef(false);
  const skuOpened = useRef(false);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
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
  const paused =
    panelOpen || !!ui.actionSheet || !!ui.banner;

  const preRack =
    paramRack && app.racks.some(r => r.code === paramRack) ? paramRack : '';

  const flashBanner = (title: string, text: string) => {
    const a = appRef.current;
    a.setBanner({title, text});
    if (bannerTimer.current) {
      clearTimeout(bannerTimer.current);
    }
    bannerTimer.current = setTimeout(() => {
      appRef.current.setBanner(null);
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (bannerTimer.current) {
        clearTimeout(bannerTimer.current);
      }
    };
  }, []);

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
    if (paramResolved.current || !paramSheetId) {
      return;
    }
    const s = appRef.current.sheetById(paramSheetId);
    if (!s) {
      return;
    }
    paramResolved.current = true;
    if (s.type === 'out' && (s.status === 'draft' || s.status === 'open')) {
      setSheetId(s.id);
    } else {
      appRef.current.say('That sheet is not an open outward sheet.');
      navigation.goBack();
    }
  }, [app.sheets, navigation, paramSheetId]);

  useEffect(() => {
    if (offeredRef.current || paramSheetId || sheetId) {
      return;
    }
    const drafts = appRef.current
      .myDrafts()
      .filter(s => s.type === 'out')
      .sort(byCreatedDesc);
    if (drafts.length === 0) {
      return;
    }
    offeredRef.current = true;
    const d = drafts[0];
    const live = d.lines.filter(l => l.status !== 'cancelled');
    const unitsCount = live.reduce((n, l) => n + l.qtyUnits, 0);
    let started = '';
    const at = new Date(d.createdAt).getTime();
    if (Number.isFinite(at)) {
      started = `, started ${clockLabel(at)}`;
    }
    const a = appRef.current;
    a.setActionSheet({
      title: `Continue ${d.number}?`,
      body: `${live.length} lines · ${unitsCount} units${started}`,
      actions: [
        {
          label: 'CONTINUE',
          kind: 'accent',
          onPress: () => {
            a.setActionSheet(null);
            setSheetId(d.id);
          },
        },
        {
          label: 'START NEW',
          kind: 'plain',
          onPress: () => {
            a.setActionSheet(null);
          },
        },
      ],
    });
  }, [app.sheets, paramSheetId, sheetId]);

  useEffect(() => {
    if (skuOpened.current || !paramSku) {
      return;
    }
    const sku = appRef.current.skuByCode(paramSku);
    if (!sku) {
      return;
    }
    skuOpened.current = true;
    setPickerSku(sku);
  }, [app.skus, paramSku]);

  useEffect(() => {
    if (!pendingFirst.current) {
      return;
    }
    const p = pendingFirst.current;
    const fresh = appRef.current
      .myDrafts()
      .filter(s => s.type === 'out' && !p.beforeIds.includes(s.id))
      .sort(byCreatedDesc);
    if (fresh.length === 0) {
      return;
    }
    pendingFirst.current = null;
    const created = fresh[0];
    setSheetId(created.id);
    void finishAddLineRef.current(created.id, created.number, p);
  }, [app.sheets]);

  const finishAddLine = async (
    targetId: string,
    targetNumber: string,
    p: PendingFirst,
  ): Promise<void> => {
    const a = appRef.current;
    const err = await a.addSheetLine({
      sheet: targetId,
      sku: p.skuId,
      rack: p.rackId,
      qtyUnits: p.qtyUnits,
      packMode: p.packMode,
      packQty: p.packQty,
      boxCount: p.boxCount,
    });
    setEditorBusy(false);
    if (err) {
      flashBanner('Not added', err);
      void a.refreshSheets();
      return;
    }
    a.setLastUsedRack(p.rackCode);
    vibrateSuccess();
    if (p.beforeQty > 0) {
      a.say(
        `Reserved ${p.qtyUnits} × ${p.skuName} on ${p.rackCode} · ${targetNumber} · now ${p.beforeQty + p.qtyUnits} on this line`,
      );
    } else {
      a.say(
        `Reserved ${p.qtyUnits} × ${p.skuName} on ${p.rackCode} · ${targetNumber}`,
      );
    }
    setEditor(null);
  };

  const finishAddLineRef = useRef(finishAddLine);
  finishAddLineRef.current = finishAddLine;

  const findFreshDraft = (beforeIds: string[]): Sheet | null => {
    const fresh = appRef.current
      .myDrafts()
      .filter(s => s.type === 'out' && !beforeIds.includes(s.id))
      .sort(byCreatedDesc);
    return fresh.length > 0 ? fresh[0] : null;
  };

  const addLine = async () => {
    if (!editor || editorBusy) {
      return;
    }
    const a = appRef.current;
    const rack = a.racks.find(r => r.code === editor.rackCode);
    if (!rack) {
      return;
    }
    const available = a.qty(rack.code, editor.sku.code).available;
    const qtyUnits = isBox ? boxes * pack : units;
    if (qtyUnits < 1 || qtyUnits > available) {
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
          l.skuId === editor.sku.id &&
          l.rackId === rack.id &&
          l.packMode === isBox &&
          l.packQty === (isBox ? pack : editor.sku.pack),
      );
      setEditorBusy(true);
      await finishAddLine(current.id, current.number, {
        beforeIds: [],
        skuId: editor.sku.id,
        skuName: editor.sku.name,
        rackId: rack.id,
        rackCode: rack.code,
        qtyUnits,
        packMode: isBox,
        packQty: isBox ? pack : editor.sku.pack,
        boxCount: isBox ? boxes : null,
        beforeQty: existing?.qtyUnits || 0,
      });
      return;
    }
    const beforeIds = a.myDrafts().map(s => s.id);
    const args: PendingFirst = {
      beforeIds,
      skuId: editor.sku.id,
      skuName: editor.sku.name,
      rackId: rack.id,
      rackCode: rack.code,
      qtyUnits,
      packMode: isBox,
      packQty: isBox ? pack : editor.sku.pack,
      boxCount: isBox ? boxes : null,
      beforeQty: 0,
    };
    setEditorBusy(true);
    const err = await a.createSheet({type: 'out'});
    if (err) {
      setEditorBusy(false);
      flashBanner('Not created', err);
      return;
    }
    const created = findFreshDraft(beforeIds);
    if (created) {
      setSheetId(created.id);
      await finishAddLine(created.id, created.number, args);
      return;
    }
    pendingFirst.current = args;
  };

  const removeLine = (lineId: string, name: string) => {
    if (removingId) return;
    Alert.alert('Remove line?', `${name} comes off this sheet.`, [
      {text: 'CANCEL', style: 'cancel'},
      {
        text: 'REMOVE',
        style: 'destructive',
        onPress: () => {
          setRemovingId(lineId);
          void (async () => {
            const err = await appRef.current.removeSheetLine({line: lineId});
            setRemovingId(null);
            if (err) {
              flashBanner('Not removed', err);
            }
          })();
        },
      },
    ]);
  };

  const done = async () => {
    if (!sheet || doneBusy || liveLines.length === 0) {
      return;
    }
    setDoneBusy(true);
    const err = await appRef.current.openSheet({sheet: sheet.id});
    setDoneBusy(false);
    if (err) {
      flashBanner('Not opened', err);
      return;
    }
    appRef.current.say(`${sheet.number} is open. Assign a picker.`);
    navigation.replace('SheetDetail', {id: sheet.id});
  };

  const close = () => {
    const a = appRef.current;
    if (!sheet) {
      navigation.goBack();
      return;
    }
    const pending = sheet.lines.filter(l => l.status === 'pending');
    if (pending.length === 0) {
      void (async () => {
        const err = await a.cancelSheet({sheet: sheet.id, reason: 'Empty draft'});
        if (err) a.say(err);
        navigation.goBack();
      })();
      return;
    }
    const unitsCount = pending.reduce((n, l) => n + l.qtyUnits, 0);
    const rackCount = new Set(pending.map(l => l.rackCode)).size;
    a.setActionSheet({
      title: 'Keep this draft?',
      body: `${sheet.number} is holding ${unitsCount} units reserved on ${rackCount} ${rackCount === 1 ? 'rack' : 'racks'}.`,
      actions: [
        {
          label: 'KEEP DRAFT',
          kind: 'accent',
          onPress: () => {
            a.setActionSheet(null);
            a.say(`Draft saved as ${sheet.number}.`);
            navigation.goBack();
          },
        },
        {
          label: 'RELEASE & CANCEL',
          kind: 'plain',
          onPress: () => {
            a.setActionSheet(null);
            void (async () => {
              const err = await a.cancelSheet({
                sheet: sheet.id,
                reason: 'Draft cancelled',
              });
              if (err) {
                flashBanner('Not cancelled', err);
                return;
              }
              navigation.goBack();
            })();
          },
        },
      ],
    });
  };

  if (!canCreate) {
    return (
      <Screen title="Stock Out" onBack={() => navigation.goBack()}>
        <EmptyWarn text="You cannot create sheets." />
      </Screen>
    );
  }

  const pickerCells = pickerSku
    ? app
        .racksHolding(pickerSku.code)
        .map(r => {
          const cell = app.qty(r.code, pickerSku.code);
          return {
            rack: r,
            onHand: cell.onHand,
            avail: cell.available,
            res: cell.reserved,
            inc: cell.incoming,
          };
        })
        .sort((a, b) => b.avail - a.avail)
    : [];
  const pickerOnHand = pickerCells.reduce((n, c) => n + c.onHand, 0);
  const pickerAvail = pickerCells.reduce((n, c) => n + c.avail, 0);
  const pickerRes = pickerCells.reduce((n, c) => n + c.res, 0);

  const reservingSheets = pickerSku
    ? [
        ...new Set(
          app.sheets
            .filter(
              s =>
                s.type === 'out' &&
                s.lines.some(
                  l => l.skuCode === pickerSku.code && l.status === 'pending',
                ),
            )
            .map(s => s.number)
            .sort(),
        ),
      ]
    : [];

  const editorCell = editor
    ? app.qty(editor.rackCode, editor.sku.code)
    : null;
  const editorAvail = editorCell ? editorCell.available : 0;
  const editorQty = isBox ? boxes * pack : units;
  const boxCap =
    editor && isBox && pack >= 1 ? Math.floor(editorAvail / pack) : null;
  const editorReady =
    !!editor &&
    editorQty >= 1 &&
    editorQty <= editorAvail &&
    (!isBox || pack >= 1) &&
    (boxCap == null || boxes <= boxCap);

  return (
    <KeyboardAvoidingView
      style={[styles.root, {paddingTop: insets.top}]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScanChrome
        title={`OUT · ${sheet ? sheet.number : 'new'}`}
        sub={`${liveLines.length} lines · ${lineUnits} units`}
        paused={paused}
        hint="Scan an item to take out"
        onClose={close}
        onCode={code => acceptRef.current(code)}
        onRackLabel={() => app.say("That's a rack label. Scan an item.")}
      />
      {editor ? (
        <View style={styles.editor}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {ui.banner ? (
              <View style={styles.banner}>
                <Text style={styles.bannerTitle}>{ui.banner.title}</Text>
                <Text style={styles.bannerText}>{ui.banner.text}</Text>
              </View>
            ) : null}
            <Text style={styles.takeFrom}>Take from {editor.rackCode}</Text>
            <Text style={styles.takeAvail}>Available {editorAvail}</Text>
            <View style={styles.editorHead}>
              <SkuPhoto sku={editor.sku} size={64} />
              <View style={styles.editorHeadText}>
                <Text style={styles.editorName} numberOfLines={2}>
                  {editor.sku.name}
                </Text>
                <Text style={styles.editorBar}>{editor.sku.barcode}</Text>
              </View>
            </View>
            <QtyEditor
              mode={app.countMode}
              onMode={app.setCountMode}
              sku={editor.sku}
              qty={units}
              onQty={setUnits}
              pack={pack}
              onPack={setPack}
              boxes={boxes}
              onBoxes={setBoxes}
              max={editorAvail}
            />
            {isBox && boxCap === 0 ? (
              <Text style={styles.boxNote}>
                {`Not enough for one box of ${pack}. Switch to UNITS.`}
              </Text>
            ) : null}
            <Text style={styles.preview}>
              Take {editorQty} {editorQty === 1 ? 'unit' : 'units'} of{' '}
              {editor.sku.name} from {editor.rackCode} ·{' '}
              {editorAvail - editorQty < 0
                ? `Only ${editorAvail} available`
                : `${editorAvail - editorQty} left`}
            </Text>
            <Pressable
              onPress={addLine}
              disabled={!editorReady || editorBusy}
              style={[styles.addBtn, (!editorReady || editorBusy) && styles.addBtnWait]}>
              <Text style={styles.addTxt}>
                {editorBusy ? 'ADDING…' : 'ADD LINE'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setEditor(null)}
              style={styles.discard}>
              <Text style={styles.discardTxt}>DISCARD</Text>
            </Pressable>
            <View style={{height: Math.max(insets.bottom, 8)}} />
          </ScrollView>
        </View>
      ) : pickerSku ? (
        <View style={styles.editor}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.editorHead}>
              <SkuThumb
                uri={skuPhotoUrl(pickerSku.imagePath)}
                name={pickerSku.name}
                size={64}
              />
              <View style={styles.editorHeadText}>
                <Text style={styles.editorName} numberOfLines={2}>
                  {pickerSku.name}
                </Text>
                <Text style={styles.editorBar}>{pickerSku.barcode}</Text>
                <Text style={styles.editorStock}>
                  Available {pickerAvail} · On hand {pickerOnHand} · Reserved{' '}
                  {pickerRes}
                </Text>
              </View>
            </View>
            {pickerCells.length === 0 && pickerOnHand === 0 ? (
              <EmptyWarn text="Not on any rack." />
            ) : pickerCells.length === 0 || pickerAvail === 0 ? (
              <EmptyWarn
                text={
                  reservingSheets.length > 0
                    ? `All ${pickerOnHand} units are already reserved on ${reservingSheets.join(', ')}.`
                    : `All ${pickerOnHand} units are already reserved on other outward sheets.`
                }
              />
            ) : (
              <View style={styles.grid}>
                {pickerCells.map(c => {
                  const dead = c.avail === 0;
                  const selected = c.rack.code === preRack;
                  const detail =
                    c.res > 0
                      ? `on hand ${c.onHand} · res ${c.res}`
                      : `on hand ${c.onHand}`;
                  return (
                    <Pressable
                      key={c.rack.code}
                      onPress={
                        dead
                          ? undefined
                          : () => openEditor(pickerSku, c.rack.code)
                      }
                      disabled={dead}
                      style={[
                        styles.square,
                        selected && styles.squareSel,
                        dead && styles.squareDead,
                      ]}>
                      <Text style={styles.sqCode}>{c.rack.code}</Text>
                      <View style={styles.sqCenter}>
                        {dead ? (
                          <Text style={styles.sqDeadTxt}>0 available</Text>
                        ) : (
                          <Text style={styles.sqAvail}>{c.avail}</Text>
                        )}
                      </View>
                      <Text style={styles.sqDetail}>{detail}</Text>
                      {c.inc > 0 ? (
                        <Text style={styles.sqInc}>+{c.inc}</Text>
                      ) : null}
                      <View
                        style={[
                          styles.sqStrip,
                          {
                            backgroundColor:
                              color.fill[
                                app.rackFillColor(c.rack.fillLevel)
                              ],
                          },
                        ]}
                      />
                    </Pressable>
                  );
                })}
              </View>
            )}
            <Pressable
              onPress={() => setPickerSku(null)}
              style={styles.discard}>
              <Text style={styles.discardTxt}>CLOSE</Text>
            </Pressable>
            <View style={{height: Math.max(insets.bottom, 8)}} />
          </ScrollView>
        </View>
      ) : (
        <>
          <CatalogPicker
            skus={app.skus}
            photoOf={s => skuPhotoUrl(s.imagePath)}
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
  body: {flex: 1, backgroundColor: color.ground},
  editor: {flex: 1, backgroundColor: color.ground},
  banner: {
    backgroundColor: color.accent,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  bannerTitle: {
    fontFamily: font.extraBold,
    fontSize: 14,
    letterSpacing: 0.28,
    color: color.white,
  },
  bannerText: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.white,
    marginTop: 2,
  },
  editorHead: {
    flexDirection: 'row' as const,
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 16,
    alignItems: 'center' as const,
  },
  editorHeadText: {flex: 1, minWidth: 0},
  editorName: {fontFamily: font.extraBold, fontSize: 17, color: color.ink},
  editorBar: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  editorStock: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    marginTop: 2,
    fontVariant: ['tabular-nums' as const],
  },
  takeFrom: {
    fontFamily: font.extraBold,
    fontSize: 19,
    letterSpacing: -0.28,
    color: color.ink,
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  takeAvail: {
    fontFamily: font.extraBold,
    fontSize: 14,
    color: color.accent700,
    paddingHorizontal: 18,
    marginTop: 2,
    fontVariant: ['tabular-nums' as const],
  },
  boxNote: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.accent700,
    paddingHorizontal: 18,
    marginTop: 10,
  },
  preview: {
    fontFamily: font.extraBold,
    fontSize: 15,
    color: color.ink,
    marginTop: 16,
    paddingHorizontal: 18,
    fontVariant: ['tabular-nums' as const],
  },
  addBtn: {
    marginTop: 12,
    marginHorizontal: 18,
    backgroundColor: color.ink,
    minHeight: 56,
    justifyContent: 'center' as const,
    paddingVertical: 16,
    paddingHorizontal: 14,
  },
  addBtnWait: {backgroundColor: color.n700},
  addTxt: {
    fontFamily: font.extraBold,
    fontSize: 15,
    color: color.white,
    letterSpacing: -0.2,
  },
  discard: {
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingHorizontal: 18,
    marginTop: 4,
  },
  discardTxt: {
    fontFamily: font.extraBold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: color.accent700,
  },
  footer: {
    backgroundColor: color.ground,
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: color.divider,
  },
  grid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  square: {
    width: '48%' as const,
    aspectRatio: 1,
    backgroundColor: color.paper,
    borderWidth: 1,
    borderColor: color.divider,
    padding: 10,
  },
  squareSel: {borderWidth: 2, borderColor: color.ink},
  squareDead: {opacity: 0.4},
  sqCode: {
    fontFamily: font.extraBold,
    fontSize: 22,
    letterSpacing: -0.44,
    color: color.ink,
  },
  sqCenter: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  sqAvail: {
    fontFamily: font.extraBold,
    fontSize: 34,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  sqDeadTxt: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: color.n700,
  },
  sqDetail: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
    marginBottom: 8,
  },
  sqInc: {
    position: 'absolute' as const,
    right: 10,
    bottom: 12,
    fontFamily: font.regular,
    fontSize: 11,
    color: color.accent700,
    fontVariant: ['tabular-nums' as const],
  },
  sqStrip: {
    position: 'absolute' as const,
    left: 0,
    right: 0,
    bottom: 0,
    height: 6,
  },
});
