import type { BundleCellIndicator } from '@/api/types';
import { DEFAULT_MIN_GROUP_SIZE } from '@/data/hooks/useContextSettings';
import { formatNumber, formatPercentile } from '@/utils/formatters';

/**
 * Heading for an `indicators.csv` group key: `pressure_current` →
 * "Pressure current". The bundle has no display labels for groups, so the
 * key is the only source; legacy section titles are never used.
 */
export function groupHeading(group: string): string {
  const words = group.replace(/_/g, ' ').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Fills `{token}`s from `tokens`; null if any token has no value. */
export function fillTokens(
  text: string,
  tokens: Record<string, string> | null,
): string | null {
  let unresolved = false;
  const filled = text.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = tokens?.[name];
    if (value === undefined) unresolved = true;
    return value ?? '';
  });
  return unresolved ? null : filled;
}

/**
 * A `labels.csv` band's wording for one value, as the API renders it
 * (glowdex-api `render-text.ts` `bandWording`): `{direction}` is filled from
 * the sign ("increasing" / "declining"), and a value of exactly 0 reads "no
 * net change". Null if any other token has no value.
 */
export function bandWording(
  wording: string,
  value: number,
  tokens: Record<string, string> | null,
): string | null {
  if (wording.includes('{direction}')) {
    if (value === 0) return 'no net change';
    wording = wording.replace(
      /\{direction\}/g,
      value < 0 ? 'declining' : 'increasing',
    );
  }
  return fillTokens(wording, tokens);
}

/**
 * What a row says about the tile's value (bundle mode, GLO-241), in the
 * same order of cases as the API's interpreted block
 * (`build-interpreted-context.bundle.ts`). A gap-filled value is never shown;
 * one ranked among fewer than `minGroupSize` tiles, or tied too widely to
 * rank (GLO-246), has no band or percentile.
 */
export function describeIndicator(
  indicator: BundleCellIndicator,
  profileTerm: string | null,
  tokens: Record<string, string> | null,
  minGroupSize: number = DEFAULT_MIN_GROUP_SIZE,
): { value: string | null; reading: string | null; percentile: string | null } {
  if (indicator.status === 'estimated') {
    return { value: null, reading: 'Estimated (gap-filled)', percentile: null };
  }
  if (indicator.status === 'missing' || indicator.value === null) {
    return { value: null, reading: 'Not available', percentile: null };
  }
  const value = formatNumber(indicator.value);
  const within = profileTerm ? ` in this ${profileTerm}` : '';
  if ((indicator.profileStats?.n ?? 0) < minGroupSize) {
    return {
      value,
      reading: `Too few tiles${within} to compare.`,
      percentile: null,
    };
  }
  if (indicator.percentile === null) {
    if (indicator.tieShare === null) {
      return { value, reading: 'Not ranked.', percentile: null };
    }
    const share = Math.round(indicator.tieShare * 100);
    return {
      value,
      reading: `Not ranked: ${share}% of measured tiles${within} share this value.`,
      percentile: null,
    };
  }
  return {
    value,
    reading: indicator.band
      ? bandWording(indicator.band.wording, indicator.value, tokens)
      : null,
    percentile: formatPercentile(indicator.percentile),
  };
}
