import React, {useState} from 'react';
import {Pressable, ScrollView, Text, View} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {reportError} from '../lib/report';
import {useAppData} from '../store/AppStore';
import {font, useThemedStyles, type Colors} from '../theme';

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
      <Text style={styles.title}>Something broke on this screen.</Text>
      <ScrollView style={styles.box}>
        <Text style={styles.msg}>{error.message}</Text>
      </ScrollView>
      <Pressable onPress={copy} style={styles.btn}>
        <Text style={styles.btnText}>{copied ? 'COPIED' : 'COPY'}</Text>
      </Pressable>
      <Pressable onPress={goHome} style={styles.btn}>
        <Text style={styles.btnText}>GO HOME</Text>
      </Pressable>
      <Pressable onPress={reloadData} style={styles.btn}>
        <Text style={styles.btnText}>RELOAD DATA</Text>
      </Pressable>
      <Text style={styles.screen}>{screen}</Text>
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
    padding: 18,
    justifyContent: 'center',
    gap: 10,
  },
  title: {
    fontFamily: font.extraBold,
    fontSize: 20,
    lineHeight: 24,
    color: color.ink,
  },
  box: {
    maxHeight: 160,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.paper,
    padding: 10,
  },
  msg: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: color.n800,
  },
  btn: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: color.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  btnText: {
    fontFamily: font.extraBold,
    fontSize: 13,
    letterSpacing: 0.6,
    color: color.ink,
  },
  screen: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n600,
    marginTop: 6,
  },
});
