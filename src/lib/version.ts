import appJson from '../../package.json';

// Compare dotted versions: returns true when appVersion < minVersion.
export const isBelowMinVersion = (
  appVersion: string,
  minVersion: string,
): boolean => {
  const parse = (v: string) =>
    v
      .split('.')
      .map(s => parseInt(s.replace(/[^0-9].*$/, ''), 10))
      .map(n => (Number.isFinite(n) ? n : 0));
  const a = parse(appVersion);
  const b = parse(minVersion);
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i += 1) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x < y) return true;
    if (x > y) return false;
  }
  return false;
};

// Platform-independent: read from package.json via require path.
export const appVersion = (): string =>
  (appJson as {version?: string}).version ?? '0.0.0';
