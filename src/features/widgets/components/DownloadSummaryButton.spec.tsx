import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  render,
  screen,
  waitFor,
  fireEvent,
  cleanup,
} from '@testing-library/react';
import { DownloadSummaryButton } from './DownloadSummaryButton';
import type { EnrichedGridCell } from '@/app/types/app.types';
import { LEGACY_SCHEME } from '@/data/scheme/__fixtures__/legacyFixture';
import { K7_SCHEME } from '@/data/scheme/__fixtures__/k7Fixture';
import type { BundleCellContext } from '@/api/types';
import { Habitat } from '@/types/enums/habitat.enum';

const generateMock = vi.fn();
const generateBundleMock = vi.fn();

vi.mock('../utils/generateCellSummaryPdf', () => ({
  generateCellSummaryPdf: (...args: unknown[]) => generateMock(...args),
}));
vi.mock('../utils/generateBundleCellSummaryPdf', () => ({
  generateBundleCellSummaryPdf: (...args: unknown[]) =>
    generateBundleMock(...args),
}));

function makeCell(): EnrichedGridCell {
  return {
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
}

function renderButton() {
  return render(
    <DownloadSummaryButton
      selectedCell={makeCell()}
      scheme={LEGACY_SCHEME}
      scale={5}
      statisticalSummaries={[]}
      species={[]}
      partners={[]}
    />,
  );
}

describe('DownloadSummaryButton', () => {
  beforeEach(() => {
    generateMock.mockReset();
    cleanup();
  });

  it('generates a PDF summary for the selected cell on click', async () => {
    generateMock.mockResolvedValueOnce(undefined);
    renderButton();

    fireEvent.click(screen.getByRole('button', { name: /download.*summary/i }));

    await waitFor(() => expect(generateMock).toHaveBeenCalledTimes(1));
    const summary = generateMock.mock.calls[0][0];
    expect(summary.location.tileId).toBe(4821);
    expect(summary.citation).toContain('Sievers et al. (2021)');
  });

  it('shows an error message when generation fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    generateMock.mockRejectedValueOnce(new Error('boom'));
    renderButton();

    fireEvent.click(screen.getByRole('button', { name: /download.*summary/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/try again/i);
    errorSpy.mockRestore();
  });
});

describe('DownloadSummaryButton with a context bundle (GLO-249)', () => {
  beforeEach(() => {
    generateMock.mockReset();
    generateBundleMock.mockReset();
    cleanup();
  });

  const bundleCell: BundleCellContext = {
    cellId: 4821,
    country: 'Indonesia',
    iso: 'IDN',
    profileId: 3,
    alternativeProfileId: 2,
    confidence: { baseFitPct: 90, penaltyPct: 8, finalConfidencePct: 82.4 },
    mangAreaHa: 120,
    indicators: [
      {
        key: 'mang_fish_dens',
        status: 'measured',
        value: 12,
        imputed: false,
        percentile: 22,
        band: null,
        tieShare: 0.1,
        profileStats: {
          min: 0,
          q1: 1,
          median: 2,
          q3: 3,
          max: 40,
          n: 50,
          sampledDistribution: [],
        },
      },
    ],
  };

  it('builds the summary from bundle data only, never the legacy path', async () => {
    generateBundleMock.mockResolvedValueOnce(undefined);
    const { container } = render(
      <DownloadSummaryButton
        selectedCell={makeCell()}
        scheme={K7_SCHEME}
        scale={7}
        species={[]}
        partners={[]}
        bundle={{
          cell: bundleCell,
          indicators: [
            {
              key: 'mang_fish_dens',
              label: 'Fish density',
              units: 'individuals/100 m²',
              dimension: 'function',
              habitat: Habitat.MANGROVES,
              direction: 1,
            },
          ],
          tokens: { profile_term: 'condition profile' },
          minGroupSize: 20,
          datasetVersion: '2026.12.1',
        }}
      />,
    );
    expect(container).not.toHaveTextContent(/cell/i);

    fireEvent.click(screen.getByRole('button', { name: /download.*summary/i }));

    await waitFor(() => expect(generateBundleMock).toHaveBeenCalledTimes(1));
    expect(generateMock).not.toHaveBeenCalled();
    const summary = generateBundleMock.mock.calls[0][0];
    expect(summary.location.tileId).toBe(4821);
    expect(summary.profile.name).toBe('Gamma Refuge');
    expect(summary.profile.confidence).toBe('82% — High confidence');
    expect(summary.groups[0].indicators[0]).toMatchObject({
      label: 'Fish density',
      units: 'individuals/100 m²',
      value: '12',
      percentile: '22nd',
    });
    expect(summary.source).toContain('Dataset 2026.12.1');
  });
});
