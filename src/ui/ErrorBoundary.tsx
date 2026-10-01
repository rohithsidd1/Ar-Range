import React, {useState} from 'react';
import {ScrollView, View} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {reportError} from '../lib/report';
import {useAppData} from '../store/AppStore';
import {useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {SecondaryButton} from './primitives';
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
    setCopied(true);
  };

  const goHome = () => {
    onClear();
    const name = app.isPickerOnly() ? 'PickerHome' : 'Home';
    navigation.reset({index: 0, routes: [{name}]});
  };

  const reloadData = () => {
    onClear();
    void app.refreshCloud();
  };

  return (
    <View style={styles.root}>
      <T v="h2">Something broke on this screen.</T>
      <ScrollView style={styles.box}>
        <T v="mono">{error.message}</T>
      </ScrollView>
      <SecondaryButton
        label={copied ? 'Copied' : 'Copy'}
        onPress={copy}
      />
      <SecondaryButton label="Go home" onPress={goHome} />
      <SecondaryButton label="Reload data" onPress={reloadData} />
      <T v="caption" color="secondary">
        {screen}
      </T>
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
    gap: space.x2,
    padding: space.x4,
    justifyContent: 'center' as const,
  },
  box: {
    maxHeight: 160,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.paper,
    padding: space.x2,
  },
});
