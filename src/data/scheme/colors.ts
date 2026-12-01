/** Fill opacity for profile colours on the map (all schemes). */
export const FILL_OPACITY = 0.3;

/**
 * Converts a `#RRGGBB` colour to an `rgba()` string.
 *
 * @example
 * ```ts
 * hexToRgba('#FF5733', 0.3); // 'rgba(255, 87, 51, 0.3)'
 * ```
 */
export function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
