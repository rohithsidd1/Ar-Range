import React from 'react';
import {View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import type {IssueKind, SheetLine} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {useStrings} from '../../i18n/useStrings';
import {Card, RackTag} from '../../ui/primitives';
import {T} from '../../ui/T';
import {SkuThumb} from '../../ui/scan/CatalogPicker';
import {SkuPhoto} from '../../ui/SkuPhoto';

export type PickerLineProps = NativeStackScreenProps<
  RootStackParamList,
  'PickerLine'
>;

export type PickerProblemProps = NativeStackScreenProps<
  RootStackParamList,
  'PickerProblem'
>;

/** Wrong-rack state: the scanned rack code, or '' when it is unknown. */
export type RackBannerState = {scanned: string} | null;

export type ProblemState = {
  kind: IssueKind | null;
  counted: number | null;
} | null;

export const FILL_LABELS = ['Empty', 'Low', 'Half', 'High', 'Full'];
export const FILL_PCT = [0, 25, 50, 75, 100];

export const stripToken = (code: string) => code.replace(/^ARR-RACK:/, '');

export const fillTemplate = (tpl: string, vars: Record<string, string>) =>
  Object.entries(vars).reduce((s, [k, v]) => s.replace(`{${k}}`, v), tpl);

/**
 * Line item card — photo, name, pack line, and (step 1 only) the verb line
 * (`Put 24 units` / `Take 24 units`). Steps 2–3 show the plain card.
 */
export const LineItemCard: React.FC<{
  line: SheetLine;
  packLine: string | null;
  verbLine?: string | null;
  photoSku: {id: string; barcode: string; code: string; name: string; pack: number; imagePath: string | null} | undefined;
}> = ({line, packLine, verbLine, photoSku}) => {
  const styles = useThemedStyles(makeItemStyles);
  return (
    <Card scale="picker" gapless>
      <View style={styles.row}>
        {photoSku ? (
          <SkuPhoto sku={photoSku as never} size={64} />
        ) : (
          <SkuThumb uri={null} name={line.skuName} size={64} />
        )}
        <View style={styles.mid}>
          <T v="h3" scale="picker" numberOfLines={2}>
            {line.skuName}
          </T>
          {packLine ? (
            <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
              {packLine}
            </T>
          ) : null}
          {verbLine ? (
            <VerbLine text={verbLine} qty={line.qtyUnits} />
          ) : null}
        </View>
      </View>
    </Card>
  );
};

/** `Put 24 units`: verb caption + hero numeral + units caption, one row. */
export const VerbLine: React.FC<{text: string; qty: number}> = ({text, qty}) => {
  const tr = useStrings();
  return (
    <View style={itemStyles.verbRow}>
      <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
        {text}
      </T>
      <T v="hero" scale="picker" numeric numberOfLines={1}>
        {String(qty)}
      </T>
      <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
        {tr('units')}
      </T>
    </View>
  );
};

const itemStyles = {
  verbRow: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    gap: space.x2,
    flexWrap: 'wrap' as const,
  },
};

const makeItemStyles = (_color: Colors) => ({
  row: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  mid: {flex: 1, minWidth: 0, gap: 2},
});

/**
 * Rack + sheet-says columns for the Count card.
 */
export const RackSheetCard: React.FC<{rackCode: string; qtyUnits: number}> = ({
  rackCode,
  qtyUnits,
}) => {
  const tr = useStrings();
  return (
    <Card scale="picker" gapless>
      <View style={rackStyles.cols}>
        <View style={rackStyles.col}>
          <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
            {tr('rackWord')}
          </T>
          <RackTag code={rackCode} picker />
        </View>
        <View style={rackStyles.col}>
          <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
            {tr('sheetSays')}
          </T>
          <View style={rackStyles.sheetRow}>
            <T v="hero" scale="picker" numeric numberOfLines={1}>
              {String(qtyUnits)}
            </T>
            <T v="caption" scale="picker" color="secondary" numberOfLines={1}>
              {tr('units')}
            </T>
          </View>
        </View>
      </View>
    </Card>
  );
};

const rackStyles = {
  cols: {flexDirection: 'row' as const, gap: space.x4},
  col: {flex: 1, minWidth: 0, gap: space.x2},
  sheetRow: {flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: space.x2},
};

/**
 * Generic error banner (server errors with no dedicated frame). The
 * wrong-rack state has its own card in RackStep and never uses this.
 */
export const ErrorBanner = ({msg}: {msg: string}) => {
  const {color} = useTheme();
  return (
    <View style={[bannerStyles.banner, {backgroundColor: color.statusText.red}]}>
      <T v="bodyStrong" scale="picker" color="inverse" numberOfLines={3}>
        {msg}
      </T>
    </View>
  );
};

const bannerStyles = {
  banner: {
    paddingHorizontal: space.x5,
    paddingVertical: space.x4,
  },
};
