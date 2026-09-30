import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {skuPhotoUrl} from '../lib/cloud';
import type {RootStackParamList} from '../navigation/types';
import {clockLabel, useAppData, useAppUi} from '../store/AppStore';
import type {Sheet, Sku} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {EmptyWarn, PrimaryButton, Screen, SearchBar} from '../ui/primitives';
import {CatalogPicker} from '../ui/scan/CatalogPicker';
import {SkuPhoto} from '../ui/SkuPhoto';
import {LinesList} from '../ui/scan/LinesList';
import {QtyEditor} from '../ui/scan/QtyEditor';
import {ScanChrome} from '../ui/scan/ScanChrome';
import {hit} from '../utils/search';
import {vibrateError, vibrateLight, vibrateSuccess} from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'StockIn'>;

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

export const StockInScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const ui = useAppUi();
  const {color} = useTheme();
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
  const offeredRef = useRef(false);
  const paramResolved = useRef(false);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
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
    const a = appRef.current;
    if (editorRef.current || ui.actionSheet) {
      return;
    }
    vibrateLight();
    const sku = a.skuByBar(code);
    if (sku) {
      openEditor(sku);
      return;
    }
    vibrateError();
    const requested = a.pendingRequests().some(r => r.barcode === code);
    if (requested) {
      flashBanner('Requested', 'Requested · waiting for manager approval');
      return;
    }
    pendingBarcode.current = code;
    const actions: Array<{
      label: string;
      kind: 'accent' | 'plain';
      onPress: () => void;
    }> = [];
    if (a.can('create_sku')) {
      actions.push({
        label: 'CREATE ITEM',
        kind: 'accent',
        onPress: () => {
          a.setActionSheet(null);
          navigation.navigate('CreateSku', {barcode: code});
        },
      });
    } else if (a.can('request_catalog')) {
      actions.push({
        label: 'REQUEST ITEM',
        kind: 'accent',
        onPress: () => {
          a.setActionSheet(null);
          navigation.navigate('CreateSku', {barcode: code, mode: 'request'});
        },
      });
    }
    actions.push({
      label: 'IGNORE',
      kind: 'plain',
      onPress: () => {
        pendingBarcode.current = '';
        a.setActionSheet(null);
      },
    });
    a.setActionSheet({
      title: 'Unknown barcode',
      body: `${code} is not in the catalog.`,
      actions,
    });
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

  useEffect(() => {
    if (paramResolved.current || !paramSheetId) {
      return;
    }
    const s = appRef.current.sheetById(paramSheetId);
    if (!s) {
      return;
    }
    paramResolved.current = true;
    if (s.type === 'in' && (s.status === 'draft' || s.status === 'open')) {
      setSheetId(s.id);
    } else {
      appRef.current.say('That sheet is not an open inward sheet.');
      navigation.goBack();
    }
  }, [app.sheets, navigation, paramSheetId]);

  useEffect(() => {
    if (offeredRef.current || paramSheetId || sheetId) {
      return;
    }
    const drafts = appRef.current
      .myDrafts()
      .filter(s => s.type === 'in')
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
    if (!pendingFirst.current) {
      return;
    }
    const p = pendingFirst.current;
    const fresh = appRef.current
      .myDrafts()
      .filter(s => s.type === 'in' && !p.beforeIds.includes(s.id))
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
      return;
    }
    a.setLastUsedRack(p.rackCode);
    vibrateSuccess();
    if (p.beforeQty > 0) {
      a.say(
        `Added ${p.qtyUnits} × ${p.skuName} to ${p.rackCode} · ${targetNumber} · now ${p.beforeQty + p.qtyUnits} on this line`,
      );
    } else {
      a.say(
        `Added ${p.qtyUnits} × ${p.skuName} to ${p.rackCode} · ${targetNumber}`,
      );
    }
    closeEditor();
  };

  const finishAddLineRef = useRef(finishAddLine);
  finishAddLineRef.current = finishAddLine;

  const findFreshDraft = (beforeIds: string[]): Sheet | null => {
    const fresh = appRef.current
      .myDrafts()
      .filter(s => s.type === 'in' && !beforeIds.includes(s.id))
      .sort(byCreatedDesc);
    return fresh.length > 0 ? fresh[0] : null;
  };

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
    a.say(`Draft saved as ${sheet.number}. Finish it from Sheets.`);
    navigation.goBack();
  };

  if (!canCreate) {
    return (
      <Screen title="Stock In" onBack={() => navigation.goBack()}>
        <EmptyWarn text="You cannot create sheets." />
      </Screen>
    );
  }

  const orderedRacks = [...app.racks].sort((a, b) =>
    a.code.localeCompare(b.code),
  );
  const lastUsed =
    app.lastUsedRack &&
    orderedRacks.some(r => r.code === app.lastUsedRack)
      ? orderedRacks.find(r => r.code === app.lastUsedRack)
      : undefined;
  const rackChoices = [
    ...(lastUsed ? [lastUsed] : []),
    ...orderedRacks.filter(r => r.code !== app.lastUsedRack),
  ].filter(r => hit(rackQuery, r.code, r.zone, r.note));

  const editorCell = editorSku ? app.qty(rackCode || '', editorSku.code) : null;
  const editorTotal = editorSku ? app.totalOf(editorSku.code) : 0;
  const editorQty = isBox ? boxes * pack : units;
  const editorReady = !!rackCode && editorQty >= 1 && (!isBox || pack >= 1);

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
            <View style={styles.editorHead}>
              <SkuPhoto sku={editorSku} size={64} />
              <View style={styles.editorHeadText}>
                <Text style={styles.editorName} numberOfLines={2}>
                  {editorSku.name}
                </Text>
                <Text style={styles.editorBar}>{editorSku.barcode}</Text>
                <Text style={styles.editorStock}>
                  {rackCode && editorCell
                    ? `On ${rackCode}: ${editorCell.onHand} now · ${editorCell.incoming} incoming`
                    : `${editorTotal} on hand across racks`}
                </Text>
              </View>
            </View>
            <QtyEditor
              mode={app.countMode}
              onMode={app.setCountMode}
              sku={editorSku}
              qty={units}
              onQty={setUnits}
              pack={pack}
              onPack={setPack}
              boxes={boxes}
              onBoxes={setBoxes}
            />
            <Text style={styles.fieldLabel}>Rack</Text>
            <SearchBar
              value={rackQuery}
              onChangeText={setRackQuery}
              placeholder="Search rack code or zone"
              compact
            />
            <View style={styles.chips}>
              {rackChoices.map(r => {
                const selected = r.code === rackCode;
                const isLast = r.code === app.lastUsedRack;
                return (
                  <Pressable
                    key={r.code}
                    onPress={() => {
                      setRackCode(r.code);
                      vibrateLight();
                    }}
                    style={[styles.chip, selected && styles.chipOn]}>
                    <View
                      style={[
                        styles.chipDot,
                        {
                          backgroundColor:
                            color.fill[app.rackFillColor(r.fillLevel)],
                        },
                      ]}
                    />
                    <Text
                      style={[styles.chipCode, selected && styles.chipCodeOn]}>
                      {r.code}
                    </Text>
                    {isLast ? (
                      <Text
                        style={[styles.chipSub, selected && styles.chipCodeOn]}>
                        Last used
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}
              {rackChoices.length === 0 ? (
                <Text style={styles.chipEmpty}>No racks match.</Text>
              ) : null}
            </View>
            <Text style={[styles.preview, !rackCode && styles.previewWait]}>
              {rackCode
                ? `${editorQty} units of ${editorSku.name} → ${rackCode}`
                : 'Pick a rack'}
            </Text>
            <Pressable
              onPress={addLine}
              disabled={!editorReady || editorBusy}
              style={({pressed}) => [
                styles.addBtn,
                (!editorReady || editorBusy) && styles.addBtnWait,
                pressed && editorReady && !editorBusy && styles.pressed,
              ]}>
              <Text style={styles.addTxt}>
                {editorBusy ? 'ADDING…' : 'ADD LINE'}
              </Text>
            </Pressable>
            <Pressable onPress={closeEditor} style={styles.discard}>
              <Text style={styles.discardTxt}>DISCARD</Text>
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
  fieldLabel: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.99,
    textTransform: 'uppercase' as const,
    color: color.n700,
    marginBottom: 4,
    marginTop: 14,
    paddingHorizontal: 18,
  },
  chips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
    paddingHorizontal: 18,
    marginTop: 4,
  },
  chip: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: color.ink,
    backgroundColor: color.ground,
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  chipOn: {backgroundColor: color.ink},
  chipDot: {width: 8, height: 8},
  chipCode: {
    fontFamily: font.extraBold,
    fontSize: 14,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  chipCodeOn: {color: color.onInk},
  chipSub: {fontFamily: font.regular, fontSize: 10, color: color.n700},
  chipEmpty: {fontFamily: font.regular, fontSize: 13, color: color.n700},
  preview: {
    fontFamily: font.extraBold,
    fontSize: 15,
    color: color.ink,
    marginTop: 16,
    paddingHorizontal: 18,
  },
  previewWait: {color: color.accent700},
  addBtn: {
    marginTop: 12,
    marginHorizontal: 18,
    backgroundColor: color.accent,
    minHeight: 56,
    justifyContent: 'center' as const,
    paddingVertical: 16,
    paddingHorizontal: 14,
  },
  addBtnWait: {backgroundColor: color.n700},
  pressed: {opacity: 0.88},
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
});
