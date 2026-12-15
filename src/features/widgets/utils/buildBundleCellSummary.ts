import type { EnrichedGridCell } from '@/app/types/app.types';
import type { BundleCellContext } from '@/api/types';
import type { SpeciesConfigResponse } from '@/api/species';
import { getProfile, type ProfileScheme } from '@/data/scheme';
import {
  confidenceText,
  formatConfidence,
} from '@/features/widgets/config/confidence.config';
import type { Indicator } from '@/features/widgets/types/indicator.types';
import {
  buildSummaryLocation,
  buildSummarySpecies,
  type CellSummaryLocation,
  type CellSummarySpecies,
} from './buildCellSummary';
import {
  describeIndicator,
  groupBundleIndicators,
  groupHeading,
} from './bundleIndicatorDetail';

/** One indicator row, worded as in the statistical detail panel. */
export interface BundleSummaryIndicator {
  label: string;
  /** From `indicators.csv`; null when the file gives none. */
  units: string | null;
  /** Formatted value; null when gap-filled or missing. */
  value: string | null;
  /** Ordinal percentile (e.g. "21st"); null when not ranked. */
  percentile: string | null;
  /** Band wording, or why there is none (estimated, not ranked…). */
  reading: string | null;
}

export interface BundleSummaryGroup {
  heading: string;
  indicators: BundleSummaryIndicator[];
}

export interface BundleSummaryProfile {
  /** As the side panel shows it: the profile's name; null if not in profiles.csv. */
  name: string | null;
  description: string | null;
  /** The side panel's confidence line, e.g. "82% — High confidence". */
  confidence: string;
  /** "Next closest: …", or null when the alternative has no profile. */
  nextClosest: string | null;
}

/** A summary built only from a dataset's context bundle (GLO-249). */
export interface BundleCellSummary {
  /** ISO date (YYYY-MM-DD) the summary was generated. */
  generatedDate: string;
  hasMangrove: boolean;
  location: CellSummaryLocation;
  /** Heading for the profile section: the bundle's `profile_term`, capitalised. */
  profileHeading: string;
  profile: BundleSummaryProfile;
  groups: BundleSummaryGroup[];
  /** "Percentiles are within this tile's …", or null if the term is unknown. */
  footnote: string | null;
  species: CellSummarySpecies[];
  /** Source attribution, dataset version and generation date. */
  source: string;
}

export interface BuildBundleCellSummaryInput {
  cell: EnrichedGridCell;
  scheme: ProfileScheme;
  /** The tile from `GET /statistics/:id`; must be for `cell`. */
  bundleCell: BundleCellContext;
  /** `indicators.csv` rows with `show_in_app` true. */
  indicators: Indicator[];
  /** `{token}` values from the bundle's `manifest.json`. */
  tokens: Record<string, string> | null;
  minGroupSize: number;
  /** Region species, from `getRegionSpecies` as for the legacy summary. */
  species: SpeciesConfigResponse[];
  /** The dataset version the summary is built from. */
  datasetVersion: string | null;
  /** ISO date string; injected so the builder stays pure/testable. */
  generatedDate: string;
}

/**
 * Assembles the summary download for a dataset with a context bundle, from
 * bundle data only (old and new model never mix). Indicator rows are listed,
 * grouped and worded exactly as in the statistical detail panel; the profile
 * and confidence read as in the side panel header. Location and species are
 * shared with the legacy summary.
 */
export function buildBundleCellSummary({
  cell,
  scheme,
  bundleCell,
  indicators,
  tokens,
  minGroupSize,
  species,
  datasetVersion,
  generatedDate,
}: BuildBundleCellSummaryInput): BundleCellSummary {
  const scale = scheme.scales[0];
  const profileTerm = tokens?.profile_term ?? null;

  const profile = getProfile(scheme, scale, bundleCell.profileId);
  const alternative = getProfile(
    scheme,
    scale,
    bundleCell.alternativeProfileId,
  );
  const alternativeName = alternative?.name ?? alternative?.label;

  const groups = [...groupBundleIndicators(bundleCell, indicators)].map(
    ([group, rows]) => ({
      heading: groupHeading(group),
      indicators: rows.map(({ meta, cell: entry }) => ({
        label: meta.label,
        units: meta.units ?? null,
        ...describeIndicator(entry, profileTerm, tokens, minGroupSize),
      })),
    }),
  );

  const source =
    `MBCAM — Mangrove Biodiversity & Condition Action Map (GLOWdex). ` +
    (datasetVersion ? `Dataset ${datasetVersion}. ` : '') +
    `Summary generated ${generatedDate}.`;

  return {
    generatedDate,
    hasMangrove: cell.mangroves,
    location: buildSummaryLocation(cell),
    profileHeading: profileTerm
      ? profileTerm.charAt(0).toUpperCase() + profileTerm.slice(1)
      : scheme.term,
    // As in the side panel header: confidence and next closest show even
    // when the profile itself is not in profiles.csv.
    profile: {
      name: profile ? (profile.name ?? profile.label) : null,
      description: profile?.description ?? profile?.shortDescription ?? null,
      confidence: confidenceText(
        formatConfidence(bundleCell.confidence.finalConfidencePct),
      ),
      nextClosest: alternativeName ? `Next closest: ${alternativeName}` : null,
    },
    groups,
    footnote: profileTerm
      ? `Percentiles are within this tile's ${profileTerm}.`
      : null,
    species: buildSummarySpecies(species),
    source,
  };
}
