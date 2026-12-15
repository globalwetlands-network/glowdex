import { render, screen, cleanup, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CONTEXT_SETTINGS_QUERY_KEY } from '@/data/hooks/useContextSettings';
import type { ComponentProps } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { LEGACY_SCHEME } from '@/data/scheme/__fixtures__/legacyFixture';
import { K7_SCHEME } from '@/data/scheme/__fixtures__/k7Fixture';
import { SidePanel } from './SidePanel';
import type { EnrichedGridCell } from '../types/app.types';
import type { BundleCellContext, LocalSiteContext } from '@/api/types';

// Gating is what's under test here, so heavy children are stubbed to
// markers. BiodiversityPanel stays real so its switches can be checked.
vi.mock('./AnalysisAssistantWidget', () => ({
  AnalysisAssistantWidget: ({
    mode,
    bundle,
  }: {
    mode: string;
    bundle?: { cell: { cellId: number } | null; indicators: unknown[] };
  }) => (
    <div
      data-testid={`assistant-${mode}`}
      data-bundle={bundle ? `cell-${bundle.cell?.cellId ?? 'none'}` : 'legacy'}
    />
  ),
}));
vi.mock('./GlobalWetlandsAnalysisWidget', () => ({
  GlobalWetlandsAnalysisWidget: () => <div data-testid="global-widget" />,
}));
vi.mock('@/features/localPanel', () => ({
  LocalAnimalPanel: () => <div data-testid="local-panel" />,
}));
vi.mock('@/features/widgets/components/FilterControls', () => ({
  FilterControls: () => <div data-testid="filters" />,
}));
vi.mock('@/features/widgets/components/SelectionPanel', () => ({
  SelectionPanel: () => <div data-testid="selection-panel" />,
}));
vi.mock('@/features/widgets/components/DownloadSummaryButton', () => ({
  DownloadSummaryButton: ({
    bundle,
  }: {
    bundle?: { cell: { cellId: number }; datasetVersion: string | null };
  }) => (
    <div
      data-testid="download-summary"
      data-bundle={
        bundle
          ? `cell-${bundle.cell.cellId}@${bundle.datasetVersion}`
          : 'legacy'
      }
    />
  ),
}));
vi.mock('@/components/widgets/SpeciesSpotlight', () => ({
  SpeciesSpotlightWidget: () => <div data-testid="species-spotlight" />,
}));
vi.mock('@/components/widgets/Partner', () => ({
  PartnerWidget: () => <div data-testid="partner-widget" />,
}));
vi.mock('@/api/hooks/usePartners', () => ({
  usePartners: () => ({ data: { partners: [] } }),
}));
vi.mock('posthog-js/react', () => ({
  usePostHog: () => ({ capture: vi.fn() }),
}));

const cell = {
  id: 18684,
  mangroves: true,
  clusters: { 5: 1, 18: 1 },
} as unknown as EnrichedGridCell;

const localSiteContext: LocalSiteContext = {
  siteName: 'Mngazana',
  country: 'South Africa',
  partner: 'UWC',
  year: 2026,
  conditions: [
    { siteType: 'Reference', totalDensity: 28.3, combinedSE: 2.4, samplesN: 6 },
  ],
};

function renderPanel({
  contextSettingsLoaded = true,
  ...overrides
}: Partial<ComponentProps<typeof SidePanel>> & {
  /** Whether the bundle's own manifest settings are already in the cache. */
  contextSettingsLoaded?: boolean;
}) {
  const client = new QueryClient();
  if (contextSettingsLoaded) {
    client.setQueryData(CONTEXT_SETTINGS_QUERY_KEY, {
      tokens: { profile_term: 'condition profile' },
      minGroupSize: 20,
    });
  }
  const props: ComponentProps<typeof SidePanel> = {
    mode: 'global',
    filterState: {
      typologyScale: null,
    } as ComponentProps<typeof SidePanel>['filterState'],
    onFilterChange: vi.fn(),
    selectedCell: null,
    onClearSelection: vi.fn(),
    profileScheme: LEGACY_SCHEME,
    activeScale: 5,
    distributions: {} as ComponentProps<typeof SidePanel>['distributions'],
    isLoading: false,
    visibleCellCount: 2845,
    onSpeciesLayerToggle: vi.fn(),
    onPartnerLayerToggle: vi.fn(),
    partnerLayerEnabled: true,
    onMangroveLayerToggle: vi.fn(),
    mangroveLayerEnabled: true,
    activeTab: 'analysis',
    onTabChange: vi.fn(),
    clickedPartnerId: null,
    localSites: [],
    selectedSiteId: null,
    onSiteSelect: vi.fn(),
    onSiteClear: vi.fn(),
    localSiteLayerEnabled: true,
    onLocalSiteLayerToggle: vi.fn(),
    onViewLocalData: vi.fn(),
    localSiteContext: null,
    isLocalContextPending: false,
    speciesConfig: [],
    partners: [],
    ...overrides,
  };
  return render(
    <QueryClientProvider client={client}>
      <SidePanel {...props} />
    </QueryClientProvider>,
  );
}

describe('SidePanel mode gating (GLO-207)', () => {
  afterEach(() => cleanup());

  describe('Local mode', () => {
    it('Analysis shows only the local animal panel, no global content', () => {
      renderPanel({ mode: 'local' });

      expect(screen.getByTestId('local-panel')).toBeInTheDocument();
      expect(screen.queryByTestId('global-widget')).not.toBeInTheDocument();
      expect(screen.queryByTestId('filters')).not.toBeInTheDocument();
      expect(screen.queryByTestId('selection-panel')).not.toBeInTheDocument();
      expect(screen.queryByText(/tile/i)).not.toBeInTheDocument();
    });

    it('never renders global cards even if a cell is passed in', () => {
      renderPanel({ mode: 'local', selectedCell: cell });

      expect(screen.queryByTestId('global-widget')).not.toBeInTheDocument();
      expect(screen.queryByTestId('filters')).not.toBeInTheDocument();
      expect(screen.queryByTestId('assistant-global')).not.toBeInTheDocument();
    });

    it('shows a site-scoped assistant once a site has local context', () => {
      renderPanel({
        mode: 'local',
        selectedSiteId: 'za-mngazana',
        localSiteContext,
      });

      expect(screen.getByTestId('assistant-local')).toBeInTheDocument();
      expect(screen.queryByTestId('assistant-global')).not.toBeInTheDocument();
    });

    it('keeps the Biodiversity tab widgets but hides the pin switch', () => {
      renderPanel({ mode: 'local' });

      expect(screen.getByTestId('partner-widget')).toBeInTheDocument();
      expect(screen.getByTestId('species-spotlight')).toBeInTheDocument();
      const switches = screen.getAllByRole('switch');
      expect(switches).toHaveLength(1); // mangrove extent only
      expect(
        screen.getByText('Show mangrove habitat extent'),
      ).toBeInTheDocument();
      expect(
        screen.queryByText('Show monitoring locations on map'),
      ).not.toBeInTheDocument();
    });

    it('hides the "Mangrove Tiles" footer', () => {
      renderPanel({ mode: 'local' });
      expect(screen.queryByText(/Mangrove Tiles/)).not.toBeInTheDocument();
    });
  });

  describe('Global mode', () => {
    it('puts the assistant last, after the analysis cards', () => {
      renderPanel({ mode: 'global', selectedCell: cell });
      const analysis = screen.getByTestId('global-widget');
      const assistant = screen.getByTestId('assistant-global');
      expect(
        analysis.compareDocumentPosition(assistant) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it('shows the tile prompt and no local widget when nothing is selected', () => {
      renderPanel({ mode: 'global' });

      expect(screen.queryByTestId('local-panel')).not.toBeInTheDocument();
      expect(
        screen.getAllByText(/Select a colored tile/).length,
      ).toBeGreaterThan(0);
    });

    it('shows the cell cards for a selected cell, without the local widget', () => {
      renderPanel({ mode: 'global', selectedCell: cell });

      expect(screen.getByTestId('global-widget')).toBeInTheDocument();
      expect(screen.getByTestId('filters')).toBeInTheDocument();
      expect(screen.getByTestId('assistant-global')).toBeInTheDocument();
      expect(screen.queryByTestId('local-panel')).not.toBeInTheDocument();
    });

    it('keeps the pin switch on the Biodiversity tab and the tile footer', () => {
      renderPanel({ mode: 'global' });

      expect(
        screen.getByText('Show monitoring locations on map'),
      ).toBeInTheDocument();
      const footer = screen.getByText(/Mangrove Tiles/);
      expect(within(footer).getByText(/2,845/)).toBeTruthy();
    });
  });
});

describe('SidePanel with a context bundle (GLO-241)', () => {
  afterEach(() => cleanup());

  const bundleCell = {
    cellId: 18684,
    indicators: [],
  } as unknown as BundleCellContext;

  it('legacy: keeps the download button and gives the assistant no bundle', () => {
    renderPanel({ selectedCell: cell });

    expect(screen.getByTestId('download-summary')).toHaveAttribute(
      'data-bundle',
      'legacy',
    );
    expect(screen.getByTestId('assistant-global')).toHaveAttribute(
      'data-bundle',
      'legacy',
    );
  });

  it('bundle: shows the bundle download (GLO-249) and passes the tile to the assistant', () => {
    renderPanel({
      selectedCell: cell,
      profileScheme: K7_SCHEME,
      activeScale: 7,
      bundleCell,
      datasetVersion: '2026.12.1',
    });

    expect(screen.getByTestId('download-summary')).toHaveAttribute(
      'data-bundle',
      'cell-18684@2026.12.1',
    );
    expect(screen.getByTestId('assistant-global')).toHaveAttribute(
      'data-bundle',
      'cell-18684',
    );
  });

  it('bundle: no download until the bundle’s own settings have loaded', () => {
    renderPanel({
      selectedCell: cell,
      profileScheme: K7_SCHEME,
      activeScale: 7,
      bundleCell,
      contextSettingsLoaded: false,
    });

    expect(screen.queryByTestId('download-summary')).not.toBeInTheDocument();
  });

  it('bundle: no download until the selected tile’s statistics have loaded', () => {
    renderPanel({
      selectedCell: cell,
      profileScheme: K7_SCHEME,
      activeScale: 7,
      bundleCell: { ...bundleCell, cellId: 99999 },
    });

    expect(screen.queryByTestId('download-summary')).not.toBeInTheDocument();
  });
});
