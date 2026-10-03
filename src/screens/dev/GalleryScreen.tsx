import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {Lang} from '../../store/persist';
import type {RootStackParamList} from '../../navigation/types';
import {useTheme} from '../../theme';
import {
  confirm as confirmDialog,
  pressRadius,
  hapticsEnabled as hapticsOn,
  pressedStyle,
  rippleFor,
  setHapticsEnabled,
  success as hapticSuccess,
  error as hapticError,
  tapLight,
  select as hapticSelect,
  useEdges,
  type Detent,
} from '../../platform';
import {buttonMetrics, mono, onInk,
  pickerType,
  radius,
  space,
  staffType,
  status as statusTokens,
  type StatusName,
} from '../../theme/tokens';
import {Icon, iconNames} from '../../ui/Icon';
import {
  AppHeader,
  Banner,
  BottomBar,
  BottomSheet,
  BottomSheetAction,
  Card,
  ChildHeader,
  ChipRow,
  CountBox,
  CounterKeys,
  Field,
  FinderPlate,
  FillBar,
  GunPlate,
  InvertedHeader,
  Numeral,
  OfflineState,
  OutlinedTag,
  PhotoFrame,
  Pill,
  PillRow,
  PrimaryButton,
  Progress,
  RackPill,
  RackTag,
  RoundButton,
  Row,
  SearchField,
  SecondaryButton,
  SectionHeader,
  Skeleton,
  Stack,
  Stat,
  StatRow,
  Stepper,
  TabBar,
  TertiaryButton,
  Tile,
  Toast,
  Toggle,
  Toolbar,
  toneForTag,
} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {TextScale} from '../../ui/textScale';
import {T} from '../../ui/T';
import {FONT_BY_LANG, useLang} from '../../ui/useLang';

type Props = NativeStackScreenProps<RootStackParamList, 'Gallery'>;

/**
 * Dev-only mirror of the design's **Components and states** board.
 *
 * The board in `design/pages/02-system.html` is the contract. This screen
 * reproduces it group for group, in the same order, with the same titles and
 * the same sample content, so any divergence is a bug you can see by holding
 * the two side by side. Reference renders live in `design/renders/step1/`.
 *
 * Nothing here is product code. No screen imports it.
 */

/* ------------------------------------------------------------------ */
/* Palette strip                                                       */
/* ------------------------------------------------------------------ */

const PALETTE: Array<{name: string; hex: string}> = [
  {name: 'ink', hex: mono.ink},
  {name: 'white', hex: mono.white},
  {name: 'sunken', hex: mono.sunken},
  {name: 'border', hex: mono.border},
  {name: 'track', hex: mono.track},
  {name: 'textSecondary', hex: mono.textSecondary},
  {name: 'muted', hex: mono.muted},
  {name: 'disabled', hex: mono.disabled},
  {name: 'cameraPlate', hex: mono.cameraPlate},
];

const STATUS_PALETTE: Array<{name: StatusName; text: string; tint: string}> = (
  ['red', 'green', 'amber', 'blue', 'grey'] as StatusName[]
).map(n => ({
  name: n,
  text: statusTokens[n].text,
  tint: statusTokens[n].tint,
}));

/* ------------------------------------------------------------------ */
/* Board groups — titles and sample content copied from the board       */
/* ------------------------------------------------------------------ */

const BOARD_TAGS = [
  'IN',
  'OUT',
  'DRAFT',
  'NEEDS PICKER',
  'ASSIGNED',
  'IN PROGRESS',
  'AT DESK',
  'DONE',
  'CANCELLED',
  'PROBLEM',
  'STALE',
  'FREE',
  'BUSY',
  'INCOMING',
  'RESERVED',
  'LOW',
  'HALF',
  'FULL',
];

const TYPE_ROLES = Object.keys(staffType) as Array<keyof typeof staffType>;
const PICKER_ROLES = Object.keys(pickerType) as Array<keyof typeof pickerType>;

/* ------------------------------------------------------------------ */
/* Section scaffolding                                                 */
/* ------------------------------------------------------------------ */

const Label: React.FC<{children: string}> = ({children}) => (
  <T v="caption" color="secondary" numberOfLines={1}>
    {children}
  </T>
);

/** One board group. `sub` is the board's own specimen caption. */
const Group: React.FC<{
  title: string;
  sub?: string;
  children: React.ReactNode;
}> = ({title, sub, children}) => (
  <View style={groupStyles.group}>
    <T v="h3">{title}</T>
    {sub ? <Label>{sub}</Label> : null}
    <Stack gap="x3">{children}</Stack>
  </View>
);

/** One specimen inside a group: a caption above, the sample below. */
const Spec: React.FC<{
  caption: string;
  children: React.ReactNode;
}> = ({caption, children}) => (
  <View style={groupStyles.spec}>
    <Label>{caption}</Label>
    {children}
  </View>
);

/**
 * The 130 % group's own column. The frames that prove the wrap budget are all
 * 360 wide, so the specimens are shown in a 320-wide column — the narrowest
 * width the app supports — rather than at the Gallery's own full width, where
 * nothing would clip and the group would prove nothing.
 */
const galleryNarrow = {
  width: 320,
  maxWidth: '100%',
  alignSelf: 'flex-start',
} as const;

const styles = StyleSheet.create({
  /** The 130 % group's two-up row, in its 320 column. */
  galleryRow: {flexDirection: 'row', gap: 10},
  galleryCell: {flex: 1, minWidth: 0},
});

const groupStyles = {
  group: {
    paddingVertical: space.x4,
    gap: space.x2,
    borderBottomWidth: 1,
    borderBottomColor: mono.border,
  },
  spec: {gap: space.x2},
  swatch: {
    width: 56,
    height: 40,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: mono.border,
  },
} as const;

export const GalleryScreen = ({navigation}: Props) => {
  const {color, scheme, toggleTheme} = useTheme();
  const layout = useLayout();
  const langInfo = useLang();
  const [q, setQ] = useState('');
  const [chip, setChip] = useState('all');
  const [seg, setSeg] = useState('one');
  const [step, setStep] = useState(18);
  const [field, setField] = useState('');
  const [sheet, setSheet] = useState(false);
  const [tab, setTab] = useState('home');
  const [gun, setGun] = useState(true);
  const [auto, setAuto] = useState(false);
  const [detent, setDetent] = useState<Detent>('content');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [fontLang, setFontLang] = useState<Lang>('en');
  const inset = useHeaderInsetProbe();

  const tabs = [
    {key: 'home', label: 'Home', icon: 'inbox' as const},
    {key: 'sheets', label: 'Sheets', icon: 'clipboard-list' as const},
    {key: 'inbox', label: 'Inbox', icon: 'archive' as const},
    {key: 'stock', label: 'Stock', icon: 'boxes' as const},
    {key: 'more', label: 'More', icon: 'info' as const},
  ];

  return (
    <View style={{flex: 1}}>
      {/* The probe itself: an `AppHeader` pinned to y=0 of the window, so its
          title's measured y-offset *is* the top inset — once, or not at all.
          `pointerEvents="none"` and zero opacity keep it out of the way; a
          `position: absolute` view does not affect layout, and opacity does
          not affect measurement. If a navigator ever draws its own header
          above us, this number grows by that header's height and the board
          below says so. */}
      <View pointerEvents="none" style={insetStyles.probe}>
        <AppHeader title="Godown" sub="Priya · Admin" titleRef={inset.titleRef} />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: layout.gutter,
          paddingBottom: 32,
        }}>
        {/* ---- Palette ---- */}
        <Group title="Palette">
          <T v="caption" color="secondary">
            {`mono · gutter ${layout.gutter} · card r${radius.card} · input r${radius.input}`}
          </T>
          <View style={paletteStyles.row}>
            {PALETTE.map(c => (
              <View key={c.name} style={paletteStyles.cell}>
                <View
                  style={[
                    groupStyles.swatch,
                    {backgroundColor: c.hex},
                  ]}
                />
                <T v="caption" color="secondary" numberOfLines={1}>
                  {c.name}
                </T>
                <T v="mono" color="secondary" numberOfLines={1}>
                  {c.hex.toUpperCase()}
                </T>
              </View>
            ))}
          </View>
          <T v="caption" color="secondary">
            status
          </T>
          <View style={paletteStyles.row}>
            {STATUS_PALETTE.map(c => (
              <View key={c.name} style={paletteStyles.cell}>
                <View
                  style={[
                    groupStyles.swatch,
                    {
                      backgroundColor: c.tint,
                      borderColor: c.tint,
                    },
                  ]}
                />
                <T v="caption" color="secondary" numberOfLines={1}>
                  {c.name}
                </T>
                <T v="mono" color="secondary" numberOfLines={1}>
                  {c.text.toUpperCase()}
                </T>
                <T v="mono" color="secondary" numberOfLines={1}>
                  {c.tint.toUpperCase()}
                </T>
              </View>
            ))}
          </View>
          <T v="caption" color="secondary">
            onInk {onInk.text.toUpperCase()} · secondary{' '}
            {onInk.secondary.toUpperCase()}
          </T>
        </Group>

        {/* ---- Type ---- */}
        <Group title="Type" sub="Onest 400/500/600 · staff and picker scales">
          <View>
            <T v="label" color="primary">
              STAFF SCALE
            </T>
            {TYPE_ROLES.map(k => {
              const spec = staffType[k];
              return (
                <View key={k} style={typeStyles.row}>
                  <T v="body">{k}</T>
                  <T v="mono" color="secondary">
                    {`${spec.size}/${spec.lineHeight} ${spec.weight}${
                      'uppercase' in spec && spec.uppercase ? ' CAPS' : ''
                    }`}
                  </T>
                </View>
              );
            })}
          </View>
          <View>
            <T v="label" color="primary">
              PICKER SCALE
            </T>
            {PICKER_ROLES.map(k => {
              const spec = pickerType[k];
              return (
                <View key={k} style={typeStyles.row}>
                  <T v="body" scale="picker">
                    {k}
                  </T>
                  <T v="mono" color="secondary">
                    {`${spec.size}/${spec.lineHeight} ${spec.weight}`}
                  </T>
                </View>
              );
            })}
          </View>
          <T v="caption" color="secondary">
            {`<T v="..."> roles resolve per scale · hero→pcount · h1→root · label→child · caption→cap`}
          </T>
          <View style={typeStyles.row}>
            <T v="body">legacy v2 roles</T>
            <T v="caption" color="secondary" numberOfLines={1}>
              staff only shown
            </T>
          </View>
        </Group>

        {/* ---- 1 Buttons ---- */}
        <Group title="Buttons">
          <Spec caption="primary">
            <PrimaryButton label="Assign picker" onPress={() => {}} />
          </Spec>
          <Spec caption={`primary, ${buttonMetrics.primaryHeight}, and the two-line pill`}>
            <PrimaryButton label="Done" onPress={() => {}} />
            <PrimaryButton
              label="3 lines"
              secondLine="170 units"
              onPress={() => {}}
            />
          </Spec>
          <Spec caption={`picker ${buttonMetrics.pickerHeight}`}>
            <PrimaryButton label="Go to B‑14" picker onPress={() => {}} />
          </Spec>
          <Spec caption={`tile ${buttonMetrics.tileHeight} (Home quick action)`}>
            <Stack direction="row" gap="x3">
              <View style={insetStyles.cell}>
                <Tile
                  icon="arrow-down-to-line"
                  title="Stock in"
                  meta="2 sheets"
                  onPress={() => {}}
                />
              </View>
              <View style={insetStyles.cell}>
                <Tile
                  icon="arrow-up-from-line"
                  title="Stock out"
                  meta="1 sheet"
                  onPress={() => {}}
                />
              </View>
            </Stack>
          </Spec>
          <Spec caption="secondary">
            <SecondaryButton label="Take back" onPress={() => {}} />
          </Spec>
          <Spec caption="tertiary">
            <TertiaryButton
              label="Report a problem"
              icon="alert-triangle"
              onPress={() => {}}
            />
          </Spec>
          <Spec caption="destructive">
            <PrimaryButton
              label="Cancel sheet"
              variant="destructive"
              onPress={() => {}}
            />
          </Spec>
          <Spec caption="disabled">
            <PrimaryButton label="Confirm count" onPress={() => {}} disabled />
          </Spec>
          <Spec caption="busy">
            <PrimaryButton label="Saving" onPress={() => {}} busy />
          </Spec>
          <Spec caption="two-up">
            <Stack direction="row" gap="x2">
              <View style={{flex: 1}}>
                <SecondaryButton label="Take back" onPress={() => {}} />
              </View>
              <View style={{flex: 1}}>
                <PrimaryButton label="Assign picker" onPress={() => {}} />
              </View>
            </Stack>
          </Spec>
          <Spec caption="two-up, as Home draws its quick actions">
            <Stack direction="row" gap="x3">
              <View style={insetStyles.cell}>
                <PrimaryButton label="STOCK IN" onPress={() => {}} />
              </View>
              <View style={insetStyles.cell}>
                <PrimaryButton label="STOCK OUT" onPress={() => {}} />
              </View>
            </Stack>
          </Spec>
        </Group>

        {/* ---- 2 Round buttons ---- */}
        <Group title="Round buttons">
          <Spec caption="round primary">
            <RoundButton
              icon="plus"
              label="Add"
              filled
              onPress={() => {}}
            />
          </Spec>
          <Spec caption="round secondary">
            <RoundButton icon="search" label="Search" onPress={() => {}} />
          </Spec>
          <Spec caption="with badge">
            <Stack direction="row" gap="x2">
              <RoundButton icon="bell" label="Bell" onPress={() => {}} />
              <OutlinedTag text="4" />
            </Stack>
          </Spec>
          <Spec caption="grey (sheet close)">
            <RoundButton icon="x" label="Close" muted onPress={() => {}} />
          </Spec>
          <Spec caption="on ink">
            <View style={supportStyles.inkSwatch}>
              <RoundButton icon="info" label="More" onInk onPress={() => {}} />
            </View>
          </Spec>
        </Group>

        {/* ---- 3 Inputs ---- */}
        <Group title="Inputs">
          <Spec caption="search">
            <SearchField
              value=""
              onChange={setQ}
              placeholder="Name or barcode"
              onScan={() => {}}
            />
          </Spec>
          <Spec caption="search, value">
            <SearchField
              value={q}
              onChange={setQ}
              placeholder="Name or barcode"
            />
          </Spec>
          <Spec caption="field">
            <Field
              label="Rack code"
              value={field}
              onChange={setField}
              placeholder="e.g. B‑12"
            />
          </Spec>
          <Spec caption="focus">
            <Field label="Name" value="Jaggery cubes 1 kg" onChange={setField} />
          </Spec>
          <Spec caption="error">
            <Field
              label="Rack code"
              value="B‑12"
              onChange={setField}
              error="B‑12 exists"
            />
          </Spec>
          <Spec caption="disabled">
            <Field
              label="Email"
              value="priya@kompally.in"
              onChange={setField}
              disabled
            />
          </Spec>
        </Group>

        {/* ---- 4 Selection ---- */}
        <Group title="Selection">
          <Spec caption="chips">
            <ChipRow
              items={[
                {label: 'All', value: 'all'},
                {label: 'In', value: 'in'},
                {label: 'Out', value: 'out'},
                {label: 'Mine', value: 'mine'},
              ]}
              selected={chip}
              onSelect={setChip}
            />
          </Spec>
          <Spec caption="chips, counts">
            <ChipRow
              items={[
                {label: 'Problems', value: 'p', count: 2},
                {label: 'Requests', value: 'r', count: 1},
                {label: 'Desk', value: 'd', count: 1},
              ]}
              selected={seg}
              onSelect={setSeg}
            />
          </Spec>
          <Spec caption="toggle">
            <Stack direction="row" gap="x4">
              <Toggle value onChange={() => {}} label="On" />
              <Toggle value={false} onChange={() => {}} label="Off" />
            </Stack>
          </Spec>
          <Spec caption="stepper">
            <Stepper value={step} onChange={setStep} min={0} max={99} />
          </Spec>
          <Spec caption="stepper, with unit">
            <Stepper
              value={step}
              onChange={setStep}
              min={0}
              max={99}
              unit="units"
            />
          </Spec>
          <Spec caption="counter keys, picker">
            <CounterKeys
              keys={['1', '2', '3', '4']}
              onKey={() => {}}
            />
          </Spec>
          <Spec caption="count box, picker">
            <CountBox value="18" unit="units" />
          </Spec>
        </Group>

        {/* ---- 5 Headers ---- */}
        <Group title="Headers">
          <Spec caption="root">
            <AppHeader
              title="Sheets"
              sub="Priya, Admin"
              syncState={{kind: 'live', clock: '10:52'}}
              actions={[{icon: 'plus', label: 'Add', onPress: () => {}}]}
            />
          </Spec>
          <Spec caption="root, with back and bell">
            <AppHeader
              title="Godown"
              sub="Priya, Admin"
              onBack={() => {}}
              bell={{count: 4, onPress: () => {}}}
            />
          </Spec>
          <Spec caption="child">
            <ChildHeader label="STOCK IN" onClose={() => {}} onMore={() => {}} />
          </Spec>
          <Spec caption="child, through AppHeader">
            <AppHeader
              variant="child"
              title="STOCK IN"
              metaLeft="IN‑0042"
              metaRight="3 lines"
              onBack={() => {}}
            />
          </Spec>
          <Spec caption="inverted">
            <InvertedHeader
              title="IN‑0042"
              tags={['IN', 'IN PROGRESS']}
              meta="Lakshmi, since 10:24"
              trailing="358 units"
              onBack={() => {}}
              onMore={() => {}}
            />
          </Spec>
        </Group>

        {/* ---- Header inset: measured, not asserted ---- */}
        <Group
          title="Header inset"
          sub="the top safe-area inset, applied exactly once">
          <Spec caption="AppHeader title, measured in the window">
            <Stack gap="x2">
              <T v="mono">{`title y  = ${inset.y === null ? '—' : `${inset.y} px`}`}</T>
              <T v="mono">{`top inset = ${inset.inset} px`}</T>
              <T
                v="mono"
                color={inset.delta === 0 ? 'ok' : 'bad'}>
                {inset.delta === null
                  ? 'measuring…'
                  : inset.delta === 0
                    ? 'inset applied exactly once'
                    : `OFFSET BY ${inset.delta} px — the inset is applied twice, or a header sits above it`}
              </T>
              <T v="caption" color="secondary">
                An `AppHeader` pinned to the top of this window; the Gallery
                reads where its title actually landed.
              </T>
              <SecondaryButton label="Measure again" onPress={inset.measure} />
            </Stack>
          </Spec>
        </Group>

        {/* ---- 6 Cards and rows ---- */}
        <Group title="Cards and rows">
          <Spec caption="list card, sheet">
            <Card onPress={() => {}}>
              <View style={cardsStyles.row}>
                <View style={{flex: 1}}>
                  <T v="h3">IN‑0042</T>
                  <T v="caption" color="secondary">
                    Lakshmi, 6 lines
                  </T>
                  <Stack direction="row" gap="x2" style={cardsStyles.tags}>
                    <Pill text="IN" tone="in" />
                    <Pill text="IN PROGRESS" tone="in" />
                  </Stack>
                </View>
                <Numeral value={358} unit="units" />
              </View>
            </Card>
          </Spec>
          <Spec caption="list card, item with frame">
            <Card onPress={() => {}}>
              <View style={cardsStyles.row}>
                <PhotoFrame size={48} />
                <View style={{flex: 1}}>
                  <T v="h3">Detergent powder 500 g</T>
                  <T v="mono" color="secondary">
                    8901234500048
                  </T>
                  <Stack direction="row" gap="x2" style={cardsStyles.tags}>
                    <OutlinedTag text="C‑03" />
                    <FillBar level={1} showWord />
                  </Stack>
                </View>
                <Numeral value={96} unit="units" />
              </View>
            </Card>
          </Spec>
          <Spec caption="stat cards (Home only)">
            <StatRow>
              <Stat label="Racks" value="148" unit="racks" />
              <Stat label="On hand" value="1,24,500" unit="units" tone="ok" />
              <Stat label="Moved" value="2,310" unit="units" />
            </StatRow>
          </Spec>
          <Spec caption="row, single line">
            <Card gapless>
              <Row
                title="Detergent powder 500 g"
                trailing={<Numeral value={96} unit="units" />}
                onPress={() => {}}
              />
            </Card>
          </Spec>
          <Spec caption="row, with sub and tags">
            <Card gapless>
              <Row
                title="Detergent powder 500 g"
                sub="8901234500048"
                trailing={<Numeral value={96} unit="units" />}
                onPress={() => {}}
              />
            </Card>
          </Spec>
          <Spec caption="row, picker scale">
            <Card gapless>
              <Row
                title="Detergent powder 500 g"
                sub="Rack B‑14"
                scale="picker"
                onPress={() => {}}
              />
            </Card>
          </Spec>
          <Spec caption="summary card (detail screens)">
            <Card>
              <Stack direction="row" gap="x4">
                <Summary label="Items" value="5" unit="items" />
                <Summary label="Reserved" value="48" unit="units" tone="warn" />
                <Summary label="Incoming" value="240" unit="units" />
              </Stack>
            </Card>
          </Spec>
          <Spec caption="setting rows">
            <Card>
              <SettingRow
                icon="scan-line"
                title="Scan with"
                sub="Auto"
                trailing={
                  <Toggle value={auto} onChange={setAuto} label="Scan with Auto" />
                }
              />
              <Hairline />
              <SettingRow
                icon="info"
                title="Gun capture"
                trailing={
                  <Toggle value={gun} onChange={setGun} label="Gun capture" />
                }
              />
            </Card>
          </Spec>
          <Spec caption="attention rows">
            <Card>
              <AttentionRow
                tone="red"
                title="Problems"
                sub="Oldest 11:42"
                count={2}
              />
              <Hairline />
              <AttentionRow tone="amber" title="Need picker" count={3} />
            </Card>
          </Spec>
        </Group>

        {/* ---- 7 Tags ---- */}
        <Group title="Tags (uppercase, single words)">
          <View style={cardsStyles.tagWrap}>
            {BOARD_TAGS.map(w => (
              <Pill key={w} text={w} tone={toneForTag(w)} />
            ))}
          </View>
          <Stack direction="row" gap="x2">
            <OutlinedTag text="IN‑0042" />
            <OutlinedTag text="ZONE C" />
          </Stack>
          <T v="caption" color="secondary">
            {`18 status words · outlined for non-status values`}
          </T>
        </Group>

        {/* ---- 8 Racks and fill ---- */}
        <Group title="Racks and fill">
          <Spec caption="rack, staff">
            <RackPill code="B‑12" />
          </Spec>
          <Spec caption="rack, picker">
            <RackPill code="B‑14" picker />
          </Spec>
          <Spec caption="rack with gauge and word">
            <Stack gap="x2">
              <RackTag code="B‑12" level={1} word="Low" />
              <RackTag code="B‑14" picker level={3} word="Half" />
            </Stack>
          </Spec>
          <Spec caption="wrong rack (you scanned)">
            <View
              style={[
                racksStyles.wrongPill,
                {borderColor: color.statusText.red},
              ]}>
              <T v="code" scale="picker" color="bad" align="center">
                C‑04
              </T>
            </View>
          </Spec>
          <Spec caption="gauges">
            <View style={racksStyles.gauges}>
              <FillBar level={0} showWord />
              <FillBar level={1} showWord />
              <FillBar level={2} showWord />
              <FillBar level={3} showWord />
              <FillBar level={4} showWord />
            </View>
          </Spec>
          <Spec caption="picker gauge">
            <Stack direction="row" gap="x2">
              <T v="body" scale="picker" color="secondary">
                Low
              </T>
              <FillBar level={1} />
            </Stack>
          </Spec>
        </Group>

        {/* ---- 9 Feedback ---- */}
        <Group title="Feedback">
          <Spec caption="banners">
            <Stack gap="x2">
              <Banner tone="in" text="Goes to Priya" />
              <Banner
                tone="warn"
                text="Offline"
                sub="Synced 10:52"
                action={{label: 'Retry', onPress: () => {}}}
              />
              <Banner tone="bad" text="Wrong item" sub="Toor dal 1 kg" />
              <Banner tone="ok" text="Sheet ready" sub="3 lines, 170 units" />
            </Stack>
          </Spec>
          <Spec caption="toast">
            <Toast text="Already recorded" overlay={false} />
          </Spec>
          <Spec caption="offline">
            <OfflineState synced="Synced 10:52" onRetry={() => {}} />
          </Spec>
          <Spec caption="bottom sheet">
            <SecondaryButton
              label="Open sheet"
              onPress={() => setSheet(true)}
            />
          </Spec>
          <Spec caption="empty">
            <Card>
              <View style={feedbackStyles.empty}>
                <RoundButton icon="inbox" label="Empty" onPress={() => {}} />
                <T v="h3" align="center">
                  No racks yet
                </T>
                <PrimaryButton label="Create rack" onPress={() => {}} />
              </View>
            </Card>
          </Spec>
          <Spec caption="skeleton">
            <Card>
              <View style={feedbackStyles.skeleton}>
                <Skeleton h={40} w={40} />
                <Stack gap="x2" style={{flex: 1}}>
                  <Skeleton h={14} w="60%" />
                  <Skeleton h={14} w="40%" />
                </Stack>
                <Skeleton h={20} w={64} />
              </View>
            </Card>
          </Spec>
          <Spec caption="live">
            <Stack gap="x2">
              <LiveRow tone="ok" text="Live" icon="check" />
              <LiveRow tone="warn" text="Synced 11:04" icon="refresh-cw" />
              <LiveRow tone="bad" text="Offline" icon="alert-triangle" />
            </Stack>
          </Spec>
        </Group>

        {/* ---- 10 Media, scanning, navigation ---- */}
        <Group title="Media, scanning, navigation">
          <Spec caption="photo frames, 48 staff and 64 picker">
            <Stack direction="row" gap="x2">
              <PhotoFrame size={48} />
              <PhotoFrame size={64} />
            </Stack>
          </Spec>
          <Spec caption="photo frame, 96 and editable">
            <Stack direction="row" gap="x2">
              <PhotoFrame size={96} />
              <PhotoFrame size={64} editable onPress={() => {}} />
            </Stack>
          </Spec>
          <Spec caption="finder, live">
            <FinderPlate hint="Point at a barcode" state="live" />
          </Spec>
          <Spec caption="finder, paused">
            <FinderPlate hint="Paused" state="paused" />
          </Spec>
          <Spec caption="finder, read">
            <FinderPlate hint="B‑14" state="read" />
          </Spec>
          <Spec caption="gun, listening">
            <GunPlate title="Gun" listening hint="Press the trigger" />
          </Spec>
          <Spec caption="gun, off">
            <GunPlate title="Gun" listening={false} hint="Pair in Bluetooth" />
          </Spec>
          <Spec caption="voice, recording">
            <VoiceRow recording />
          </Spec>
          <Spec caption="voice, player">
            <VoiceRow />
          </Spec>
          <Spec caption="progress">
            <Progress value={0.34} />
          </Spec>
          <Spec caption="label (PDF)">
            <Card>
              <Stack direction="row" gap="x3">
                <View style={mediaStyles.qr} />
                <View style={{flex: 1}}>
                  <T v="h2">B‑12</T>
                  <T v="body">Zone B</T>
                  <T v="caption" color="secondary">
                    Kompally
                  </T>
                </View>
              </Stack>
            </Card>
          </Spec>
          <Spec caption="tab bar">
            <TabBar items={tabs} active={tab} onSelect={setTab} />
          </Spec>
        </Group>

        {/* ---- Behaviours: the platform layer ---- */}
        <Group title="Press feedback" sub="hold each to see it">
          <Stack direction="row" gap="x3">
            {(['pill', 'card', 'row', 'icon'] as const).map(shape => (
              <Pressable
                key={shape}
                accessibilityRole="button"
                accessibilityLabel={shape}
                android_ripple={rippleFor(shape, mono.border)}
                style={({pressed: p}) => [
                  behaviourStyles.press,
                  shape === 'pill' && behaviourStyles.pill,
                  shape === 'card' && behaviourStyles.card,
                  shape === 'row' && behaviourStyles.row,
                  shape === 'icon' && behaviourStyles.icon,
                  pressedStyle(shape)({pressed: p}),
                ]}>
                <T v="caption" align="center">
                  {shape}
                </T>
              </Pressable>
            ))}
          </Stack>
          <T v="caption" color="secondary">
            {`ripple radius · pill ${pressRadius.pill} / card ${pressRadius.card} / icon ${pressRadius.icon} / row ${pressRadius.row}`}
          </T>
          <T v="caption" color="secondary">
            iOS dims to 0.72; Android gets a bounded ripple masked to the shape.
          </T>
        </Group>

        <Group title="Haptics" sub="iOS Taptic Engine / Android vibrate">
          <Stack direction="row" gap="x2">
            <View style={{flex: 1}}>
              <SecondaryButton label="Tap" onPress={tapLight} />
            </View>
            <View style={{flex: 1}}>
              <PrimaryButton label="Success" onPress={hapticSuccess} />
            </View>
            <View style={{flex: 1}}>
              <PrimaryButton
                label="Error"
                variant="destructive"
                onPress={hapticError}
              />
            </View>
          </Stack>
          <SecondaryButton label="Select" onPress={hapticSelect} />
          <SecondaryButton
            label="Turn haptics off (pref)"
            onPress={() => setHapticsEnabled(!hapticsOn())}
          />
          <T v="caption" color="secondary">
            {`currently ${hapticsOn() ? 'on' : 'off'} · Android patterns come from tokens`}
          </T>
        </Group>

        <Group title="Sheet" sub="drag down to dismiss, Android back closes">
          <Stack direction="row" gap="x2">
            {(['content', 'half', 'full'] as Detent[]).map(d => (
              <View key={d} style={{flex: 1}}>
                <SecondaryButton
                  label={d}
                  onPress={() => {
                    setDetent(d);
                    setSheetOpen(true);
                  }}
                />
              </View>
            ))}
          </Stack>
          <T v="caption" color="secondary">
            {`current detent: ${detent} · handle 36×4 · radius 28 · spring 220 ms`}
          </T>
        </Group>

        <Group title="Confirm" sub="native Alert, promise-returning">
          <Stack direction="row" gap="x2">
            <View style={{flex: 1}}>
              <SecondaryButton
                label="Normal"
                onPress={async () => {
                  const yes = await confirmDialog({
                    title: 'Publish this sheet?',
                    body: 'Everyone on the floor will see it.',
                    ok: 'Publish',
                    cancel: 'Not yet',
                  });
                  setConfirmed(yes ? 'published' : 'cancelled');
                }}
              />
            </View>
            <View style={{flex: 1}}>
              <PrimaryButton
                label="Destructive"
                variant="destructive"
                onPress={async () => {
                  const yes = await confirmDialog({
                    title: 'Cancel IN-0043?',
                    body: 'Three lines will be returned to stock.',
                    ok: 'Cancel sheet',
                    cancel: 'Keep',
                    destructive: true,
                  });
                  setConfirmed(yes ? 'cancelled' : 'kept');
                }}
              />
            </View>
          </Stack>
          <T v="caption" color="secondary">
            {`last result: ${confirmed ?? 'none yet'}`}
          </T>
        </Group>

        <Group title="Keyboard shell" sub="a field at the bottom of a scroll">
          <Field
            label="Note"
            value={draft}
            onChange={setDraft}
            placeholder="Type to raise the keyboard"
          />
          <View style={behaviourStyles.spacer} />
          <View style={behaviourStyles.spacer} />
          <View style={behaviourStyles.spacer} />
          <SecondaryButton label="Bottom" onPress={() => {}} />
        </Group>

        <Group title="Fonts" sub="Onest, with Noto for Telugu and Devanagari">
          {(['en', 'te', 'hi'] as Lang[]).map(l => (
            <Spec key={l} caption={LANG_LABEL[l]}>
              <T v="h3" scale="picker">
                {SAMPLE[l]}
              </T>
              <T v="body">{SAMPLE[l]}</T>
              <T v="caption" color="secondary">
                {`${FONT_BY_LANG_FOR(l)} · 16/20`}
              </T>
            </Spec>
          ))}
          <Stack direction="row" gap="x2">
            {(['en', 'te', 'hi'] as Lang[]).map(l => (
              <View key={l} style={{flex: 1}}>
                <SecondaryButton
                  label={LANG_LABEL[l]}
                  onPress={() => setFontLang(l)}
                />
              </View>
            ))}
          </Stack>
          <T v="caption" color="secondary">
            {`app language is ${langInfo.lang} (${langInfo.family}); the picker above is forced to ${fontLang} for comparison`}
          </T>
        </Group>

        {/* ---- 130 % text (Step 10) ---- */}
        {/*
          The `360 × 800 at 130 % text` board of `08-responsive.html`, rendered
          as components instead of screens. Ten of them, and they are the ten
          the board's frames actually break: the two things that truncate a
          label (the Home tile and a list-card row), the two that carry a
          number that must never be abbreviated (a stat card and a numeral), the
          rack code that has to stay readable on a label, the tag pair that has
          to stay legible, the tab/rail label, the header title, the button
          label and the section kicker.

          `TextScale` is what draws the whole group at 1.3 — it reaches the
          `<T>`s inside every primitive, which a prop on this component could
          not. Padding and slots are untouched, because at 130 % the frames grow
          the type and not the boxes: `7, Home, 130 %` keeps its 88-high tile,
          its 96-high stat card and its 20 gutter, and only the words inside
          them get bigger.
        */}
        <Group
          title="130 %"
          sub="text at the 1.3 ceiling · boxes unchanged, as the frames draw them">
          <TextScale value={1.3}>
            <Stack gap="x3">
              <Spec caption="Home tile — label truncates with a tail ellipsis">
                <View style={[styles.galleryRow, galleryNarrow]}>
                  <View style={styles.galleryCell}>
                    <Tile icon="arrow-down-to-line" title="Stock In" tone="blue" onPress={() => {}} />
                  </View>
                  <View style={styles.galleryCell}>
                    <Tile icon="arrow-up-from-line" title="Stock Out" tone="red" onPress={() => {}} />
                  </View>
                </View>
              </Spec>
              <Spec caption="stat row — three content-width cards, the third wraps">
                <View style={galleryNarrow}>
                  <StatRow>
                    <Stat label="Racks" value="148" unit="racks" />
                    <Stat label="On hand" value="1,24,500" unit="units" tone="ok" />
                    <Stat label="Moved" value="2,310" unit="units" />
                  </StatRow>
                </View>
              </Spec>
              <Spec caption="value + unit — never abbreviated, shrinks to 80 %">
                <Card gapless>
                  <Row
                    title="Glucose biscuits 100 g"
                    sub="8901234500024"
                    trailing={<Numeral value={12450} unit="units" />}
                  />
                </Card>
              </Spec>
              <Spec caption="rack code — 32 pt in a 52 pill, shrinks before it truncates">
                <Stack gap="x2">
                  <RackTag code="B‑14" picker level={3} word="High" />
                  <RackTag code="C‑03" picker />
                </Stack>
              </Spec>
              <Spec caption="tag pair — one per row when two would clip">
                <View style={galleryNarrow}>
                  <PillRow
                    items={[
                      {text: 'IN', tone: 'in'},
                      {text: 'IN PROGRESS', tone: 'in'},
                    ]}
                  />
                </View>
              </Spec>
              <Spec caption="header — title one line, caption under it">
                <View style={galleryNarrow}>
                  <AppHeader title="My work" sub="Lakshmi · Live" />
                </View>
              </Spec>
              <Spec caption="button label — verb + object, second line a number">
                <PrimaryButton label="Go to B‑14" onPress={() => {}} />
              </Spec>
              <Spec caption="section kicker — caps, one line">
                <SectionHeader title="Needs attention" meta="4" />
              </Spec>
              <Spec caption="tab and rail labels — 11 pt, never below">
                <TabBar items={tabs} active={tab} onSelect={setTab} />
              </Spec>
              <Spec caption="picker scale — nothing below 15 outside tag and tab">
                <View style={galleryNarrow}>
                  <Card scale="picker" gapless>
                    <Row
                      scale="picker"
                      title="Basmati rice 5 kg bag"
                      sub="6 boxes × 4"
                      trailing={<Numeral value={24} unit="units" />}
                    />
                  </Card>
                </View>
              </Spec>
            </Stack>
          </TextScale>
        </Group>

        {/* ---- Icons (not a board group, kept last) ---- */}
        <Group title="Icons" sub={`${iconNames.length} names · 20 · stroke 1.75`}>
          <View style={cardsStyles.iconWrap}>
            {iconNames.map(n => (
              <View key={n} style={cardsStyles.icon}>
                <Icon name={n} size={20} />
                <T v="caption" color="secondary" numberOfLines={1}>
                  {n}
                </T>
              </View>
            ))}
          </View>
        </Group>

        <Toolbar>
          <T v="label" color="secondary">
            {`${scheme} · gutter ${layout.gutter} · ${layout.columns} cols`}
          </T>
        </Toolbar>
      </ScrollView>

      <BottomBar>
        <Stack direction="row" gap="x2">
          <View style={{flex: 1}}>
            <SecondaryButton
              label={scheme === 'dark' ? 'Light' : 'Dark'}
              onPress={toggleTheme}
            />
          </View>
          <View style={{flex: 1}}>
            <PrimaryButton label="Back" onPress={() => navigation.goBack()} />
          </View>
        </Stack>
      </BottomBar>

      <BottomSheet
        visible={sheetOpen}
        title="Cancel IN‑0043"
        detents={['content', 'half', 'full']}
        onClose={() => setSheetOpen(false)}>
        <Stack gap="x2">
          <T v="body">Drag me down, or press the Android back button.</T>
          <SecondaryButton label="Keep" onPress={() => setSheetOpen(false)} />
          <PrimaryButton
            label="Cancel sheet"
            variant="destructive"
            onPress={() => setSheetOpen(false)}
          />
        </Stack>
      </BottomSheet>

      {sheet ? (
        <BottomSheet title="Cancel IN‑0043" onClose={() => setSheet(false)}>
          <Stack gap="x2">
            <SecondaryButton label="Keep" onPress={() => setSheet(false)} />
            <PrimaryButton
              label="Cancel sheet"
              variant="destructive"
              onPress={() => setSheet(false)}
            />
            <BottomSheetAction label="Plain action" onPress={() => setSheet(false)} />
            <BottomSheetAction
              label="Destructive action"
              kind="accent"
              onPress={() => setSheet(false)}
            />
          </Stack>
        </BottomSheet>
      ) : null}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Header-inset probe                                                   */
/* ------------------------------------------------------------------ */

/**
 * MEASURE, DO NOT ASSERT — the top inset, read off a real `AppHeader`.
 *
 * The header is the only component allowed to apply `insets.top`, and a rule
 * nobody measures is a rule that quietly comes back. This pins an `AppHeader`
 * to the top of the window and reads back the title's window offset, so a
 * second application of the inset (or a navigator's own header above it) shows
 * up as a number on this screen instead of as a gap on Home.
 */
type InsetProbe = {
  /** Ref for the probe's title, handed to `AppHeader`. */
  titleRef: React.RefObject<View>;
  /** Measured y of the title in the window, or null before the first read. */
  y: number | null;
  /** The top inset the measurement should equal. */
  inset: number;
  /** `y - inset`. Zero means applied exactly once. */
  delta: number | null;
  measure: () => void;
};

const useHeaderInsetProbe = (): InsetProbe => {
  const titleRef = useRef<View>(null);
  const {top} = useEdges();
  const [y, setY] = useState<number | null>(null);

  const measure = useCallback(() => {
    titleRef.current?.measureInWindow((_x, measuredY) => {
      setY(Math.round(measuredY));
    });
  }, []);

  // Re-read whenever the inset changes (rotation, an iPad split view) and once
  // on mount, after the first layout.
  useEffect(() => {
    const id = setTimeout(measure, 60);
    return () => clearTimeout(id);
  }, [measure, top]);

  return {
    titleRef,
    y,
    inset: Math.round(top),
    delta: y === null ? null : y - Math.round(top),
    measure,
  };
};

const insetStyles = {
  /** Two equal halves, the shape Home's quick actions take. */
  cell: {flex: 1, minWidth: 0},
  /**
   * Pinned to the top of the window and invisible. `opacity: 0` rather than
   * `display: 'none'`, because an un-laid-out view cannot be measured.
   */
  probe: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    opacity: 0,
  },
};

/* ------------------------------------------------------------------ */
/* Behaviour-section helpers                                           */
/* ------------------------------------------------------------------ */

const LANG_LABEL: Record<Lang, string> = {en: 'English', te: 'Telugu', hi: 'Hindi'};

const FONT_BY_LANG_FOR = (l: Lang): string => FONT_BY_LANG[l];

/** One sentence, so the three scripts can be compared word for word. */
const SAMPLE: Record<Lang, string> = {
  en: 'Rack B-14 has 358 units on hand',
  te: 'రాక్ B-14లో 358 యూనిట్లు ఉన్నాయి',
  hi: 'रैक B-14 में 358 यूनिट उपलब्ध हैं',
};

/* ------------------------------------------------------------------ */
/* Small board-specific composites                                     */
/* ------------------------------------------------------------------ */

const Summary: React.FC<{
  label: string;
  value: string;
  unit: string;
  tone?: 'warn';
}> = ({label, value, unit, tone}) => (
  <View style={{flex: 1}}>
    <T v="caption" color="secondary">
      {label}
    </T>
    <T v="amount" color={tone === 'warn' ? 'warn' : 'primary'}>
      {value}
    </T>
    <T v="caption" color="secondary">
      {unit}
    </T>
  </View>
);

const Hairline = () => (
  <View style={supportStyles.hairline} />
);

const SettingRow: React.FC<{
  icon: 'scan-line' | 'info';
  title: string;
  sub?: string;
  trailing?: React.ReactNode;
}> = ({icon, title, sub, trailing}) => (
  <View style={supportStyles.settingRow}>
    <View style={supportStyles.settingIcon}>
      <Icon name={icon} size={20} color={mono.ink} />
    </View>
    <View style={{flex: 1}}>
      <T v="h3">{title}</T>
      {sub ? (
        <T v="caption" color="secondary">
          {sub}
        </T>
      ) : null}
    </View>
    {trailing}
  </View>
);

const AttentionRow: React.FC<{
  tone: 'red' | 'amber';
  title: string;
  sub?: string;
  count: number;
}> = ({tone, title, sub, count}) => {
  const {color} = useTheme();
  return (
    <View style={supportStyles.settingRow}>
      <View
        style={[
          supportStyles.attentionIcon,
          {
            backgroundColor:
              tone === 'red' ? color.tint.red : color.tint.amber,
          },
        ]}>
        <Icon
          name={tone === 'red' ? 'alert-triangle' : 'user'}
          size={20}
          color={tone === 'red' ? color.statusText.red : color.statusText.amber}
        />
      </View>
      <View style={{flex: 1}}>
        <T v="h3">{title}</T>
        {sub ? (
          <T v="caption" color="secondary">
            {sub}
          </T>
        ) : null}
      </View>
      <T v="amount">{String(count)}</T>
      <Icon name="chevron-right" size={20} color={mono.muted} />
    </View>
  );
};

const LiveRow: React.FC<{
  tone: 'ok' | 'warn' | 'bad';
  text: string;
  icon: 'check' | 'refresh-cw' | 'alert-triangle';
}> = ({tone, text, icon}) => {
  const {color} = useTheme();
  const tint =
    tone === 'ok'
      ? color.statusText.green
      : tone === 'warn'
        ? color.statusText.amber
        : color.statusText.red;
  return (
    <Stack direction="row" gap="x2">
      <Icon name={icon} size={20} color={tint} />
      <T
        v="caption"
        color={tone === 'ok' ? 'ok' : tone === 'warn' ? 'warn' : 'bad'}>
        {text}
      </T>
    </Stack>
  );
};

const VoiceRow: React.FC<{recording?: boolean}> = ({recording}) => (
  <View style={supportStyles.voice}>
    <RoundButton
      icon={recording ? 'mic' : 'play'}
      label={recording ? 'Stop recording' : 'Play'}
      filled={recording}
      onPress={() => {}}
    />
    <View style={supportStyles.waveform}>
      {[10, 18, 8, 14, 20, 6, 12, 16, 8, 10].map((h, i) => (
        <View
          key={i}
          style={[
            supportStyles.waveBar,
            {height: h, backgroundColor: recording ? statusTokens.red.text : mono.track},
          ]}
        />
      ))}
    </View>
    <T v="caption" color={recording ? 'bad' : 'secondary'}>
      {recording ? '0:07' : '0:12'}
    </T>
  </View>
);

/* ------------------------------------------------------------------ */
/* Styles                                                               */
/* ------------------------------------------------------------------ */

const paletteStyles = {
  row: {flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.x2},
  cell: {width: 92, gap: 2},
} as const;

const typeStyles = {
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: space.x3,
  },
} as const;

const cardsStyles = {
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  tags: {flexDirection: 'row' as const, gap: space.x2},
  tagWrap: {flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.x2},
  iconWrap: {flexDirection: 'row' as const, flexWrap: 'wrap' as const},
  icon: {width: 76, alignItems: 'center' as const, paddingVertical: space.x2, gap: 2},
} as const;

const racksStyles = {
  wrongPill: {
    height: 52,
    paddingHorizontal: space.x4,
    borderRadius: radius.pill,
    borderWidth: 2,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    alignSelf: 'flex-start' as const,
    backgroundColor: mono.white,
  },
  gauges: {gap: space.x2},
} as const;

const feedbackStyles = {
  empty: {alignItems: 'center' as const, gap: space.x4, paddingVertical: space.x6},
  skeleton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
} as const;

const mediaStyles = {
  qr: {
    width: 96,
    height: 96,
    borderRadius: 12,
    backgroundColor: mono.ink,
  },
} as const;

const behaviourStyles = {
  press: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: space.x2,
  },
  pill: {borderRadius: 999, borderWidth: 1, borderColor: mono.ink},
  card: {borderRadius: radius.card, borderWidth: 1, borderColor: mono.border},
  row: {borderBottomWidth: 1, borderBottomColor: mono.border, paddingHorizontal: 0},
  icon: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: mono.border,
    minHeight: 40,
    maxWidth: 56,
  },
  spacer: {height: space.x6},
} as const;

const supportStyles = {
  hairline: {height: 1, backgroundColor: mono.border, marginVertical: space.x2},
  settingRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    paddingVertical: space.x2,
  },
  settingIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: mono.sunken,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  attentionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  finderBrackets: {
    width: 160,
    height: 64,
    borderWidth: 2,
    borderColor: onInk.secondary,
    borderRadius: 8,
  },
  finderPill: {
    position: 'absolute' as const,
    bottom: space.x4,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: onInk.secondary,
    paddingHorizontal: space.x3,
    paddingVertical: space.x2,
  },
  voice: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    borderWidth: 1,
    borderColor: mono.border,
    borderRadius: radius.pill,
    paddingHorizontal: space.x3,
    paddingVertical: space.x2,
  },
  waveform: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 2,
    flex: 1,
  },
  waveBar: {width: 2, borderRadius: 1},
  inkSwatch: {
    alignSelf: 'flex-start' as const,
    backgroundColor: mono.ink,
    borderRadius: radius.pill,
    padding: space.x2,
  },
} as const;
