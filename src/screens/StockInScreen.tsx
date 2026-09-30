import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Alert,
  Animated,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useCodeScanner,
} from 'react-native-vision-camera';
import {useFocusEffect, useIsFocused} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {skuPhotoUrl} from '../lib/cloud';
import type {RootStackParamList} from '../navigation/types';
import {HardwarePlate} from '../scan/HardwarePlate';
import {useScanIngress} from '../scan/useScanIngress';
import {clockLabel, useApp} from '../store/AppStore';
import type {Sheet, Sku} from '../store/types';
import {useLiveReload} from '../store/useCloudRefresh';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {EmptyWarn, Kicker, PrimaryButton, Screen, SearchBar} from '../ui/primitives';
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
  const app = useApp();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const device = useCameraDevice('back');
  const {hasPermission, requestPermission} = useCameraPermission();
  const {onReload, busy: reloadBusy, failed: reloadFailed} = useLiveReload(
    true,
    'sheets',
  );

  const appRef = useRef(app);
  appRef.current = app;

  const [sheetId, setSheetId] = useState<string | null>(null);
  const [editorSku, setEditorSku] = useState<Sku | null>(null);
  const [units, setUnits] = useState(1);
  const [boxes, setBoxes] = useState(1);
  const [pack, setPack] = useState(1);
  const [rackCode, setRackCode] = useState('');
  const [rackQuery, setRackQuery] = useState('');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [editorBusy, setEditorBusy] = useState(false);
  const [doneBusy, setDoneBusy] = useState(false);

  const lastAt = useRef(0);
  const lastCode = useRef('');
  const pendingBarcode = useRef('');
  const pendingFirst = useRef<PendingFirst | null>(null);
  const offeredRef = useRef(false);
  const paramResolved = useRef(false);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editorRef = useRef<Sku | null>(null);
  editorRef.current = editorSku;
  const sweep = useRef(new Animated.Value(0)).current;

  const canCreate = app.can('create_sheet');
  const paramSheetId = route.params?.sheetId;
  const paramRack = route.params?.rack;
  const sheet = sheetId ? app.sheetById(sheetId) : undefined;
  const liveLines = (sheet?.lines || []).filter(l => l.status !== 'cancelled');
  const lineUnits = liveLines.reduce((n, l) => n + l.qtyUnits, 0);
  const isBox = app.countMode === 'box';

  const paused = editorSku !== null || !!app.actionSheet || !!app.banner;
  const cameraOn = focused && !paused;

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

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, {
          toValue: 1,
          duration: 1600,
          useNativeDriver: true,
        }),
        Animated.timing(sweep, {
          toValue: 0,
          duration: 1600,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [sweep]);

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

  const accept = (raw: string) => {
    const code = raw.trim();
    if (!code) {
      return;
    }
    const now = Date.now();
    if (code === lastCode.current && now - lastAt.current < 800) {
      return;
    }
    lastCode.current = code;
    lastAt.current = now;
    const a = appRef.current;
    if (editorRef.current || a.actionSheet) {
      return;
    }
    vibrateLight();
    if (code.startsWith('ARR-RACK:')) {
      a.say("That's a rack label. Scan a box.");
      return;
    }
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

  const ingress = useScanIngress(accept, focused && !paused);

  useEffect(() => {
    if (!ingress.useCamera || hasPermission) {
      return;
    }
    requestPermission();
  }, [hasPermission, ingress.useCamera, requestPermission]);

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
      a.setBanner({title: 'Not added', text: err});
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
      a.setBanner({title: 'Not created', text: err});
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
    Alert.alert('Remove line?', `${name} comes off this sheet.`, [
      {text: 'CANCEL', style: 'cancel'},
      {
        text: 'REMOVE',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            const err = await appRef.current.removeSheetLine({line: lineId});
            if (err) {
              appRef.current.setBanner({title: 'Not removed', text: err});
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
      appRef.current.setBanner({title: 'Not opened', text: err});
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
        await a.cancelSheet({sheet: sheet.id, reason: 'Empty draft'});
        navigation.goBack();
      })();
      return;
    }
    a.say(`Draft saved as ${sheet.number}. Finish it from Sheets.`);
    navigation.goBack();
  };

  const scanner = useCodeScanner({
    codeTypes: ['ean-13', 'ean-8', 'upc-a', 'upc-e', 'code-128', 'code-39', 'qr'],
    onCodeScanned: codes => {
      const value = codes[0]?.value;
      if (value) {
        accept(value);
      }
    },
  });

  if (!canCreate) {
    return (
      <Screen title="Stock In" onBack={() => navigation.goBack()}>
        <EmptyWarn text="You cannot create sheets." />
      </Screen>
    );
  }

  const showCamera = ingress.useCamera && device && hasPermission;
  const translateY = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-66, 66],
  });
  const catalogRows = app.skus.filter(s =>
    hit(catalogQuery, s.name, s.barcode, s.code),
  );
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

  const editorCell = editorSku
    ? app.qty(rackCode || '', editorSku.code)
    : null;
  const editorTotal = editorSku ? app.totalOf(editorSku.code) : 0;
  const editorQty = isBox ? boxes * pack : units;
  const editorReady =
    !!rackCode && editorQty >= 1 && (!isBox || pack >= 1);

  return (
    <KeyboardAvoidingView
      style={[styles.root, {paddingTop: insets.top}]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.top}>
        <View style={styles.topText}>
          <Text style={styles.title} numberOfLines={1}>
            IN · {sheet ? sheet.number : 'new'}
          </Text>
          <Text style={styles.topSub}>
            {liveLines.length} lines · {lineUnits} units
          </Text>
        </View>
        <Pressable
          onPress={reloadBusy ? undefined : onReload}
          disabled={reloadBusy}
          style={[
            styles.scanReload,
            reloadBusy && styles.scanReloadBusy,
            reloadFailed && !reloadBusy && styles.scanReloadFail,
          ]}>
          <Text
            style={[
              styles.scanReloadTxt,
              reloadBusy && styles.scanReloadTxtBusy,
            ]}>
            {reloadBusy ? 'WAIT' : reloadFailed ? 'RETRY' : 'RELOAD'}
          </Text>
        </Pressable>
        <Pressable onPress={close} style={styles.close}>
          <Text style={styles.closeTxt}>Close</Text>
        </Pressable>
      </View>

      <View style={styles.finder}>
        {showCamera ? (
          <Camera
            style={StyleSheet.absoluteFill}
            device={device}
            isActive={cameraOn}
            codeScanner={scanner}
          />
        ) : ingress.useCamera ? (
          <View style={styles.finderFallback} />
        ) : (
          <HardwarePlate
            kind={ingress.kind}
            accent={color.white}
            hint={`Scan a box · ${isBox ? 'BOX' : 'UNIT'}`}
          />
        )}
        {ingress.useCamera ? (
          <>
            <View style={styles.vignette} />
            <View style={styles.reticle}>
              <Animated.View
                style={[
                  styles.sweep,
                  {backgroundColor: color.white, transform: [{translateY}]},
                ]}
              />
            </View>
            <Text style={styles.hint}>
              {paused
                ? 'Paused · camera resumes when the panel closes'
                : `Scan a box · ${isBox ? 'BOX' : 'UNIT'}`}
            </Text>
          </>
        ) : null}
      </View>

      {editorSku ? (
        <View style={styles.editor}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {app.banner ? (
              <View style={styles.banner}>
                <Text style={styles.bannerTitle}>{app.banner.title}</Text>
                <Text style={styles.bannerText}>{app.banner.text}</Text>
              </View>
            ) : null}
            <View style={styles.editorHead}>
              <SkuThumb
                uri={skuPhotoUrl(editorSku.imagePath)}
                name={editorSku.name}
                size={64}
              />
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
            <Text style={styles.fieldLabel}>Counting</Text>
            <View style={styles.countToggle}>
              <Pressable
                onPress={() => app.setCountMode('unit')}
                style={[styles.countBtn, !isBox && styles.countBtnOn]}>
                <Text
                  style={[styles.countBtnTxt, !isBox && styles.countBtnTxtOn]}>
                  UNITS
                </Text>
              </Pressable>
              <Pressable
                onPress={() => app.setCountMode('box')}
                style={[styles.countBtn, isBox && styles.countBtnOn]}>
                <Text
                  style={[styles.countBtnTxt, isBox && styles.countBtnTxtOn]}>
                  BOXES
                </Text>
              </Pressable>
            </View>
            {isBox ? (
              <>
                <Text style={styles.fieldLabel}>How many boxes?</Text>
                <Stepper
                  value={boxes}
                  min={1}
                  onChange={setBoxes}
                />
                <Text style={[styles.fieldLabel, styles.required]}>
                  Units in each box — required
                </Text>
                <Stepper
                  value={pack}
                  min={0}
                  warn={pack < 1}
                  placeholder={`e.g. ${editorSku.pack}`}
                  onChange={setPack}
                />
                <Text
                  style={[
                    styles.math,
                    pack < 1 && styles.mathWait,
                  ]}>
                  {pack >= 1
                    ? `${boxes} ${boxes === 1 ? 'box' : 'boxes'} × ${pack} = ${editorQty} units`
                    : 'Type how many units are inside one box.'}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.fieldLabel}>How many units?</Text>
                <Stepper value={units} min={1} onChange={setUnits} />
                <Text style={styles.math}>
                  {units} {units === 1 ? 'unit' : 'units'}
                </Text>
              </>
            )}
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
                    style={[
                      styles.chip,
                      selected && styles.chipOn,
                    ]}>
                    <View
                      style={[
                        styles.chipDot,
                        {backgroundColor: color.fill[app.rackFillColor(r.fillLevel)]},
                      ]}
                    />
                    <Text
                      style={[styles.chipCode, selected && styles.chipCodeOn]}>
                      {r.code}
                    </Text>
                    {isLast ? (
                      <Text
                        style={[
                          styles.chipSub,
                          selected && styles.chipCodeOn,
                        ]}>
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
          <ScrollView
            style={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {app.banner ? (
              <View style={styles.banner}>
                <Text style={styles.bannerTitle}>{app.banner.title}</Text>
                <Text style={styles.bannerText}>{app.banner.text}</Text>
              </View>
            ) : null}
            {liveLines.length > 0 ? (
              <>
                <Kicker pad>Lines on this sheet</Kicker>
                {liveLines.map(l => (
                  <View key={l.id} style={styles.line}>
                    <View style={styles.lineMain}>
                      <Text style={styles.lineName} numberOfLines={1}>
                        {l.skuName}
                      </Text>
                      <Text style={styles.lineSub}>
                        {l.barcode} ·{' '}
                        {l.packMode && l.boxCount
                          ? `${l.boxCount} ${l.boxCount === 1 ? 'box' : 'boxes'} × ${l.packQty}`
                          : `${l.qtyUnits} units`}
                      </Text>
                    </View>
                    <View style={styles.lineRight}>
                      <Text style={styles.lineQty}>{l.qtyUnits}</Text>
                      <Text style={styles.lineRack}>→ {l.rackCode}</Text>
                    </View>
                    <Pressable
                      onPress={() => removeLine(l.id, l.skuName)}
                      hitSlop={8}
                      style={styles.remove}>
                      <Text style={styles.removeTxt}>REMOVE</Text>
                    </Pressable>
                  </View>
                ))}
              </>
            ) : null}
            <Kicker pad>Catalog</Kicker>
            <SearchBar
              value={catalogQuery}
              onChangeText={setCatalogQuery}
              placeholder="Search name, barcode or SKU"
            />
            {catalogRows.map(s => (
              <Pressable
                key={s.id}
                onPress={() => accept(s.barcode)}
                style={({pressed}) => [
                  styles.sku,
                  pressed && styles.skuPressed,
                ]}>
                <SkuThumb
                  uri={skuPhotoUrl(s.imagePath)}
                  name={s.name}
                  size={40}
                />
                <View style={styles.skuMain}>
                  <Text style={styles.skuName} numberOfLines={1}>
                    {s.name}
                  </Text>
                  <Text style={styles.skuSub}>
                    {s.barcode} · pack {s.pack}
                  </Text>
                </View>
                <Text style={styles.skuTotal}>{app.totalOf(s.code)}</Text>
              </Pressable>
            ))}
            {catalogRows.length === 0 ? (
              <Text style={styles.emptyCatalog}>
                No items match. Scan a box to add it.
              </Text>
            ) : null}
          </ScrollView>
          <View style={styles.footer}>
            <PrimaryButton
              label={`DONE · ${liveLines.length} ${liveLines.length === 1 ? 'LINE' : 'LINES'}`}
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

const SkuThumb: React.FC<{uri: string | null; name: string; size: number}> = ({
  uri,
  name,
  size,
}) => {
  const styles = useThemedStyles(makeThumbStyles(size));
  if (uri) {
    return <Image source={{uri}} style={styles.thumb} />;
  }
  return (
    <View style={styles.thumbFallback}>
      <Text style={styles.thumbLetter}>{(name[0] || '?').toUpperCase()}</Text>
    </View>
  );
};

const makeThumbStyles = (size: number) => (color: Colors) => ({
  thumb: {width: size, height: size, backgroundColor: color.n200},
  thumbFallback: {
    width: size,
    height: size,
    backgroundColor: color.n200,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  thumbLetter: {
    fontFamily: font.extraBold,
    fontSize: size >= 64 ? 28 : 18,
    color: color.n700,
  },
});

const Stepper: React.FC<{
  value: number;
  min: number;
  onChange: (n: number) => void;
  warn?: boolean;
  placeholder?: string;
}> = ({value, min, onChange, warn, placeholder}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const bump = (delta: number) => {
    onChange(Math.max(min, value + delta));
    vibrateLight();
  };
  return (
    <View style={[styles.stepper, warn && styles.stepperWarn]}>
      <Pressable onPress={() => bump(-1)} style={styles.stepBtn} hitSlop={4}>
        <Text style={styles.stepTxt}>−</Text>
      </Pressable>
      <TextInput
        value={value ? String(value) : ''}
        onChangeText={t => {
          const n = parseInt(t.replace(/[^0-9]/g, ''), 10);
          onChange(Number.isFinite(n) ? n : 0);
        }}
        keyboardType="number-pad"
        placeholder={placeholder || '0'}
        placeholderTextColor={color.n600}
        style={styles.qtyInput}
      />
      <Pressable onPress={() => bump(1)} style={styles.stepBtn} hitSlop={4}>
        <Text style={styles.stepTxt}>+</Text>
      </Pressable>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  top: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: color.scanBg,
    borderBottomWidth: 2,
    borderBottomColor: color.white,
  },
  topText: {flex: 1, minWidth: 0},
  title: {
    fontFamily: font.extraBold,
    fontSize: 20,
    letterSpacing: -0.2,
    color: color.white,
  },
  topSub: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.8,
    color: 'rgba(255,255,255,0.65)',
    marginTop: 1,
    fontVariant: ['tabular-nums' as const],
  },
  scanReload: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  scanReloadBusy: {borderColor: color.white, backgroundColor: color.white},
  scanReloadFail: {borderColor: color.scanOut, backgroundColor: color.scanOut},
  scanReloadTxt: {
    fontFamily: font.extraBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: color.white,
  },
  scanReloadTxtBusy: {color: color.scanBg},
  close: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  closeTxt: {fontFamily: font.regular, fontSize: 12, color: color.white},
  finder: {
    height: 250,
    backgroundColor: color.scanField,
    overflow: 'hidden' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  finderFallback: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: color.scanField,
  },
  vignette: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  reticle: {width: 216, height: 132, borderWidth: 2, borderColor: color.white},
  sweep: {position: 'absolute' as const, left: 0, right: 0, height: 2, top: 65},
  hint: {
    position: 'absolute' as const,
    left: 16,
    bottom: 12,
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
    color: 'rgba(255,255,255,0.6)',
  },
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
  line: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  lineMain: {flex: 1, minWidth: 0},
  lineName: {fontFamily: font.semibold, fontSize: 15, color: color.ink},
  lineSub: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  lineRight: {alignItems: 'flex-end' as const},
  lineQty: {
    fontFamily: font.extraBold,
    fontSize: 18,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  lineRack: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  remove: {
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingHorizontal: 8,
  },
  removeTxt: {
    fontFamily: font.extraBold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: color.accent700,
  },
  sku: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
  },
  skuPressed: {backgroundColor: color.n200},
  skuMain: {flex: 1, minWidth: 0},
  skuName: {fontFamily: font.semibold, fontSize: 15, color: color.ink},
  skuSub: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  skuTotal: {
    fontFamily: font.extraBold,
    fontSize: 17,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  emptyCatalog: {
    padding: 18,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
  footer: {
    backgroundColor: color.ground,
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: color.divider,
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
  required: {color: color.accent700},
  countToggle: {
    flexDirection: 'row' as const,
    borderWidth: 1,
    borderColor: color.ink,
    height: 52,
    marginHorizontal: 18,
  },
  countBtn: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: color.paper,
  },
  countBtnOn: {backgroundColor: color.ink},
  countBtnTxt: {
    fontFamily: font.extraBold,
    fontSize: 13,
    letterSpacing: 0.4,
    color: color.ink,
  },
  countBtnTxtOn: {color: color.onInk},
  stepper: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.paper,
    height: 56,
    marginHorizontal: 18,
  },
  stepperWarn: {borderColor: color.accent},
  stepBtn: {
    width: 56,
    height: 56,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  stepTxt: {fontFamily: font.extraBold, fontSize: 24, color: color.ink},
  qtyInput: {
    flex: 1,
    textAlign: 'center' as const,
    fontFamily: font.extraBold,
    fontSize: 20,
    color: color.ink,
    padding: 0,
  },
  math: {
    fontFamily: font.extraBold,
    fontSize: 13,
    color: color.ink,
    marginTop: 10,
    paddingHorizontal: 18,
    fontVariant: ['tabular-nums' as const],
  },
  mathWait: {color: color.accent700, fontFamily: font.regular},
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
});
