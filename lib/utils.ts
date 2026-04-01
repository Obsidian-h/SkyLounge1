export function parseIntSafe(v: string): number | null {
  const n = parseInt(v, 10);
  return isNaN(n) ? null : n;
}
