import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BundleCellContext, BundleCellIndicator } from '@/api/types';
import { parseCsv } from '@/data/loaders/csvParser';
import {
  transformBundleIndicators,
  type BundleIndicatorRow,
} from '@/data/loaders/loadIndicators';
import { BundleStatisticalDetail } from './BundleStatisticalDetail';

vi.mock('posthog-js/react', () => ({
  usePostHog: () => ({ capture: vi.fn() }),
}));

// `model/indicators.csv` in the bundle's header order, loaded through the same
// transform the app uses.
const INDICATORS_CSV = [
  'key,label,group,definition,units,temporal_range,source_key,direction,label_family,missing_pct,missing_reason,show_in_app',
  'mang_area_ha,Mangrove area,extent,Area of mangrove in the tile,ha,2020,gmw,higher_is_more,ecological,0.00,,TRUE',
  'mang_fish_dens,Fish density,function,Estimated density of commercially important fish,individuals per 100 m²,2020,fish,higher_is_more,ecological,1.20,,TRUE',
  'mang_spec_prop,Threatened species share,function,Share of mangrove species that are threatened,proportion,2020,iucn,higher_is_more_threat,ecological,0.00,,TRUE',
  'mang_mean_height_m,Canopy height,structure,Mean canopy height,m,2020,height,higher_is_more,ecological,18.27,No canopy data,TRUE',
  'pressure_mangrove_climate_current,Climate pressure,pressure_current,Current climate pressure index,index,2020,pressure,higher_is_more_stress,pressure,0.00,,TRUE',
  'mang_internal_qa,Internal QA score,structure,Not for the app,score,2020,qa,neutral,ecological,0.00,,FALSE',
].join('\n');

const indicators = transformBundleIndicators(
  parseCsv<BundleIndicatorRow>(INDICATORS_CSV),
);

function ind(
  key: string,
  overrides: Partial<BundleCellIndicator> = {},
): BundleCellIndicator {
  return {
    key,
    status: 'measured',
    value: 1,
    imputed: false,
    percentile: 50,
    band: {
      family: 'ecological',
      bandMin: 40,
      bandMax: 60,
      wording: 'near median for this {profile_term}',
    },
    tieShare: 0.1,
    profileStats: {
      min: 0,
      q1: 1,
      median: 2,
      q3: 3,
      max: 4,
      n: 50,
      sampledDistribution: [],
    },
    ...overrides,
  };
}

const cell: BundleCellContext = {
  cellId: 102,
  country: 'Kenya',
  iso: 'KEN',
  profileId: 1,
  alternativeProfileId: 2,
  confidence: { baseFitPct: 87, penaltyPct: 1, finalConfidencePct: 86 },
  mangAreaHa: 250.5,
  indicators: [
    ind('mang_area_ha', { value: 250.5, percentile: 83 }),
    ind('mang_fish_dens', { value: 12, percentile: 22 }),
    ind('mang_spec_prop', {
      value: 0,
      percentile: null,
      band: null,
      tieShare: 0.89,
    }),
    ind('mang_mean_height_m', {
      status: 'estimated',
      value: null,
      imputed: true,
      percentile: null,
      band: null,
      tieShare: null,
    }),
    ind('pressure_mangrove_climate_current', { value: 1.51, percentile: 3 }),
    ind('mang_internal_qa', { value: 7 }),
  ],
};

const TOKENS = { profile_term: 'condition profile' };

function renderOpen(
  props: Partial<Parameters<typeof BundleStatisticalDetail>[0]> = {},
) {
  render(
    <BundleStatisticalDetail
      cell={cell}
      indicators={indicators}
      tokens={TOKENS}
      minGroupSize={20}
      selectedCellId={102}
      {...props}
    />,
  );
  fireEvent.click(screen.getByTestId('toggle-button'));
}

describe('BundleStatisticalDetail (GLO-241)', () => {
  afterEach(() => cleanup());

  it('lists each indicator with label, units and definition from indicators.csv', () => {
    renderOpen();

    const row = within(screen.getByTestId('bundle-stat-mang_fish_dens'));
    expect(row.getByText('Fish density')).toBeInTheDocument();
    expect(row.getByText('(individuals per 100 m²)')).toBeInTheDocument();
    expect(
      row.getByText('Estimated density of commercially important fish'),
    ).toBeInTheDocument();
    expect(row.getByText('12')).toBeInTheDocument();
    expect(row.getByText('22nd percentile')).toBeInTheDocument();
    expect(
      row.getByText('near median for this condition profile'),
    ).toBeInTheDocument();
  });

  it('groups by the csv group, headed from the key, in file order', () => {
    renderOpen();

    const headings = screen
      .getAllByRole('heading', { level: 4 })
      .map((h) => h.textContent);
    expect(headings).toEqual([
      'Extent',
      'Function',
      'Structure',
      'Pressure current',
    ]);
    expect(screen.queryByText('pressure_current')).not.toBeInTheDocument();
  });

  it('marks a gap-filled indicator as estimated, with no value', () => {
    renderOpen();

    const row = within(screen.getByTestId('bundle-stat-mang_mean_height_m'));
    expect(row.getByText('Canopy height')).toBeInTheDocument();
    expect(row.getByText('Estimated (gap-filled)')).toBeInTheDocument();
    expect(row.queryByText(/percentile/)).not.toBeInTheDocument();
  });

  it('shows an unranked value with the tie share and no band', () => {
    renderOpen();

    const row = within(screen.getByTestId('bundle-stat-mang_spec_prop'));
    expect(row.getByText('0')).toBeInTheDocument();
    expect(
      row.getByText(
        'Not ranked: 89% of measured tiles in this condition profile share this value.',
      ),
    ).toBeInTheDocument();
    expect(row.queryByText(/percentile/)).not.toBeInTheDocument();
    expect(row.queryByText(/near median/)).not.toBeInTheDocument();
  });

  it('leaves out indicators with show_in_app FALSE', () => {
    renderOpen();

    expect(screen.queryByText('Internal QA score')).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('bundle-stat-mang_internal_qa'),
    ).not.toBeInTheDocument();
  });

  it('uses no legacy wording', () => {
    renderOpen();

    const panel = screen.getByTestId('stats-panel');
    expect(panel).not.toHaveTextContent(
      /typology|Sievers|Ecological indicators|cell/i,
    );
    expect(panel).toHaveTextContent(
      "Percentiles are within this tile's condition profile.",
    );
  });

  it('without profile_term, leaves out the wording and footer instead of guessing', () => {
    renderOpen({ tokens: null });

    expect(screen.queryByText(/near median/)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Percentiles are within/),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText('Not ranked: 89% of measured tiles share this value.'),
    ).toBeInTheDocument();
    expect(screen.getByText('22nd percentile')).toBeInTheDocument();
  });

  it('gives only the value when the profile has too few tiles, with no bar', () => {
    renderOpen({ minGroupSize: 60 });

    const row = screen.getByTestId('bundle-stat-mang_fish_dens');
    expect(
      within(row).getByText(
        'Too few tiles in this condition profile to compare.',
      ),
    ).toBeInTheDocument();
    expect(within(row).queryByText(/percentile/)).not.toBeInTheDocument();
    expect(row.querySelector('.bg-glowdex-teal')).toBeNull();
  });

  it('renders nothing when no listed indicator is in the cell', () => {
    render(
      <BundleStatisticalDetail
        cell={{ ...cell, indicators: [] }}
        indicators={indicators}
        tokens={TOKENS}
        minGroupSize={20}
      />,
    );

    expect(
      screen.queryByTestId('bundle-statistical-detail'),
    ).not.toBeInTheDocument();
  });
});
