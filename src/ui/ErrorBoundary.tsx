import React, {useState} from 'react';
import {View} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {reportError} from '../lib/report';
import {tapLight} from '../platform';
import {useAppData} from '../store/AppStore';
import {useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {BottomBar, PrimaryButton, RoundButton, SecondaryButton} from './primitives';
import {T} from './T';

type BoundaryProps = {
  screen: string;
  children: React.ReactNode;
};

type BoundaryState = {
  error: Error | null;
};

export class ErrorBoundary extends React.Component<
  BoundaryProps,
  BoundaryState
> {
  state: BoundaryState = {error: null};

  static getDerivedStateFromError(error: Error): BoundaryState {
    return {error};
  }

  componentDidCatch(error: Error): void {
    reportError(error, {screen: this.props.screen});
  }

  private clear = () => this.setState({error: null});

  render() {
    if (!this.state.error) {
      return this.props.children;
    }
    return (
      <BoundaryFallback
        screen={this.props.screen}
        error={this.state.error}
        onClear={this.clear}
      />
    );
  }
}

const BoundaryFallback: React.FC<{
  screen: string;
  error: Error;
  onClear: () => void;
}> = ({screen, error, onClear}) => {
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

  /** Short, stable, copyable: first four hex groups of the stack, or the head. */
  const code = (() => {
    const frames = (error.stack ?? '').split('\n').slice(1, 5);
    const hash = frames
      .map(f => (f.match(/at\s+(\S+)/)?.[1] ?? '').split('.').pop() ?? '')
      .join('')
      .replace(/[^a-z0-9]/gi, '')
      .slice(0, 4)
      .toUpperCase();
    return hash.length === 4 ? `ERR-${hash}` : 'ERR-0000';
  })();

  const goHome = () => {
    onClear();
    const name = app.isPickerOnly() ? 'PickerHome' : 'Home';
    navigation.reset({index: 0, routes: [{name}]});
  };

  const reloadData = () => {
    onClear();
    void app.refreshCloud();
  };

  // The design's promise, verbatim: work is saved before the screen failed,
  // so the copy reassures first and never asks the user to do anything risky.
  return (
    <View style={styles.root}>
      <View style={styles.centre}>
        <RoundButton icon="alert-triangle" label="Something broke" onPress={noop} />
        <T v="h3" align="center">
          Something broke
        </T>
        <T v="body" align="center" color="secondary">
          Your work is saved
        </T>
      </View>

      <View style={styles.card}>
        <View style={styles.cardText}>
          <T v="amount">{code}</T>
          <T v="caption" color="secondary" numberOfLines={1}>
            {error.message}
          </T>
        </View>
        <RoundButton
          icon="square"
          label={copied ? 'Copied' : 'Copy details'}
          muted
          onPress={copy}
        />
      </View>

      <T v="caption" color="secondary" align="center" numberOfLines={1}>
        {screen}
      </T>

      <BottomBar>
        <View style={styles.actions}>
          <View style={styles.action}>
            <SecondaryButton label="Home" onPress={goHome} />
          </View>
          <View style={styles.action}>
            <PrimaryButton label="Reload" onPress={reloadData} />
          </View>
        </View>
      </BottomBar>
    </View>
  );
};

/** The alert icon in the fallback is decorative: there is nothing to do. */
const noop = () => {};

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
  centre: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: space.x3,
  },
  /** The error-code card: the design shows code + time with a copy button. */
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
  cardText: {flex: 1, minWidth: 0},
  actions: {flexDirection: 'row' as const, gap: space.x3},
  action: {flex: 1},
});
