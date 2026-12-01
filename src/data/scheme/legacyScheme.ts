/**
 * Legacy typology definitions (Sievers et al. 2021): the 5- and 18-typology
 * scales served by datasets without a `context_path`. This is the only module
 * that knows about them; everything else reads a `ProfileScheme`.
 */
import type { ClusterRaw } from '../types/cluster.types';
import { FILL_OPACITY, hexToRgba } from './colors';
import type { Profile, ProfileScheme } from './profileScheme.types';

/** Scales assumed when a legacy manifest does not list `scales`. */
export const LEGACY_SCALES = [5, 18];

/**
 * Name and scientific description for each of the 5 broad typologies.
 * Source: Sievers et al. (2021) Ecological Indicators 131:108141
 * https://doi.org/10.1016/j.ecolind.2021.108141
 */
export const TYPOLOGY_5_INFO: Record<
  number,
  { name: string; description: string }
> = {
  1: {
    name: 'The Catchall',
    description:
      'No strongly distinctive indicators. Cells vary without consistent patterns. Found throughout much of the world (34% of cells).',
  },
  2: {
    name: 'High Land and Marine Impacts',
    description:
      'High land and marine-based threats across habitats, with a high number of threatened saltmarsh and seagrass species. Predominantly Europe, central-west Africa, and Asia.',
  },
  3: {
    name: 'High Climate Impacts',
    description:
      'High climate-based impacts (ocean acidification, sea level rise, warming) across habitats. Southeast Asia, Madagascar, parts of central Europe and northeast USA.',
  },
  4: {
    name: 'Low Climate Impact Increase, High Species Threat',
    description:
      'Low rate of increase in climate-based impacts, low mangrove above-ground biomass, high proportion of threatened mangrove species. West coast USA/Canada and the Caribbean.',
  },
  5: {
    name: 'The High-Functioning Refuge',
    description:
      'Low marine and land-based impacts, high mangrove biomass, fish and invertebrate density, few threatened species. Australia, Papua New Guinea, and Colombia.',
  },
};

/** Named descriptions per legacy scale; scales not listed have none. */
const LEGACY_INFO: Record<
  number,
  Record<number, { name: string; description: string }>
> = { 5: TYPOLOGY_5_INFO };

export const LEGACY_CITATION = {
  label: 'Sievers et al. (2021)',
  reference: 'Sievers et al. (2021), Ecological Indicators 131:108141',
  url: 'https://doi.org/10.1016/j.ecolind.2021.108141',
};

/**
 * Builds the legacy scheme from `all-clusters.csv`: one profile per distinct
 * `cluster_<N>` id, coloured by that row's `hex_<N>`, for each scale.
 *
 * @remarks The raw data repeats each cluster's definition once per grid cell;
 * the first row seen for an id wins.
 */
export function buildLegacyScheme(
  rawClusters: ClusterRaw[],
  scales: number[] = LEGACY_SCALES,
): ProfileScheme {
  const profiles: Record<number, Record<number, Profile>> = {};

  for (const scale of scales) {
    const byId: Record<number, Profile> = {};
    const info = LEGACY_INFO[scale] ?? {};

    for (const row of rawClusters) {
      const rawId = row[`cluster_${scale}`];
      const hex = row[`hex_${scale}`];
      if (!rawId || !hex) continue;

      const id = parseInt(rawId, 10);
      if (byId[id]) continue;

      byId[id] = {
        id,
        label: `Typology ${id}`,
        name: info[id]?.name ?? null,
        shortDescription: null,
        description: info[id]?.description ?? null,
        drivingIndicators: [],
        color: hex,
        fillColor: hexToRgba(hex, FILL_OPACITY),
      };
    }
    profiles[scale] = byId;
  }

  return {
    source: 'legacy',
    term: 'Typology',
    termPlural: 'Typologies',
    scales,
    profiles,
    citation: LEGACY_CITATION,
    legendNote:
      'Colours show typology classification, not ecological condition.',
  };
}
