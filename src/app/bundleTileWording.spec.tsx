/**
 * GLO-250: on a dataset with a context bundle, no main screen calls the map
 * unit a "cell" or "grid cell"; it is a "tile". Each screen is rendered with
 * the bundle fixtures and its text and accessible names are checked.
 * Identifiers, class names and analytics names are not user-facing and are
 * not checked.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BundleCellContext, InsightResponse } from '@/api/types';
import { MenuDrawer } from '@/app/components/MenuDrawer';
import { GlobalEmptyStateGuide } from '@/app/components/GlobalEmptyStateGuide';
import { GlobalWetlandsAnalysisWidget } from '@/app/components/GlobalWetlandsAnalysisWidget';
import type { EnrichedGridCell } from '@/app/types/app.types';
import { TypologyLegend } from '@/components/TypologyLegend/TypologyLegend';
import {
  BUNDLE_MANIFEST,
  createTestQueryClient,
  renderWithQueryClient,
  resetContextStore,
  stubContextStore,
} from '@/data/appCopy/__fixtures__/contextStore';
import glossaryMixed from '@/data/appCopy/__fixtures__/glossary-mixed.md?raw';
import howItWorksMixed from '@/data/appCopy/__fixtures__/how-it-works-mixed.md?raw';
import contextManifest from '@/data/appCopy/__fixtures__/manifest.json?raw';
import { K7_SCHEME } from '@/data/scheme/__fixtures__/k7Fixture';
import type { RichGridCell } from '@/data/types/grid.types';
import MapTooltip from '@/features/map/components/MapTooltip';
import { ChatInterface } from '@/features/widgets/components/ChatInterface';
import { FilterControls } from '@/features/widgets/components/FilterControls';
import { SelectionPanel } from '@/features/widgets/components/SelectionPanel';
import { INITIAL_FILTER_STATE } from '@/features/widgets/types/filter.types';
import { Habitat } from '@/types/enums/habitat.enum';

vi.mock('posthog-js/react', () => ({
  usePostHog: () => ({ capture: vi.fn() }),
}));
// Plotly needs a real canvas; the chart's surrounding text is what's checked.
vi.mock('@/components/charts/Plot', () => ({
  Plot: () => <div data-testid="plot" />,
}));

/** "cell", "cells", "grid cell", "grid-cell", any case, as a whole word. */
const CELL_WORD = /\b(grid[ -]?)?cells?\b/i;
const NAME_ATTRIBUTES = ['aria-label', 'title', 'alt', 'placeholder'];

/** Fails with the offending text if the map unit is called a cell. */
function expectNoCellWord(root: HTMLElement) {
  const texts = [root.textContent ?? ''];
  for (const el of [root, ...root.querySelectorAll('*')]) {
    for (const name of NAME_ATTRIBUTES) {
      const value = el.getAttribute(name);
      if (value) texts.push(value);
    }
  }
  const hits = texts.filter((t) => CELL_WORD.test(t));
  expect(hits, 'user-facing text says "cell"').toEqual([]);
}

const tile = {
  id: 22654,
  country: 'Australia',
  iso3: 'AUS',
  lat: -27.5,
  lng: 153.25,
  mangroves: true,
  clusters: { 7: 3 },
} as unknown as RichGridCell & EnrichedGridCell;

const bundleCell: BundleCellContext = {
  cellId: 22654,
  country: 'Australia',
  iso: 'AUS',
  profileId: 3,
  alternativeProfileId: 2,
  confidence: { baseFitPct: 91.3, penaltyPct: 8.9, finalConfidencePct: 82.4 },
  mangAreaHa: 120,
  indicators: [
    {
      key: 'mang_fish_dens',
      status: 'measured',
      value: 12,
      imputed: false,
      percentile: 22,
      band: {
        family: 'ecological',
        bandMin: 10,
        bandMax: 25,
        wording: 'below typical range for this {profile_term}',
      },
      tieShare: 0.1,
      profileStats: {
        min: 0,
        q1: 5,
        median: 15,
        q3: 25,
        max: 40,
        n: 50,
        sampledDistribution: [],
      },
    },
  ],
};

const indicators = [
  {
    key: 'mang_fish_dens',
    label: 'Fish density',
    units: 'individuals/100 m²',
    dimension: 'function',
    habitat: Habitat.MANGROVES,
    direction: 1 as const,
    description: 'Mean mangrove fish density.',
  },
];

function withQueryClient(ui: ReactElement) {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      {ui}
    </QueryClientProvider>,
  );
}

describe('a dataset with a context bundle says "tile", not "cell" (GLO-250)', () => {
  beforeEach(() => {
    stubContextStore({
      manifest: BUNDLE_MANIFEST,
      contextFiles: {
        'manifest.json': contextManifest,
        'app/glossary.md': glossaryMixed,
        'app/how-it-works.md': howItWorksMixed,
      },
    });
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  afterEach(() => {
    cleanup();
    resetContextStore();
  });

  it('side panel empty state', () => {
    const { container } = render(<GlobalEmptyStateGuide />);
    expectNoCellWord(container);
  });

  it('map tooltip', () => {
    const { container } = render(
      <MapTooltip x={0} y={0} cell={tile} typologyScale={7} term="Profile" />,
    );
    expect(container).toHaveTextContent('Tile ID: 22654');
    expectNoCellWord(container);
  });

  it('legend', () => {
    const { container } = render(
      <TypologyLegend
        scheme={K7_SCHEME}
        currentScale={7}
        activeClusterId={3}
      />,
    );
    expectNoCellWord(container);
  });

  it('filters, with the profile explainer open', () => {
    const { container } = render(
      <FilterControls
        filterState={INITIAL_FILTER_STATE}
        onFilterChange={() => {}}
        scheme={K7_SCHEME}
        activeClusterId={3}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /what are profiles/i }));
    expect(container).toHaveTextContent('group mangrove tiles');
    expectNoCellWord(container);
  });

  it('selection panel, with and without a tile', () => {
    const { container, rerender } = render(
      <SelectionPanel
        selectedCell={tile}
        scheme={K7_SCHEME}
        currentScale={7}
        bundleCell={bundleCell}
      />,
    );
    expectNoCellWord(container);

    rerender(
      <SelectionPanel
        selectedCell={null}
        scheme={K7_SCHEME}
        currentScale={7}
        bundleCell={null}
      />,
    );
    expectNoCellWord(container);
  });

  it('global wetlands analysis card', () => {
    const { container } = render(
      <GlobalWetlandsAnalysisWidget
        selectedCell={tile}
        distributions={{
          function: [
            {
              indicator: indicators[0],
              values: [1, 5, 12, 30],
              selectedValue: 12,
            },
          ],
        }}
        isLoading={false}
        isBundle
      />,
    );
    expect(container).toHaveTextContent('Analyzing data for tile: 22654');
    expectNoCellWord(container);
  });

  it('assistant: empty state', () => {
    const { container } = withQueryClient(
      <ChatInterface
        selectedCellId={null}
        bundle={{ cell: null, indicators }}
      />,
    );
    expect(container).toHaveTextContent('Click a tile');
    expectNoCellWord(container);
  });

  it('assistant: error state', () => {
    const { container } = withQueryClient(
      <ChatInterface
        selectedCellId={22654}
        initialError={new Error('boom')}
        bundle={{ cell: bundleCell, indicators }}
      />,
    );
    expect(container).toHaveTextContent('Failed to load context for this tile');
    expectNoCellWord(container);
  });

  it('assistant: answer with sources and statistical detail open', async () => {
    const insight: InsightResponse = {
      gridCellId: 22654,
      text: 'An example answer about this tile.',
      sources: [
        {
          key: 'gmw',
          citation: 'Bunting et al. (2022)',
          type: 'dataset',
          doi: '10.3390/rs14153657',
        },
      ],
      meta: { latencyMs: 1, totalTokensUsed: 1 },
    };
    const { container } = withQueryClient(
      <ChatInterface
        selectedCellId={22654}
        initialInsight={insight}
        bundle={{ cell: bundleCell, indicators }}
      />,
    );
    fireEvent.click(screen.getByTestId('toggle-button'));
    await waitFor(() =>
      expect(container).toHaveTextContent(
        "Percentiles are within this tile's condition profile.",
      ),
    );
    expect(container).toHaveTextContent('Tile ID: 22654');
    expectNoCellWord(container);
  });

  it('menu: How to Use and Terminology from the bundle', async () => {
    const help = renderWithQueryClient(
      <MenuDrawer isOpen onClose={() => {}} activeItem="help" />,
    );
    await screen.findByText('Global view');
    expectNoCellWord(help.container.ownerDocument.body);
    help.unmount();

    const terms = renderWithQueryClient(
      <MenuDrawer isOpen onClose={() => {}} activeItem="methods" />,
    );
    await screen.findByText('Condition profile');
    expectNoCellWord(terms.container.ownerDocument.body);
  });
});

describe('GlobalWetlandsAnalysisWidget wording', () => {
  afterEach(() => cleanup());

  it('keeps "cell" for the legacy dataset', () => {
    render(
      <GlobalWetlandsAnalysisWidget
        selectedCell={tile}
        distributions={{}}
        isLoading={false}
      />,
    );
    expect(
      screen.getByText('Analyzing data for cell: 22654'),
    ).toBeInTheDocument();
  });

  it('says "tile" for a dataset with a context bundle', () => {
    render(
      <GlobalWetlandsAnalysisWidget
        selectedCell={tile}
        distributions={{}}
        isLoading={false}
        isBundle
      />,
    );
    expect(
      screen.getByText('Analyzing data for tile: 22654'),
    ).toBeInTheDocument();
  });
});
