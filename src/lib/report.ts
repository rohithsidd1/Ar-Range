// Error reporting. console.error in dev; a no-op in release until a real
// crash reporter is wired in.

export const reportError = (
  error: unknown,
  context?: {screen?: string; meId?: string},
): void => {
  if (__DEV__) {
    const where = context?.screen ?? 'unknown screen';
    const who = context?.meId ? ` me=${context.meId}` : '';
    console.error(`[report] ${where}${who}`, error);
  }
  // hook Sentry/Crashlytics here, e.g.
  //   Sentry.captureException(error, {extra: {screen: context?.screen, meId: context?.meId}});
};

type GlobalHandler = (error: Error, isFatal?: boolean) => void;

export const installGlobalHandler = (): void => {
  const g = globalThis as {
    ErrorUtils?: {
      setGlobalHandler?: (handler: GlobalHandler) => void;
      getGlobalHandler?: () => GlobalHandler;
    };
  };
  const utils = g.ErrorUtils;
  if (!utils || typeof utils.setGlobalHandler !== 'function') {
    return;
  }
  const defaultHandler = typeof utils.getGlobalHandler === 'function'
    ? utils.getGlobalHandler()
    : null;
  utils.setGlobalHandler((error, isFatal) => {
    reportError(error, {screen: 'global'});
    // Always forward to the default handler (dev and release). Skipping it
    // in release would swallow the redbox/logbox crash path and leave the
    // app in a half-dead state with no report; forwarding keeps crash
    // semantics unchanged while still logging via reportError first.
    if (defaultHandler) {
      defaultHandler(error, isFatal);
    }
  });
};
