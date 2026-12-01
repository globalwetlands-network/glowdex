import { Habitat } from '@/types/enums/habitat.enum';
import { datasetClient } from '@/data/store/datasetClient';
import { parseCsv } from './csvParser';
import type { Indicator } from '@/features/widgets/types/indicator.types';

// Types for raw JSON structure
export interface IndicatorRaw {
  indicator: string;
  label: string;
  units?: string;
  dimension: string;
  habitat: string;
  direction: number;
  description: string;
}

const HABITAT_MAP: Record<string, Habitat | 'all'> = {
  mg: Habitat.MANGROVES,
  sm: Habitat.SALTMARSH,
  sg: Habitat.SEAGRASS,
  all: 'all',
};

const HABITAT_PREFIX_MAP: Record<string, string> = {
  mg: 'Mangrove',
  sm: 'Saltmarsh',
  sg: 'Seagrass',
  all: '',
};

/**
 * Transforms raw indicator data into typed Indicator objects
 * Adds habitat prefixes to labels (e.g., "Fish density" -> "Mangrove Fish density")
 */
export function transformIndicators(raw: IndicatorRaw[]): Indicator[] {
  return raw.map((i) => {
    const habitatKey = i.habitat;
    const habitatLabel = HABITAT_MAP[habitatKey] || 'all';
    const prefix = HABITAT_PREFIX_MAP[habitatKey] || '';
    const rawLabel = i.label;
    const label = prefix ? `${prefix} ${rawLabel}` : rawLabel;

    return {
      key: i.indicator,
      label,
      units: i.units,
      dimension: i.dimension,
      habitat: habitatLabel,
      direction: i.direction as 1 | -1,
      description: i.description,
    };
  });
}

/**
 * Loads indicator definitions and metadata
 *
 * Loads `indicator-labels.json` via datasetClient — from the canonical store
 * bundle pointed at by VITE_DATA_STORE_URL.
 * Applies transformation to normalize habitat labels and prefixes.
 *
 * @returns Promise resolving to array of Indicator objects
 */
export async function loadIndicators(): Promise<Indicator[]> {
  const response = await datasetClient.fetchAsset('indicator-labels.json');
  if (!response.ok) {
    throw new Error(`Failed to load indicators: ${response.statusText}`);
  }
  const raw = (await response.json()) as IndicatorRaw[];
  return transformIndicators(raw);
}

/** One row of the context bundle's `model/indicators.csv` (all strings). */
export interface BundleIndicatorRow {
  key: string;
  label: string;
  group: string;
  definition?: string;
  units?: string;
  temporal_range?: string;
  source_key?: string;
  direction?: string;
  label_family?: string;
  missing_pct?: string;
  missing_reason?: string;
  show_in_app: string;
}

/**
 * Maps a bundle `direction` to the frontend's numeric direction, where `1`
 * means a higher value is better and `-1` a higher value is worse.
 *
 * - `higher_is_more`: 1
 * - `negative_is_loss`: 1 (a negative value is a loss, so higher is better)
 * - `higher_is_more_stress`, `higher_is_more_threat`: -1
 * - `positive_is_increase`, `neutral`: 1. No clean mapping: neither says
 *   whether higher is better. Nothing in the UI reads `direction` today.
 * - anything else: 1, with a warning
 */
export function mapIndicatorDirection(direction: string | undefined): 1 | -1 {
  switch ((direction ?? '').trim()) {
    case 'higher_is_more':
    case 'negative_is_loss':
      return 1;
    case 'higher_is_more_stress':
    case 'higher_is_more_threat':
      return -1;
    case 'positive_is_increase':
    case 'neutral':
      return 1;
    default:
      console.warn(`Unknown indicator direction "${direction}"; using 1`);
      return 1;
  }
}

/**
 * Maps `model/indicators.csv` rows to indicators: `group` becomes the
 * dimension, `definition` the description, and every indicator is a mangrove
 * one (bundle datasets are mangrove-only). Rows with `show_in_app` not `true`
 * are dropped.
 */
export function transformBundleIndicators(
  rows: BundleIndicatorRow[],
): Indicator[] {
  return rows
    .filter((row) => row.show_in_app?.trim().toLowerCase() === 'true')
    .map((row) => ({
      key: row.key,
      label: row.label,
      units: row.units?.trim() || undefined,
      dimension: row.group,
      habitat: Habitat.MANGROVES,
      direction: mapIndicatorDirection(row.direction),
      description: row.definition?.trim() || undefined,
    }));
}

/**
 * Loads indicator definitions from the context bundle's
 * `model/indicators.csv`. Used instead of `indicator-labels.json` when the
 * manifest has a `context_path`.
 */
export async function loadBundleIndicators(): Promise<Indicator[]> {
  const response = await datasetClient.fetchContext('model/indicators.csv');
  if (!response.ok) {
    throw new Error(`Failed to load indicators: ${response.statusText}`);
  }
  const rows = parseCsv<BundleIndicatorRow>(await response.text());
  return transformBundleIndicators(rows);
}
