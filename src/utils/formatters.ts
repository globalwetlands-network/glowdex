/**
 * Returns the ordinal suffix for a given number.
 * e.g., 1 -> "1st", 2 -> "2nd", 3 -> "3rd", 4 -> "4th"
 */
export function getOrdinalSuffix(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}

/**
 * Formats a percentile digit into its ordinal representation.
 * e.g., 95 -> "95th"
 */
export function formatPercentile(percentile: number): string {
  return `${Math.round(percentile)}${getOrdinalSuffix(Math.round(percentile))}`;
}

/**
 * Formats an indicator value compactly but precisely: up to 4 dp, trailing
 * zeros trimmed. e.g., 0.95600 -> "0.956", 2230 -> "2230"
 */
export function formatNumber(value: number): string {
  return Number(value.toFixed(4)).toString();
}
