import React, {useState} from 'react';
import {View} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {errorFingerprint} from '../lib/errorCode';
import {reportError} from '../lib/report';
import {tapLight} from '../platform';
import {useAppData} from '../store/AppStore';
import {useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {BottomBar, EmptyState, PrimaryButton, RoundButton} from './primitives';
import {sharedTr} from '../i18n/langStore';
import {T} from './T';

/**
 * Copy for this screen, in the active language.
 *
 * `4 — Something broke` wraps the whole app, the store's provider included, so
 * it cannot use `useStrings` either. It reads the same module cache the other
 * two pre-store screens do — see `src/i18n/langStore.ts` — and falls back to
 * English on a cold start, which is the right answer for a crash screen: the
 * message that matters is the stack trace underneath, which is never
 * translated.
 */
const KEYS = {
  title: 'crashTitle',
  body: 'crashBody',
  copy: 'crashCopy',
  copied: 'crashCopied',
  home: 'homeWord',
  reload: 'reloadWord',
} as const;

export const crashStrings = () => ({
  title: sharedTr(KEYS.title),
  // The design's promise, verbatim: work is saved before the screen failed,
  // so the copy reassures first and never asks the user to do anything risky.
  body: sharedTr(KEYS.body),
  copy: sharedTr(KEYS.copy),
  copied: sharedTr(KEYS.copied),
  home: sharedTr(KEYS.home),
  reload: sharedTr(KEYS.reload),
});

type BoundaryProps = {
  screen: string;
  children: React.ReactNode;
};

type BoundaryState = {
  error: Error | null;
  /** When the screen failed — the card shows it as HH:MM, as drawn. */
  errorAt: number | null;
};

export class ErrorBoundary extends React.Component<
  BoundaryProps,
  BoundaryState
> {
  state: BoundaryState = {error: null, errorAt: null};

  static getDerivedStateFromError(error: Error): BoundaryState {
    return {error, errorAt: Date.now()};
  }

  componentDidCatch(error: Error): void {
    reportError(error, {screen: this.props.screen});
  }

  private clear = () => this.setState({error: null, errorAt: null});

  render() {
    if (!this.state.error) {
      return this.props.children;
    }
    return (
      <BoundaryFallback
        error={this.state.error}
        errorAt={this.state.errorAt ?? Date.now()}
        onClear={this.clear}
      />
    );
  }
}

const BoundaryFallback: React.FC<{
  error: Error;
  errorAt: number;
  onClear: () => void;
}> = ({error, errorAt, onClear}) => {
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [copied, setCopied] = useState(false);

  const copy = () => {
    Clipboard.setString(`${error.message}\n${error.stack ?? ''}`);
    tapLight();
    setCopied(true);
  };

  // `ERR-XXXX`, a fingerprint of the error's name and message: the same
  // crash always prints the same code, so it can be quoted. The message stays
  // on the card underneath it, and COPY takes the stack.
  const code = errorFingerprint(error);

  const clock = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    numberingSystem: 'latn',
  }).format(new Date(errorAt));

  /** The slice `goHome` needs from a navigator, root or otherwise. */
type ResettableNavigation = {
  reset: (state: never) => void;
  getParent: () => ResettableNavigation | undefined;
};

const goHome = () => {
    onClear();
    // The ROOT navigator, not this screen's. `useNavigation()` returns the
    // NEAREST navigator, which for a tab root is the tab navigator — and it
    // has no `Tabs` (or, under the old stack-per-tab shell, no `Home`) route,
    // so a reset aimed at it is silently invalid and GO HOME did nothing.
    // Walking to the top of the tree makes the reset mean the same thing from
    // a tab root, a root detail and the picker.
    let root = navigation as unknown as ResettableNavigation;
    for (
      let parent = root.getParent();
      parent;
      parent = root.getParent()
    ) {
      root = parent;
    }
    if (app.isPickerOnly()) {
      root.reset({index: 0, routes: [{name: 'PickerHome'}]} as never);
      return;
    }
    // Tabs inside one root stack: home is the Home tab inside Tabs.
    root.reset({
      index: 0,
      routes: [{name: 'Tabs', params: {screen: 'HomeTab'}}],
    } as never);
  };

  const reloadData = () => {
    onClear();
    void app.refreshCloud();
  };

  const s = crashStrings();

  // Matched to `4 — Something broke` in `design/pages/04-shared.html`
  // (render: `design/renders/step6/04-something-broke.png`): the 64 disc,
  // 16/22 title, 13/18 sub, then the bordered card with the error code and
  // the time beside the 40 copy disc, and the white Home + ink Reload pills.
  return (
    <View style={styles.root}>
      <EmptyState
        icon="alert-triangle"
        title={s.title}
        body={s.body}
      />

      <View style={styles.card}>
        <View style={styles.cardText}>
          <T v="amount">{code}</T>
          <T v="caption" color="secondary" numberOfLines={1}>
            {clock}
          </T>
          {/* The full message, below the code: the code identifies the crash,
              this says what it was. Not truncated — a bug report needs the
              whole sentence, and `COPY` carries the stack with it. */}
          <T v="mono" color="secondary" style={styles.cardMessage}>
            {error.message}
          </T>
        </View>
        <RoundButton
          icon="copy"
          label={copied ? s.copied : s.copy}
          muted
          onPress={copy}
        />
      </View>

      <BottomBar>
        <View style={styles.actions}>
          <View style={styles.action}>
            <PrimaryButton
              variant="outline"
              label={s.home}
              onPress={goHome}
            />
          </View>
          <View style={styles.action}>
            <PrimaryButton
              label={s.reload}
              onPress={reloadData}
            />
          </View>
        </View>
      </BottomBar>
    </View>
  );
};

export const withBoundary = <P extends object>(
  Screen: React.ComponentType<P>,
  screenName: string,
): React.FC<P> => {
  const Wrapped: React.FC<P> = props => (
    <ErrorBoundary screen={screenName}>
      <Screen {...props} />
    </ErrorBoundary>
  );
  Wrapped.displayName = `withBoundary(${screenName})`;
  return Wrapped;
};

const makeStyles = (color: Colors) => ({
  root: {
    flex: 1,
    backgroundColor: color.ground,
    gap: space.x3,
    paddingHorizontal: space.x5,
    justifyContent: 'space-between' as const,
    paddingBottom: space.x6,
  },
  /** The error-code card: code + time with the copy disc. */
  card: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.paper,
    padding: space.x4,
  },
  cardText: {flex: 1, minWidth: 0, gap: space.x1},
  /** 8 above the message: `labelToValue`, the gap under a field's label. */
  cardMessage: {marginTop: space.x2},
  actions: {flexDirection: 'row' as const, gap: space.x3},
  action: {flex: 1},
});
