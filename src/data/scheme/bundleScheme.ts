/**
 * Condition profiles from the context bundle's `model/profiles.csv`, used when
 * the manifest has a `context_path`.
 */
import { parseCsv } from '../loaders/csvParser';
import { FILL_OPACITY, hexToRgba } from './colors';
import type { Profile, ProfileScheme } from './profileScheme.types';

/** One row of `model/profiles.csv`, as parsed (all strings). */
interface ProfileRow {
  id: string;
  name: string;
  short_description?: string;
  description?: string;
  driving_indicators?: string;
  typical_regions?: string;
  colour: string;
  cell_count?: string;
}

function blankToNull(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/**
 * Parses `profiles.csv` into profiles. `colour` is used exactly as given;
 * `driving_indicators` is `;`-joined. Rows without a numeric id are skipped.
 */
export function parseProfilesCsv(text: string): Profile[] {
  return parseCsv<ProfileRow>(text)
    .map((row): Profile | null => {
      const id = parseInt(row.id, 10);
      if (Number.isNaN(id)) return null;
      const color = row.colour.trim();
      return {
        id,
        label: `Profile ${id}`,
        name: blankToNull(row.name),
        shortDescription: blankToNull(row.short_description),
        description: blankToNull(row.description),
        drivingIndicators: (row.driving_indicators ?? '')
          .split(';')
          .map((key) => key.trim())
          .filter(Boolean),
        color,
        fillColor: hexToRgba(color, FILL_OPACITY),
      };
    })
    .filter((profile): profile is Profile => profile !== null);
}

/**
 * Builds the bundle scheme: the profiles of `profiles.csv` for each scale the
 * manifest lists (a 7-profile dataset lists exactly one).
 */
export function buildBundleScheme(
  scales: number[],
  profiles: Profile[],
): ProfileScheme {
  const byId = Object.fromEntries(profiles.map((p) => [p.id, p]));
  return {
    source: 'bundle',
    term: 'Profile',
    termPlural: 'Profiles',
    scales,
    profiles: Object.fromEntries(scales.map((scale) => [scale, byId])),
    citation: null,
    legendNote: null,
  };
}
