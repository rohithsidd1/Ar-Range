import {useEffect} from 'react';
import {useNavigation} from '@react-navigation/native';

import {statusBarStyleForInk} from '../platform/navigation';
import {useTheme} from '../theme';

/**
 * THE iOS HALF OF THE STATUS BAR.
 *
 * `platform/systemBars.tsx` owns the Android half and `platform/edges.ts`
 * explains why there are two: the status bar has exactly one owner, and this app
 * chose `react-native-screens`, which on iOS reads a SCREEN's `statusBarStyle`
 * OPTION. The per-screen registry is the Android window flag, and `edges.ts` says
 * outright that "iOS ignores it".
 *
 * So a screen whose top is the ink block has to say so in its OPTIONS, and the
 * option is computed per screen from the palette — `navigation.ts` has always
 * answered "dark glyphs on a light page", which is right for every screen except
 * the four that draw ink at the top. Those got dark glyphs on a black header:
 * an invisible clock, an invisible battery, on both platforms.
 *
 * Why it is safe to push after mount: `RNSScreen.mm` applies `statusBarStyle`
 * when the props CHANGE, not only when the screen mounts, so `setOptions` in an
 * effect is enough — the navigator's first answer is corrected a tick later
 * rather than never.
 *
 * Why the glyph style is the INVERSE of the page's: the ink block IS
 * `color.ink`, which is the page's own ink — the one surface in the app that is
 * the opposite lightness of everything below it. So in the light theme the
 * block is near-black and wants light glyphs, and in the dark theme it is
 * near-white and wants dark ones. That is `statusBarStyleForInk`, and it is the
 * same answer in both themes for the same reason.
 */
export const useInkHeaderStatusBar = (inkHeader: boolean): void => {
  const {color} = useTheme();
  const navigation = useNavigation();
  const style = inkHeader ? statusBarStyleForInk(color) : null;
  useEffect(() => {
    // `null` leaves the navigator's own answer alone, which is the right one for
    // every screen that does not draw ink at the top.
    if (!style) return;
    navigation.setOptions({statusBarStyle: style} as never);
  }, [navigation, style]);
};
