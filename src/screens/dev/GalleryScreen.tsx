import React, {useState} from 'react';
import {ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../../navigation/types';
import {useTheme} from '../../theme';
import {
  pickerScale,
  staffType,
  typeScale,
  type TypeRole,
} from '../../theme/tokens';
import {Icon, iconNames} from '../../ui/Icon';
import {
  AppHeader,
  Banner,
  BottomBar,
  BottomSheet,
  BottomSheetAction,
  Card,
  ChipRow,
  EmptyState,
  Field,
  FillBar,
  Numeral,
  Pill,
  PrimaryButton,
  Progress,
  RackPill,
  RoundButton,
  Row,
  SearchField,
  SecondaryButton,
  SectionHeader,
  Segmented,
  Skeleton,
  Stack,
  Stat,
  Stepper,
  TabBar,
  TextButton,
  Toolbar,
} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {T} from '../../ui/T';

type Props = NativeStackScreenProps<RootStackParamList, 'Gallery'>;

const ROLES: TypeRole[] = [
  'hero',
  'display',
  'h1',
  'h2',
  'h3',
  'body',
  'bodyStrong',
  'label',
  'caption',
  'numeral',
  'numeralLg',
  'mono',
  'tag',
  'badge',
  'tab',
  'btn',
  'chip',
  'amount',
  'stat',
];

/** Picker roles, shown side by side with their staff counterparts. */
const PICKER_ROLES: TypeRole[] = [
  'h1',
  'h2',
  'h3',
  'body',
  'bodyStrong',
  'label',
  'caption',
  'numeral',
  'mono',
  'btn',
  'hero',
];

const TABS = [
  {key: 'home', label: 'Home', icon: 'inbox' as const},
  {key: 'sheets', label: 'Sheets', icon: 'clipboard-list' as const},
  {key: 'inbox', label: 'Inbox', icon: 'archive' as const},
  {key: 'stock', label: 'Stock', icon: 'boxes' as const},
  {key: 'more', label: 'More', icon: 'settings' as const},
];

/** Every gallery section is a Card holding a SectionHeader + Stack. */
const Section: React.FC<{title: string; meta?: string; children: React.ReactNode}> = ({
  title,
  meta,
  children,
}) => (
  <Card>
    <SectionHeader title={title} meta={meta} />
    <Stack gap="x3">{children}</Stack>
  </Card>
);

/**
 * Dev-only gallery (reachable from Settings when __DEV__).
 * Renders every primitive in every state, every T role with its
 * size, both palettes via the theme toggle, and a useLayout() readout.
 * Body content sits inside the layout gutter; only AppHeader, Toolbar
 * and BottomBar are full-bleed.
 */
export const GalleryScreen = ({navigation}: Props) => {
  const {color, scheme, toggleTheme} = useTheme();
  const layout = useLayout();
  const [q, setQ] = useState('');
  const [chip, setChip] = useState('a');
  const [seg, setSeg] = useState('one');
  const [step, setStep] = useState(3);
  const [field, setField] = useState('');
  const [sheet, setSheet] = useState(false);
  const [tab, setTab] = useState('home');

  return (
    <View style={{flex: 1}}>
      <AppHeader
        title="Gallery"
        sub={__DEV__ ? 'dev only' : undefined}
        onBack={() => navigation.goBack()}
        action={{label: scheme === 'dark' ? 'Light' : 'Dark', onPress: toggleTheme}}
        bell={{count: 3, onPress: () => {}}}
        syncState={{kind: 'live', clock: '16:10'}}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{paddingHorizontal: layout.gutter, paddingBottom: 32}}>
        <SectionHeader title="Body" meta={`gutter ${layout.gutter}`} />

        <Section title="Gutter check" meta="accent = gutter edge">
          <T v="body" color="secondary">
            The accent box edges sit exactly on the gutter. Anything sticking
            out past it touches the screen edge and is a bug — except
            header, toolbar and bottom bar.
          </T>
          <View style={{borderWidth: 1, borderColor: color.accent, padding: 12}}>
            <T v="body">Box edges = gutter ({layout.gutter})</T>
          </View>
          <View
            style={{
              marginHorizontal: -layout.gutter,
              height: 1,
              backgroundColor: color.accent,
            }}
          />
          <T v="caption" color="secondary">
            Full-bleed accent hairline (bleed reference).
          </T>
          <T v="mono">
            {`compact ${String(layout.isCompact)} regular ${String(layout.isRegular)} wide ${String(layout.isWide)} tablet ${String(layout.isTablet)} landscape ${String(layout.isLandscape)} cols ${layout.columns}`}
          </T>
        </Section>

        <Section title="Type roles — staff scale" meta="size / lineHeight / weight">
          {ROLES.map(r => (
            <View key={r}>
              <T v={r}>{r}</T>
              <T v="caption" color="secondary">
                {`${typeScale[r].size}/${typeScale[r].lineHeight} ${typeScale[r].weight}`}
              </T>
            </View>
          ))}
        </Section>

        <Section title="Type roles — picker scale" meta="nothing below 15 except tag/tab">
          {PICKER_ROLES.map(r => (
            <View key={r}>
              <T v={r} scale="picker">
                {r}
              </T>
              <T v="caption" color="secondary">
                {`staff ${typeScale[r].size}/${typeScale[r].lineHeight} → picker ${pickerScale[r].size}/${pickerScale[r].lineHeight}`}
              </T>
            </View>
          ))}
        </Section>

        <Section title="Design roles (raw)" meta="as named in the token file">
          {(Object.keys(staffType) as Array<keyof typeof staffType>).map(k => {
            const v = staffType[k];
            return (
              <View key={k}>
                <T v="body">{k}</T>
                <T v="caption" color="secondary">
                  {`${v.size}/${v.lineHeight} ${v.weight}${
                    'uppercase' in v && v.uppercase ? ' CAPS' : ''
                  }`}
                </T>
              </View>
            );
          })}
        </Section>

        <Section title="Search + chips" meta="search 48 / radius 16, chip 40">
          <SearchField value={q} onChange={setQ} placeholder="Search the gallery" />
          <ChipRow
            items={[
              {label: 'Alpha', value: 'a', count: 12},
              {label: 'Beta', value: 'b'},
              {label: 'Gamma', value: 'c', count: 3},
            ]}
            selected={chip}
            onSelect={setChip}
          />
        </Section>

        <View style={{marginHorizontal: -layout.gutter}}>
          <Toolbar>
            <T v="label" color="secondary">
              Toolbar (full-bleed)
            </T>
          </Toolbar>
        </View>

        <Section title="Cards + rows" meta="radius 20, 1px border, no shadow">
          <Card gapless emphasis="in" onPress={() => {}}>
            <T v="h3">Card with chevron</T>
            <T v="caption" color="secondary">
              In emphasis, 4px left stripe
            </T>
          </Card>
          <Card gapless emphasis="out">
            <T v="h3">Out emphasis</T>
          </Card>
          <Card gapless emphasis="warn">
            <T v="h3">Warn emphasis</T>
          </Card>
          <Row title="Row title" sub="Caption sub" trailing={<Numeral value={12345} unit="units" />} onPress={() => {}} />
          <Row title="Plain row" trailing={<Pill text="In" tone="in" />} />
        </Section>

        <Section title="Numerals + stats">
          <Row title="md" trailing={<Numeral value={987654} unit="pcs" size="md" />} />
          <Row title="lg" trailing={<Numeral value={987654} unit="pcs" size="lg" />} />
          <Stack direction="row" gap="x3">
            <Stat label="Stock" value="1,240" unit="units" />
            <Stat label="Racks" value="36" />
          </Stack>
        </Section>

        <Section title="Tags + fill" meta="tag 24 on tint, 5 segments 16x8">
          <Stack direction="row" gap="x2">
            <Pill text="In" tone="in" />
            <Pill text="Assigned" tone="in" />
            <Pill text="At desk" tone="warn" />
            <Pill text="Done" tone="ok" />
            <Pill text="Problem" tone="bad" />
            <Pill text="Draft" tone="neutral" />
          </Stack>
          <FillBar level={0} showWord />
          <FillBar level={1} showWord />
          <FillBar level={2} showWord />
          <FillBar level={3} showWord />
          <FillBar level={4} showWord />
        </Section>

        <Section title="Rack code + progress" meta="rack pill 28/52, progress 4">
          <Stack direction="row" gap="x3">
            <RackPill code="B-14" />
            <RackPill code="B-14" picker />
          </Stack>
          <Progress value={0.34} />
          <Progress value={1} />
        </Section>

        <Section title="Round buttons" meta="40 disc, 20 icon, 48 hit">
          <Stack direction="row" gap="x3">
            <RoundButton icon="search" onPress={() => {}} label="Search" />
            <RoundButton icon="bell" onPress={() => {}} label="Bell" />
            <RoundButton icon="x" onPress={() => {}} label="Close" />
            <RoundButton icon="plus" onPress={() => {}} label="Add" filled />
            <RoundButton icon="scan-line" onPress={() => {}} label="Scan" disabled />
          </Stack>
        </Section>

        <Section title="Buttons" meta="pill shape · primary 56 / secondary 48">
          <PrimaryButton label="Go to B-14" onPress={() => {}} />
          <PrimaryButton label="With icon" onPress={() => {}} icon="plus" />
          <SecondaryButton label="Report a problem" onPress={() => {}} icon="alert-triangle" />
          <TextButton label="Text button" onPress={() => {}} />
          <PrimaryButton label="Home tile 88" onPress={() => {}} tall />
        </Section>

        <Section title="Disabled vs busy" meta="sunken + secondary vs tone + spinner">
          <Stack direction="row" gap="x3">
            <View style={{flex: 1}}>
              <Stack gap="x3">
                <T v="label" color="secondary">
                  Disabled
                </T>
                <PrimaryButton label="Primary" onPress={() => {}} disabled />
                <SecondaryButton label="Secondary" onPress={() => {}} disabled />
                <TextButton label="Text" onPress={() => {}} disabled />
                <Field label="Field" value="no edit" onChange={() => {}} disabled />
              </Stack>
            </View>
            <View style={{flex: 1}}>
              <Stack gap="x3">
                <T v="label" color="secondary">
                  Busy
                </T>
                <PrimaryButton label="Primary" onPress={() => {}} busy />
                <SecondaryButton label="Secondary" onPress={() => {}} busy />
                <TextButton label="Text" onPress={() => {}} disabled />
                <Field label="Field" value={field} onChange={setField} placeholder="Type here" />
              </Stack>
            </View>
          </Stack>
        </Section>

        <Section title="Fields + steppers + segmented" meta="input 48, segmented 48">
          <Field label="Name" value={field} onChange={setField} placeholder="Type here" helper="Helper text" />
          <Field label="Error state" value={field} onChange={setField} error="Something is wrong" />
          <Stepper value={step} onChange={setStep} min={0} max={9} />
          <Stepper value={step} onChange={setStep} min={0} max={9} big />
          <Segmented
            options={[
              {label: 'One', value: 'one'},
              {label: 'Two', value: 'two'},
            ]}
            value={seg}
            onChange={setSeg}
          />
        </Section>

        <Section title="Banner + empty + skeleton">
          <Banner tone="warn" text="Warn banner" onDismiss={() => {}} />
          <Banner tone="ok" text="Ok banner, no dismiss" />
          <EmptyState
            icon="inbox"
            title="Nothing here"
            body="Empty state body copy."
            action={{label: 'Do it', onPress: () => {}}}
          />
          <Skeleton h={64} />
          <Skeleton h={24} w={120} />
        </Section>

        <Section title="Tab bar" meta="56 high, green active + 4px dot">
          <TabBar items={TABS} active={tab} onSelect={setTab} />
        </Section>

        <Section title="Icons" meta={`${iconNames.length} names · 20 in the design`}>
          <View style={{flexDirection: 'row', flexWrap: 'wrap'}}>
            {iconNames.map(n => (
              <View key={n} style={{width: 72, alignItems: 'center', paddingVertical: 8}}>
                <Icon name={n} size={20} />
                <T v="caption" color="secondary" numberOfLines={1}>
                  {n}
                </T>
              </View>
            ))}
          </View>
        </Section>

        <Section title="Sheet">
          <SecondaryButton label="Open sheet" onPress={() => setSheet(true)} />
        </Section>
      </ScrollView>
      <BottomBar>
        <PrimaryButton label="Flow CTA lives here" onPress={() => {}} />
      </BottomBar>
      {sheet ? (
        <BottomSheet title="Sheet title" onClose={() => setSheet(false)}>
          <T v="body" color="secondary">
            Sheet body copy.
          </T>
          <BottomSheetAction label="Plain action" onPress={() => setSheet(false)} />
          <BottomSheetAction label="Accent action" kind="accent" onPress={() => setSheet(false)} />
        </BottomSheet>
      ) : null}
    </View>
  );
};
