/**
 * parseInt ile parse edip NaN kontrolü yapar.
 * Geçersizse null döner.
 */
export function parseIntSafe(value: string): number | null {
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? null : parsed;
}
