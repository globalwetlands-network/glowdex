/**
 * The summary download for a dataset with a context bundle (GLO-249): the
 * builder (`buildBundleCellSummary`) and every string its PDF draws
 * (`renderBundleCellSummaryPdf`, with jsPDF recorded).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EnrichedGridCell } from '@/app/types/app.types';
import type { BundleCellContext, BundleCellIndicator } from '@/api/types';
import type { SpeciesConfigResponse } from '@/api/species';
import { parseCsv } from '@/data/loaders/csvParser';
import {
  transformBundleIndicators,
  type BundleIndicatorRow,
} from '@/data/loaders/loadIndicators';
import { K7_SCHEME } from '@/data/scheme/__fixtures__/k7Fixture';
import { LEGACY_SCHEME } from '@/data/scheme/__fixtures__/legacyFixture';
import {
  buildBundleCellSummary,
  type BuildBundleCellSummaryInput,
} from './buildBundleCellSummary';
import { buildCellSummary } from './buildCellSummary';
import {
  generateBundleCellSummaryPdf,
  formatPdfUnits,
  renderBundleCellSummaryPdf,
  sanitizeBundlePdfText,
} from './generateBundleCellSummaryPdf';
import {
  pdfRecording,
  recordedStrings,
  resetPdfRecording,
} from './__fixtures__/pdfRecorder';

vi.mock(
  'jspdf',
  async () => (await import('./__fixtures__/pdfRecorder')).jspdfModule,
);
vi.mock(
  'jspdf-autotable',
  async () => (await import('./__fixtures__/pdfRecorder')).autoTableModule,
);

// `model/indicators.csv` as the bundle ships it, through the app's loader.
const INDICATORS_CSV = [
  'key,label,group,definition,units,temporal_range,source_key,direction,label_family,missing_pct,missing_reason,show_in_app',
  'mang_loss,Mangrove extent loss rate,extent,Rate of loss.,,2020,gmw,negative_is_loss,rate,0,,true',
  'mang_fish_dens,Fish density,function,Mean fish density.,individuals/100 m²,2020,fish,higher_is_more,ecological,0,,true',
  'mang_spec_prop,Proportion of threatened species,structure,IUCN share.,,2020,iucn,higher_is_more_threat,ecological,0,,true',
  'mang_mean_AGB_mg_ha,Above-ground biomass,structure,Biomass.,Mg/ha,2020,agb,higher_is_more,ecological,0,,true',
  'pressure_mangrove_climate_current,Current climate pressure,pressure_current,Climate pressure.,rescaled 0 - 1,2020,p,higher_is_more_stress,pressure,0,,true',
  'mang_internal_qa,Internal QA,structure,Not for the app.,score,2020,qa,neutral,ecological,0,,false',
].join('\n');
const indicators = transformBundleIndicators(
  parseCsv<BundleIndicatorRow>(INDICATORS_CSV),
);

const stats = (n: number) => ({
  min: 0,
  q1: 1,
  median: 2,
  q3: 3,
  max: 4,
  n,
  sampledDistribution: [],
});

function ind(
  key: string,
  overrides: Partial<BundleCellIndicator>,
): BundleCellIndicator {
  return {
    key,
    status: 'measured',
    value: 1,
    imputed: false,
    percentile: 50,
    band: null,
    tieShare: 0.01,
    profileStats: stats(250),
    ...overrides,
  };
}

const bundleCell: BundleCellContext = {
  cellId: 22654,
  country: 'Australia',
  iso: 'AUS',
  profileId: 3,
  alternativeProfileId: 2,
  confidence: { baseFitPct: 70, penaltyPct: 10.4, finalConfidencePct: 59.6 },
  mangAreaHa: 120,
  indicators: [
    ind('mang_loss', {
      value: -0.0014151,
      percentile: 26,
      band: {
        family: 'rate',
        bandMin: 25,
        bandMax: 75,
        wording: '{direction} at typical rate for this {profile_term}',
      },
    }),
    ind('mang_fish_dens', {
      value: 1.767580861,
      percentile: 1,
      band: {
        family: 'ecological',
        bandMin: 0,
        bandMax: 10,
        wording: 'exceptionally low for this {profile_term}',
      },
    }),
    ind('mang_spec_prop', {
      value: 0,
      percentile: null,
      band: null,
      tieShare: 0.96,
    }),
    ind('mang_mean_AGB_mg_ha', {
      status: 'estimated',
      value: null,
      imputed: true,
      percentile: null,
      band: null,
      tieShare: null,
    }),
    ind('pressure_mangrove_climate_current', {
      value: 0.0503,
      percentile: 50,
      band: {
        family: 'pressure',
        bandMin: 40,
        bandMax: 60,
        wording: 'near median stress level for this {profile_term}',
      },
      profileStats: stats(6),
    }),
    ind('mang_internal_qa', { value: 7 }),
  ],
};

const cell = {
  id: 22654,
  country: 'Australia',
  iso3: 'AUS',
  residuals: {},
  clusters: { 7: 3 },
  mangroves: true,
  saltmarsh: false,
  seagrass: false,
  centerCoords: { latitude: -27.5, longitude: 153.25 },
} as EnrichedGridCell;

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

function input(
  overrides: Partial<BuildBundleCellSummaryInput> = {},
): BuildBundleCellSummaryInput {
  return {
    cell,
    scheme: K7_SCHEME,
    bundleCell,
    indicators,
    tokens: { profile_term: 'condition profile' },
    minGroupSize: 20,
    species: [species],
    datasetVersion: '2026.12.1',
    generatedDate: '2026-12-15',
    ...overrides,
  };
}

const row = (label: string) =>
  buildBundleCellSummary(input())
    .groups.flatMap((g) => g.indicators)
    .find((i) => i.label === label);

/** Legacy words, and "cell" as the map unit. */
const LEGACY_WORDING = /typology|grid[ -]?cells?|\bcells?\b|sievers/i;

describe('buildBundleCellSummary (GLO-249)', () => {
  it('groups the show_in_app indicators as the statistical detail panel does', () => {
    const summary = buildBundleCellSummary(input());

    expect(summary.groups.map((g) => g.heading)).toEqual([
      'Extent',
      'Function',
      'Structure',
      'Pressure current',
    ]);
    expect(
      summary.groups.flatMap((g) => g.indicators.map((i) => i.label)),
    ).toEqual([
      'Mangrove extent loss rate',
      'Fish density',
      'Proportion of threatened species',
      'Above-ground biomass',
      'Current climate pressure',
    ]);
  });

  it('carries units from indicators.csv, and none where the file has none', () => {
    expect(row('Fish density')?.units).toBe('individuals/100 m²');
    expect(row('Above-ground biomass')?.units).toBe('Mg/ha');
    expect(row('Mangrove extent loss rate')?.units).toBeNull();
    expect(row('Proportion of threatened species')?.units).toBeNull();
  });

  it('a ranked indicator: formatted value, correct ordinal, band wording', () => {
    expect(row('Fish density')).toEqual({
      label: 'Fish density',
      units: 'individuals/100 m²',
      value: '1.7676',
      percentile: '1st',
      reading: 'exceptionally low for this condition profile',
    });
    expect(row('Mangrove extent loss rate')?.reading).toBe(
      'declining at typical rate for this condition profile',
    );
  });

  it('a gap-filled indicator reads as estimated, with no value', () => {
    expect(row('Above-ground biomass')).toMatchObject({
      value: null,
      percentile: null,
      reading: 'Estimated (gap-filled)',
    });
  });

  it('an unranked indicator has its value but no band or percentile', () => {
    expect(row('Proportion of threatened species')).toMatchObject({
      value: '0',
      percentile: null,
      reading:
        'Not ranked: 96% of measured tiles in this condition profile share this value.',
    });
  });

  it('a profile below the minimum group size has its value but no band', () => {
    expect(row('Current climate pressure')).toMatchObject({
      value: '0.0503',
      percentile: null,
      reading: 'Too few tiles in this condition profile to compare.',
    });
  });

  it('states the profile by name and confidence as the side panel does', () => {
    const { profileHeading, profile } = buildBundleCellSummary(input());

    expect(profileHeading).toBe('Condition profile');
    expect(profile).toEqual({
      name: 'Gamma Refuge',
      description: 'Highest biomass and soil carbon, with low pressures.',
      // Rounded first, then banded: 59.6 → 60%, Moderate.
      confidence: '60% — Moderate confidence',
      nextClosest: 'Next closest: Beta Structured',
    });
    expect(profile?.name).not.toMatch(/Profile \d/);
  });

  it('keeps confidence and next closest when the profile is not in profiles.csv', () => {
    const { profile } = buildBundleCellSummary(
      input({ bundleCell: { ...bundleCell, profileId: 99 } }),
    );

    expect(profile).toEqual({
      name: null,
      description: null,
      confidence: '60% — Moderate confidence',
      nextClosest: 'Next closest: Beta Structured',
    });
  });

  it('names the dataset version in the source line', () => {
    expect(buildBundleCellSummary(input()).source).toBe(
      'MBCAM — Mangrove Biodiversity & Condition Action Map (GLOWdex). ' +
        'Dataset 2026.12.1. Summary generated 2026-12-15.',
    );
  });

  it('keeps location and species exactly as the legacy summary has them', () => {
    const legacy = buildCellSummary({
      cell,
      scheme: LEGACY_SCHEME,
      scale: 5,
      species: [species],
      generatedDate: '2026-12-15',
    });
    const bundle = buildBundleCellSummary(input());

    expect(bundle.location).toEqual(legacy.location);
    expect(bundle.species).toEqual(legacy.species);
  });
});

describe('renderBundleCellSummaryPdf (GLO-249)', () => {
  beforeEach(() => resetPdfRecording());

  it('draws one table per group with a Units column', async () => {
    await renderBundleCellSummaryPdf(buildBundleCellSummary(input()));

    const tables = pdfRecording.entries.filter((e) => e.kind === 'table');
    expect(tables).toHaveLength(4);
    for (const t of tables) {
      expect(t.head).toEqual([
        ['Indicator', 'Units', 'Value', 'Percentile', 'Reading'],
      ]);
    }
    expect(tables[1].body).toEqual([
      [
        'Fish density',
        'individuals/100 m²',
        '1.7676',
        '1st',
        'exceptionally low for this condition profile',
      ],
    ]);
    // No units, value or percentile: an em dash, never a guess.
    expect(tables[2].body).toEqual([
      [
        'Proportion of threatened species',
        '—',
        '0',
        '—',
        'Not ranked: 96% of measured tiles in this condition profile share this value.',
      ],
      ['Above-ground biomass', 'Mg/ha', '—', '—', 'Estimated (gap-filled)'],
    ]);
  });

  it('matches the expected document', async () => {
    await renderBundleCellSummaryPdf(buildBundleCellSummary(input()));
    expect(recordedStrings()).toMatchSnapshot();
  });

  it('has no legacy wording ("typology", "grid cell", "cell", "Sievers")', async () => {
    for (const overrides of [
      {},
      { tokens: null },
      { datasetVersion: null },
      { cell: { ...cell, mangroves: false } },
      { bundleCell: { ...bundleCell, indicators: [] } },
      { species: [] },
    ]) {
      resetPdfRecording();
      await generateBundleCellSummaryPdf(
        buildBundleCellSummary(input(overrides)),
      );
      const hits = recordedStrings().filter((s) => LEGACY_WORDING.test(s));
      expect(hits, JSON.stringify(overrides)).toEqual([]);
    }
  });

  it('saves as MBCAM-summary-tile-<id>-<date>.pdf', async () => {
    await generateBundleCellSummaryPdf(buildBundleCellSummary(input()));
    expect(pdfRecording.entries.at(-1)).toEqual({
      kind: 'save',
      filename: 'MBCAM-summary-tile-22654-2026-12-15.pdf',
    });
  });
});

describe('formatPdfUnits (GLO-249)', () => {
  it.each([
    // The real rate units in indicators.csv.
    ['km² year⁻¹', 'km²/year'],
    ['% year⁻¹', '%/year'],
    ['m s⁻²', 'm/s²'],
    ['kg m⁻² s⁻¹', 'kg/(m² s)'],
    ['s⁻¹', '1/s'],
    // No negative exponent: unchanged.
    ['individuals/100 m²', 'individuals/100 m²'],
    ['km²', 'km²'],
    ['Mg/ha', 'Mg/ha'],
    ['rescaled 0 - 1', 'rescaled 0 - 1'],
  ])('%s → %s', (raw, formatted) => {
    expect(formatPdfUnits(raw)).toBe(formatted);
  });

  it('draws every unit with a negative exponent in slash form', async () => {
    resetPdfRecording();
    const rateUnits = indicators.map((i) =>
      i.key === 'mang_loss' ? { ...i, units: 'km² year⁻¹' } : i,
    );
    await renderBundleCellSummaryPdf(
      buildBundleCellSummary(input({ indicators: rateUnits })),
    );
    const strings = recordedStrings();
    expect(strings).toContain('km²/year');
    expect(strings.join(' ')).not.toMatch(/[⁻^]/);
  });
});

describe('sanitizeBundlePdfText (GLO-249)', () => {
  it.each([
    ['individuals/100 m²', 'individuals/100 m²'],
    ['m³', 'm³'],
    ['10⁴ ha', '10^4 ha'],
  ])('%s → %s', (raw, safe) => {
    expect(sanitizeBundlePdfText(raw)).toBe(safe);
  });
});
