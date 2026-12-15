/**
 * Baseline for the live (legacy) summary download, taken before GLO-249's
 * bundle summary: the builder's output and every string the PDF draws. These
 * snapshots must not change.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EnrichedGridCell } from '@/app/types/app.types';
import type { AIStatisticalIndicatorSummary } from '@/api/types';
import type { SpeciesConfigResponse } from '@/api/species';
import { LEGACY_SCHEME } from '@/data/scheme/__fixtures__/legacyFixture';
import {
  buildCellSummary,
  type BuildCellSummaryInput,
} from './buildCellSummary';
import { generateCellSummaryPdf } from './generateCellSummaryPdf';
import { pdfRecording, resetPdfRecording } from './__fixtures__/pdfRecorder';

vi.mock(
  'jspdf',
  async () => (await import('./__fixtures__/pdfRecorder')).jspdfModule,
);
vi.mock(
  'jspdf-autotable',
  async () => (await import('./__fixtures__/pdfRecorder')).autoTableModule,
);

const cell = {
  id: 4821,
  country: 'Indonesia',
  iso3: 'IDN',
  residuals: {},
  clusters: { 5: 3, 18: 12 },
  mangroves: true,
  saltmarsh: false,
  seagrass: false,
  centerCoords: { latitude: -2.15, longitude: 106.42 },
} as EnrichedGridCell;

function summary(
  key: string,
  indicator: string,
  cellValue: number,
  percentile: number,
): AIStatisticalIndicatorSummary {
  return {
    key,
    indicator,
    groupingLabel: 'Cluster_3',
    cellValue,
    min: 0,
    q1: 1,
    median: 2,
    q3: 3,
    max: 400,
    percentile,
    sampledDistribution: [],
  };
}

const species: SpeciesConfigResponse = {
  id: 'horseshoe-crab',
  commonName: 'Mangrove Horseshoe Crab',
  scientificName: 'Carcinoscorpius rotundicauda',
  conservationStatus: 'DD',
  iucnUrl: '',
  summaryText: '',
  dataApplicability: '',
  dataSource: '',
  learnMoreUrl: '',
  mapTipText: '',
  partnerIds: [],
  regionBounds: [],
};

const CASES: Record<string, BuildCellSummaryInput> = {
  'scale 5, named typology, indicators and species': {
    cell,
    scheme: LEGACY_SCHEME,
    scale: 5,
    statisticalSummaries: [
      summary('mang_mean_agb_mg_ha', 'Raw label', 118.4, 62),
      summary('pressure_mangrove_climate_current', 'Climate', 1.5123, 91),
      summary('pressure_mangrove_climate_rate', 'Climate rate', -0.0083, 21),
    ],
    species: [species],
    generatedDate: '2026-08-24',
  },
  'scale 18, unnamed typology': {
    cell,
    scheme: LEGACY_SCHEME,
    scale: 18,
    statisticalSummaries: [summary('mang_fish_dens', 'Fish', 2230, 83)],
    species: [],
    generatedDate: '2026-08-24',
  },
  'no mangrove habitat': {
    cell: { ...cell, mangroves: false },
    scheme: LEGACY_SCHEME,
    scale: 5,
    statisticalSummaries: [],
    species: [],
    generatedDate: '2026-08-24',
  },
  'no indicator statistics, no coordinates': {
    cell: { ...cell, centerCoords: undefined },
    scheme: LEGACY_SCHEME,
    scale: 5,
    statisticalSummaries: undefined,
    species: [species],
    generatedDate: '2026-08-24',
  },
};

describe('legacy summary baseline (GLO-249)', () => {
  beforeEach(() => resetPdfRecording());

  for (const [name, input] of Object.entries(CASES)) {
    it(`${name}: summary`, () => {
      expect(buildCellSummary(input)).toMatchSnapshot();
    });

    it(`${name}: PDF`, async () => {
      await generateCellSummaryPdf(buildCellSummary(input));
      expect(pdfRecording.entries).toMatchSnapshot();
    });
  }
});
