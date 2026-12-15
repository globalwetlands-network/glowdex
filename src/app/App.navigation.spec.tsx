/**
 * Panel navigation when a tile or partner marker is selected on the map
 * (GLO-252). Renders the real `App` shell, layout and mobile tab bar; the
 * map, side panel, data and network hooks are stubbed so only the selection
 * handlers and tab state are under test.
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const capture = vi.fn();
vi.mock('posthog-js/react', () => ({ usePostHog: () => ({ capture }) }));

vi.mock('@/app/AppProviders', () => ({
  AppProviders: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/context/DataContext', () => ({
  useData: () => ({
    gridCells: [],
    geojson: { type: 'FeatureCollection', features: [] },
    profileScheme: null,
    indicators: [],
    datasetVersion: null,
    localSites: [],
    isLoading: false,
    error: null,
    retry: vi.fn(),
  }),
}));
vi.mock('@/context/FilterContext', () => ({
  useFilter: () => ({
    filterState: { typologyScale: null },
    setFilterState: vi.fn(),
  }),
}));
vi.mock('@/context/SelectionContext', async () => {
  const { useState } = await import('react');
  return {
    useSelection: () => {
      const [selectedCellId, setSelectedCellId] = useState<number | null>(null);
      return { selectedCellId, setSelectedCellId };
    },
  };
});
vi.mock('@/features/analytics', () => ({
  useFilterAnalytics: () => {},
  useSelectionAnalytics: () => {},
}));
vi.mock('@/features/widgets/hooks/useFilteredGridCells', () => ({
  useFilteredGridCells: () => [],
}));
vi.mock('@/features/widgets/hooks/useIndicatorDistributions', () => ({
  useIndicatorDistributions: () => ({}),
}));
vi.mock('@/data/hooks/useGlobalStatistics', () => ({
  useGlobalStatistics: () => ({ data: undefined }),
}));
vi.mock('@/data/hooks/useDatasetSkew', () => ({
  useDatasetSkew: () => ({ skewActive: false }),
}));
vi.mock('@/api/hooks/usePartners', () => ({
  usePartners: () => ({
    data: { partners: [{ id: 'uwc', coordinates: [29.2, -31.9] }] },
    isLoading: false,
    isError: false,
  }),
}));
vi.mock('@/api/hooks/useSpeciesConfig', () => ({
  useSpeciesConfig: () => ({ data: undefined }),
}));
vi.mock('./hooks/useEntryMode', () => ({
  useEntryMode: () => ({
    entryMode: 'global',
    siteParam: null,
    enterLocalSite: vi.fn(),
    replaceSiteParam: vi.fn(),
    setMode: vi.fn(),
  }),
}));
vi.mock('./hooks/useSelectedCell', () => ({
  useSelectedCell: (id: number | null) =>
    id === null ? null : { id, mangroves: true, clusters: { 5: 1 } },
}));
vi.mock('./hooks/useActiveScale', () => ({ useActiveScale: () => 5 }));
vi.mock('./components/WelcomeModal', () => ({ WelcomeModal: () => null }));
vi.mock('./components/TopBar', () => ({ TopBar: () => null }));

// The map: a tile and a partner marker to click.
vi.mock('@/features/map/components/Map', () => ({
  GridMap: ({
    onCellSelect,
    onPartnerClick,
  }: {
    onCellSelect: (id: number | null) => void;
    onPartnerClick: (id: string) => void;
  }) => (
    <div>
      <button type="button" onClick={() => onCellSelect(18684)}>
        map: select tile
      </button>
      <button type="button" onClick={() => onPartnerClick('uwc')}>
        map: click partner
      </button>
    </div>
  ),
}));

// The side panel: exposes the tab state it is given.
vi.mock('./components/SidePanel', () => ({
  SidePanel: ({
    activeTab,
    onTabChange,
    showAnalysisBadge,
    scrollToTopSignal,
  }: {
    activeTab: string;
    onTabChange: (tab: 'analysis' | 'biodiversity') => void;
    showAnalysisBadge?: boolean;
    scrollToTopSignal?: number;
  }) => (
    <div
      data-testid="side-panel"
      data-tab={activeTab}
      data-badge={String(!!showAnalysisBadge)}
      data-scroll={String(scrollToTopSignal ?? 0)}
    >
      <button type="button" onClick={() => onTabChange('biodiversity')}>
        panel: open biodiversity
      </button>
    </div>
  ),
}));

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', {
    value: width,
    configurable: true,
    writable: true,
  });
}

const click = (name: string) =>
  act(() => {
    fireEvent.click(screen.getAllByRole('button', { name })[0]);
  });

/** The side panel's tab (the layout renders the panel in more than one slot). */
const panel = () => screen.getAllByTestId('side-panel')[0];

/** The active tab in the mobile bottom bar. */
function mobileActiveTab(): string | undefined {
  return ['Analysis', 'Biodiversity', 'Map'].find((name) =>
    screen.getByRole('button', { name }).className.includes('text-[#0f6e56]'),
  );
}

const panelTabEvents = () =>
  capture.mock.calls.filter(([event]) => event === 'panel_tab_changed');

describe('selecting a tile or partner marker (GLO-252)', () => {
  beforeEach(() => capture.mockReset());
  afterEach(() => cleanup());

  describe('mobile viewport', () => {
    beforeEach(() => setViewportWidth(375));

    it('selecting a tile opens Analysis, scrolled to the top, with no badge', () => {
      render(<App />);
      click('Map');
      capture.mockReset();

      click('map: select tile');

      expect(mobileActiveTab()).toBe('Analysis');
      expect(panel()).toHaveAttribute('data-tab', 'analysis');
      expect(Number(panel().dataset.scroll)).toBeGreaterThan(0);
      // The user is already on Analysis: no "unvisited" badge on it.
      expect(panel()).toHaveAttribute('data-badge', 'false');
      expect(panelTabEvents()).toEqual([
        [
          'panel_tab_changed',
          {
            tab: 'analysis',
            trigger: 'cell_select',
            is_mobile: true,
            had_cell_selected: false,
          },
        ],
      ]);
    });

    it('selecting a partner marker still opens Biodiversity', () => {
      render(<App />);
      click('Map');
      capture.mockReset();

      click('map: click partner');

      expect(mobileActiveTab()).toBe('Biodiversity');
      expect(panel()).toHaveAttribute('data-tab', 'biodiversity');
      expect(panelTabEvents()).toEqual([
        [
          'panel_tab_changed',
          {
            tab: 'biodiversity',
            trigger: 'partner_click',
            is_mobile: true,
            had_cell_selected: false,
          },
        ],
      ]);
    });

    it('after a partner marker, selecting a tile opens Analysis', () => {
      render(<App />);
      click('map: click partner');
      click('Map');

      click('map: select tile');

      expect(mobileActiveTab()).toBe('Analysis');
      expect(panel()).toHaveAttribute('data-tab', 'analysis');
    });
  });

  describe('desktop viewport', () => {
    beforeEach(() => setViewportWidth(1280));

    it('selecting a tile leaves Biodiversity open, with the badge on Analysis', () => {
      render(<App />);
      click('panel: open biodiversity');
      capture.mockReset();

      click('map: select tile');

      expect(panel()).toHaveAttribute('data-tab', 'biodiversity');
      expect(panel()).toHaveAttribute('data-badge', 'true');
      expect(panelTabEvents()).toEqual([]);
    });

    it('selecting a tile leaves Analysis open', () => {
      render(<App />);

      click('map: select tile');

      expect(panel()).toHaveAttribute('data-tab', 'analysis');
      expect(panel()).toHaveAttribute('data-scroll', '0');
      expect(panelTabEvents()).toEqual([]);
    });
  });
});
