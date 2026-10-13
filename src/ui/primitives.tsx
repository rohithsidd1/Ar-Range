import React, {useRef, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
  type NativeSyntheticEvent,
  type StyleProp,
  type TextInputProps,
  type TextLayoutEventData,
  type ViewStyle,
} from 'react-native';
import {useGo, useTabRoot} from '../navigation/go';
import {useInkHeaderStatusBar} from '../navigation/statusBar';

import {useWork} from '../store/AppStore';
import {useLiveReload, type RefreshMode} from '../store/useCloudRefresh';
import {
  bottomClearance,
  KeyboardShell,
  pressedStyle,
  refreshControlProps,
  returnKeyFor,
  rippleFor,
  scrollUnderClearance,
  scrollDefaults,
  tapLight,
  useEdges,
  useScreenBars,
  BottomSheet as PlatformSheet,
  type Detent,
  type ReturnKeyKind,
} from '../platform';
import {
  inputTextStyle,
  labelSmStyle,
  semantic,
  typedNumberStyle,
  useTheme,
  useThemedStyles,
  type Colors,
} from '../theme';
import {
  border,
  buttonMetrics,
  fillSegments,
  layout,
  maxFontScale,
  mono,
  onInk as onInkToken,
  tagTone,
  pillCentring,
  radius,
  slots,
  space,
  type PillTone,
  type Scale,
  type StatusName,
  type TextTone,
} from '../theme/tokens';
import {Icon, type IconName} from './Icon';
import {
  buttonStyles,
  primaryButtonStyle,
  secondaryButtonStyle,
} from './buttonStyle';
import {
  TAB_BAR_ICON,
  tabBarHeight,
  tabStyles as tabBarStyles,
} from '../platform/tabMetrics';
import {contentColumnStyle, statsWrap, useLayout} from './responsive';
import {T} from './T';
import {useStrings} from '../i18n/useStrings';

/* ------------------------------------------------------------------ */
/* Design constants that are not on the 4 dp grid.                      */
/* ------------------------------------------------------------------ */

/** Icon-to-text gap inside a row. */
const layoutIconToText = 12;

/** Ring for a round button sitting on an ink surface. Measured 45 % white. */
const onInkRing = 'rgba(255,255,255,0.45)';

/**
 * Theme-aware on-ink ring/meta: the inverted header is ink in light mode
 * (near-black) and paper-light in dark mode (ink token flips), so a fixed
 * white ring/text vanishes in dark mode. Deriving from `color.onInk`
 * (white in light, near-black in dark) keeps contrast in both schemes.
 */
const onInkRingFor = (color: Colors): string =>
  typeof color.onInk === 'string' && /^#[0-9a-fA-F]{6}$/.test(color.onInk)
    ? `${color.onInk}73`
    : onInkRing;
const onInkTrackFor = (color: Colors): string =>
  typeof color.onInk === 'string' && /^#[0-9a-fA-F]{6}$/.test(color.onInk)
    ? `${color.onInk}40`
    : 'rgba(255,255,255,0.25)';
const onInkSecondaryFor = (color: Colors): string =>
  typeof color.onInk === 'string' && /^#[0-9a-fA-F]{6}$/.test(color.onInk)
    ? `${color.onInk}B3`
    : color.n600;

/* ------------------------------------------------------------------ */
/* Press feedback — delegated to the platform layer.                   */
/*                                                                     */
/* `pressShapes` below maps each primitive to the shape the Android     */
/* ripple is masked to. Nothing here branches on the OS.               */
/* ------------------------------------------------------------------ */

const ripple = (c: Colors) => rippleFor('pill', c.divider);

/** Ripple masked to a card outline. */
const cardRipple = (c: Colors) => rippleFor('card', c.divider);

/** Ripple masked to a square row. */
const rowRipple = (c: Colors) => rippleFor('row', c.divider);

/** Ripple masked to a round icon disc. */
const iconRipple = (c: Colors) => rippleFor('icon', c.divider);

/* ------------------------------------------------------------------ */
/* AppHeader                                                           */
/* ------------------------------------------------------------------ */

export type SyncState =
  | {kind: 'live'; clock: string; onRetry?: undefined; retrying?: boolean; label?: string}
  | {kind: 'syncing'; label?: string}
  | {kind: 'offline'; onRetry: () => void; label?: string};

/**
 * APP HEADER — the three headers the design defines, behind one component.
 *
 * `root`     title 24 left, caption 13 under it, up to two 40 px round
 *            buttons right (render: design/renders/step3/8-list.png)
 * `child`    centred 13 pt caps title, 40 px back chevron left, optional
 *            left/right caption row under it (step3/31-matches.png)
 * `inverted` ink block, white title, tag row, meta row, key-number pill,
 *            24 px bottom radius (step3/23-in-progress.png)
 *
 * child and inverted delegate to `ChildHeader` / `InvertedHeader` so the
 * geometry lives in exactly one place.
 */
export const AppHeader: React.FC<{
  title: string;
  sub?: string;
  onBack?: () => void;
  action?: {label: string; icon?: IconName; onPress: () => void; disabled?: boolean};
  bell?: {count: number; onPress: () => void};
  syncState?: SyncState;
  /** Which header to draw. Defaults to `root`, so existing callers are fine. */
  variant?: 'root' | 'child' | 'inverted';
  /** Extra round icon buttons, right side, root only. The design shows two. */
  actions?: Array<{
    icon: IconName;
    label: string;
    onPress: () => void;
    filled?: boolean;
  }>;
  /** child: the context row under the title. */
  metaLeft?: string;
  metaRight?: string;
  /** inverted: status tags, meta line and trailing key number. */
  tags?: string[];
  /** inverted: per-tag rendering — `'outline'` or a status tone. */
  tagTones?: Array<PillTone | 'outline'>;
  trailing?: string;
  /** inverted: glyph before the meta line. */
  metaIcon?: IconName;
  /** inverted: node hung off the right of the tag row (the fill gauge). */
  gauge?: React.ReactNode;
  /** child: the left glyph — `x` to dismiss, `chevron-left` to go back. */
  closeIcon?: IconName;
  /** child: the right glyph and its accessibility name. */
  moreIcon?: IconName;
  moreLabel?: string;
  /**
   * The header title, for the Gallery's inset probe. `AppHeader` owns the top
   * safe-area inset; this only lets a dev screen measure where the title
   * actually landed in the window.
   */
  titleRef?: React.Ref<View>;
}> = ({
  title,
  sub,
  onBack,
  action,
  bell,
  syncState,
  variant = 'root',
  actions,
  metaLeft,
  metaRight,
  tags,
  tagTones,
  trailing,
  metaIcon,
  gauge,
  closeIcon,
  moreIcon,
  moreLabel,
  titleRef,
}) => {
  // THE TOP INSET IS APPLIED HERE, ONCE, FOR ALL THREE VARIANTS.
  //
  // It used to be applied by `RootHeader` alone, so the child and inverted
  // headers had none and every screen that draws one reached for
  // `useSafeAreaInsets().top` itself — StockIn and StockOut each padded their
  // root, which meant the inset was the screen's business in three files at
  // once and a double inset was always one edit away. Nothing below this line
  // may add it again; `headerInset.test.ts` fails if it does.
  const topInset = useEdges().top;
  if (variant === 'child') {
    return (
      <ChildHeaderWithCaption
        label={title}
        captionLeft={metaLeft}
        captionRight={metaRight}
        onClose={onBack ?? noop}
        closeIcon={closeIcon}
        onMore={actions?.[0] ? () => actions[0].onPress() : undefined}
        moreIcon={moreIcon ?? actions?.[0]?.icon}
        moreLabel={moreLabel ?? actions?.[0]?.label}
        topInset={topInset}
      />
    );
  }
  if (variant === 'inverted') {
    return (
      <InvertedHeader
        title={title}
        tags={tags}
        tagTones={tagTones}
        meta={sub}
        metaIcon={metaIcon}
        gauge={gauge}
        trailing={trailing}
        onBack={onBack}
        actions={actions}
        topInset={topInset}
      />
    );
  }
  return (
    <RootHeader
      title={title}
      sub={sub}
      onBack={onBack}
      action={action}
      bell={bell}
      syncState={syncState}
      actions={actions}
      topInset={topInset}
      titleRef={titleRef}
    />
  );
};

/** Decorative callbacks (a header glyph with nothing to do) still need a target. */
const noop = () => {};

const ChildHeaderWithCaption: React.FC<{
  label: string;
  captionLeft?: string;
  captionRight?: string;
  onClose: () => void;
  closeIcon?: IconName;
  onMore?: () => void;
  moreIcon?: IconName;
  moreLabel?: string;
  topInset: number;
}> = ({label, captionLeft, captionRight, onClose, closeIcon, onMore, moreIcon, moreLabel, topInset}) => {
  const styles = useThemedStyles(makeStyles);
  // Title and caption share one column with a 4 px gap (`childHeaderWrap`);
  // the caption row carries the header's 12 px bottom padding and no top
  // margin, so the title-to-caption distance is exactly the column gap.
  //
  // `compact` stands that 12 down ONLY when the caption row is actually drawn.
  // Passed unconditionally it left a caption-less child header with no bottom
  // padding at all, so the caps title and the two round buttons sat on the
  // hairline — Stock In and Stock Out draw no caption row, and neither did
  // Find Scan.
  const captioned = !!(captionLeft || captionRight);
  // The caption sits outside the bordered box, so it needs the content column
  // itself — `ChildHeader` gets it through the inset on its own box. See the
  // centring note there.
  const {contentMax} = useLayout();
  return (
    <View style={styles.childHeaderWrap}>
      <ChildHeader
        label={label}
        onClose={onClose}
        onMore={onMore}
        closeIcon={closeIcon}
        moreIcon={moreIcon}
        moreLabel={moreLabel}
        topInset={topInset}
        compact={captioned}
      />
      {captioned ? (
        <View style={[styles.childCaptionRow, contentColumnStyle(contentMax)]}>
          {captionLeft ? (
            <T v="amount" numberOfLines={1}>
              {captionLeft}
            </T>
          ) : (
            <View style={styles.childCaptionSpacer} />
          )}
          {captionRight ? (
            <T v="amount" color="secondary" align="right" numberOfLines={1}>
              {captionRight}
            </T>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

const RootHeader: React.FC<{
  title: string;
  sub?: string;
  onBack?: () => void;
  action?: {label: string; icon?: IconName; onPress: () => void; disabled?: boolean};
  bell?: {count: number; onPress: () => void};
  syncState?: SyncState;
  actions?: Array<{icon: IconName; label: string; onPress: () => void; filled?: boolean}>;
  topInset: number;
  titleRef?: React.Ref<View>;
}> = ({title, sub, onBack, action, bell, syncState, actions, topInset, titleRef}) => {
  const tr = useStrings();
  const {gutter, contentMax, isWideLandscape, isTiny, width} = useLayout();
  const {color} = useTheme();
  const s = semantic(color);
  const styles = useThemedStyles(makeStyles);
  /**
   * The 800 × 360 frames collapse the root header to ONE row: title, then the
   * caption, then the live word, then the buttons — 8 px of padding above and
   * below, 64 tall in total, no second line. `7 — Home, landscape` and
   * `8 — Racks, landscape` both measure it that way, and at 360 of height a
   * second line would cost a third of the screen.
   */
  const oneRow = isWideLandscape;
  /**
   * 320 has no frame, so this is the standing budget rule: a 24 pt title plus
   * two 48 px hits need 288 of the 280 the row has, so the title would wrap.
   * The rail and the bell survive; the secondary action goes.
   */
  const shown = isTiny && actions && actions.length > 1 ? actions.slice(-1) : actions;
  /**
   * The header's own outer inset is the tablet column's centring margin: 80 at
   * 800, which with the row's 20 gutter puts the title at 100 — exactly the
   * `padding: 20px 100px 12px` every 800 × 1280 frame declares.
   */
  const inset = contentMax ? Math.max(0, (width - contentMax) / 2) : 0;
  /**
   * THE HEADER IS A COLUMN, NOT A ROW OF ROWS.
   *
   * Round 13: the title sat in a 40-high row beside the round buttons, with
   * the caption in a second row *below* that row. So the caption cleared the
   * bottom of a box sized by the buttons, not the bottom of the text — and the
   * slack between a 24 pt title's baseline box and that row's edge was 6–10 px
   * before the 4 px gap even started. That is the whole of the ~14–24 px the
   * device measured, and no amount of tightening the line boxes could remove it,
   * because the row's height was the wrong edge to measure from.
   *
   * So the title and the caption share ONE column with a 4 px gap, and the
   * actions are a sibling of that column, aligned to its top. The column's own
   * height — `title + 4 + caption` — is what the buttons must fit inside, and
   * 40 fits inside 28 + 4 + 17.
   *
   * `oneRow` (the 800 × 360 frames) still collapses to a single row: there the
   * caption sits BESIDE the title, measured from `8 — Racks, landscape`.
   */
  const captionRow =
    !oneRow && (sub || syncState) ? (
      <View style={styles.headerCaption}>
        {sub ? (
          <T
            v="caption"
            color="secondary"
            numberOfLines={1}
            style={headerTextStyle(HEADER_CAPTION_SIZE.staff)}>
            {sub}
          </T>
        ) : null}
        {syncState ? (
          <Pressable
            onPress={syncState.kind === 'offline' ? syncState.onRetry : undefined}
            disabled={syncState.kind !== 'offline'}
            hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
            accessibilityRole={syncState.kind === 'offline' ? 'button' : undefined}
             accessibilityLabel={syncState.kind === 'offline' ? tr('retrySync') : undefined}
            style={styles.syncHit}>
            {/* The green dot is the live word's other half: `8 — List` and
                `22 — All` both draw `Live` with an 8 px green disc 6 to its
                left, and the disc is what says "this is current". */}
            {syncState.kind === 'live' ? (
              <View style={[styles.syncDot, {backgroundColor: color.statusText.green}]} />
            ) : null}
            <T
              v="caption"
              color={syncState.kind === 'offline' ? 'accent' : 'secondary'}
              numberOfLines={1}
              style={headerTextStyle(HEADER_CAPTION_SIZE.staff)}>
              {syncState.label ??
                (syncState.kind === 'live'
                   ? `${tr('live')} · ${syncState.clock}`
                  : syncState.kind === 'syncing'
                     ? `${tr('syncing')}…`
                     : `${tr('offline')} · ${tr('tapToRetry')}`)}
            </T>
          </Pressable>
        ) : null}
      </View>
    ) : null;

  /** Title above, caption 4 px under it, in one column. */
  const titleColumn = (
    <View
      style={[
        styles.headerText,
        oneRow ? null : styles.headerColumn,
        contentColumnStyle(contentMax),
      ]}>
      {/* `collapsable={false}` keeps the wrapper measurable, which is what the
          Gallery's inset probe reads; it lays out identically. */}
      <View ref={titleRef} collapsable={false}>
        <T v="h1" numberOfLines={1} style={headerTextStyle(HEADER_TITLE_SIZE.staff)}>
          {title}
        </T>
      </View>
      {captionRow}
    </View>
  );

  /** The back chevron, then the column, then the buttons — one row. */
  const actionsRow = (
    <>
       {onBack ? <RoundButton icon="chevron-left" onPress={onBack} label={tr('back')} /> : null}
      {action ? (
        <Pressable
          onPress={action.onPress}
          disabled={action.disabled}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          android_ripple={ripple(color)}
          style={state => [
            styles.headerAction,
            action.disabled && styles.disabled,
            pressedStyle('pill')(state),
          ]}>
          {action.icon ? (
            <Icon name={action.icon} size={20} color={s.text.inverse} />
          ) : null}
          <T v="btn" color="inverse" numberOfLines={1}>
            {action.label}
          </T>
        </Pressable>
      ) : null}
      {shown?.map(a => (
        <RoundButton
          key={a.label}
          icon={a.icon}
          onPress={a.onPress}
          label={a.label}
          filled={a.filled}
        />
      ))}
      {bell ? (
        <View>
          <RoundButton
            icon="bell"
            onPress={bell.onPress}
             label={tr('unreadFmt', {n: bell.count})}
          />
          {bell.count > 0 ? (
            <View style={styles.bellBadge} pointerEvents="none">
              <T v="badge" color="primary" align="center" numberOfLines={1}>
                {bell.count > 99 ? '99+' : String(bell.count)}
              </T>
            </View>
          ) : null}
        </View>
      ) : null}
    </>
  );

  return (
    <View
      style={[
        styles.header,
        oneRow ? styles.headerOneRow : {paddingTop: topInset},
        {paddingHorizontal: inset},
      ]}>
      {oneRow ? (
        // The 800 × 360 frames keep their measured single row: title, caption,
        // live word, buttons, 8 px above and below, 64 tall in total.
        <View
          style={[
            styles.headerRow,
            styles.headerRowOneRow,
            contentColumnStyle(contentMax),
            {paddingHorizontal: gutter},
          ]}>
          {onBack ? (
             <RoundButton icon="chevron-left" onPress={onBack} label={tr('back')} />
          ) : null}
          <View ref={titleRef} collapsable={false} style={styles.headerText}>
            <T v="h1" numberOfLines={1} style={headerTextStyle(HEADER_TITLE_SIZE.staff)}>
              {title}
            </T>
          </View>
          {sub ? (
            <T
              v="caption"
              color="secondary"
              numberOfLines={1}
              style={[styles.headerInline, headerTextStyle(HEADER_CAPTION_SIZE.staff)]}>
              {sub}
            </T>
          ) : null}
          {syncState ? (
            <Pressable
              onPress={syncState.kind === 'offline' ? syncState.onRetry : undefined}
              disabled={syncState.kind !== 'offline'}
              accessibilityRole={syncState.kind === 'offline' ? 'button' : undefined}
               accessibilityLabel={syncState.kind === 'offline' ? tr('retrySync') : undefined}
              style={styles.syncHit}>
              {syncState.kind === 'live' ? (
                <View style={[styles.syncDot, {backgroundColor: color.statusText.green}]} />
              ) : null}
              <T
                v="caption"
                color={syncState.kind === 'offline' ? 'accent' : 'secondary'}
                numberOfLines={1}
                style={headerTextStyle(HEADER_CAPTION_SIZE.staff)}>
                {syncState.label ??
                  (syncState.kind === 'live'
                     ? `${tr('live')} · ${syncState.clock}`
                    : syncState.kind === 'syncing'
                       ? `${tr('syncing')}…`
                       : `${tr('offline')} · ${tr('tapToRetry')}`)}
              </T>
            </Pressable>
          ) : null}
          {action ? (
            <Pressable
              onPress={action.onPress}
              disabled={action.disabled}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={action.label}
              android_ripple={ripple(color)}
              style={state => [
                styles.headerAction,
                action.disabled && styles.disabled,
                pressedStyle('pill')(state),
              ]}>
              {action.icon ? (
                <Icon name={action.icon} size={20} color={s.text.inverse} />
              ) : null}
              <T v="btn" color="inverse" numberOfLines={1}>
                {action.label}
              </T>
            </Pressable>
          ) : null}
          {shown?.map(a => (
            <RoundButton
              key={a.label}
              icon={a.icon}
              onPress={a.onPress}
              label={a.label}
              filled={a.filled}
            />
          ))}
          {bell ? (
            <View>
              <RoundButton
                icon="bell"
                onPress={bell.onPress}
                 label={tr('unreadFmt', {n: bell.count})}
              />
              {bell.count > 0 ? (
                <View style={styles.bellBadge} pointerEvents="none">
                  <T v="badge" color="primary" align="center" numberOfLines={1}>
                    {bell.count > 99 ? '99+' : String(bell.count)}
                  </T>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : (
        // Everything else: row(alignItems: flex-start)[ column(gap: 4), actions ].
        // `alignItems: flex-start` is what makes the buttons align to the TOP of
        // the column rather than being centred against its full height, which is
        // what put the slack under the title before.
        <View
          style={[
            styles.headerRow,
            styles.headerRowTop,
            contentColumnStyle(contentMax),
            {paddingHorizontal: gutter},
          ]}>
          {titleColumn}
          {actionsRow}
        </View>
      )}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Screen (kept API; header rebuilt on AppHeader)                      */
/* ------------------------------------------------------------------ */

/**
 * BODY TOP — the 16 px between the header hairline and the first thing the
 * shell renders, in every mode.
 *
 * Round 13: this gap used to be a `paddingTop` on the scroll body's
 * `contentContainerStyle`, and every branch of the shell that was *not* the
 * plain scroll body lost it — a `toolbar`, a custom `body`, a list header. That
 * is why the child-header screens still showed their first component touching
 * the hairline (Stock In's DRAFT tag was the clearest). A branch that forgets a
 * padding is invisible; a wrapper around the first child cannot be forgotten,
 * because there is only one of them.
 *
 * `flush` stands it down where the toolbar is the first element under the
 * header — the toolbar carries its own 16, and both applying would make 28.
 *
 * `fill` is the regression Round 13 shipped with, and the reason this has to be
 * a box at all rather than a padding. On the **non-scroll** body branch the
 * shell's box is `flex: 1` and so is the screen's own child — a `SectionList`, a
 * `ScrollView`, a camera plate. As an auto-height box this wrapper sat between
 * the two, so that `flex: 1` had no definite parent height to resolve against
 * and the child laid out at **zero**: mounted, virtualised, fed its data, and
 * invisible. Racks, Catalog, History, Users and the three Inbox tabs all
 * rendered as blank pages under a correct header.
 *
 * So on that branch it is `flex: 1` and passes the height through. The scroll
 * branch leaves it content-sized: there the content container grows with the
 * content, and a flexed wrapper would fight `bodyGrow` rather than help it.
 */
const BodyTop: React.FC<{flush?: boolean; fill?: boolean; children: React.ReactNode}> = ({
  flush,
  fill,
  children,
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[fill && styles.bodyTopFill, flush ? styles.bodyTopFlush : styles.bodyTop]}>
      {children}
    </View>
  );
};

export type LiveState = {
  onReload: () => void;
  busy: boolean;
  failed: boolean;
  clock: string;
  syncBit: string;
};

export const Screen: React.FC<{
  children: React.ReactNode;
  title?: string;
  sub?: string;
  onBack?: () => void;
  dark?: boolean;
  scroll?: boolean;
  live?: boolean;
  mark?: boolean;
  mode?: RefreshMode;
  footer?: React.ReactNode;
  bell?: {count: number; onPress: () => void} | false;
  list?: boolean;
  liveState?: LiveState;
  compact?: boolean;
  headerAction?: {label: string; onPress: () => void; disabled?: boolean};
  /**
   * Round actions for the header's trailing discs, when a screen uses the
   * shell's own `AppHeader`.
   *
   * `AppHeader` has always taken an `actions` array, but `Screen` could only
   * pass a bell and ONE `headerAction`, so a screen that wanted a bell plus a
   * second disc had to hand-roll its whole header — which is how the picker's
   * `My work` ended up with a bell and NO WAY TO SETTINGS, while its settings
   * screen sat registered and unreachable on the same stack. Staff reach Settings
   * through the More tab; a picker has no tabs.
   */
  headerActions?: Array<{
    icon: IconName;
    label: string;
    onPress: () => void;
    filled?: boolean;
  }>;
  toolbar?: React.ReactNode;
  toolbar2?: React.ReactNode;
  /**
   * A complete header of the screen's own, for the cases `title` cannot
   * express: the inverted ink block, the child kicker with its context row, or
   * a header carrying a search field.
   *
   * Round 12: this exists so that **no screen renders its own shell**. Every
   * screen used to hand-roll `<View><AppHeader/><ScrollView/></View>`, which
   * meant `Screen`'s 16 px body padding never reached the device — the header
   * hairline and the first tile touched, on all nineteen of them. A screen that
   * needs a different header now passes it here and still gets the shell, the
   * gutters and the spacing from one place.
   */
  header?: React.ReactNode;
  /**
   * Bottom padding inside the body, under the last child — the scroll-under
   * clearance. Defaults to the shell's own clearance: 16 on a tab root (the tab
   * bar is outside the content area, so the body only needs to clear its last
   * row), `bottomInset + 16` on a root-stack screen (nothing else is drawn
   * there, so the home indicator has to be cleared by the content itself).
   */
  bodyBottom?: number;
  /**
   * Render only the body.
   *
   * Round 13: `StockScreen` hosts four sub-screens (Racks, Catalog, Find,
   * History) inside its own shell. Those children are screens in their own
   * right — pushed on the stack they draw a header and clear their own bottom —
   * but embedded they must contribute **only** their body. Without this they
   * nested a second `Screen`: two backgrounds, two `bottomClearance` spacers
   * (so 34 px of dead surface above the tab bar) and two `useScreenBars` calls
   * for one window.
   *
   * So `embedded` drops the root view, the background, the header, the
   * clearance and the system-bar hook, and leaves the body exactly as the
   * standalone screen drew it.
   */
  embedded?: boolean;
  /**
   * Wrap the body in `KeyboardShell` — for the screens that owns an input
   * (Settings' godown name, Create user, Create item, User detail).
   *
   * Round 12: these screens used to wrap their *own* `KeyboardShell` around a
   * hand-rolled header and scroll, which is the same bypass in a different
   * shape. Keyboard avoidance is the shell's business, so it is a prop.
   */
  keyboard?: boolean;
  /**
   * Content padding for a `list` body, i.e. a screen whose body is a
   * `FlatList`/`SectionList`.
   *
   * A virtualised list cannot take the shell's padding on a wrapper: that
   * pads the **viewport**, so the first row would sit 16 down while the list
   * itself still starts at the hairline — and the padding would not scroll
   * away. The padding belongs on the list's `contentContainerStyle`, so the
   * shell hands it down: in `list` mode the single list child is cloned with
   * this merged into its own `contentContainerStyle`.
   *
   * `top` is the 16 the shell owns everywhere, so a screen only supplies
   * `horizontal` and `bottom` when it needs something else — and the values
   * are the same tokens the non-list branch uses.
   */
  contentPadding?: {
    top?: number;
    horizontal?: number;
    bottom?: number;
  };
}> = ({
  children,
  title,
  sub,
  onBack,
  dark,
  scroll = true,
  live,
  mode = 'sheets',
  footer,
  bell,
  list,
  liveState,
  headerAction,
  headerActions,
  toolbar,
  toolbar2,
  header,
  bodyBottom,
  keyboard,
  contentPadding,
  embedded,
}) => {
  const edges = useEdges();
  const tabRoot = useTabRoot();
  const {gutter, contentMax} = useLayout();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  /**
   * The ink block is a DARK surface, so it needs light system-bar glyphs — and
   * that is read off the header itself rather than left to each screen to
   * remember. All four detail headers (`UserDetailScreen`, `SkuDetailScreen`,
   * `RackDetailScreen`, `MovementDetailScreen`) pass `variant="inverted"` and
   * none of them passed `dark`, so the status bar drew dark glyphs on ink: the
   * clock and the battery were invisible, on iOS and Android alike.
   *
   * Read from the element rather than declared per screen, because a fifth
   * detail screen would then have to know about the system bar to be legible —
   * and `systemBars.tsx` says this registry is "waiting for the first dark
   * one". This is that one, and there are four of them. `dark` still wins, so a
   * screen with a dark body and a light header can say so.
   */
  const inkHeader =
    React.isValidElement(header) &&
    (header.props as {variant?: string} | undefined)?.variant === 'inverted';
  // The system-bar style is declared here, by the screen, and applied in one
  // place at the root — see `platform/systemBars.tsx`. `dark` is the one prop
  // that says which surface the top of this window is.
  // An embedded screen declares nothing: its host already declared the surface
  // for this window, and two declarations would have the last one win.
  useScreenBars((dark ?? inkHeader) ? 'dark' : 'light', !embedded);
  /**
   * The same declaration, for iOS — which the registry above does NOT reach.
   * `useScreenBars` is the Android window flag and `edges.ts` says outright that
   * iOS ignores it; iOS reads `statusBarStyle` off the screen's OPTIONS, so an
   * ink block that did not push one kept dark glyphs and an invisible clock.
   */
  useInkHeaderStatusBar(inkHeader && !embedded);
  const liveOn = !!live;
  const internal = useLiveReload(liveOn && !list, mode);
  const {onReload, busy, failed, syncBit} = liveState ?? internal;
  const app = useWork();
  // `go` rather than `navigation.navigate`: this shell is a tab root, so a bare
  // 'Notifications' would bubble to the tab navigator, which has no such route,
  // and be dropped. `go` resolves the owning tab.
  const go = useGo();
  const autoBell =
    liveOn && bell === undefined
      ? {
          count: app.unreadCount,
          onPress: () => go('Notifications'),
        }
      : bell === false
        ? undefined
        : bell;
  const [pulling, setPulling] = useState(false);
  const bg = dark ? color.scanBg : color.ground;
  /**
   * The header caption is `sub` and NOTHING else.
   *
   * It used to be `[sub, syncBit].join(' · ')`, which printed the clock twice on
   * every screen that lets the shell build its header with `live`: `syncBit` in
   * the caption, and then the SAME string again from `syncState` beside the green
   * dot. The picker's read `Picker One · LIVE 00:54 ● Live · LIVE 00:54`.
   *
   * The clock belongs to `syncState` — it is the sync state, and it renders next
   * to the dot that says what that state is. `sub` is the screen's own subtitle
   * (the picker's name, the godown), and the two are different facts. A screen
   * that wants a clock in its caption and no dot builds its own `AppHeader` and
   * passes it as `header`, which is what `StockScreen` already does.
   */
  const navSub = sub;
  const onPull = async () => {
    setPulling(true);
    try {
      await onReload();
    } finally {
      setPulling(false);
    }
  };
  const syncState: SyncState | undefined = liveOn
    ? busy
      ? {kind: 'syncing'}
      : failed
        ? {kind: 'offline', onRetry: onReload}
        : {kind: 'live', clock: syncBit || ''}
    : undefined;
  /**
   * THE 16 PX BETWEEN THE HEADER HAIRLINE AND THE FIRST THING.
   *
   * Round 13: this used to live on the scroll body's `contentContainerStyle`,
   * which is why child-header screens still showed a first element touching
   * the hairline — a screen with a `toolbar`, a custom `body` or a list header
   * takes a different branch, and each of those branches was a place the 16
   * could go missing. Stock In's DRAFT tag was the clearest case.
   *
   * So the gap is not a padding on any one branch: it is a **wrapper around
   * whatever the shell renders first**, in every mode. `BodyTop` below is that
   * wrapper, and there is exactly one of them.
   */
  const hasToolbar = !!(toolbar || toolbar2);
  /**
   * The scroll-under clearance, as content padding rather than a drawn spacer
   * (see `scrollUnderClearance`). A screen's own `bodyBottom` still wins.
   */
  const clearance = bodyBottom ?? scrollUnderClearance(edges.bottomInset, tabRoot);

  /**
   * In `list` mode the body is the screen's own `FlatList`/`SectionList`. It
   * keeps the shell's **bottom** clearance (that padding has to live on the
   * content container to scroll with it) but takes its top from `BodyTop`
   * above, not from here.
   */
  const listPad = contentPadding ?? {};
  const refreshControl = liveOn ? (
    <RefreshControl
      {...refreshControlProps(color)}
      refreshing={pulling}
      onRefresh={onPull}
    />
  ) : undefined;
  const bodyContent =
    list && (contentPadding || liveOn)
      ? React.Children.map(children, child => {
          if (!React.isValidElement(child)) return child;
          const props = child.props as {
            contentContainerStyle?: StyleProp<ViewStyle>;
          };
          return React.cloneElement(
            child as React.ReactElement<{
              contentContainerStyle?: StyleProp<ViewStyle>;
            }>,
            {
              // The list owns the scroll, so the shell's padding goes onto its
              // content container (a wrapper would pad the viewport, which
              // neither scrolls away nor lets the list fill) and the shell's
              // `RefreshControl` onto the list itself — wrapping a virtualised
              // list in a `ScrollView` is what React Native refuses outright.
              contentContainerStyle: contentPadding
                ? [
                    props.contentContainerStyle,
                    {
                      // An EMBEDDED list brings no gutter of its own: its host's
                      // body box is already padded by it, and both applying put
                      // every row 40 in on the stock sub-tabs while the sub-tab
                      // chips above them sat at 20 — the same two-column split
                      // the sheets board had. `0`, not a subtraction: the host
                      // owns the one gutter and this child is inside it.
                      paddingHorizontal: embedded ? 0 : (listPad.horizontal ?? gutter),
                      paddingBottom: listPad.bottom ?? clearance,
                    },
                  ]
                : props.contentContainerStyle,
              ...(refreshControl ? {refreshControl} : null),
            },
          );
        })
      : children;

  /**
   * THE BODY — one of two things, both owned here.
   *
   * `keyboard` wraps it in `KeyboardShell` for the screens that own an input;
   * the shell adds nothing else, so the body lays out identically either way.
   */
  const bodyNode = scroll && !list ? (
    <ScrollView
      style={styles.body}
      contentContainerStyle={[
        styles.bodyGrow,
        contentColumnStyle(contentMax),
        // See the note on the list clone above: embedded contributes no
        // horizontal padding, because its host's body box is the gutter.
        {paddingHorizontal: embedded ? 0 : gutter, paddingBottom: clearance},
      ]}
      {...scrollDefaults}
      refreshControl={refreshControl}>
      <BodyTop flush={hasToolbar || embedded}>{bodyContent}</BodyTop>
    </ScrollView>
  ) : (
    /*
     * NO `paddingBottom` HERE, and that is the whole point of this branch.
     *
     * This box wraps the body, so bottom padding on it does not clear the last
     * row — it SHORTENS THE VIEWPORT the body scrolls in, and the difference
     * becomes a band of dead surface between the bottom of the scroll and the
     * tab bar that no amount of scrolling reaches. It is the same defect Round
     * 13 fixed on the scroll branch (the clearance was a sibling View below the
     * scroll, in the surface colour, covering the last rows) reached from the
     * other side: same white gap, same symptom, one branch over.
     *
     * So the clearance belongs to whatever scrolls, or to the bottom-most
     * element, and every body on this branch already owns it: the stock editors
     * and the sheets board put it on their own scroll's content container, the
     * four stock sub-screens hand it to their `list` content, and a filling
     * body (Find Scan's camera plate) clears itself through its `BottomBar`.
     *
     * `bodyBottom` is therefore a SCROLL-branch override from here on: it still
     * sets the clearance on the scroll's content container, and on this branch
     * there is nothing left for it to override, because the wrapper no longer
     * pads the bottom. Nothing on this branch passes a non-zero one.
     */
    <View
      style={[
        styles.body,
        contentColumnStyle(contentMax),
        list && contentPadding
          ? null
          : embedded
            ? null
            : {paddingHorizontal: gutter},
      ]}>
      {/* `fill`: the body's child is `flex: 1` and needs this box to pass the
          height down. Without it every list on this branch renders at zero.

          `flush` when embedded, for the same reason the toolbar flushes: there
          is no header hairline of the child's own above it, and the host's
          toolbar already carries its 12 below the sub-tab chips. The child's own
          16 stacked on that and drew a white band across the top of the list —
          the gap looked like it was cutting the view in half. */}
      <BodyTop flush={hasToolbar || embedded} fill>
        {bodyContent}
      </BodyTop>
    </View>
  );

  /**
   * The body on its own — what `embedded` renders, with no shell around it.
   * The four sub-screens `StockScreen` hosts contribute exactly this, so an
   * embedded screen can never add a second background, a second bottom
   * clearance or a second system-bar declaration.
   */
  if (embedded) {
    return bodyNode;
  }

  return (
    <View style={[styles.screen, {backgroundColor: bg, paddingTop: 0}]}>
      {header ??
        (title ? (
          <AppHeader
            title={title}
            sub={navSub || undefined}
            onBack={onBack}
            action={headerAction}
            bell={autoBell && autoBell.count > 0 ? autoBell : undefined}
            actions={headerActions}
            syncState={syncState}
          />
        ) : null)}
      {/*
        The toolbar carries its own 16 above (off the hairline) and 12 below, so
        it is the one element that IS the first thing under the header — and
        `BodyTop` is told to stand aside so the two cannot stack into 28.
      */}
      {toolbar ? <Toolbar sticky={!!list}>{toolbar}</Toolbar> : null}
      {toolbar2 ? <Toolbar>{toolbar2}</Toolbar> : null}
      {keyboard ? <KeyboardShell>{bodyNode}</KeyboardShell> : bodyNode}
      {footer}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Toolbar                                                             */
/* ------------------------------------------------------------------ */

export const Toolbar: React.FC<{children: React.ReactNode; sticky?: boolean}> = ({
  children,
  sticky,
}) => {
  const {gutter, contentMax} = useLayout();
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      style={[
        styles.toolbar,
        contentColumnStyle(contentMax),
        {paddingHorizontal: gutter},
        sticky && styles.toolbarSticky,
      ]}>
      {children}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Stack — the only approved way to space siblings (gap, never margins) */
/* ------------------------------------------------------------------ */

export const Stack: React.FC<{
  gap?: 'x2' | 'x3' | 'x4';
  direction?: 'row' | 'column';
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({gap = 'x3', direction = 'column', children, style}) => (
  <View
    style={[
      {
        flexDirection: direction,
        gap: gap === 'x2' ? space.x2 : gap === 'x4' ? space.x4 : space.x3,
      },
      style,
    ]}>
    {children}
  </View>
);

/* ------------------------------------------------------------------ */
/* SearchField                                                         */
/* ------------------------------------------------------------------ */

export const SearchField: React.FC<{
  value: string;
  onChange: (t: string) => void;
  placeholder: string;
  /**
   * The board mirrors a scan glyph at 14 from the right edge. It replaces the
   * clear affordance while the field is empty, matching the design.
   */
  onScan?: () => void;
  /**
   * The input itself, so a caller can put the caret in it. `Field` has the same
   * prop for the same reason: an action elsewhere on the screen ("Add another
   * item") has to be able to hand the user to the field rather than leave them
   * to find it.
   */
  inputRef?: React.Ref<TextInput>;
  /** Focus in or out — what a caller uses to swap a body or open a sheet. */
  onFocusChange?: (focused: boolean) => void;
  /**
   * Take the caret on mount. For a field that exists to be typed into the
   * moment it appears — the catalog sheet's search, where the keyboard coming
   * up IS the point of opening it.
   */
  autoFocus?: boolean;
}> = ({value, onChange, placeholder, onScan, inputRef, onFocusChange, autoFocus}) => {
  const tr = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  // 48 high, 16 radius, icon 20 at 13 left. The scan/clear button is a 48
  // square sitting flush at the right edge — the board's 47 px text reserve —
  // replacing the clear affordance while the field is empty.
  return (
    <View style={styles.search}>
      <Icon name="search" size={20} color={color.n600} />
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChange}
        autoFocus={autoFocus}
        onFocus={() => onFocusChange?.(true)}
        onBlur={() => onFocusChange?.(false)}
        placeholder={placeholder}
        placeholderTextColor={color.n600}
        autoCapitalize="none"
        autoCorrect={false}
        // A search box has nothing after it, so the return key applies the
        // query and puts the keyboard away — see `platform/keyboard.tsx`.
        {...returnKeyFor('search')}
        style={[inputTextStyle(color), styles.searchInput]}
      />
      {value ? (
        <Pressable
          onPress={() => onChange('')}
          hitSlop={12}
          accessibilityRole="button"
           accessibilityLabel={tr('clearSearch')}
          android_ripple={ripple(color)}
          style={state => [styles.searchBtn, pressedStyle('pill')(state)]}>
          <Icon name="x" size={20} color={color.n600} />
        </Pressable>
      ) : onScan ? (
        <Pressable
          onPress={onScan}
          hitSlop={12}
          accessibilityRole="button"
           accessibilityLabel={tr('scanWord')}
          android_ripple={ripple(color)}
          style={state => [styles.searchBtn, pressedStyle('pill')(state)]}>
          <Icon name="scan-line" size={20} color={color.ink} />
        </Pressable>
      ) : null}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* ChipRow                                                             */
/* ------------------------------------------------------------------ */

export const ChipRow: React.FC<{
  items: Array<{label: string; value: string; count?: number}>;
  selected: string;
  onSelect: (value: string) => void;
  /**
   * The frame's own chip group: every pill takes an equal share of the row
   * (`flex: 1 1 0`) and the row does not scroll. `8 — List` splits four
   * sub-tabs evenly and `12 — All labels` splits All/A/B/C evenly; the
   * scrolling strip is the long filter list on `22 — All`.
   */
  equal?: boolean;
}> = ({items, selected, onSelect, equal}) => {
  const {color} = useTheme();
  const s = semantic(color);
  const styles = useThemedStyles(makeStyles);
  const pill = (it: {label: string; value: string; count?: number}) => {
    const on = it.value === selected;
    return (
      <Pressable
        key={it.value}
        // Selecting a chip is a discrete change, so it ticks — the same
        // haptic as a tab switch, and only when the value really changes, so
        // tapping the chip that is already on does not buzz.
        onPress={() => {
          if (!on) tapLight();
          onSelect(it.value);
        }}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityState={{selected: on}}
        android_ripple={ripple(color)}
        style={state => [
          styles.chipPill,
          // Scrolling pills keep their full width and never truncate:
          // flexShrink 0 so a long label scrolls instead of going to ….
          !equal && styles.chipPillScroll,
          equal && styles.chipPillEqual,
          {borderColor: on ? color.ink : color.divider},
          on && {backgroundColor: s.text.primary},
          pressedStyle('pill')(state),
        ]}>
        <T v="chip" color={on ? 'inverse' : 'primary'} numberOfLines={1}>
          {it.label}
        </T>
        {it.count !== undefined ? (
          <T
            v="caption"
            color={on ? 'inverse' : 'secondary'}
            numberOfLines={1}>
            {it.count}
          </T>
        ) : null}
      </Pressable>
    );
  };
  if (equal) {
    return <View style={styles.chipGroup}>{items.map(pill)}</View>;
  }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.chipRow, {paddingRight: space.x5}]}>
      {items.map(pill)}
    </ScrollView>
  );
};

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

const emphasisColor = (c: Colors, e: 'in' | 'out' | 'warn' | 'none') =>
  e === 'in'
    ? c.statusText.blue
    : e === 'out'
      ? c.statusText.red
      : e === 'warn'
        ? c.statusText.amber
        : null;

/** Map a v2 PillTone onto the design's status names. */
const pillStatus = (tone: PillTone): StatusName =>
  tone === 'in'
    ? 'blue'
    : tone === 'out'
      ? 'red'
      : tone === 'ok'
        ? 'green'
        : tone === 'warn'
          ? 'amber'
          : tone === 'bad'
            ? 'red'
            : 'grey';

/**
 * Does this subtree contain a `Row`? Called at render time, so `Row` — a
 * `const` declared below this one — is initialised by the time it runs.
 */
const childHasRow = (node: React.ReactNode, depth = 0): boolean =>
  depth <= 2 &&
  React.Children.toArray(node).some(
    child =>
      React.isValidElement(child) &&
      (child.type === Row ||
        childHasRow((child.props as {children?: React.ReactNode}).children, depth + 1)),
  );

export const Card: React.FC<{
  onPress?: () => void;
  emphasis?: 'in' | 'out' | 'warn' | 'none';
  /** Edge-to-edge list escape hatch: marginHorizontal: -gutter. Default false. */
  bleed?: boolean;
  /** Disable the default marginBottom: x3 inside tight lists. */
  gapless?: boolean;
  /**
   * Row-list mode: 8 px sides, no vertical pad — each Row carries its own 8
   * px side, so row content sits 16 from the card edge in total and the
   * hairlines between rows inset to the Row's content start. Defaults to
   * what the children are: a card of `Row`s is a list card, one of hand-built
   * rows is not.
   */
  hostsRows?: boolean;
  /** Picker cards pad 20 instead of 16. */
  scale?: Scale;
  /**
   * Override the body's BOTTOM padding, for a card whose last row wants less
   * air under it than the other three sides get.
   *
   * A list card whose last row is a row of tags reads as bottom-heavy on all
   * four sides at 16: `22 — All` draws the tag pills ending ~12 above the card's
   * border. The horizontal and top padding are untouched, so the card's column
   * and its first line do not move.
   */
  padBottom?: number;
  /**
   * The gap between this card's own children, when it has more than one.
   *
   * `cardBody` is a plain box with a padding and NO gap, so every component a
   * card stacks — title over caption, number over counts, caption over capsule
   * over divider — sat on the line boxes' own leading and nothing else. On a
   * large scale (the picker roles, where every type role is bigger) that reads as
   * no spacing at all: the picker's sheet card ran its number, two status pills,
   * two count lines, a progress bar and an action with nothing between any of
   * them.
   *
   * Opt-in and per card, deliberately, not a default on `cardBody`: most cards in
   * this app have exactly one child and manage their own internal spacing, and a
   * default gap would land on top of that spacing everywhere. A card that stacks
   * things says so.
   */
  gap?: number;
  /** Ink card for dark-on-light blocks. Borderless, radius kept. */
  inverted?: boolean;
  children: React.ReactNode;
}> = ({
  onPress,
  emphasis = 'none',
  bleed,
  gapless,
  hostsRows,
  scale,
  inverted,
  padBottom,
  gap,
  children,
}) => {
  const {color} = useTheme();
  const {gutter} = useLayout();
  const styles = useThemedStyles(makeStyles);
  const stripe = emphasisColor(color, emphasis);
  /**
   * `hostsRows` defaults to what the children are, not to `gapless`: a card
   * holding hand-built rows keeps the full 16 pad, while a card holding `Row`s
   * drops to 8 sides / 0 vertical so each Row's own 8 takes the content to 16.
   * Several callers interleave a hairline between Rows, so the scan descends
   * through wrapper Views rather than looking only at direct children.
   */
  const isRows = hostsRows ?? childHasRow(children);
  const frame = [
    styles.card,
    inverted && styles.cardInverted,
    !gapless && styles.cardGap,
    bleed && {marginHorizontal: -gutter},
  ];
  const inner = (
    <View style={styles.cardInner}>
      {stripe ? <View style={[styles.cardStripe, {backgroundColor: stripe}]} /> : null}
      <View
        style={[
          styles.cardBody,
          scale === 'picker' && {padding: layout.cardPaddingPicker},
          isRows && styles.cardBodyRows,
          padBottom == null ? null : {paddingBottom: padBottom},
          gap == null ? null : {gap},
        ]}>
        {children}
      </View>
    </View>
  );
  if (!onPress) {
    return <View style={frame}>{inner}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      android_ripple={cardRipple(color)}
      style={state => [frame, pressedStyle('card')(state)]}>
      {inner}
    </Pressable>
  );
};

/* ------------------------------------------------------------------ */
/* Row                                                                 */
/* ------------------------------------------------------------------ */

export const Row: React.FC<{
  leading?: React.ReactNode;
  title: string;
  sub?: string;
  trailing?: React.ReactNode;
  onPress?: () => void;
  /** Edge-to-edge escape hatch: marginHorizontal: -gutter. Default false. */
  bleed?: boolean;
  /** Picker rows stand 72 tall; staff rows 60. */
  scale?: Scale;
}> = ({leading, title, sub, trailing, onPress, bleed, scale = 'staff'}) => {
  const {color} = useTheme();
  const {gutter} = useLayout();
  const styles = useThemedStyles(makeStyles);
  const frame = [
    styles.row,
    scale === 'picker' && {minHeight: slots.rowMinPicker},
    bleed && {marginHorizontal: -gutter},
  ];
  const inner = (
    <>
      {leading}
      <View style={styles.rowText}>
        <T v="h3" numberOfLines={1}>
          {title}
        </T>
        {sub ? (
          <T v="caption" color="secondary" numberOfLines={2}>
            {sub}
          </T>
        ) : null}
      </View>
      {/* `trailing` gets a slot of its own, and that is not tidiness.

          `Pill` and `RackTag` both set `alignSelf: 'flex-start'`, which exists so
          a pill in a COLUMN keeps its content width instead of stretching. But a
          `Row` is a flexDirection: 'row', so on a direct child that same
          `alignSelf` lands on the VERTICAL axis — and every pill used as a row's
          trailing was pinned to the TOP of the row while the title and the icon
          beside it were centred. The Settings camera row's ON tag is where it
          showed; nineteen `trailing=` call sites share the trap.

          In this slot the pill's `alignSelf` applies to the wrapper's horizontal
          axis instead, where it is what we want, and the wrapper is centred
          vertically by the row's own `alignItems: 'center'`. */}
      {trailing ? <View style={styles.rowTrail}>{trailing}</View> : null}
    </>
  );
  if (!onPress) {
    return <View style={frame}>{inner}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      android_ripple={rowRipple(color)}
      style={state => [frame, pressedStyle('row')(state)]}>
      {inner}
    </Pressable>
  );
};

/* ------------------------------------------------------------------ */
/* Numeral                                                             */
/* ------------------------------------------------------------------ */

export const Numeral: React.FC<{
  value: number;
  unit: string;
  size?: 'md' | 'lg';
}> = ({value, unit, size = 'md'}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.numeralWrap}>
      <T
        v={size === 'lg' ? 'numeralLg' : 'numeral'}
        align="right"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}>
        {value.toLocaleString('en-IN')}
      </T>
      <T v="caption" color="secondary" align="right" numberOfLines={1}>
        {unit}
      </T>
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Stat                                                                */
/* ------------------------------------------------------------------ */

/**
 * Stat card — the Home "Today" card. A bordered 20-radius card, padding 16,
 * with three fixed rows: label 18, value 26 (22/26 type), unit 18. The rows
 * are fixed so that cards in a row share the same lines; values are never
 * abbreviated — a long value shrinks to 80 % before it truncates.
 */
export const Stat: React.FC<{
  label: string;
  value: string;
  unit?: string;
  /** Green value, for the On-hand card. */
  tone?: 'ok';
  onPress?: () => void;
}> = ({label, value, unit, tone, onPress}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const wrap = statsWrap(useLayout());
  const card = [styles.stat, wrap && styles.statCardWrap];
  const inner = (
    <>
      <View style={styles.statLabel}>
        <T v="caption" color="secondary" numberOfLines={1}>
          {label}
        </T>
      </View>
      <View style={styles.statValue}>
        <T
          v="display"
          color={tone === 'ok' ? 'ok' : 'primary'}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}>
          {value}
        </T>
      </View>
      <View style={styles.statUnit}>
        {unit ? (
          <T
            v="caption"
            color={tone === 'ok' ? 'ok' : 'secondary'}
            numberOfLines={1}>
            {unit}
          </T>
        ) : null}
      </View>
    </>
  );
  if (!onPress) {
    return <View style={card}>{inner}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      android_ripple={cardRipple(color)}
      style={state => [card, pressedStyle('card')(state)]}>
      {inner}
    </Pressable>
  );
};

/**
 * Stat row — equal stat cards in a row, 10 apart. Each child takes an equal
 * share, so the shared 18/26/18 slot rows line up across columns.
 *
 * At the 130 % text scale the equal share stops working: `7, Home, 130 %`
 * draws the three cards at their own content widths (117 / 193) with the third
 * wrapping onto a row of its own at the full 320. So above
 * `LARGE_TEXT_SCALE` the row becomes a wrapping row of content-width cards,
 * which is also what stops a value being abbreviated to make it fit.
 */
export const StatRow: React.FC<{children: React.ReactNode}> = ({children}) => {
  const styles = useThemedStyles(makeStyles);
  if (statsWrap(useLayout())) {
    return <View style={[styles.statRow, styles.statRowWrap]}>{children}</View>;
  }
  return <View style={styles.statRow}>{children}</View>;
};

/* ------------------------------------------------------------------ */
/* Pill                                                                */
/* ------------------------------------------------------------------ */

export const Pill: React.FC<{
  text: string;
  tone?: PillTone;
  /**
   * Outlined variant: white fill, hairline ink ring, ink text — for values
   * that are not status words (sheet numbers, zone codes, the inverted
   * header's number tag). Same 24 slot, same 12/14 caps.
   */
  outline?: boolean;
  /**
   * On-ink outline: no fill, a 45 % white ring and white text — the sheet
   * direction tag in `23 — In progress`, drawn on the inverted header.
   */
  onInk?: boolean;
  /**
   * Make the tag a control. `26 — User detail` draws the account state as the
   * `On` tag on its inverted header and the switch has to live somewhere, so
   * the tag itself carries the tap and the switch role.
   */
  onPress?: () => void;
  /** Accessibility name for the tag when it is a control. */
  a11yLabel?: string;
  /** Label measurement — `PillRow` uses it to decide row against column. */
  onTextLayout?: (e: NativeSyntheticEvent<TextLayoutEventData>) => void;
  /**
   * Last word on the box, applied after the tone's own fill and radius.
   * `PillRow` uses it to draw a row of tags as ONE strip: the row owns the
   * edges, so the tags inside it take none.
   */
  style?: StyleProp<ViewStyle>;
}> = ({text, tone = 'neutral', outline, onInk, onPress, a11yLabel, onTextLayout, style}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  // Design status tag: 24 high, 12 pt caps on 0.6 tracking, tint fill with
  // matching status text. Never a solid saturated fill. The text sits 1 px
  // high (`pillCentring.offset(24, 12) === -1`) — the board nudges it
  // `-1.08px`, which is the same pixel.
  const name = pillStatus(tone);
  const fg = onInk ? color.onInk : outline ? color.ink : color.statusText[name];
  const box = (
    <View
      style={[
        styles.pill,
        onInk
          ? {backgroundColor: 'transparent', borderWidth: 1, borderColor: onInkRingFor(color)}
          : outline
            ? {backgroundColor: color.paper, borderWidth: 1, borderColor: color.ink}
            : {backgroundColor: color.tint[name]},
        style,
      ]}>
      <T
        v="tag"
        color={onInk ? 'inverse' : 'primary'}
        numberOfLines={1}
        onTextLayout={onTextLayout}
        style={[labelSmStyle(fg), {marginTop: pillCentring.offset(slots.tagRow, 12)}]}>
        {text}
      </T>
    </View>
  );
  if (!onPress) return box;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityLabel={a11yLabel ?? text}
      android_ripple={ripple(color)}
      style={state => [pressedStyle('pill')(state)]}>
      {box}
    </Pressable>
  );
};

/* ------------------------------------------------------------------ */
/* PillRow — a row of tags that must all stay legible                  */
/* ------------------------------------------------------------------ */

/**
 * The status tags of a list card in a row, 8 apart — the shape every card uses
 * for its direction tag plus its state tag (`IN` + `DRAFT`, `OUT` + `STALE`,
 * `IN` + `IN PROGRESS`).
 *
 * At the 130 % ceiling a 12 pt caps tag is 16 px and `IN PROGRESS` alone is
 * 114 px of it, so on a 320 screen two of them no longer fit beside anything
 * else. The rule is that a tag is never truncated — the words carry the
 * status, so a clipped tag is a colour with no meaning. So the row measures
 * its own labels (`onTextLayout` gives the natural width of each line, since a
 * tag is `alignSelf: flex-start` and is never width-constrained) against the
 * width it was given (`onLayout`), and drops to one tag per row when they
 * would clip.
 */
/**
 * One tag's share of a seamless row. `n` is the whole row's length, so a lone
 * tag is both ends and gets both round caps.
 */
const segment = (i: number, n: number, stacked: boolean): ViewStyle => {
  if (stacked) {
    return {paddingHorizontal: buttonMetrics.tagPadding};
  }
  const first = i === 0;
  const last = i === n - 1;
  return {
    paddingHorizontal:
      (first ? buttonMetrics.tagPadding : 0) + (last ? buttonMetrics.tagPadding : 0),
    borderTopLeftRadius: first ? radius.pill : 0,
    borderBottomLeftRadius: first ? radius.pill : 0,
    borderTopRightRadius: last ? radius.pill : 0,
    borderBottomRightRadius: last ? radius.pill : 0,
  };
};

export const PillRow: React.FC<{
  items: Array<{text: string; tone?: PillTone}>;
  /** Gap between the tags, and between them once stacked. */
  gap?: number;
  /**
   * Which edge the pills sit on ONCE THEY STACK — `start` everywhere else, and
   * `end` for a card whose tag row is the right-hand column. A row that fits is
   * placed by its parent, so this only has an opinion once `PillRow` has
   * wrapped: left-aligned pills under a right-aligned column read as a mistake.
   */
  align?: 'start' | 'end';
  /**
   * Draw the row as ONE strip rather than as separate tags: no gap between
   * them, no padding inside them, and the round ends only on the two outside
   * tags — a middle one is square, because a fully rounded tag in the middle of
   * a flush row scallops the edge it is supposed to be part of.
   *
   * What separates one tag's TEXT from the next tag's text is the tone fill's
   * own boundary, not air: this is a segmented row, not a row of tags. A
   * `seamless` row that has to WRAP gives the strip up — each line is then its
   * own strip and takes both edges back, because a lone tag pinned to the
   * group's edge and nothing at the other reads as clipped.
   */
  seamless?: boolean;
}> = ({items, gap = space.x2, align = 'start', seamless}) => {
  const styles = useThemedStyles(makeStyles);
  const [box, setBox] = useState(0);
  const [widths, setWidths] = useState<number[]>([]);
  const measure = (i: number) => (e: {nativeEvent: {lines: Array<{width: number}>}}) => {
    const w = e.nativeEvent.lines[0]?.width ?? 0;
    setWidths(prev => {
      if (prev[i] === w) {
        return prev;
      }
      const next = [...prev];
      next[i] = w;
      return next;
    });
  };
  // The row it is TRYING to be: one line, so the row's own padding — the first
  // tag's left and the last tag's right, and nothing between them. Measured
  // before `stacked` is known, and deliberately the un-stacked shape: that is
  // the question being asked.
  const pads = items.reduce((n, _it, i) => {
    if (!seamless) {
      return n + buttonMetrics.tagPadding * 2;
    }
    return (
      n +
      (i === 0 ? buttonMetrics.tagPadding : 0) +
      (i === items.length - 1 ? buttonMetrics.tagPadding : 0)
    );
  }, 0);
  // A seamless row has no gap at all: the `gap` prop is for the row of separate
  // tags, and honouring it here would put the air back that the strip exists to
  // remove. The measurement asks the same question the layout does.
  const rowGap = seamless ? 0 : gap;
  const total =
    widths.reduce((n, w) => n + w, 0) + pads + rowGap * Math.max(0, items.length - 1);
  // Only once both the box and the labels have reported: before that a zero
  // width would read as "fits" and the row would stay a row it cannot keep.
  const stacked = box > 0 && widths.length === items.length && total > box;
  return (
    <View
      onLayout={e => setBox(e.nativeEvent.layout.width)}
      style={[
        styles.tagRow,
        {gap: rowGap},
        stacked && (align === 'end' ? styles.tagRowStackedEnd : styles.tagRowStacked),
      ]}>
      {items.map((it, i) => (
        <Pill
          key={it.text}
          text={it.text}
          tone={it.tone}
          onTextLayout={measure(i)}
          style={seamless ? segment(i, items.length, stacked) : undefined}
        />
      ))}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* FillBar                                                             */
/* ------------------------------------------------------------------ */

/**
 * Fill level. The design's rule: Empty is muted, Low is amber, Half and High
 * are green, and Full is red — a full rack is a warning, not a success.
 *
 * Two details are measured, not inferred. Low fills **one** segment (not two),
 * and the filled amber is the palette's `statusIcon.amber` rather than the
 * darker `statusText.amber` used for amber *text*. The gauge is a graphic, so
 * it takes the icon tone. See `fillSegments` in tokens.ts.
 */
const FILL_WORDS = ['fillEmpty', 'fillLow', 'fillHalf', 'fillHigh', 'fillFull'] as const;

const fillLevelColor = (c: Colors, level: 0 | 1 | 2 | 3 | 4) =>
  level === 0
    ? c.n600
    : level === 1
      ? c.statusIcon.amber
      : level === 4
        ? c.statusText.red
        : c.statusText.green;

export const FillBar: React.FC<{
  level: 0 | 1 | 2 | 3 | 4;
  showWord?: boolean;
  /** Replace the built-in Empty/Low/Half/High/Full word (rack tags). */
  wordOverride?: string;
  /** Picker gauge: 8 x 12 segments instead of 8 x 8. */
  big?: boolean;
  /**
   * Segments and word on ONE line, instead of the word under the bar.
   *
   * The stacked shape is right where the gauge is the subject — a card's own
   * second row, where it gets the column's full width and reads as a label with a
   * bar over it. It is wrong BESIDE the rack capsule. `RackTag` puts the two in a
   * row and centres them, so a 38-tall stacked gauge against a 52-tall pill put
   * the segments ~12 px ABOVE the capsule's midline and the word ~5 px BELOW it:
   * the capsule's centre line ran through the 8 px GAP between them, so nothing
   * in the gauge shared a line with the capsule. One band, one centre line.
   */
  inline?: boolean;
  scale?: Scale;
  /**
   * On the ink tile (`21 — Rack tiles`, the selected rack): the filled
   * segments and the word go white and the track drops to 25 % white, because
   * the level colours are unreadable against ink.
   */
  onInk?: boolean;
  /**
   * Make the whole gauge a tap target — `9 — Rack detail` opens the Set fill
   * sheet from the header gauge. Purely a hit area; nothing is drawn.
   */
  onPress?: () => void;
}> = ({level, showWord, wordOverride, big, inline, scale = 'staff', onInk, onPress}) => {
  const tr = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const levelColor = onInk ? color.onInk : fillLevelColor(color, level);
  const track = onInk ? onInkTrackFor(color) : color.n200;
  const filledCount = fillSegments[level];
  // The word carries the level, not the segment: `8 — List` draws Low in amber
  // text and Full in red while Half, High and Empty stay ink, and `21 — Rack
  // tiles` agrees. Amber here is the *text* tone, where the segment itself
  // uses the icon tone — the two are deliberately not the same colour.
  const wordColor: TextTone = onInk
    ? 'inverse'
    : level === 1
      ? 'warn'
      : level === 4
        ? 'bad'
        : 'primary';
  const gauge = (
    <View style={inline ? styles.fillWrapInline : styles.fillWrap}>
      <View style={styles.fillSegs}>
        {[0, 1, 2, 3, 4].map(i => (
          <View
            key={i}
            style={[
              styles.fillSeg,
              big && styles.fillSegBig,
              {backgroundColor: i < filledCount ? levelColor : track},
            ]}
          />
        ))}
      </View>
      {showWord ? (
        <T v="caption" scale={scale} color={wordColor}>
           {wordOverride ?? tr(FILL_WORDS[level])}
        </T>
      ) : null}
    </View>
  );
  if (!onPress) return gauge;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
       accessibilityLabel={tr('setFill')}
      hitSlop={8}
      android_ripple={ripple(color)}
      style={state => [pressedStyle('pill')(state)]}>
      {gauge}
    </Pressable>
  );
};

/* ------------------------------------------------------------------ */
/* SectionHeader                                                       */
/* ------------------------------------------------------------------ */

export const SectionHeader: React.FC<{
  title: string;
  meta?: string;
  /** Picker kickers resolve `label` against the picker scale (pchild). */
  scale?: Scale;
  /**
   * The group's own header row, as `8 — List`, `9 — Rack detail` and
   * `12 — All labels` draw it: a 20-high line with the title left and the
   * count right, 14 below whatever came before. The stacked default is the
   * Components-board specimen, which puts the count on its own line.
   */
  row?: boolean;
  /** The gap above the title. 14 in the `row` list groups, 8 on the archive
   *  block of `10 — Edit, archive blocked`, 24 stacked. `0` stands it down for
   *  a title that is the FIRST thing in a body which already carries the
   *  separation itself — see `LinesList`. */
  top?: number;
  /**
   * The gap below the title, `row` only: 16, which is what closes a group
   * heading off from the cards under it.
   *
   * `0` stands it down for a heading that is a top-level SIBLING in a stack that
   * already spaces its children — `All labels` puts `Page 1 of 1` between the
   * summary card and the preview card, and with the heading's own 16 on top of
   * the stack's 12 the line of text sat 28 from the thing it introduces.
   */
  bottom?: number;
  /**
   * `row` only: a control in the heading's right slot, after the meta.
   *
   * The meta is a fact about the section; this is the way to change it. A group
   * that can grow wants its add in the heading rather than in a row beneath the
   * list, because a row beneath the list MOVES as the list grows — the control
   * you were aiming at is not where it was one tap ago.
   */
  accessory?: React.ReactNode;
}> = ({title, meta, scale = 'staff', row, top, bottom, accessory}) => {
  const styles = useThemedStyles(makeStyles);
  if (row) {
    return (
      <View
        style={[
          styles.sectionHeaderRow,
          top === undefined ? null : {paddingTop: top},
          bottom === undefined ? null : {paddingBottom: bottom},
        ]}>
        {/* The `section` role, not `label`: every group title the frames draw —
            `Zone A`, `Contents`, `Page 1 of 25` — is 15/20 medium in sentence
            case. The caps `child` role is the header and the picker kicker. */}
        <T v="section" scale={scale} color="primary" numberOfLines={1}>
          {title}
        </T>
        <View style={styles.sectionHeaderRight}>
          {meta ? (
            <T v="caption" scale={scale} color="secondary" numberOfLines={1}>
              {meta}
            </T>
          ) : null}
          {accessory}
        </View>
      </View>
    );
  }
  return (
    <View
      style={[
        accessory ? styles.sectionHeaderStacked : styles.sectionHeader,
        top === undefined ? null : {paddingTop: top},
      ]}>
      <View style={accessory ? styles.sectionHeaderText : undefined}>
        <T v="section" scale={scale} color="primary" numberOfLines={1}>
          {title}
        </T>
        {meta ? (
          <T v="caption" scale={scale} color="secondary" numberOfLines={1}>
            {meta}
          </T>
        ) : null}
      </View>
      {accessory}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* EmptyState                                                          */
/* ------------------------------------------------------------------ */

export const EmptyState: React.FC<{
  icon: IconName;
  title: string;
  body?: string;
  action?: {label: string; onPress: () => void; outline?: boolean};
  /**
   * Glyph tone. Every empty frame draws the 28 px glyph in ink except the two
   * failure states — `13 — No internet` and `16 — Not in catalog` draw theirs
   * red, because the word under them is a failure.
   */
  iconTone?: 'bad';
  /** Icon in the action pill, as `13 — Empty, FM`'s Request item carries. */
  actionIcon?: IconName;
}> = ({icon, title, body, action, iconTone, actionIcon}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  // The board's empty card: 66 bordered disc (64 plus its 1 px ring), 28
  // glyph, 16/22 title, the action pill 8 below it and 20 in from the gutter.
  return (
    <View style={styles.empty}>
      <View style={styles.emptyDisc}>
        <Icon
          name={icon}
          size={slots.emptyIcon}
          color={iconTone === 'bad' ? color.statusText.red : color.ink}
        />
      </View>
      <T v="h3" align="center">
        {title}
      </T>
      {body ? (
        <T v="body" color="secondary" align="center">
          {body}
        </T>
      ) : null}
      {action ? (
        <View style={styles.emptyAction}>
          <PrimaryButton
            label={action.label}
            onPress={action.onPress}
            icon={actionIcon}
            variant={action.outline ? 'outline' : undefined}
          />
        </View>
      ) : null}
    </View>
  );
};

/**
 * Offline state — the board's no-connection card: wifi-off in the 64 disc,
 * a title (`No internet` on staff, `Offline` on picker frames), the
 * last-synced caption, and the black retry pill.
 */
export const OfflineState: React.FC<{synced: string; onRetry: () => void; title?: string}> = ({
  synced,
  onRetry,
  title,
}) => {
  const tr = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.empty}>
      <View style={styles.emptyDisc}>
        <Icon name="wifi-off" size={slots.emptyIcon} color={color.statusText.red} />
      </View>
      <T v="h3" align="center">
         {title ?? tr('noInternet')}
      </T>
      <T v="caption" color="secondary" align="center">
        {synced}
      </T>
      <View style={styles.emptyAction}>
         <PrimaryButton label={tr('tapToRetry')} onPress={onRetry} icon="refresh-cw" />
      </View>
    </View>
  );
};

/**
 * Toggle — the native Switch, tinted. 52 x 32 on the board, green when on and
 * the hairline grey when off, white knob. The OS draws the track, so the size
 * is the platform's, not a style.
 */
export const Toggle: React.FC<{
  value: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}> = ({value, onChange, label, disabled}) => {
  const {color} = useTheme();
  return (
    <Switch
      value={value}
      onValueChange={disabled ? undefined : onChange}
      disabled={disabled}
      accessibilityLabel={label}
      trackColor={{false: color.divider, true: color.statusText.green}}
      thumbColor={color.paper}
      ios_backgroundColor={color.divider}
    />
  );
};

/**
 * Success plate — the 72 px green disc the scan viewfinder shows on a
 * successful read. Green circle, white check.
 */
export const SuccessPlate: React.FC<{size?: number}> = ({size = 72}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      style={[
        styles.successPlate,
        {width: size, height: size, borderRadius: size / 2},
      ]}>
      <Icon name="check" size={32} color={color.white} />
    </View>
  );
};

/**
 * Outlined tag — white fill with a hairline ink ring. Used where a status
 * word would be noise: a sheet number, a zone code. The design shows
 * `IN-0042` and `ZONE C` in this form. Same slot as `Pill`, kept as a name
 * because screens read it.
 */
export const OutlinedTag: React.FC<{text: string}> = ({text}) => (
  <Pill text={text} outline />
);

/**
 * Child header — the picker shell. A round close on the left, a centred caps
 * label, a round overflow on the right. The label uses the `child` role
 * (13/16 caps on 0.8 tracking; 15/20 on the picker scale).
 */
export const ChildHeader: React.FC<{
  label: string;
  onClose: () => void;
  onMore?: () => void;
  /**
   * Left glyph. The board draws both: `x` on the screens you dismiss
   * (`10 — New rack`), a chevron on the ones you go back from (`11 — Label`,
   * `12 — All labels`). Defaults to the dismiss glyph.
   */
  closeIcon?: IconName;
  /** Right glyph. `11 — Label` puts `refresh-cw` there, not the ellipsis. */
  moreIcon?: IconName;
  /** Right-glyph label, for the accessibility name. */
  moreLabel?: string;
  /**
   * Flush bottom: drop the header's own 12 px bottom padding because a
   * caption row follows in the same column (`ChildHeaderWithCaption` owns
   * the gap and the bottom padding there, so the title-to-caption distance
   * is exactly the 4 px column gap).
   */
  compact?: boolean;
  /**
   * The top safe-area inset. `AppHeader` passes it; it defaults to 0 so a
   * specimen drawn mid-scroll (the Gallery board) carries no notch padding.
   */
  topInset?: number;
}> = ({label, onClose, onMore, closeIcon = 'x', moreIcon = 'more-horizontal', moreLabel = 'More', topInset = 0, compact}) => {
  const tr = useStrings();
  const styles = useThemedStyles(makeStyles);
  /**
   * The tablet centring, exactly as `RootHeader` does it — and for the same
   * reason. The paper and the hairline stay full-bleed on the OUTER box, and
   * the row is capped to the content column and centred inside it, so the
   * title lands on the same 20 gutter the body does at every ratio. Without it
   * the row hugged the window edge while the body sat in the 640 column, which
   * is what a full-bleed child header on an 800 × 1280 frame looked like.
   * A phone has no `contentMax`, so this is inert there and the row is
   * unchanged.
   */
  const {contentMax, width} = useLayout();
  const inset = contentMax ? Math.max(0, (width - contentMax) / 2) : 0;
  // Three columns — 92 px sides, centred caps label between — with 20 sides
  // and 12 below, as the board draws the child header. `compact` drops the
  // 12 below when a caption row follows in the same column.
  return (
    <View
      style={[styles.header, {paddingTop: topInset}, {paddingHorizontal: inset}, compact && styles.childHeaderFlush]}>
      <View style={[styles.childHeaderRow, contentColumnStyle(contentMax)]}>
        <View style={styles.childHeaderSide}>
           <RoundButton icon={closeIcon} onPress={onClose} label={tr('close')} />
        </View>
        <View style={styles.childHeaderLabel}>
           <T v="label" color="primary" align="center" numberOfLines={2}>
            {label}
          </T>
        </View>
        <View style={[styles.childHeaderSide, styles.childHeaderSideRight]}>
          {onMore ? (
             <RoundButton icon={moreIcon} onPress={onMore} label={moreLabel === 'More' ? tr('more') : moreLabel} />
          ) : (
            <View style={styles.iconBtn} />
          )}
        </View>
      </View>
    </View>
  );
};

/**
 * Inverted header — the ink sheet header used on detail screens. Carries the
 * back and overflow round buttons, the title, status tags, a meta line and a
 * trailing unit pill on the on-ink surface.
 */
export const InvertedHeader: React.FC<{
  title: string;
  tags?: string[];
  /**
   * Per-tag rendering: `'outline'` draws the on-ink ring the direction tag
   * uses in `23 — In progress`; anything else is a tinted status tag.
   * Defaults to the status word's own tone.
   */
  tagTones?: Array<PillTone | 'outline'>;
  meta?: string;
  /** Glyph before the meta line — `9 — Rack detail` puts a clock there. */
  metaIcon?: IconName;
  trailing?: string;
  onBack?: () => void;
  onMore?: () => void;
  /**
   * The right-hand round buttons, drawn after the back chevron. `9 — Rack
   * detail` carries two: the label QR and the pencil.
   */
  actions?: Array<{icon: IconName; label: string; onPress: () => void}>;
  /**
   * A node pinned to the right of the tag row. `9 — Rack detail` hangs the
   * fill gauge and its word off the zone tag there.
   */
  gauge?: React.ReactNode;
  /** Top safe-area inset, owned by `AppHeader`. Defaults to 0. */
  topInset?: number;
}> = ({
  title,
  tags,
  tagTones,
  meta,
  metaIcon,
  trailing,
  onBack,
  onMore,
  actions,
  gauge,
  topInset = 0,
}) => {
  const tr = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const metaSecondary = onInkSecondaryFor(color);
  // Ink block, 24 bottom radius, 20 padding, 12 gaps: 40 button row, 24/30
  // title in two lines, tag row, then the 28 meta row with its unit pill.
  return (
    <View style={[styles.inverted, {paddingTop: slots.invertedPad + topInset}]}>
      <View style={styles.invertedRow}>
        {onBack ? (
           <RoundButton icon="chevron-left" onPress={onBack} label={tr('back')} onInk />
        ) : (
          <View style={styles.iconBtn} />
        )}
        <Stack direction="row" gap="x3">
          {actions?.map(a => (
            <RoundButton key={a.label} icon={a.icon} onPress={a.onPress} label={a.label} onInk />
          ))}
          {onMore ? (
             <RoundButton icon="info" onPress={onMore} label={tr('more')} onInk />
          ) : null}
        </Stack>
      </View>
      <View style={styles.invertedTitle}>
        <T
          v="h1"
          color="inverse"
          numberOfLines={2}
          style={headerTextStyle(HEADER_TITLE_SIZE.picker)}>
          {title}
        </T>
      </View>
      {tags && tags.length ? (
        <View style={styles.invertedTagRow}>
          <Stack direction="row" gap="x2" style={styles.invertedTags}>
            {tags.map((t, i) => {
              const mode = tagTones?.[i];
              return mode === 'outline' ? (
                <Pill key={t} text={t} onInk />
              ) : (
                <Pill key={t} text={t} tone={mode ?? toneForTag(t)} />
              );
            })}
          </Stack>
          {gauge}
        </View>
      ) : null}
      <View style={styles.invertedFooter}>
        {meta ? (
          <View style={styles.invertedMetaRow}>
            {metaIcon ? (
              <Icon name={metaIcon} size={buttonMetrics.roundIcon} color={metaSecondary} />
            ) : null}
            <T v="caption" numberOfLines={1} style={{color: metaSecondary}}>
              {meta}
            </T>
          </View>
        ) : null}
        {trailing ? (
          <View style={styles.invertedPill}>
            <T v="caption" color="primary" numberOfLines={1}>
              {trailing}
            </T>
          </View>
        ) : null}
      </View>
    </View>
  );
};

/** Map a status word to its PillTone, using the design's tag table. */
export const toneForTag = (word: string): PillTone => {
  const name = tagTone[word.toUpperCase() as keyof typeof tagTone] ?? 'grey';
  return name === 'blue'
    ? 'in'
    : name === 'red'
      ? 'out'
      : name === 'green'
        ? 'ok'
        : name === 'amber'
          ? 'warn'
          : 'neutral';
};

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

export const PrimaryButton: React.FC<{
  label: string;
  onPress: () => void;
  /** Second line under the label, 13/18 — the board's two-line pill. */
  secondLine?: string;
  /** The 60-high picker pill (16/20 label). */
  picker?: boolean;
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  /** 88-high variant — the Home quick-action tile. */
  tall?: boolean;
  /** Test hook for the screenshot flows. Never affects layout. */
  testID?: string;
  /**
   * The board shows three pills: `solid` (ink fill), `outline` (white +
   * hairline) and `destructive` (the same outline pill with a RED ring and a RED
   * label, no fill — see `buttonStyle.ts`, which records why it is not solid).
   */
  variant?: 'solid' | 'outline' | 'destructive';
}> = ({label, onPress, secondLine, picker, icon, disabled, busy, tall, variant, testID}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  // Primary = solid ink pill, white label. There is no accent fill, so the
  // only other looks are the board's own outline and destructive pills.
  const outline = variant === 'outline';
  const destructive = variant === 'destructive';
  const height = tall
    ? buttonMetrics.tileHeight
    : picker
      ? buttonMetrics.pickerHeight
      : buttonMetrics.primaryHeight;
  // Optical centring for the label: Onest sits low in a centred pill, so the
  // text rises by `pillCentring.offset` — 2 px on the 56 pill, which is the
  // `top: 1.77px` the board draws. Recomputed per height: the tile's label
  // rises 6.
  const labelSize = picker ? 16 : 15;
  const labelLift = pillCentring.offset(height, labelSize);
  // Destructive keeps the outline pill's white fill, so its label and icon are the
  // red they were: red text on red would be unreadable, but there is no red behind
  // them.
  const labelColor = disabled
    ? 'primary'
    : destructive
      ? 'bad'
      : outline
        ? 'primary'
        : 'inverse';
  return (
    <Pressable
      onPress={disabled || busy ? undefined : onPress}
      disabled={disabled || busy}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: !!disabled, busy: !!busy}}
      android_ripple={ripple(color)}
      testID={testID}
      style={state => [
        ...primaryButtonStyle(color, {
          outline,
          destructive,
          tall,
          picker,
          disabled: !!disabled,
          busy: !!busy,
        }),
        pressedStyle('pill')(state),
      ]}>
      {busy ? (
        <ActivityIndicator size="small" color={color.onInk} />
      ) : (
        <>
          {icon ? (
            <Icon
              name={icon}
              size={buttonMetrics.roundIcon}
              color={
                disabled
                  ? color.n700
                  : destructive
                    ? color.statusText.red
                    : outline
                      ? color.ink
                      : color.onInk
              }
            />
          ) : null}
          <View style={styles.primaryText}>
            <T
              v="btn"
              scale={picker ? 'picker' : 'staff'}
              color={labelColor}
              align="center"
              numberOfLines={1}
              style={labelLift ? {marginTop: labelLift} : undefined}>
              {label}
            </T>
            {secondLine ? (
              // The second line is the label's own consequence, so it takes
              // the label's colour — fixed inverse kept it white on the white
              // outline and destructive pills, where it was invisible.
              <T v="btn2" color={labelColor} align="center" numberOfLines={1}>
                {secondLine}
              </T>
            ) : null}
          </View>
        </>
      )}
    </Pressable>
  );
};

/**
 * Tertiary — a bare icon and label with no pill at all. The board shows it for
 * low-emphasis in-row actions (`Report a problem`).
 */
export const TertiaryButton: React.FC<{
  label: string;
  onPress: () => void;
  icon?: IconName;
  disabled?: boolean;
  destructive?: boolean;
}> = ({label, onPress, icon, disabled, destructive}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: !!disabled}}
      android_ripple={ripple(color)}
      style={state => [
        styles.tertiary,
        disabled && styles.disabled,
        pressedStyle('pill')(state),
      ]}>
      {icon ? (
        <Icon
          name={icon}
          size={buttonMetrics.roundIcon}
          color={
            disabled
              ? color.n700
              : destructive
                ? color.statusText.red
                : color.ink
          }
        />
      ) : null}
      <T
        v="btn"
        color={disabled ? 'secondary' : destructive ? 'bad' : 'primary'}
        numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
};

export const SecondaryButton: React.FC<{
  label: string;
  onPress: () => void;
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
}> = ({label, onPress, icon, disabled, busy}) => {
  const {color} = useTheme();
  // Secondary = white pill, hairline divider border. Same optical lift as
  // the primary: 1 px on the 48 pill.
  const labelLift = pillCentring.offset(buttonMetrics.secondaryHeight, 15);
  return (
    <Pressable
      onPress={disabled || busy ? undefined : onPress}
      disabled={disabled || busy}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: !!disabled, busy: !!busy}}
      android_ripple={ripple(color)}
      style={state => [
        ...secondaryButtonStyle(color, {disabled: !!disabled, busy: !!busy}),
        pressedStyle('pill')(state),
      ]}>
      {busy ? (
        <ActivityIndicator size="small" color={color.ink} />
      ) : (
        <>
          {icon ? (
            <Icon
              name={icon}
              size={buttonMetrics.roundIcon}
              color={disabled ? color.n700 : color.ink}
            />
          ) : null}
          <T
            v="btn"
            color="primary"
            align="center"
            numberOfLines={1}
            style={labelLift ? {marginTop: labelLift} : undefined}>
            {label}
          </T>
        </>
      )}
    </Pressable>
  );
};

/**
 * Home quick-action tile — the board's 88-high white card: 36 icon disc left,
 * 16/22 title with an optional 13/18 meta under it. Two of them share a row.
 */
export const Tile: React.FC<{
  icon: IconName;
  title: string;
  meta?: string;
  onPress: () => void;
  /**
   * Status tint for the icon disc. The Home quick actions draw In blue and
   * Out red (`7 — Manager`), so the disc is not always sunken.
   */
  tone?: 'blue' | 'red';
}> = ({icon, title, meta, onPress, tone}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const tint =
    tone === 'blue' ? color.tint.blue : tone === 'red' ? color.tint.red : color.sunken;
  const glyph =
    tone === 'blue'
      ? color.statusText.blue
      : tone === 'red'
        ? color.statusText.red
        : color.ink;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      android_ripple={cardRipple(color)}
      style={state => [styles.tileCard, pressedStyle('card')(state)]}>
      <View style={[styles.tileDisc, {backgroundColor: tint}]}>
        <Icon name={icon} size={20} color={glyph} />
      </View>
      <View style={styles.tileText}>
        {/*
          Two lines, so the label is never shortened to fit: `7 — Manager`
          draws `Stock O…` at 360, which the Round 10 parity pass calls out as
          a design defect rather than a rule. The box stays 88 — two 16/22
          lines fit it at every text scale the app supports.
        */}
        <T v="h3" numberOfLines={2} ellipsizeMode="tail">
          {title}
        </T>
        {meta ? (
          <T v="caption" color="secondary" numberOfLines={1}>
            {meta}
          </T>
        ) : null}
      </View>
    </Pressable>
  );
};

/**
 * Round icon button — a bordered 40 px disc with a 20 px glyph, sitting in a
 * 48 px hit area that overhangs by 4. Header actions and the sheet close use
 * this.
 */
export const RoundButton: React.FC<{
  icon: IconName;
  onPress: () => void;
  label: string;
  disabled?: boolean;
  /** Ink disc with a white glyph. */
  filled?: boolean;
  /**
   * The board shows four discs: the default (white + hairline), `filled`
   * (ink), `muted` (sunken, for a sheet close) and `onInk` (transparent with a
   * 45 % white ring, for use on an ink surface).
   */
  onInk?: boolean;
  muted?: boolean;
}> = ({icon, onPress, label, disabled, filled, onInk, muted}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const inkRing = onInkRingFor(color);
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      hitSlop={Math.round(
        (buttonMetrics.roundHit - buttonMetrics.roundButton) / 2,
      )}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: !!disabled}}
      android_ripple={iconRipple(color)}
      style={state => [
        styles.roundBtnHit,
        styles.roundBtn,
        filled && styles.roundBtnFilled,
        muted && styles.roundBtnMuted,
        onInk && {backgroundColor: 'transparent', borderColor: inkRing},
        disabled && styles.disabled,
        pressedStyle('icon')(state),
      ]}>
      <Icon
        name={icon}
        size={buttonMetrics.roundIcon}
        color={
          disabled
            ? color.n700
            : onInk
              ? color.onInk
              : filled
                ? color.onInk
                : color.ink
        }
      />
    </Pressable>
  );
};

/**
 * HEADER TITLE / CAPTION LINE HEIGHTS — fontSize + 4, no more.
 *
 * The design's own `root` role is 24/30, which is the *type* role and reads
 * correctly everywhere else. In the header it does not: a 24 pt title on a 30
 * line box, with a 13/18 caption underneath, puts roughly 6 px of slack above
 * the title's cap and 2 px below the caption's — so the column's 4 px gap sat
 * on top of ~8 px of line-height slack and the measured title-to-caption
 * distance came out at 14 rather than 4.
 *
 * So the header tightens its own boxes to `size + 4` and drops Android's font
 * padding, which is where the rest of that slack lives. The picker title takes
 * the same rule at its own size (28 -> 32). Everything else about the roles is
 * unchanged: size, weight, tracking, colour.
 *
 * A line box narrower than `fontSize + 4` clips descenders on Android, which is
 * why the rule adds 4 rather than setting `lineHeight: 'auto'`.
 */
export const headerLineHeight = (fontSize: number): number => fontSize + 4;

/** The header title's size per scale: staff 24, picker 28. */
export const HEADER_TITLE_SIZE = {staff: 24, picker: 28} as const;

/** The header caption's size per scale: staff 13, picker 15. */
export const HEADER_CAPTION_SIZE = {staff: 13, picker: 15} as const;

/** The style a header title/caption carries: the tightened box, no font pad. */
const headerTextStyle = (fontSize: number) => ({
  lineHeight: headerLineHeight(fontSize),
  includeFontPadding: false,
} as const);

/**
 * Optical cap-centring for the picker rack code. The design's stated
 * exception: the 32 pt code in a 52 px pill is cap-centred, because the usual
 * 0.62 x baseline ratio would sit it 5 px high.
 */
/**
 * The rack code inside the CAPSULE, centred by its BOX rather than by the
 * baseline — and the box is already centred, by the pill's `minHeight` plus
 * `justifyContent: 'center'`, so this adds nothing at all.
 *
 * WHY NOT `pillCentring`, which every other pill in the app uses:
 *
 * `pillCentring.offset` puts a label's BASELINE at 62 % of the pill's height.
 * That ratio was fitted to the STAFF pill — 28 high with a 13 pt code, where it
 * lands within a pixel of right (the board nudges -1.08 and it returns -1). It is
 * not a universal constant, and on the capsule it is simply the wrong number:
 * 52 high with a 32 pt code, it targets a baseline at 32.2 while a centred 36 px
 * line box needs about 37, so the code rode FOUR PIXELS HIGH in a 52 px capsule.
 *
 * Four pixels is invisible on the small pill and obvious on this one: a picker
 * reads this code off a printed label at arm's length, where "sitting near the
 * top" is a different thing from "centred". The staff capsule keeps its measured
 * -1, because there the ratio is right.
 */
const rackCodeStyle = () => ({
  includeFontPadding: false,
});

/**
 * The rack code as an outlined pill — 28 high on staff, 52 on picker.
 * This is the app's most recognisable element.
 *
 * Ring widths, measured on the Components board: 1 px staff, 2 px picker.
 * The designer's token board declares 3 px, which renders nowhere — see
 * `borders.rackCodePill` in `design/tokens/inwhen-tokens.json`, which
 * records the same correction. (The brief's 1.5 px matches no specimen on
 * either board.)
 *
 * `level` + `word` hang the fill gauge and its word to the right of the pill,
 * centred to it — the racks group layout.
 */
export const RackTag: React.FC<{
  code: string;
  picker?: boolean;
  level?: 0 | 1 | 2 | 3 | 4;
  word?: string;
}> = ({code, picker, level, word}) => {
  const styles = useThemedStyles(makeStyles);
  const h = picker ? buttonMetrics.rackPicker : buttonMetrics.rackStaff;
  const pill = (
    <View
      style={[
        styles.rackPill,
        {
          // `minHeight`, NOT `height` — see `rackPill`. At the 1.3 ceiling the
          // picker's 32 pt code is a 61 px line box, and a 52-high box cuts it.
          minHeight: h,
          borderWidth: picker ? border.rackCode : 1,
          paddingHorizontal: picker ? space.x4 : buttonMetrics.tagPadding,
        },
      ]}>
      <T
        v="code"
        scale={picker ? 'picker' : 'staff'}
        align="center"
        numberOfLines={1}
        /**
         * A rack code is never abbreviated and never wrapped — it is the one
         * string a picker reads off a label. So it shrinks to 80 % before it
         * would ever truncate: `29 — My work, 130 %` draws `B-14` at 42/47
         * (32 × 1.3) inside a pill that grew with it, and a longer code on a
         * narrower row falls back to the smaller size rather than to an
         * ellipsis.
         */
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        style={
          picker
            ? rackCodeStyle()
            : {marginTop: pillCentring.offset(h, 13), includeFontPadding: false}
        }>
        {code}
      </T>
    </View>
  );
  if (level === undefined && word === undefined) return pill;
  return (
    <View style={styles.rackTagRow}>
      {pill}
      {level !== undefined || word ? (
        <FillBar
          level={level ?? 0}
          showWord
          wordOverride={word}
          big={picker}
          // Beside the capsule, on one line — see `inline`.
          inline
          scale={picker ? 'picker' : 'staff'}
        />
      ) : null}
    </View>
  );
};


/**
 * Photo frame — the item photo placeholder. 48 staff / 64 picker on the
 * board (10 / 12 radius), 96 for the label preview; 1 px border, package
 * glyph in muted. An editable frame carries a camera badge overlapping its
 * bottom-right corner.
 *
 * The board shows no 96 radius and no badge size, so 96 shares 12 and the
 * badge is a 24 disc with a 14 glyph — both recorded here, not measured.
 */
export const PhotoFrame: React.FC<{
  size?: 48 | 64 | 96;
  editable?: boolean;
  icon?: IconName;
  onPress?: () => void;
}> = ({size = 48, editable, icon = 'package', onPress}) => {
  const {color} = useTheme();
  const tr = useStrings();
  const radiusFor =
    size === 48 ? radius.photoStaff : radius.photoPicker;
  const frame = (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: radiusFor,
          borderWidth: 1,
          borderColor: color.divider,
          backgroundColor: color.paper,
          alignItems: 'center' as const,
          justifyContent: 'center' as const,
        },
      ]}>
      <Icon name={icon} size={20} color={color.n600} />
      {editable ? (
        <View
          style={{
            position: 'absolute' as const,
            right: -6,
            bottom: -6,
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: color.ink,
            alignItems: 'center' as const,
            justifyContent: 'center' as const,
          }}>
          <Icon name="camera" size={14} color={color.onInk} />
        </View>
      ) : null}
    </View>
  );
  if (!onPress) return frame;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={tr('photoWord')}
      android_ripple={ripple(color)}
      style={state => [pressedStyle('card')(state)]}>
      {frame}
    </Pressable>
  );
};

/**
 * Finder plate — the camera plate: 200 high, 20 radius, a 200 x 80
 * reticle of 24 white corners, the scan line while live, and the 32 hint
 * pill 12 from the bottom. Paused veils it; read swaps in the 72 green disc.
 *
 * `size="staff"` is the same plate at the geometry the staff stock frames draw
 * (`design/renders/step8/20-scanning.png`): 168 high, 26 corner arms and a
 * 34-high hint pill carrying a glyph. `height` overrides the plate box for the
 * bare card states (`20 — New barcode, FM` draws it 120 with nothing under it).
 */
export const FinderPlate: React.FC<{
  hint: string;
  state?: 'live' | 'paused' | 'read';
  size?: 'picker' | 'staff';
  height?: number;
  /** Glyph in the hint pill — the staff frames give every hint one. */
  hintIcon?: IconName;
  /**
   * Live camera layer. Rendered absoluteFill FIRST — above the plate
   * background, below the reticle/hint — inside this container, which owns
   * the explicit height, radius and clipping. Siblings rendered before the
   * plate (under its opaque background) showed a black preview. The plate
   * background is drawn only when no camera layer is given. Round 3 #3.
   */
  camera?: React.ReactNode;
  /** Escape hatch: let the plate fill a flex parent (FindScan's tall box). */
  style?: StyleProp<ViewStyle>;
  /**
   * Fill the parent instead of taking the fixed plate height. The parent
   * then owns the explicit (flex) height; radius + clip still come from
   * the plate. Round 3 #3.
   */
  fill?: boolean;
}> = ({hint, state = 'live', size = 'picker', height, hintIcon, camera, style, fill}) => {
  const styles = useThemedStyles(makeStyles);
  const staff = size === 'staff';
  const c = staff ? slots.reticleCornerStaff : slots.reticleCorner;
  const corner = (
    vertical: 'top' | 'bottom',
    horizontal: 'left' | 'right',
  ): ViewStyle => ({
    position: 'absolute',
    width: c,
    height: c,
    borderColor: onInkToken.text,
    ...(vertical === 'top' ? {top: 0, borderTopWidth: 2} : {bottom: 0, borderBottomWidth: 2}),
    ...(horizontal === 'left' ? {left: 0, borderLeftWidth: 2} : {right: 0, borderRightWidth: 2}),
    ...(vertical === 'top'
      ? horizontal === 'left'
        ? {borderTopLeftRadius: 10}
        : {borderTopRightRadius: 10}
      : horizontal === 'left'
        ? {borderBottomLeftRadius: 10}
        : {borderBottomRightRadius: 10}),
  });
  return (
    <View
      testID="finder-plate"
      style={[
        styles.finderPlate,
        {
          // Both scales take `finderPlate` (200) as the default. The staff
          // scan chrome passes its own measured heights — 168 above the
          // source pills, 120 when the plate stands alone — and the picker
          // passes `useLayout().finder.height`, which is 240 / 300 / 272 by
          // width. Step 12b settled this after measuring the frames: see
          // `slots.finderPicker`.
          height: height ?? slots.finderPlate,
          // No opaque scrim over a live preview: the camera covers the
          // plate, the plate colour shows only without one.
          ...(camera ? {backgroundColor: 'transparent'} : null),
          ...(fill ? {height: undefined, flex: 1} : null),
        },
        style,
      ]}>
      {camera ? <View style={styles.finderCamera} pointerEvents="none">{camera}</View> : null}
      {state === 'read' ? (
        <SuccessPlate />
      ) : (
        <>
          <View style={styles.reticle}>
            <View style={corner('top', 'left')} />
            <View style={corner('top', 'right')} />
            <View style={corner('bottom', 'left')} />
            <View style={corner('bottom', 'right')} />
            {state === 'live' ? <View style={styles.scanLine} /> : null}
          </View>
          {state === 'paused' ? <View style={styles.finderVeil} /> : null}
          <View
            style={[
              styles.hintPill,
              staff && {height: slots.hintPillStaff},
            ]}>
            {hintIcon ? (
              <Icon name={hintIcon} size={16} color={onInkToken.text} />
            ) : null}
            <T
              v={staff ? 'capm' : 'caption'}
              color="inverse"
              align="center"
              numberOfLines={1}>
              {hint}
            </T>
          </View>
        </>
      )}
    </View>
  );
};

/** Progress bar — 4 high, radius 2, green fill on the grey track. */
export const Progress: React.FC<{value: number}> = ({value}) => {
  const styles = useThemedStyles(makeStyles);
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View style={styles.progressTrack}>
      <View
        style={[styles.progressFill, {width: `${pct * 100}%`}]}
        accessibilityRole="progressbar"
      />
      <View pointerEvents="none" style={StyleSheet.absoluteFill} />
    </View>
  );
};

/**
 * The five-item tab bar — ORANGE icon and label for the active item, and no dot.
 * The board specimen for the shell's own bar: same metrics (`tabMetrics`),
 * driven by props instead of navigation state so the Gallery can show every
 * state. The shell renders `platform/TabBar`.
 *
 * It carries the same treatment the shell does — `statusText.amber` for the
 * label's `warn` tone and the palette's orange-for-graphics for the icon — because
 * a specimen that disagreed with the thing it specimens is worse than no
 * specimen: the Gallery is where the design is reviewed, so a green-and-dotted
 * bar here would have kept the old design alive on paper.
 */
export const TabBar: React.FC<{
  items: Array<{key: string; label: string; icon: IconName}>;
  active: string;
  onSelect: (key: string) => void;
}> = ({items, active, onSelect}) => {
  const {color} = useTheme();
  const edges = useEdges();
  return (
    <View
      style={[
        tabBarStyles.bar,
        {
          height: tabBarHeight(edges.bottomInset),
          paddingBottom: edges.bottomInset,
          backgroundColor: color.paper,
          borderTopColor: color.divider,
        },
      ]}>
      {items.map(it => {
        const on = it.key === active;
        return (
          <Pressable
            key={it.key}
            onPress={() => onSelect(it.key)}
            accessibilityRole="tab"
            accessibilityLabel={it.label}
            accessibilityState={{selected: on}}
            android_ripple={ripple(color)}
            style={state => [tabBarStyles.item, pressedStyle('row')(state)]}>
            <View style={tabBarStyles.iconHolder}>
              <Icon
                name={it.icon}
                size={TAB_BAR_ICON}
                color={on ? color.statusIcon.amber : color.n700}
              />
            </View>
            <T
              v="tab"
              color={on ? 'warn' : 'secondary'}
              align="center"
              numberOfLines={1}
              style={tabBarStyles.label}>
              {it.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
};



export const TextButton: React.FC<{
  label: string;
  onPress: () => void;
  disabled?: boolean;
}> = ({label, onPress, disabled}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      hitSlop={{top: 8, bottom: 8, left: 12, right: 12}}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: !!disabled}}
      android_ripple={ripple(color)}
      style={state => [
        styles.textBtn,
        disabled && styles.textBtnDisabled,
        pressedStyle('pill')(state),
      ]}>
      <T v="btn" color={disabled ? 'secondary' : 'primary'} align="center" numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
};

/* ------------------------------------------------------------------ */
/* BottomBar (flow screens only — single primary CTA)                  */
/* ------------------------------------------------------------------ */

export const BottomBar: React.FC<{children: React.ReactNode}> = ({children}) => {
  const edges = useEdges();
  const {gutter} = useLayout();
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      style={[
        styles.bottomBar,
        {
          paddingHorizontal: gutter,
          // The merged inset clears the iOS home indicator and the Android
          // navigation bar with one number.
          paddingBottom: bottomClearance(edges.bottomInset, space.x3),
        },
      ]}>
      {children}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Field                                                               */
/* ------------------------------------------------------------------ */

export const Field: React.FC<
  Omit<TextInputProps, 'onChange'> & {
    label?: string;
    /** New API. */
    value?: string;
    /** New API. */
    onChange?: (t: string) => void;
    /** New API: keyboard shortcut. */
    keyboard?: TextInputProps['keyboardType'];
    /**
     * What the return key does — email `next`, password `go`, search
     * `search`, numeric `done`. Resolved by `platform/keyboard.tsx`, so the
     * mapping is in one place and a caller never spells `returnKeyType`.
     */
    returnKey?: ReturnKeyKind;
    /**
     * The input itself, for a form that chains its fields — the sign-in
     * screen's `next` from email to password. `Field` is not a `forwardRef`
     * component (it draws a label and a box around the input), so the ref is
     * a named prop rather than the ref itself.
     */
    inputRef?: React.Ref<TextInput>;
    /** New API. */
    error?: string;
    /** New API. */
    helper?: string;
    /** New API: sunken background + secondary text, not editable. */
    disabled?: boolean;
    /**
     * Node parked INSIDE the input box, flush right — the sign-in eye. It
     * keeps the 48-high 16-radius box intact with the glyph on its right edge,
     * as drawn.
     */
    trailing?: React.ReactNode;
  }
> = ({
  label,
  value,
  onChange,
  keyboard,
  returnKey = 'text',
  inputRef,
  error,
  helper,
  disabled,
  trailing,
  style,
  editable,
  onChangeText,
  onFocus,
  onBlur,
  ...rest
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [focused, setFocused] = useState(false);
  const boxState = [
    focused && !disabled && styles.fieldFocused,
    error && styles.fieldError,
    disabled && styles.fieldDisabled,
  ];
  const inputProps = {
    value,
    onChangeText: onChange ?? onChangeText,
    keyboardType: keyboard ?? rest.keyboardType,
    ...returnKeyFor(returnKey),
    ref: inputRef,
    placeholderTextColor: color.n600,
    editable: disabled ? false : editable,
    accessibilityState: {disabled: !!disabled},
    onFocus: (e: any) => {
      setFocused(true);
      onFocus?.(e);
    },
    onBlur: (e: any) => {
      setFocused(false);
      onBlur?.(e);
    },
  };
  if (trailing) {
    return (
      <View>
        {label ? (
          <T v="caption" color="secondary" numberOfLines={1}>
            {label}
          </T>
        ) : null}
        <View
          style={[
            styles.field,
            styles.fieldBox,
            ...boxState,
            label ? styles.fieldGap : undefined,
          ]}>
          <TextInput
            {...inputProps}
            {...rest}
            style={[
              inputTextStyle(color),
              disabled && {color: color.n700},
              styles.fieldGrow,
              styles.fieldGrowClear,
              style,
            ]}
          />
          <View style={styles.fieldTrailing}>{trailing}</View>
        </View>
        {error ? (
          <View style={styles.fieldErrorRow}>
            <Icon name="circle-alert" size={16} color={color.statusText.red} />
            <T v="caption" color="bad" numberOfLines={1}>
              {error}
            </T>
          </View>
        ) : helper ? (
          <T v="caption" color="secondary">
            {helper}
          </T>
        ) : null}
      </View>
    );
  }
  return (
    <View>
      {label ? (
        <T v="caption" color="secondary" numberOfLines={1}>
          {label}
        </T>
      ) : null}
      <View style={label ? styles.fieldGap : undefined}>
        <TextInput
          value={value}
          onChangeText={onChange ?? onChangeText}
          keyboardType={keyboard ?? rest.keyboardType}
          {...returnKeyFor(returnKey)}
          ref={inputRef}
          placeholderTextColor={color.n600}
          editable={disabled ? false : editable}
          accessibilityState={{disabled: !!disabled}}
          onFocus={e => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            inputTextStyle(color),
            disabled && {color: color.n700},
            styles.field,
            focused && !disabled && styles.fieldFocused,
            error && styles.fieldError,
            disabled && styles.fieldDisabled,
            style,
          ]}
          {...rest}
        />
      </View>
      {error ? (
        <View style={styles.fieldErrorRow}>
          <Icon name="circle-alert" size={16} color={color.statusText.red} />
          <T v="caption" color="bad" numberOfLines={1}>
            {error}
          </T>
        </View>
      ) : helper ? (
        <T v="caption" color="secondary">
          {helper}
        </T>
      ) : null}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Stepper                                                             */
/* ------------------------------------------------------------------ */

const repeat = (fn: () => void) => {
  const t = setInterval(fn, 90);
  return () => clearInterval(t);
};

/** Whole numbers only: digits survive, a leading zero does not. */
const wholeNumber = (raw: string) =>
  raw.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');

export const Stepper: React.FC<{
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  big?: boolean;
  /** Unit under the value, 13/18 — the board's `18 units` cell. */
  unit?: string;
  /**
   * Let the value be TYPED as well as stepped.
   *
   * Counting boxes on a warehouse floor is not a matter of tapping `+` forty
   * times, so the number itself is a numeric field: tap it, the keypad comes
   * up with the value selected, type the whole number, done. `−`/`+` stay
   * exactly as they were, and the two agree — a step rewrites what is typed.
   *
   * Off by default, so every other `Stepper` in the app is untouched.
   */
  editable?: boolean;
}> = ({value, onChange, min, max, step = 1, big, unit, editable}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const tr = useStrings();
  const timer = useRef<(() => void) | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  /**
   * The value the keys move FROM, held in a ref rather than read off props.
   *
   * A long press repeats on a timer, and the timer closes over whatever `value`
   * was when the press started — so holding `+` used to write the same number
   * over and over, counting to nothing. The ref advances on every tick, so a
   * held key counts, and it is also what the typed field commits against, so a
   * step immediately after a keystroke steps from what was typed.
   */
  const from = useRef(value);
  from.current = value;
  /**
   * What is IN the field while it has focus, and what was committed.
   *
   * Held apart from `value` on purpose: an empty field is a legitimate state
   * mid-edit (you backspace to clear and type `120`), and clamping `value` to
   * `min` on every keystroke would fight the caret. So the text is free while
   * focused and normalised on blur — an empty field then commits the floor,
   * and a number past the ceiling commits the ceiling.
   */
  const [draft, setDraft] = useState<string | null>(null);
  const stop = () => {
    timer.current?.();
    timer.current = null;
  };
  /**
   * One step. A step while the field is focused also rewrites the typed text,
   * so `+` never leaves `12` sitting under a value of 13.
   */
  const bump = (dir: 1 | -1) => {
    stop();
    setDraft(null);
    const next = clamp(from.current + dir * step);
    from.current = next;
    onChange(next);
  };
  const btn = (dir: 1 | -1, glyph: IconName, a11y: string) => (
    <Pressable
      onPress={() => bump(dir)}
      onLongPress={() => {
        timer.current = repeat(() => bump(dir));
      }}
      onPressOut={stop}
      disabled={(dir === 1 && value >= max) || (dir === -1 && value <= min)}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      android_ripple={ripple(color)}
      style={state => [
        big ? styles.stepBig : styles.step,
        pressedStyle('pill')(state),
      ]}>
      <Icon name={glyph} size={big ? 32 : 20} color={color.ink} />
    </Pressable>
  );
  const commit = (n: number) => {
    const next = clamp(n);
    from.current = next;
    onChange(next);
  };
  const readout = editable ? (
    <TextInput
      value={draft ?? value.toLocaleString('en-IN')}
      onChangeText={raw => {
        const next = wholeNumber(raw);
        setDraft(next);
        // Empty is mid-edit, not zero — wait for the rest of the number.
        if (next !== '') commit(Number(next));
      }}
      onFocus={() => setDraft(null)}
      onBlur={() => {
        setDraft(null);
        // Cleared and left: put the floor back rather than an empty sheet.
        if (draft === '') commit(min);
      }}
      keyboardType="number-pad"
      {...returnKeyFor('numeric')}
      selectTextOnFocus
      underlineColorAndroid="transparent"
      // The 320 / 130 % budget rule, same as `T`: the OS scale is capped so a
      // typed figure cannot grow past the box the keys give it.
      maxFontSizeMultiplier={maxFontScale}
      accessibilityLabel={unit ? tr('numberOf', {unit}) : tr('numberPlain')}
      style={[
        typedNumberStyle(color, big ? 'hero' : 'numeral'),
        styles.stepInput,
      ]}
    />
  ) : (
    <T
      v={big ? 'hero' : 'numeral'}
      align="center"
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.8}>
      {value.toLocaleString('en-IN')}
    </T>
  );
  return (
    <View style={styles.stepper}>
      {btn(-1, 'minus', tr('decrease'))}
      <View style={big ? styles.stepValueBig : styles.stepValue}>
        {readout}
        {unit ? (
          <T v="caption" color="secondary" align="center" numberOfLines={1}>
            {unit}
          </T>
        ) : null}
      </View>
      {btn(1, 'plus', tr('increase'))}
    </View>
  );
};

/**
 * Counter keys — the picker's four 60-high white bordered pills in a row.
 * Labels resolve to the picker's 18/24 numeral role.
 */
export const CounterKeys: React.FC<{
  keys: [string, string, string, string];
  onKey: (key: string) => void;
}> = ({keys, onKey}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.counterKeys}>
      {keys.map(k => (
        <Pressable
          key={k}
          onPress={() => onKey(k)}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={k}
          android_ripple={ripple(color)}
          style={state => [styles.counterKey, pressedStyle('pill')(state)]}>
          <T v="numeralLg" scale="picker" align="center" numberOfLines={1}>
            {k}
          </T>
        </Pressable>
      ))}
    </View>
  );
};

/**
 * Count box — the picker's 52-high bordered readout for a running count.
 * The board names the 52 height only; the 16 radius and centred row follow
 * the input, which is the closest measured neighbour.
 */
export const CountBox: React.FC<{value: string; unit?: string}> = ({
  value,
  unit,
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.countBox}>
      <T v="hero" scale="picker" align="center" numberOfLines={1}>
        {value}
      </T>
      {unit ? (
        <T v="caption" color="secondary" align="center" numberOfLines={1}>
          {unit}
        </T>
      ) : null}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Segmented                                                           */
/* ------------------------------------------------------------------ */

/**
 * Segmented — two or more exclusive choices.
 *
 * `boxed` (default) is one 48 pill with a hairline ring and the selected
 * segment filled ink: the `31 — Count` fill-level chooser. `pills` is the
 * staff two-up the stock frames draw — a 48 row holding two independent 40
 * pills 8 apart with no outer ring (`20 — Line editor`'s Boxes/Units).
 */
export const Segmented: React.FC<{
  options: Array<{label: string; value: string}>;
  value: string;
  onChange: (v: string) => void;
  variant?: 'boxed' | 'pills';
}> = ({options, value, onChange, variant = 'boxed'}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  if (variant === 'pills') {
    return (
      <View style={styles.pillRow}>
        {options.map(o => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityState={{selected: on}}
              android_ripple={ripple(color)}
              style={state => [
                styles.pillSeg,
                on
                  ? {backgroundColor: color.ink, borderColor: color.ink}
                  : {
                      backgroundColor: color.paper,
                      borderColor: color.divider,
                    },
                pressedStyle('pill')(state),
              ]}>
              <T
                v="btn"
                color={on ? 'inverse' : 'primary'}
                align="center"
                numberOfLines={1}>
                {o.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    );
  }
  return (
    <View style={styles.segmented}>
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityState={{selected: on}}
            android_ripple={ripple(color)}
            style={state => [
              styles.segment,
              on && {backgroundColor: color.ink},
              pressedStyle('pill')(state),
            ]}>
            <T v="chip" color={on ? 'inverse' : 'primary'} align="center" numberOfLines={1}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Banner + Toast                                                      */
/* ------------------------------------------------------------------ */

export const Banner: React.FC<{
  tone: PillTone;
  text: string;
  /** Glyph in the 36 px tinted circle. Defaults to the tone's icon. */
  icon?: IconName;
  /** Optional second line under the text. */
  sub?: string;
  /** Optional trailing action, e.g. `Retry`. */
  action?: {label: string; onPress: () => void};
  onDismiss?: () => void;
}> = ({tone, text, icon, sub, action, onDismiss}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const tr = useStrings();
  const name = pillStatus(tone);
  const stripe = color.statusText[name];
  const glyph: IconName =
    icon ??
    (name === 'red'
      ? 'alert-triangle'
      : name === 'amber'
        ? 'refresh-cw'
        : name === 'green'
          ? 'check'
          : 'info');
  return (
    <View style={styles.banner}>
      <View style={[styles.bannerIcon, {backgroundColor: color.tint[name]}]}>
        <Icon name={glyph} size={20} color={stripe} />
      </View>
      <View style={styles.bannerText}>
        <T v="h3">{text}</T>
        {sub ? (
          <T v="caption" color="secondary" numberOfLines={1}>
            {sub}
          </T>
        ) : null}
      </View>
      {action ? (
        <Pressable
          onPress={action.onPress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          android_ripple={cardRipple(color)}
          style={state => [styles.bannerAction, pressedStyle('card')(state)]}>
          <T v="btn" color="primary" style={styles.bannerActionLabel}>
            {action.label}
          </T>
        </Pressable>
      ) : null}
      {onDismiss ? (
        <Pressable
          onPress={onDismiss}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={tr('dismiss')}
          android_ripple={ripple(color)}
          style={state => [styles.clearBtn, pressedStyle('card')(state)]}>
          <Icon name="x" size={20} color={color.n600} />
        </Pressable>
      ) : null}
    </View>
  );
};

/**
 * The ink pill. `5 — In-app toast` and `07-flows`' second board draw it with
 * an **action**: an alert glyph, the notification's own title, and an
 * underlined `View` that goes to the screen the notification is about. A toast
 * with no action is the same pill without the word, and it stays
 * `pointerEvents="none"` so it cannot swallow a tap meant for the row behind
 * it.
 */
export const Toast: React.FC<{
  text: string | null;
  overlay?: boolean;
  /** Present ⇒ the pill is tappable and the word is underlined. */
  action?: {label: string; onPress: () => void} | null;
  /** Defaults to the check; the frame's problem toast draws an alert. */
  glyph?: IconName;
}> = ({text, overlay = true, action, glyph = 'check'}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  // Above the hooks that read it: the null-text return below must not move
  // above a hook call.
  const {bottomInset} = useEdges();
  if (!text) return null;
  // The board's pill: 56 min, 16 radius, 20 glyph + 16/22 medium text and
  // action 12 apart, floating 12 above the tab bar. On a screen it floats
  // as an overlay; the Gallery shows the pill itself.
  const body = (
    <>
      <Icon name={glyph} size={20} color={color.onInk} />
      <T v="h3" color="inverse" numberOfLines={1} style={styles.toastText}>
        {text}
      </T>
      {action ? (
        <T v="h3" color="inverse" numberOfLines={1} style={styles.toastAction}>
          {action.label}
        </T>
      ) : null}
    </>
  );
  const pill = action ? (
    <Pressable
      onPress={action.onPress}
      accessibilityRole="button"
      accessibilityLabel={`${text}. ${action.label}`}
      android_ripple={ripple(color)}
      style={state => [styles.toast, pressedStyle('pill')(state)]}>
      {body}
    </Pressable>
  ) : (
    <View style={styles.toast}>{body}</View>
  );
  if (!overlay) return pill;
  // 12 above the tab bar, whatever the bottom inset measures: the bar is a
  // flow sibling `tabBarHeight(inset)` high, so a fixed offset would strand
  // the pill on devices with a home indicator.
  return (
    <View
      pointerEvents={action ? 'box-none' : 'none'}
      style={[styles.toastWrap, {bottom: tabBarHeight(bottomInset) + space.x3}]}>
      {pill}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* BottomSheet (replaces ActionSheet/ReasonSheet visuals)              */
/* ------------------------------------------------------------------ */

export const BottomSheet: React.FC<{
  title?: string;
  children: React.ReactNode;
  onClose: () => void;
  /** Ordered shortest to tallest. Defaults to `['content']`. */
  detents?: Detent[];
  /** The platform sheet is mounted only when visible; this stays true. */
  visible?: boolean;
}> = ({title, children, onClose, detents, visible = true}) => (
  <PlatformSheet
    visible={visible}
    onClose={onClose}
    title={title}
    detents={detents}>
    {children}
  </PlatformSheet>
);

export const BottomSheetAction: React.FC<{
  label: string;
  kind?: 'accent' | 'plain';
  onPress: () => void;
}> = ({label, kind = 'plain', onPress}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const accent = kind === 'accent';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      android_ripple={ripple(color)}
      style={state => [
        styles.sheetAction,
        accent && styles.sheetActionDestructive,
        pressedStyle('row')(state),
      ]}>
      <T v="btn" color={accent ? 'bad' : 'primary'}>
        {label}
      </T>
    </Pressable>
  );
};

/* ------------------------------------------------------------------ */
/* Skeleton                                                            */
/* ------------------------------------------------------------------ */

export const Skeleton: React.FC<{
  h: number;
  w?: number | `${number}%`;
  /**
   * Corner radius. The loading frames draw their blocks at 16; every other
   * skeleton keeps the default 8.
   */
  radius?: number;
}> = ({h, w = '100%', radius: r = slots.skeletonRadius}) => {
  const {color} = useTheme();
  // Sunken blocks — the loading frames.
  return (
    <View
      style={{
        height: h,
        width: w,
        backgroundColor: color.sunken,
        borderRadius: r,
      }}
    />
  );
};

/* ------------------------------------------------------------------ */

/**
 * Layout and colour only. No `fontSize`/`fontFamily` literals here — type
 * comes from `<T>` and the token scales. Everything is on the 4 dp grid.
 *
 * The design's core move: **no elevation anywhere**. Cards are white with a
 * 1 px grey border and a 20 px radius. The page background is white
 * too, so cards are separated by their border, never by a shadow or a fill.
 * The bottom sheet is the single shadow in the whole app.
 */
const makeStyles = (color: Colors) => {
  // Everything resolves through the palette so the dark scheme keeps working.
  // `mono`/`statusTokens` are the light-mode source of truth and are mirrored
  // into `Colors` by src/theme/index.ts.
  return {
    screen: {flex: 1},
    body: {flex: 1},
    bodyGrow: {flexGrow: 1},
    /** The 16 px under the header hairline. See `BodyTop`. */
    bodyTop: {paddingTop: space.x4},
    /** With a toolbar, the toolbar is the first element and owns that 16. */
    bodyTopFlush: {},
    /**
     * The non-scroll branch only. `BodyTop` wraps the body's child, and that
     * child is `flex: 1` (a list, a `ScrollView`, a camera plate) — so the
     * wrapper itself has to be `flex: 1` or that flex resolves against an
     * auto-height parent and the child collapses to nothing. See `BodyTop`.
     */
    bodyTopFill: {flex: 1},

    /* AppHeader — white, hairline under, no shadow. */
    header: {
      backgroundColor: color.paper,
      borderBottomWidth: 1,
      borderBottomColor: color.divider,
      // The header's own bottom padding: 12 under the caption row (root),
      // the label row (child) or the meta row (inverted).
      paddingBottom: space.x3,
      /**
       * Title and caption are one column with a 4 px gap — the whole of the
       * title-to-caption distance, with no caption margin and no line-height
       * padding anywhere. The one-row arrangement overrides this with its own
       * 12 px inline gaps (`headerOneRow`), and the child variant's caption
       * column carries the same 4 (`childHeaderWrap`).
       */
      gap: space.x1,
    },
    headerRow: {
      minHeight: slots.headerRowH,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x3,
    },
    /**
     * The 800 × 360 root header: one 64-tall row, 8 above and below, with the
     * caption and the live word beside the title. Measured on
     * `7 — Home, landscape` and `8 — Racks, landscape`.
     */
    headerOneRow: {paddingTop: 0, paddingBottom: 0, gap: space.x3},
    headerRowOneRow: {minHeight: 48, paddingBottom: 0},
    headerInline: {flexShrink: 1},
    /**
     * The root header's row: `alignItems: flex-start`, so the round buttons sit
     * against the TOP of the title column instead of being centred against its
     * full height. Centring was the other half of the old gap — a 40 disc
     * centred against `title + 4 + caption` hangs 4 px below the caption's box
     * and stretches the row, so the caption cleared a taller box than its own.
     */
    headerRowTop: {alignItems: 'flex-start' as const},
    /** The title on its own line, in the one-row arrangement only. */
    headerText: {
      flex: 1,
      minWidth: 0,
      minHeight: slots.headerRowH,
      justifyContent: 'center' as const,
    },
    /**
     * THE COLUMN: title, then the caption 4 px below it. This is the whole of
     * the title-to-caption distance — no margin, no padding between them, and
     * the line boxes are already tightened to `fontSize + 4` by
     * `headerTextStyle`. The column's height is what the header measures.
     */
    headerColumn: {
      gap: space.x1,
      justifyContent: 'flex-start' as const,
    },
    /** Caption and live word share a line when a screen carries both. */
    headerCaption: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x3,
    },
    /** The tappable live/offline line inside that row. */
    syncHit: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: slots.liveDotGap,
      minHeight: slots.statLabel,
    },
    syncDot: {
      width: slots.liveDot,
      height: slots.liveDot,
      borderRadius: slots.liveDot / 2,
    },

    /* 48 hit area holding a 40 disc that overhangs by 4. */
    iconBtn: {
      width: buttonMetrics.roundHit,
      height: buttonMetrics.roundHit,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    iconBtnSm: {
      width: buttonMetrics.roundHit,
      height: buttonMetrics.roundHit,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      marginRight: -space.x3,
    },
    /* The 40 px bordered disc. */
    roundBtnHit: {
      width: buttonMetrics.roundHit,
      height: buttonMetrics.roundHit,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    roundBtn: {
      width: buttonMetrics.roundButton,
      height: buttonMetrics.roundButton,
      borderRadius: buttonMetrics.roundButton / 2,
      borderWidth: 1,
      borderColor: color.divider,
      backgroundColor: color.paper,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    roundBtnFilled: {
      backgroundColor: color.ink,
      borderColor: color.ink,
    },
    /** Sunken disc, for a sheet close. */
    roundBtnMuted: {
      backgroundColor: color.sunken,
      borderColor: color.sunken,
    },
    /** Transparent disc with a theme-aware on-ink ring, for use on ink. */
    roundBtnOnInk: {
      backgroundColor: 'transparent',
      borderColor: onInkRingFor(color),
    },
    /* Success plate — the green disc on a successful scan read. */
    successPlate: {
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      backgroundColor: color.statusText.green,
    },
    /* Child header — 92 px side slots, caps label centred. */
    childHeaderRow: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      paddingHorizontal: slots.headerPadH,
    },
    /** Flush variant: no bottom padding of its own — a caption row follows
     *  in the same column (see `childHeaderWrap`). */
    childHeaderFlush: {paddingBottom: 0},
    /** Child title + caption in one column with a 4 px gap. The caption
     *  row carries the header's 12 px bottom padding (see
     *  `childCaptionRow`), so the title-to-caption distance is exactly 4. */
    childHeaderWrap: {gap: space.x1},
    childHeaderSide: {
      width: slots.childSide,
      height: slots.headerRowH,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'flex-start' as const,
    },
    childHeaderSideRight: {justifyContent: 'flex-end' as const},
    childHeaderLabel: {flex: 1, alignItems: 'center' as const},
    /** The child's second row: left context, right count. */
    childCaptionRow: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
      gap: space.x3,
      paddingHorizontal: space.x5,
      paddingBottom: space.x3,
    },
    childCaptionSpacer: {flex: 1},
    /* Inverted header — the ink sheet header. */
    /**
     * The ink block, and NO bottom radius — it used to be 24, which drew the
     * detail headers as a rounded black card floating above the body with paper
     * showing in the two corners beside it.
     *
     * That radius was the one place in the app where a full-bleed surface was
     * not full bleed: the block is `color.ink` from edge to edge and runs under
     * the status bar, so the corners exposed the screen behind it and the block
     * read as a card rather than as the top of the page. Nothing else in the app
     * rounds the bottom of a surface that reaches both edges — `radius.card` is
     * for boxes that sit INSIDE the gutter.
     */
    inverted: {
      backgroundColor: color.ink,
      padding: slots.invertedPad,
      gap: slots.invertedGap,
    },
    invertedRow: {
      minHeight: slots.headerRowH,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
    },
    invertedTitle: {
      // Title and caption stack in one column with a 4 px gap wherever
      // they are adjacent inside the ink block.
      gap: space.x1,
    },
    invertedTags: {flexDirection: 'row' as const, gap: space.x2},
    /** The tag row with the gauge hung off its right end. */
    invertedTagRow: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
      gap: space.x3,
      minHeight: slots.tagRow,
    },
    invertedFooter: {
      minHeight: slots.invertedUnitPill,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
      gap: space.x3,
    },
    /** Meta line on ink: a glyph then 13/18 in on-ink secondary (themed, so
        dark mode — where ink flips light — keeps contrast). */
    invertedMetaRow: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x2,
      minWidth: 0,
    },
    invertedMeta: {color: onInkSecondaryFor(color)},
    /** Trailing unit pill: 28 high, 12 sides. */
    invertedPill: {
      height: slots.invertedUnitPill,
      borderRadius: radius.pill,
      backgroundColor: color.paper,
      paddingHorizontal: space.x3,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    /* Notification badge — a red dot, top-right of the disc. */
    bellBadge: {
      position: 'absolute' as const,
      top: 4,
      right: 4,
      minWidth: 20,
      height: 20,
      paddingHorizontal: 5,
      borderRadius: 10,
      backgroundColor: color.badgeAlert,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    headerAction: {
      minHeight: buttonMetrics.roundButton,
      paddingHorizontal: space.x4,
      borderRadius: radius.pill,
      backgroundColor: color.ink,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: space.x2,
    },

    /* Toolbar */
    toolbar: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x2,
      // 16 above (off the header hairline), 12 below (into the body).
      paddingTop: space.x4,
      paddingBottom: space.x3,
      borderBottomWidth: 1,
      borderBottomColor: color.divider,
      backgroundColor: color.paper,
    },
    toolbarSticky: {borderBottomWidth: 1},

    /* Search — 48 high, 16 radius, icon 20 inset 13 left. */
    search: {
      height: buttonMetrics.search,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: slots.buttonGap,
      paddingLeft: slots.searchPadLeft,
      paddingRight: 0,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: color.divider,
      backgroundColor: color.paper,
    },
    searchInput: {flex: 1, minWidth: 0, paddingVertical: 0},
    /** Scan/clear button: a 48 square flush at the field's right edge. */
    searchBtn: {
      width: buttonMetrics.roundHit,
      height: buttonMetrics.roundHit,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    clearBtn: {
      width: buttonMetrics.roundHit,
      height: buttonMetrics.roundHit,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      marginRight: -space.x3,
    },

    /* Chips — 40 high pills, label and count 6 apart, 48 tap target. */
    chipRow: {gap: space.x2, paddingVertical: space.x2},
    /**
     * The frame's chip group: equal shares, no scrolling, NO vertical padding.
     * The board draws the pills as a 40-high row inside a 48-high hit box
     * overhung by 4 (`margin: -4px 0`) — the overhang is hit area, not
     * spacing, so the group is exactly the pills. `12 — All labels` puts them
     * flush at 72 under its 72-high child header, and `13 — List` puts them
     * 200, ten under a search field ending at 190.
     */
    chipGroup: {
      flexDirection: 'row' as const,
      gap: space.x2,
    },
    chipPillEqual: {flex: 1, minWidth: 0},
    /** Scrolling pill: content width, never squeezed, never ellipsis. */
    chipPillScroll: {flexShrink: 0},
    chipPill: {
      height: buttonMetrics.chip,
      paddingHorizontal: buttonMetrics.chipPadding,
      borderRadius: radius.pill,
      borderWidth: 1,
      flexDirection: 'row' as const,
      justifyContent: 'center' as const,
      alignItems: 'center' as const,
      gap: slots.chipGap,
    },
    chipLegacy: {
      minHeight: buttonMetrics.chipHit,
      paddingVertical: space.x2,
      paddingHorizontal: space.x3,
      borderRadius: radius.pill,
      borderWidth: 1,
      justifyContent: 'center' as const,
    },

    /* Card — 20 radius, 1 px border, no shadow. The whole visual system. */
    card: {
      backgroundColor: color.paper,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: color.divider,
      overflow: 'hidden' as const,
    },
    cardGap: {marginBottom: layout.cardGap},
    /** Ink card: same radius, no border. */
    cardInverted: {backgroundColor: color.ink, borderColor: color.ink},
    cardInner: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x3,
    },
    cardStripe: {width: 4, alignSelf: 'stretch' as const},
    cardBody: {flex: 1, minWidth: 0, padding: layout.cardPadding},
    /**
     * Row-list cards: 8 px sides, NO vertical padding — the Rows carry their
     * own 8, so content sits 16 from the card edge and the first/last row
     * touch the card's top/bottom border as the frames draw them.
     */
    cardBodyRows: {paddingHorizontal: space.x2, paddingVertical: 0},

    /* Row — 60 min staff / 72 picker, 12 between icon and text. */
    row: {
      minHeight: slots.rowMin,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: layoutIconToText,
      /**
       * 8 px sides: a Row always sits inside a `hostsRows` Card, whose own 8
       * px takes the content to 16 from the card edge. Vertical padding is
       * what grows a two-line row past its 60 min.
       */
      paddingHorizontal: space.x2,
      /**
       * The trailing slot: a COLUMN, so a pill's `alignSelf: 'flex-start'` means
       * "content width" rather than "top", and `justifyContent: 'center'` puts it
       * on the row's centre line. `flexShrink: 0` keeps the pill its own size and
       * lets the text column be the thing that gives way.
       */
      rowTrail: {
        flexDirection: 'column' as const,
        alignItems: 'flex-start' as const,
        justifyContent: 'center' as const,
        flexShrink: 0,
      },
      paddingVertical: space.x3,
    },
    rowText: {flex: 1, minWidth: 0},
    /** 20 px glyph in a 36 px circle. */
    listIconFrame: {
      width: buttonMetrics.listIconFrame,
      height: buttonMetrics.listIconFrame,
      borderRadius: buttonMetrics.listIconFrame / 2,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      flexShrink: 0,
    },

    numeralWrap: {alignItems: 'flex-end' as const, minWidth: 72},
    /* Stat card — bordered, 16 padding, fixed 18/26/18 rows. */
    stat: {
      flex: 1,
      minWidth: 0,
      backgroundColor: color.paper,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: color.divider,
      padding: layout.cardPadding,
    },
    statLabel: {height: slots.statLabel, justifyContent: 'center' as const},
    statValue: {height: slots.statValue, justifyContent: 'center' as const},
    statUnit: {height: slots.statUnit, justifyContent: 'center' as const},
    /** Equal stat cards, 10 apart — the Home "Today" row. */
    statRow: {flexDirection: 'row' as const, gap: layout.cardGap},
    /**
     * The 130 % / 320 arrangement: a wrapping row whose cards take their own
     * content width, so a long value is never abbreviated to make room and a
     * card that will not fit drops to the next line instead of clipping.
     */
    statRowWrap: {flexWrap: 'wrap' as const, alignItems: 'flex-start' as const},
    statCardWrap: {flex: 0, flexGrow: 0, alignSelf: 'flex-start' as const},

    /* Tag — 24 high, fully rounded, tint fill, 10 px sides (measured). */    /** A floor, not a height — see `rackPill`. */
    pill: {
      minHeight: buttonMetrics.tag,
      paddingHorizontal: buttonMetrics.tagPadding,
      borderRadius: radius.pill,
      justifyContent: 'center' as const,
      alignItems: 'center' as const,
      alignSelf: 'flex-start' as const,
    },
    /** Tags side by side, and the one-per-row fallback at 130 % / 320. */
    tagRow: {flexDirection: 'row' as const, alignItems: 'center' as const},
    tagRowStacked: {flexDirection: 'column' as const, alignItems: 'flex-start' as const},
    tagRowStackedEnd: {flexDirection: 'column' as const, alignItems: 'flex-end' as const},

    /* Rack code — outlined pill. Sides: 10 staff, 16 picker. */
    /**
     * `minHeight` here, never `height`. A rack code is the one string a picker
     * reads off a label and it is never abbreviated, so the pill has to be able
     * to GROW with it: at the 1.3 text ceiling the 32 pt code needs a 61 px line
     * box inside a 52 px slot, and a fixed height silently cut the glyphs off at
     * the top and bottom. A floor renders identically at 100 % (the content is
     * smaller than the floor) and cannot clip at any scale.
     */
    rackPill: {
      borderRadius: radius.pill,
      borderColor: color.ink,
      backgroundColor: color.paper,
      justifyContent: 'center' as const,
      alignItems: 'center' as const,
      alignSelf: 'flex-start' as const,
    },
    /**
     * Rack tag with gauge: pill left, gauge right, both centred on ONE line.
     *
     * The gauge is `inline` here, so the whole band — segments and word side by
     * side — centres against the capsule's midline. `alignItems: 'center'` is what
     * makes that true; with the stacked gauge it put the capsule's centre through
     * the gap between the segments and the word instead.
     */
    rackTagRow: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x2,
    },

    /* Progress — 4 high, radius 2. */
    progressTrack: {
      height: buttonMetrics.progress,
      borderRadius: buttonMetrics.progress / 2,
      backgroundColor: color.n200,
      overflow: 'hidden' as const,
      flexDirection: 'row' as const,
    },
    progressFill: {
      height: buttonMetrics.progress,
      borderRadius: buttonMetrics.progress / 2,
      backgroundColor: color.statusText.green,
    },

    /* Finder plate — 200 high, 20 radius, camera plate. */
    finderPlate: {
      height: slots.finderPlate,
      borderRadius: radius.card,
      backgroundColor: mono.cameraPlate,
      overflow: 'hidden' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    /**
     * Live camera layer: fills the plate above its background, below the
     * reticle/hint overlays. The plate owns the height/radius/clip, so the
     * Camera needs no size of its own. Round 3 #3.
     */
    finderCamera: {
      ...StyleSheet.absoluteFillObject,
    },
    /** 200 x 80 reticle, centred on the plate. */
    reticle: {
      position: 'absolute' as const,
      left: '50%' as const,
      top: '44%' as const,
      width: slots.reticleW,
      height: slots.reticleH,
      marginLeft: -slots.reticleW / 2,
      marginTop: -slots.reticleH / 2,
    },
    /**
     * Live scan line — a child of the RETICLE, not a sibling across the plate.
     *
     * `20 — Scanning` measures it on the reticle's own centre line, running
     * between the two corner arms: the arms sit at y 140 and 219.5 (a 200 × 80
     * reticle) and the line at 179.5, dead centre, inset 12 a side. Positioned
     * against the plate instead it crossed the full 372 of the plate at 39 %,
     * lined up with no corner and sitting 5 % above the reticle's middle —
     * which is what "the line is not in the middle of the corners" was.
     */
    scanLine: {
      position: 'absolute' as const,
      left: space.x3,
      right: space.x3,
      top: '50%',
      marginTop: -1,
      height: 2,
      borderRadius: 1,
      backgroundColor: color.paper,
      opacity: 0.85,
    },
    /** Paused veil over the plate. */
    finderVeil: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(17,17,17,0.6)',
    },
    /** Hint pill, 12 from the bottom of the plate. */
    hintPill: {
      position: 'absolute' as const,
      bottom: space.x3,
      // A floor, not a height — see `rackPill`. The hint is a real sentence and
      // it grows with the user's text size.
      minHeight: slots.hintPill,
      paddingHorizontal: space.x4 - 2,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.5)',
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: space.x2,
    },

    /* Home quick-action tile — 88 white card, 36 disc, title + meta. */
    tileCard: {
      height: buttonMetrics.tileHeight,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: color.divider,
      backgroundColor: color.paper,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: slots.buttonGap,
      paddingHorizontal: space.x4,
    },
    tileDisc: {
      width: buttonMetrics.listIconFrame,
      height: buttonMetrics.listIconFrame,
      borderRadius: buttonMetrics.listIconFrame / 2,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      flexShrink: 0,
    },
    tileText: {flex: 1, minWidth: 0},


    /* FillBar — five 8 px blocks on the grey track, 2 apart. */
    fillWrap: {gap: space.x2, alignItems: 'center' as const},
    /** Beside the rack capsule: one band, so it shares the capsule's centre. */
    fillWrapInline: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x2,
    },
    fillSegs: {flexDirection: 'row' as const, gap: 2},
    fillSeg: {width: 8, height: 8, borderRadius: 2},
    /** Picker gauge segments: 8 x 12. */
    fillSegBig: {width: 8, height: 12, borderRadius: 2},

    /* SectionHeader — 13 pt caps on 0.8 tracking, ink, with 24 above. */
    sectionHeader: {
      paddingTop: space.x6,
      paddingBottom: space.x2,
      gap: 2,
    },
    /**
     * The stacked heading as a ROW, so an accessory has a slot: the title and
     * its caption stacked on the left, the control on the right. Without one it
     * lays out identically to the plain column — the text column takes the
     * width, so nothing shifts.
     */
    sectionHeaderStacked: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x3,
      paddingTop: space.x6,
      paddingBottom: space.x2,
    },
    sectionHeaderText: {flex: 1, minWidth: 0, gap: 2},
    /** `row`: the frame's own 20-high line, title left, count right. */
    /**
     * ...and 16 below itself, which it did not have. Every `row` heading is a
     * LIST heading — it is always followed by rows of cards — and with only the
     * gap above it, the title sat flush on the first card and the two read as
     * one block. `22 — All` draws the group title's line ending at 349 and the
     * next card's border at 364.5: 15.5 below.
     */
    sectionHeaderRow: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
      gap: space.x3,
      minHeight: slots.sectionRowH,
      paddingTop: slots.sectionRowTop,
      paddingBottom: space.x4,
    },
    /** The right slot: the meta and whatever control the heading carries. */
    sectionHeaderRight: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x2,
      flexShrink: 0,
    },

    /* Empty — 66 disc (64 + its 1 px ring), 16/22 title, 20-sided block with
       the action pill 8 under the caption. Measured on every empty frame:
       `8 — Empty`, `13 — No match`, `16 — Start`, `18 — Empty`, `25 — Empty`. */
    empty: {
      flex: 1,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: space.x3,
      paddingVertical: space.x8,
      paddingHorizontal: space.x5,
    },
    emptyDisc: {
      width: slots.emptyDisc,
      height: slots.emptyDisc,
      borderRadius: slots.emptyDisc / 2,
      borderWidth: 1,
      borderColor: color.divider,
      backgroundColor: color.paper,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    emptyAction: {alignSelf: 'stretch' as const, marginTop: space.x2},

    /**
     * Every button's geometry lives in `ui/buttonStyle`, where a test can
     * assert the resolved height and the absence of `flex`. Spreading keeps
     * `styles.primary` and friends working here without a second copy.
     */
    ...buttonStyles(color),
    /** Two-line label stack inside a pill. */
    primaryText: {minWidth: 0},

    disabled: {opacity: 0.55},

    /* BottomBar — white, hairline top, no shadow. */
    bottomBar: {
      backgroundColor: color.paper,
      borderTopWidth: 1,
      borderTopColor: color.divider,
      paddingTop: space.x3,
    },

    /* Field — 52 high, 16 radius, both with and without a trailing node. */
    /** `labelToValue`: 4 between a field's 13/18 label and its box. Measured
   *  on `2 — Sign in`, `15 — New item` and `27 — New user` — every frame with
   *  a labelled field puts the box 4 under the label. */
    fieldGap: {marginTop: space.x1},
    field: {
      height: 52,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: color.divider,
      backgroundColor: color.paper,
      paddingHorizontal: space.x4,
      justifyContent: 'center' as const,
    },
    /**
     * Input box carrying an inside trailing node: the same 52/16 box as
     * `field`. The trailing node is absolutely positioned on the right edge
     * so its size can never grow the box (the sign-in eye made it 72).
     * The text entry keeps clear with `fieldGrowClear`.
     */
    fieldBox: {
      height: 52,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
    },
    fieldGrow: {flex: 1, minWidth: 0, paddingVertical: 0},
    /** Text clearance for the overlaid trailing node (eye width + insets). */
    fieldGrowClear: {paddingRight: 48},
    /** Overlay slot for the trailing node: right edge, vertically centred. */
    fieldTrailing: {
      position: 'absolute' as const,
      right: space.x1,
      top: 0,
      bottom: 0,
      justifyContent: 'center' as const,
      alignItems: 'center' as const,
    },
    fieldFocused: {borderWidth: 2, borderColor: color.ink},
    fieldError: {borderWidth: 2, borderColor: color.statusText.red},
    fieldDisabled: {backgroundColor: color.sunken, borderColor: color.divider},
    /** Error caption: 16 glyph + 13/18 text on an 18 row, 8 apart. */
    fieldErrorRow: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x2,
      minHeight: slots.statLabel,
    },

    /* Stepper — 48 bordered pills, 8 apart, 80-min value cell. */
    stepper: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: slots.stepperGap,
    },
    step: {
      width: buttonMetrics.roundHit,
      height: buttonMetrics.roundHit,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: color.divider,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      backgroundColor: color.paper,
    },
    stepBig: {
      width: buttonMetrics.counterKey,
      height: buttonMetrics.counterKey,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: color.divider,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      backgroundColor: color.paper,
    },
    /**
     * The value cell: 80 minimum, and the number and its unit word 4 apart —
     * `space.x1`, the same gap the card list gives a title and its subheading.
     * The cell's width is the frame's (`slots.stepperValueMin`), so the `−`/`+`
     * keys sit 8 from it either way; the 4 is the space INSIDE, between the two
     * lines of text.
     */
    stepValue: {
      minWidth: slots.stepperValueMin,
      alignItems: 'center' as const,
      gap: space.x1,
    },
    stepValueBig: {
      minWidth: 112,
      alignItems: 'center' as const,
      gap: space.x1,
    },
    /**
     * The typed value: the numeral's own box, so an editable `Stepper` occupies
     * the same space the read-only one did. `minWidth` matches `stepValue` so
     * the `−`/`+` keys do not move when the field gains focus, and `padding: 0`
     * drops the inset Android gives an input — with it, the number sat in a box
     * far taller than its line and pushed the unit word away from it.
     */
    stepInput: {
      minWidth: slots.stepperValueMin,
      padding: 0,
      textAlign: 'center' as const,
    },
    /* Counter keys — four equal 60 pills. */
    counterKeys: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: slots.stepperGap,
    },
    counterKey: {
      flex: 1,
      minWidth: 0,
      height: buttonMetrics.counterKey,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: color.divider,
      backgroundColor: color.paper,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    /* Count box — the picker's 52 readout. */
    countBox: {
      height: buttonMetrics.countBox,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: color.divider,
      backgroundColor: color.paper,
      flexDirection: 'row' as const,
      alignItems: 'baseline' as const,
      justifyContent: 'center' as const,
      gap: 6,
      paddingHorizontal: space.x5,
    },

    /* Segmented — rounded, ink when selected. */
    segmented: {
      height: buttonMetrics.secondaryHeight,
      flexDirection: 'row' as const,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: color.divider,
      backgroundColor: color.paper,
      overflow: 'hidden' as const,
    },
    segment: {
      flex: 1,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      paddingHorizontal: space.x2,
    },
    /** `variant="pills"`: a 48 row of independent 40 pills, 8 apart. */
    pillRow: {
      // A floor, not a height — see `rackPill`, so a segment can grow with its
      // own label instead of being cut by the row around it.
      minHeight: buttonMetrics.secondaryHeight,
      flexDirection: 'row' as const,
      gap: slots.stepperGap,
    },
    pillSeg: {
      flex: 1,
      // A floor, not a height — see `rackPill`.
      minHeight: slots.pillSegH,
      borderRadius: radius.pill,
      borderWidth: 1,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      paddingHorizontal: space.x3,
    },

    /* Banner — bordered card, 16 padding, 12 gaps, 36 icon disc. */
    banner: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x3,
      borderRadius: radius.card,
      backgroundColor: color.paper,
      borderWidth: 1,
      borderColor: color.divider,
      overflow: 'hidden' as const,
      padding: space.x4,
    },
    /** 36 px tinted circle carrying the glyph — the board has no stripe. */
    bannerIcon: {
      width: slots.bannerIcon,
      height: slots.bannerIcon,
      borderRadius: slots.bannerIcon / 2,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    bannerText: {flex: 1, minWidth: 0},
    /** Retry-style action: 48 min, underlined 15/20 label. */
    bannerAction: {
      minHeight: buttonMetrics.roundHit,
      justifyContent: 'center' as const,
    },
    bannerActionLabel: {textDecorationLine: 'underline' as const},
    toastWrap: {
      position: 'absolute' as const,
      left: space.x5,
      right: space.x5,
      zIndex: 30,
    },
    toast: {
      backgroundColor: color.ink,
      borderRadius: slots.toastRadius,
      minHeight: slots.toastMin,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x3,
      paddingLeft: space.x4,
      paddingRight: space.x2,
    },
    toastText: {flex: 1, minWidth: 0},
    /** The frame underlines the action word; nothing else changes. */
    toastAction: {textDecorationLine: 'underline' as const},

    /* BottomSheet — the app's only shadow. */
    sheetRoot: {
      position: 'absolute' as const,
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      zIndex: 20,
      justifyContent: 'flex-end' as const,
    },
    sheetDim: {
      position: 'absolute' as const,
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      backgroundColor: color.scrim,
    },
    sheet: {
      backgroundColor: color.paper,
      borderTopLeftRadius: radius.sheetTop,
      borderTopRightRadius: radius.sheetTop,
      paddingHorizontal: space.x5,
      paddingTop: space.x2,
      shadowColor: color.ink,
      shadowOffset: {width: 0, height: -8},
      shadowOpacity: 0.16,
      shadowRadius: 32,
      elevation: 16,
    },
    sheetHandle: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: color.divider,
      alignSelf: 'center' as const,
      marginBottom: space.x2,
    },
    sheetHead: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
      gap: space.x3,
      marginBottom: space.x2,
    },
    sheetAction: {
      minHeight: buttonMetrics.primaryHeight,
      justifyContent: 'center' as const,
      paddingHorizontal: space.x4,
      borderTopWidth: 1,
      borderTopColor: color.divider,
    },
    /** Destructive sheet action: red label, no fill. */
    sheetActionDestructive: {},
    /** The picker/staff list-icon circle tint is applied by callers. */

    /* Legacy */
    kickerPad: {paddingHorizontal: space.x5, paddingTop: space.x5},
    hair: {height: 1, backgroundColor: color.divider},
    hairThick: {height: 2},
    searchLegacy: {
      paddingHorizontal: space.x5,
      paddingVertical: space.x4,
      borderBottomWidth: 1,
      borderBottomColor: color.divider,
      flexDirection: 'row' as const,
      gap: space.x2,
      alignItems: 'center' as const,
    },
    searchLegacyCompact: {
      paddingHorizontal: 0,
      paddingVertical: space.x2,
      borderBottomWidth: 0,
    },
    searchLegacyFlex: {flex: 1, minWidth: 0},
    dash: {
      margin: space.x4,
      borderRadius: radius.card,
      borderWidth: 1,
      borderStyle: 'dashed' as const,
      borderColor: color.divider,
      padding: space.x4,
    },
    outlineLegacy: {
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: color.ink,
      paddingVertical: space.x5,
      paddingHorizontal: space.x4,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x3,
    },
  };
};
