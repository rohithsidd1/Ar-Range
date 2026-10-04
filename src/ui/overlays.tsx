import React from 'react';
import {useNavigation} from '@react-navigation/native';

import {useAppUi} from '../store/AppStore';
import {BottomSheet, BottomSheetAction, Toast} from './primitives';
import {T} from './T';

/**
 * Global overlays. Keeps the store's `actionSheet` API unchanged —
 * only the rendering moved to the new BottomSheet visuals (handle,
 * h2 title, 56-high action rows, safe-area bottom). Banner
 * auto-dismiss is handled by the store; Toast sits above any
 * BottomBar.
 *
 * The toast is also the one overlay that *does* something: `5 — In-app toast`
 * gives it a `View` on the right, and the store hands over the walk rather
 * than a screen name (`ToastAction.plan`), so the overlay runs the same plan
 * `useGo` would and never resolves a route itself.
 */
export const GlobalOverlays = () => {
  const {toast, toastAction, actionSheet, setActionSheet} = useAppUi();
  const navigation = useNavigation();
  return (
    <>
      {actionSheet ? (
        <BottomSheet
          title={actionSheet.title}
          onClose={() => setActionSheet(null)}>
          <T v="body" color="secondary">
            {actionSheet.body}
          </T>
          {actionSheet.actions.map(a => (
            <BottomSheetAction
              key={a.label}
              label={a.label}
              kind={a.kind === 'accent' ? 'accent' : 'plain'}
              onPress={() => {
                setActionSheet(null);
                a.onPress();
              }}
            />
          ))}
        </BottomSheet>
      ) : null}
      <Toast
        text={toast}
        // A problem notification gets the alert glyph, not the check.
        glyph={toastAction ? 'alert-triangle' : 'check'}
        action={
          toastAction
            ? {
                label: toastAction.label,
                onPress: () => {
                  const {plan} = toastAction;
                  if (plan.kind === 'nested') {
                    navigation.navigate(plan.tab as never, {
                      screen: plan.screen,
                      params: plan.params,
                    } as never);
                  } else {
                    navigation.navigate(plan.name as never, plan.params as never);
                  }
                },
              }
            : null
        }
      />
    </>
  );
};
