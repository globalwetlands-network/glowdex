import type { BundleCellContext, BundleCellIndicator } from '@/api/types';
import { DEFAULT_MIN_GROUP_SIZE } from '@/data/hooks/useContextSettings';
import type { Indicator } from '@/features/widgets/types/indicator.types';
import { formatNumber, formatPercentile } from '@/utils/formatters';

/** One listed indicator: its `indicators.csv` row and the tile's value. */
export interface BundleIndicatorRow {
  meta: Indicator;
  cell: BundleCellIndicator;
}

/**
 * The tile's indicators to list, grouped by `indicators.csv` group, both in
 * file order: only rows in `indicators` (the `show_in_app` ones) that the
 * tile has. Shared by the statistical detail panel and the summary download
 * (GLO-249) so both list and group the same indicators.
 */
export function groupBundleIndicators(
  cell: BundleCellContext,
  indicators: readonly Indicator[],
): Map<string, BundleIndicatorRow[]> {
  const byKey = new Map(cell.indicators.map((i) => [i.key, i]));
  const groups = new Map<string, BundleIndicatorRow[]>();
  for (const meta of indicators) {
    const cellIndicator = byKey.get(meta.key);
    if (!cellIndicator) continue;
    const rows = groups.get(meta.dimension) ?? [];
    rows.push({ meta, cell: cellIndicator });
    groups.set(meta.dimension, rows);
  }
  return groups;
}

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
