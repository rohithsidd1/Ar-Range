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

import {useAppData} from '../store/AppStore';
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
  useTheme,
  useThemedStyles,
  type Colors,
} from '../theme';
import {
  border,
  buttonMetrics,
  fillSegments,
  layout,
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

/* ------------------------------------------------------------------ */
/* Design constants that are not on the 4 dp grid.                      */
/* ------------------------------------------------------------------ */

/** Icon-to-text gap inside a row. */
const layoutIconToText = 12;

/** Ring for a round button sitting on an ink surface. Measured 45 % white. */
const onInkRing = 'rgba(255,255,255,0.45)';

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
        compact
      />
      {captionLeft || captionRight ? (
        <View style={styles.childCaptionRow}>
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
            accessibilityLabel={syncState.kind === 'offline' ? 'Retry sync' : undefined}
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
                  ? `Live · ${syncState.clock}`
                  : syncState.kind === 'syncing'
                    ? 'Syncing…'
                    : 'Offline · tap to retry')}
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
      {onBack ? <RoundButton icon="chevron-left" onPress={onBack} label="Back" /> : null}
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
            label={`${bell.count} unread notifications`}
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
            <RoundButton icon="chevron-left" onPress={onBack} label="Back" />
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
              accessibilityLabel={syncState.kind === 'offline' ? 'Retry sync' : undefined}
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
                    ? `Live · ${syncState.clock}`
                    : syncState.kind === 'syncing'
                      ? 'Syncing…'
                      : 'Offline · tap to retry')}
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
                label={`${bell.count} unread notifications`}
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
 */
const BodyTop: React.FC<{flush?: boolean; children: React.ReactNode}> = ({
  flush,
  children,
}) => {
  const styles = useThemedStyles(makeStyles);
  return <View style={flush ? styles.bodyTopFlush : styles.bodyTop}>{children}</View>;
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
  // The system-bar style is declared here, by the screen, and applied in one
  // place at the root — see `platform/systemBars.tsx`. `dark` is the one prop
  // that says which surface the top of this window is.
  // An embedded screen declares nothing: its host already declared the surface
  // for this window, and two declarations would have the last one win.
  useScreenBars(dark ? 'dark' : 'light', !embedded);
  const liveOn = !!live;
  const internal = useLiveReload(liveOn && !list, mode);
  const {onReload, busy, failed, syncBit} = liveState ?? internal;
  const app = useAppData();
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
  const navSub = [sub, liveOn ? syncBit : ''].filter(Boolean).join(' · ');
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
                      paddingHorizontal: listPad.horizontal ?? gutter,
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
        {paddingHorizontal: gutter, paddingBottom: clearance},
      ]}
      {...scrollDefaults}
      refreshControl={refreshControl}>
      <BodyTop flush={hasToolbar}>{bodyContent}</BodyTop>
    </ScrollView>
  ) : (
    <View
      style={[
        styles.body,
        contentColumnStyle(contentMax),
        list && contentPadding
          ? null
          : {paddingHorizontal: gutter, paddingBottom: clearance},
      ]}>
      <BodyTop flush={hasToolbar}>{bodyContent}</BodyTop>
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
}> = ({value, onChange, placeholder, onScan}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  // 48 high, 16 radius, icon 20 at 13 left. The scan/clear button is a 48
  // square sitting flush at the right edge — the board's 47 px text reserve —
  // replacing the clear affordance while the field is empty.
  return (
    <View style={styles.search}>
      <Icon name="search" size={20} color={color.n600} />
      <TextInput
        value={value}
        onChangeText={onChange}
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
          accessibilityLabel="Clear search"
          android_ripple={ripple(color)}
          style={state => [styles.searchBtn, pressedStyle('pill')(state)]}>
          <Icon name="x" size={20} color={color.n600} />
        </Pressable>
      ) : onScan ? (
        <Pressable
          onPress={onScan}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Scan"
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
  /** Ink card for dark-on-light blocks. Borderless, radius kept. */
  inverted?: boolean;
  /**
   * Draw the trailing chevron. Defaults to true whenever the card navigates,
   * which is every card in the design that has one. A screen whose frame puts
   * the chevron somewhere else — beside the count, on `9 — Rack detail`'s
   * contents card — sets this false and draws its own, so the 8 px gap the
   * frame uses is the gap it gets.
   */
  chevron?: boolean;
  children: React.ReactNode;
}> = ({onPress, emphasis = 'none', bleed, gapless, hostsRows, scale, inverted, chevron, children}) => {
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
        ]}>
        {children}
      </View>
      {onPress && chevron !== false ? (
        <Icon name="chevron-right" size={20} color={color.n600} />
      ) : null}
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
  // The chevron sits top-right when the row has a bottom (sub) row to clear,
  // centred to the title when the row is a single line.
  const chevron = onPress ? (
    <View style={sub ? styles.rowChevronTop : styles.rowChevron}>
      <Icon name="chevron-right" size={20} color={color.n600} />
    </View>
  ) : null;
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
      {trailing}
      {chevron}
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
}> = ({text, tone = 'neutral', outline, onInk, onPress, a11yLabel, onTextLayout}) => {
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
          ? {backgroundColor: 'transparent', borderWidth: 1, borderColor: onInkRing}
          : outline
            ? {backgroundColor: color.paper, borderWidth: 1, borderColor: color.ink}
            : {backgroundColor: color.tint[name]},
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
export const PillRow: React.FC<{
  items: Array<{text: string; tone?: PillTone}>;
  /** Gap between the tags, and between them once stacked. */
  gap?: number;
}> = ({items, gap = space.x2}) => {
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
  const total =
    widths.reduce((n, w) => n + w, 0) +
    items.length * buttonMetrics.tagPadding * 2 +
    gap * Math.max(0, items.length - 1);
  // Only once both the box and the labels have reported: before that a zero
  // width would read as "fits" and the row would stay a row it cannot keep.
  const stacked = box > 0 && widths.length === items.length && total > box;
  return (
    <View
      onLayout={e => setBox(e.nativeEvent.layout.width)}
      style={[styles.tagRow, {gap}, stacked && styles.tagRowStacked]}>
      {items.map((it, i) => (
        <Pill
          key={it.text}
          text={it.text}
          tone={it.tone}
          onTextLayout={measure(i)}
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
const FILL_WORDS = ['Empty', 'Low', 'Half', 'High', 'Full'] as const;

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
}> = ({level, showWord, wordOverride, big, scale = 'staff', onInk, onPress}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const levelColor = onInk ? color.paper : fillLevelColor(color, level);
  const track = onInk ? 'rgba(255,255,255,0.25)' : color.n200;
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
    <View style={styles.fillWrap}>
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
          {wordOverride ?? FILL_WORDS[level]}
        </T>
      ) : null}
    </View>
  );
  if (!onPress) return gauge;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Set fill"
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
  /** `row` only: the gap above the row. 14 in the list groups, 8 on the
   *  archive block of `10 — Edit, archive blocked`. */
  top?: number;
}> = ({title, meta, scale = 'staff', row, top}) => {
  const styles = useThemedStyles(makeStyles);
  if (row) {
    return (
      <View style={[styles.sectionHeaderRow, top === undefined ? null : {paddingTop: top}]}>
        {/* The `section` role, not `label`: every group title the frames draw —
            `Zone A`, `Contents`, `Page 1 of 25` — is 15/20 medium in sentence
            case. The caps `child` role is the header and the picker kicker. */}
        <T v="section" scale={scale} color="primary" numberOfLines={1}>
          {title}
        </T>
        {meta ? (
          <T v="caption" scale={scale} color="secondary" numberOfLines={1}>
            {meta}
          </T>
        ) : null}
      </View>
    );
  }
  return (
    <View style={styles.sectionHeader}>
      <T v="section" scale={scale} color="primary" numberOfLines={1}>
        {title}
      </T>
      {meta ? (
        <T v="caption" scale={scale} color="secondary" numberOfLines={1}>
          {meta}
        </T>
      ) : null}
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
  title = 'No internet',
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.empty}>
      <View style={styles.emptyDisc}>
        <Icon name="wifi-off" size={slots.emptyIcon} color={color.statusText.red} />
      </View>
      <T v="h3" align="center">
        {title}
      </T>
      <T v="caption" color="secondary" align="center">
        {synced}
      </T>
      <View style={styles.emptyAction}>
        <PrimaryButton label="Tap to retry" onPress={onRetry} icon="refresh-cw" />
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
  const styles = useThemedStyles(makeStyles);
  // Three columns — 92 px sides, centred caps label between — with 20 sides
  // and 12 below, as the board draws the child header. `compact` drops the
  // 12 below when a caption row follows in the same column.
  return (
    <View
      style={[styles.header, {paddingTop: topInset}, styles.childHeaderRow, compact && styles.childHeaderFlush]}>
      <View style={styles.childHeaderSide}>
        <RoundButton icon={closeIcon} onPress={onClose} label="Close" />
      </View>
      <View style={styles.childHeaderLabel}>
        <T v="label" color="primary" align="center" numberOfLines={1}>
          {label}
        </T>
      </View>
      <View style={[styles.childHeaderSide, styles.childHeaderSideRight]}>
        {onMore ? (
          <RoundButton icon={moreIcon} onPress={onMore} label={moreLabel} />
        ) : (
          <View style={styles.iconBtn} />
        )}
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
  const styles = useThemedStyles(makeStyles);
  // Ink block, 24 bottom radius, 20 padding, 12 gaps: 40 button row, 24/30
  // title in two lines, tag row, then the 28 meta row with its unit pill.
  return (
    <View style={[styles.inverted, {paddingTop: slots.invertedPad + topInset}]}>
      <View style={styles.invertedRow}>
        {onBack ? (
          <RoundButton icon="chevron-left" onPress={onBack} label="Back" onInk />
        ) : (
          <View style={styles.iconBtn} />
        )}
        <Stack direction="row" gap="x3">
          {actions?.map(a => (
            <RoundButton key={a.label} icon={a.icon} onPress={a.onPress} label={a.label} onInk />
          ))}
          {onMore ? (
            <RoundButton icon="info" onPress={onMore} label="More" onInk />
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
              <Icon name={metaIcon} size={buttonMetrics.roundIcon} color={mono.disabled} />
            ) : null}
            <T v="caption" numberOfLines={1} style={styles.invertedMeta}>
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
   * hairline) and `destructive` (white + hairline with a red label). Only the
   * label changes on destructive — the pill is deliberately not red.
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
              <T v="btn2" color="inverse" align="center" numberOfLines={1}>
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
 * 48 px hit area that overhangs by 4. Header actions, row chevrons and the
 * sheet close all use this.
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
        onInk && styles.roundBtnOnInk,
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
              ? onInkToken.text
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
const rackCodeStyle = (h: number) => {
  const off = pillCentring.offset(h, 32);
  return {
    includeFontPadding: false,
    ...(off !== 0 ? {marginTop: off} : null),
  };
};

/**
 * The rack code as an outlined pill — 28 high on staff, 52 on picker.
 * This is the app's most recognisable element.
 *
 * Ring widths, measured on the Components board: 1 px staff, 2 px picker.
 * The designer's token board declares 3 px, which renders nowhere — see
 * `borders.rackCodePill` in `design/tokens/ar-range-tokens.json`, which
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
          height: h,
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
            ? rackCodeStyle(h)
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
      accessibilityLabel="Photo"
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
          </View>
          {state === 'live' ? <View style={styles.scanLine} /> : null}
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

/**
 * Gun plate — the gun card: 48 mic disc, 16/22 name, LIVE/OFF tag and the
 * 13/18 hint. The listening state is the tag, nothing else.
 */
export const GunPlate: React.FC<{
  title: string;
  listening: boolean;
  hint: string;
}> = ({title, listening, hint}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card>
      <View style={styles.gunPlate}>
        <View style={[styles.gunDisc, {backgroundColor: color.ink}]}>
          <Icon name="mic" size={20} color={color.onInk} />
        </View>
        <View style={styles.gunText}>
          <T v="h3" numberOfLines={1}>
            {title}
          </T>
          <Pill text={listening ? 'LIVE' : 'OFF'} tone={listening ? 'ok' : 'neutral'} />
        </View>
        <T v="caption" color="secondary" numberOfLines={1}>
          {hint}
        </T>
      </View>
    </Card>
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
 * The five-item tab bar — green icon, label and a 4 px dot for the active
 * item. The board specimen for the shell's own bar: same metrics
 * (`tabMetrics`), driven by props instead of navigation state so the Gallery
 * can show every state. The shell renders `platform/TabBar`.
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
                color={on ? color.statusText.green : color.n700}
              />
            </View>
            <T
              v="tab"
              color={on ? 'ok' : 'secondary'}
              align="center"
              numberOfLines={1}
              style={tabBarStyles.label}>
              {it.label}
            </T>
            <View
              style={[
                tabBarStyles.dot,
                {
                  backgroundColor: on ? color.statusText.green : 'transparent',
                },
              ]}
            />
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

export const Stepper: React.FC<{
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  big?: boolean;
  /** Unit under the value, 13/18 — the board's `18 units` cell. */
  unit?: string;
}> = ({value, onChange, min, max, step = 1, big, unit}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const timer = useRef<(() => void) | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const stop = () => {
    timer.current?.();
    timer.current = null;
  };
  const btn = (dir: 1 | -1, glyph: IconName, a11y: string) => (
    <Pressable
      onPress={() => onChange(clamp(value + dir * step))}
      onLongPress={() => {
        timer.current = repeat(() => onChange(clamp(value + dir * step)));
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
  return (
    <View style={styles.stepper}>
      {btn(-1, 'minus', 'Decrease')}
      <View style={big ? styles.stepValueBig : styles.stepValue}>
        <T
          v={big ? 'hero' : 'numeral'}
          align="center"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}>
          {value.toLocaleString('en-IN')}
        </T>
        {unit ? (
          <T v="caption" color="secondary" align="center" numberOfLines={1}>
            {unit}
          </T>
        ) : null}
      </View>
      {btn(1, 'plus', 'Increase')}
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
 * pills 8 apart with no outer ring (`20 — Line editor`'s Boxes/Units,
 * `20 — Scanning`'s Camera/Gun).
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
          accessibilityLabel="Dismiss"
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
    /** Transparent disc with a 45 % white ring, for use on ink. */
    roundBtnOnInk: {
      backgroundColor: 'transparent',
      borderColor: onInkRing,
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
    inverted: {
      backgroundColor: color.ink,
      borderBottomLeftRadius: radius.invertedHeaderBottom,
      borderBottomRightRadius: radius.invertedHeaderBottom,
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
    /** Meta line on ink: a glyph then 13/18 in disabled grey. */
    invertedMetaRow: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: space.x2,
      minWidth: 0,
    },
    invertedMeta: {color: mono.disabled},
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
      paddingVertical: space.x3,
    },
    rowText: {flex: 1, minWidth: 0},
    /** Chevron centred to a single-line row. */
    rowChevron: {justifyContent: 'center' as const},
    /** Chevron top-right when the row has a bottom (sub) row. */
    rowChevronTop: {alignSelf: 'flex-start' as const},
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

    /* Tag — 24 high, fully rounded, tint fill, 10 px sides (measured). */    pill: {
      height: buttonMetrics.tag,
      paddingHorizontal: buttonMetrics.tagPadding,
      borderRadius: radius.pill,
      justifyContent: 'center' as const,
      alignItems: 'center' as const,
      alignSelf: 'flex-start' as const,
    },
    /** Tags side by side, and the one-per-row fallback at 130 % / 320. */
    tagRow: {flexDirection: 'row' as const, alignItems: 'center' as const},
    tagRowStacked: {flexDirection: 'column' as const, alignItems: 'flex-start' as const},

    /* Rack code — outlined pill. Sides: 10 staff, 16 picker. */
    rackPill: {
      borderRadius: radius.pill,
      borderColor: color.ink,
      backgroundColor: color.paper,
      justifyContent: 'center' as const,
      alignItems: 'center' as const,
      alignSelf: 'flex-start' as const,
    },
    /** Rack tag with gauge: pill left, gauge + word right, centred. */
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
    /** Live scan line. */
    scanLine: {
      position: 'absolute' as const,
      left: space.x3 - 2,
      right: space.x3 - 2,
      top: '39%' as const,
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
      height: slots.hintPill,
      paddingHorizontal: space.x4 - 2,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.5)',
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: space.x2,
    },

    /* Gun plate — mic disc, name + tag, hint. */
    gunPlate: {alignItems: 'center' as const, gap: space.x2},
    gunDisc: {
      width: buttonMetrics.roundHit,
      height: buttonMetrics.roundHit,
      borderRadius: buttonMetrics.roundHit / 2,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    gunText: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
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
    /** `row`: the frame's own 20-high line, title left, count right. */
    sectionHeaderRow: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
      gap: space.x3,
      minHeight: slots.sectionRowH,
      paddingTop: slots.sectionRowTop,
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
    stepValue: {minWidth: slots.stepperValueMin, alignItems: 'center' as const},
    stepValueBig: {minWidth: 112, alignItems: 'center' as const},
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
      height: buttonMetrics.secondaryHeight,
      flexDirection: 'row' as const,
      gap: slots.stepperGap,
    },
    pillSeg: {
      flex: 1,
      height: slots.pillSegH,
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
