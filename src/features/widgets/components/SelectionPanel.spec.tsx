import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import type { BundleCellContext } from '@/api/types';
import { K7_SCHEME } from '@/data/scheme/__fixtures__/k7Fixture';
import { LEGACY_SCHEME } from '@/data/scheme/__fixtures__/legacyFixture';
import type { RichGridCell } from '@/data/types/grid.types';
import { SelectionPanel } from './SelectionPanel';

const legacyCell = {
  id: 18684,
  country: 'South Africa',
  lat: -31.9,
  lng: 29.2,
  mangroves: true,
  clusters: { 5: 1, 18: 1 },
} as unknown as RichGridCell;

const bundleCell = {
  id: 22654,
  country: 'Australia',
  lat: -27.5,
  lng: 153.25,
  mangroves: true,
  clusters: { 7: 3 },
} as unknown as RichGridCell;

function bundleContext(
  overrides: Partial<BundleCellContext> & { finalConfidencePct?: number } = {},
): BundleCellContext {
  const { finalConfidencePct = 82.4, ...rest } = overrides;
  return {
    cellId: 22654,
    country: 'Australia',
    iso: 'AUS',
    profileId: 3,
    alternativeProfileId: 2,
    confidence: { baseFitPct: 91.3, penaltyPct: 8.9, finalConfidencePct },
    mangAreaHa: 120,
    indicators: [],
    ...rest,
  };
}

function renderBundle(context: BundleCellContext | null) {
  return render(
    <SelectionPanel
      selectedCell={bundleCell}
      scheme={K7_SCHEME}
      currentScale={7}
      bundleCell={context}
    />,
  );
}

describe('SelectionPanel', () => {
  describe('legacy dataset', () => {
    it('matches the baseline snapshot', () => {
      const { container } = render(
        <SelectionPanel
          selectedCell={legacyCell}
          scheme={LEGACY_SCHEME}
          currentScale={5}
        />,
      );
      expect(container).toMatchSnapshot();
    });

    it('matches the baseline snapshot with no cell selected', () => {
      const { container } = render(
        <SelectionPanel
          selectedCell={null}
          scheme={LEGACY_SCHEME}
          currentScale={5}
        />,
      );
      expect(container).toMatchSnapshot();
    });
  });

  describe('bundle dataset', () => {
    it.each([
      [82.4, '82% — High confidence'],
      [64.0, '64% — Moderate confidence'],
      [52.6, '53% — Low confidence'],
      [75, '75% — High confidence'],
      [60, '60% — Moderate confidence'],
    ])('renders final confidence %s as "%s"', (finalConfidencePct, text) => {
      renderBundle(bundleContext({ finalConfidencePct }));
      expect(screen.getByText(text)).toBeInTheDocument();
    });

    it('shows the profile name and colour from the bundle on the chip', () => {
      renderBundle(bundleContext());
      const chip = screen.getByText('Gamma Refuge');
      expect(chip.querySelector('span')).toHaveStyle({
        backgroundColor: '#009E73',
      });
    });

    it('shows the alternative profile as next closest', () => {
      renderBundle(bundleContext());
      expect(
        screen.getByText('Next closest: Beta Structured'),
      ).toBeInTheDocument();
    });

    it('takes the profile from the statistics response', () => {
      renderBundle(bundleContext({ profileId: 6, alternativeProfileId: 3 }));
      expect(screen.getByText('Zeta Productive')).toBeInTheDocument();
      expect(
        screen.getByText('Next closest: Gamma Refuge'),
      ).toBeInTheDocument();
    });

    it('shows the tile ID on the coordinates line', () => {
      renderBundle(bundleContext());
      expect(screen.getByText(/· Tile ID 22654$/)).toBeInTheDocument();
    });

    it('shows only the chip until statistics load', () => {
      renderBundle(null);
      expect(screen.getByText('Gamma Refuge')).toBeInTheDocument();
      expect(screen.queryByText(/confidence$/)).not.toBeInTheDocument();
      expect(screen.queryByText(/^Next closest/)).not.toBeInTheDocument();
    });

    it('ignores statistics for a different cell', () => {
      renderBundle(bundleContext({ cellId: 1, profileId: 6 }));
      expect(screen.getByText('Gamma Refuge')).toBeInTheDocument();
      expect(screen.queryByText(/confidence$/)).not.toBeInTheDocument();
    });

    it('does not show base fit or penalty', () => {
      const { container } = renderBundle(bundleContext());
      expect(container).not.toHaveTextContent('91.3');
      expect(container).not.toHaveTextContent('8.9');
    });
  });

  it('shows no confidence line for the legacy dataset, even with bundle data', () => {
    render(
      <SelectionPanel
        selectedCell={legacyCell}
        scheme={LEGACY_SCHEME}
        currentScale={5}
        bundleCell={bundleContext({ cellId: 18684 })}
      />,
    );
    expect(screen.queryByText(/confidence$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Next closest/)).not.toBeInTheDocument();
  });
});
