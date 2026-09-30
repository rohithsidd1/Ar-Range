export const hit = (
  q: string,
  ...parts: Array<string | number | undefined | null>
) => {
  const n = q.trim().toLowerCase();
  if (!n) return true;
  return parts
    .filter(v => v != null && v !== '')
    .join(' ')
    .toLowerCase()
    .includes(n);
};
