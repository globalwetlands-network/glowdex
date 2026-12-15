import type { EnrichedGridCell } from '@/app/types/app.types';
import type { AIStatisticalIndicatorSummary } from '@/api/types';
import type { SpeciesConfigResponse } from '@/api/species';
import {
  getCellProfileId,
  getProfile,
  type ProfileScheme,
} from '@/data/scheme';
import { CONSERVATION_STATUS_INFO } from '@/data/speciesSpotlight';
import { formatCoordinate } from '@/utils/coordinates';
import { getInterpretation, indicatorLabel } from './indicatorStats';

export interface CellSummaryLocation {
  country: string;
  iso3: string;
  tileId: number;
  coordinates: string;
  latitude: number | null;
  longitude: number | null;
}

export interface CellSummaryTypology {
  number: number;
  name: string | null;
  description: string | null;
  scale: number;
  /** Profile term of the dataset's scheme, e.g. `Typology`. */
  term: string;
  /** Where unnamed profiles are described, e.g. `Sievers et al. (2021)`. */
  sourceLabel: string | null;
}

export interface CellSummaryIndicator {
  label: string;
  /** Human, typology-relative reading of the percentile (e.g. "above typical range"). */
  interpretation: string;
  value: number;
  percentile: number;
  median: number;
  q1: number;
  q3: number;
}

export interface CellSummarySpecies {
  commonName: string;
  scientificName: string;
  conservationStatus: string;
}

export interface CellSummary {
  /** ISO date (YYYY-MM-DD) the summary was generated. */
  generatedDate: string;
  hasMangrove: boolean;
  location: CellSummaryLocation;
  typology: CellSummaryTypology;
  indicators: CellSummaryIndicator[];
  species: CellSummarySpecies[];
  /** Prose explaining that indicator values are typology-relative, not global. */
  caveat: string;
  /** Source attribution + generation date. */
  citation: string;
}

export interface BuildCellSummaryInput {
  cell: EnrichedGridCell;
  scheme: ProfileScheme | null;
  scale: number;
  statisticalSummaries?: AIStatisticalIndicatorSummary[];
  species: SpeciesConfigResponse[];
  /** ISO date string; injected so the builder stays pure/testable. */
  generatedDate: string;
}

/**
 * Assembles a structured, export-ready summary of a selected grid cell
 * from the data already present in the app. Pure and deterministic — the
 * generation date is passed in rather than read from the clock — so it can
 * be unit-tested and rendered to any output format (see
 * generateCellSummaryPdf).
 *
 * Gracefully handles cells with no species (an empty array). Local field
 * monitoring data isn't part of a tile summary: since GLO-207 it belongs to
 * the map's Local view, never a Global tile.
 */
export function buildCellSummary({
  cell,
  scheme,
  scale,
  statisticalSummaries,
  species,
  generatedDate,
}: BuildCellSummaryInput): CellSummary {
  const clusterId = getCellProfileId(cell, scale) ?? 0;
  const profile = getProfile(scheme, scale, clusterId);
  const term = scheme?.term ?? 'Typology';
  const termLower = term.toLowerCase();

  const typology: CellSummaryTypology = {
    number: clusterId,
    name: profile?.name ?? null,
    description: profile?.description ?? profile?.shortDescription ?? null,
    scale,
    term,
    sourceLabel: scheme?.citation?.label ?? null,
  };

  const location = buildSummaryLocation(cell);

  const indicators: CellSummaryIndicator[] = (statisticalSummaries ?? []).map(
    (s) => ({
      label: indicatorLabel(s.key, s.indicator),
      interpretation: getInterpretation(s.key, s.percentile, s.cellValue),
      value: s.cellValue,
      percentile: s.percentile,
      median: s.median,
      q1: s.q1,
      q3: s.q3,
    }),
  );

  const summarySpecies = buildSummarySpecies(species);

  const caveat =
    `Indicator values and percentiles are relative to this location's ` +
    `${termLower} (${term} ${clusterId}), not global absolutes. A percentile ` +
    `of 90, for example, means the value is higher than 90% of coastal ` +
    `wetland cells within the same ${termLower} group. These numbers will be ` +
    `misread if taken out of their ${termLower} context.`;

  const source = scheme?.citation
    ? `${term} classification from ${scheme.citation.reference}, ${scheme.citation.url}. `
    : '';
  const citation =
    `MBCAM — Mangrove Biodiversity & Condition Action Map (GLOWdex). ` +
    source +
    `Summary generated ${generatedDate}.`;

  return {
    generatedDate,
    hasMangrove: cell.mangroves,
    location,
    typology,
    indicators,
    species: summarySpecies,
    caveat,
    citation,
  };
}

/**
 * The summary's location block. Shared by the legacy and bundle summaries
 * (GLO-249): it does not depend on the model.
 */
export function buildSummaryLocation(
  cell: EnrichedGridCell,
): CellSummaryLocation {
  // Only treat coordinates as available when a complete lat/lng pair
  // exists — formatCoordinate needs both, and a half-populated pair
  // would silently format a misleading 0 for the missing axis.
  const coords =
    cell.centerCoords ??
    (cell.lat != null && cell.lng != null
      ? { latitude: cell.lat, longitude: cell.lng }
      : null);

  return {
    country: cell.country || 'Unknown',
    iso3: cell.iso3 || '',
    tileId: cell.id,
    coordinates: coords ? formatCoordinate(coords) : 'Not available',
    latitude: coords?.latitude ?? null,
    longitude: coords?.longitude ?? null,
  };
}

/**
 * The summary's species rows. Shared by the legacy and bundle summaries
 * (GLO-249): it does not depend on the model.
 */
export function buildSummarySpecies(
  species: SpeciesConfigResponse[],
): CellSummarySpecies[] {
  return species.map((s) => ({
    commonName: s.commonName,
    scientificName: s.scientificName,
    conservationStatus:
      CONSERVATION_STATUS_INFO[s.conservationStatus]?.label ??
      s.conservationStatus,
  }));
}
