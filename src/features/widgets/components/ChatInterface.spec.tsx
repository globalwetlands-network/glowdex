import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import type { InsightResponse, LocalSiteContext } from '@/api/types';
import { ChatInterface, type ChatBundleContext } from './ChatInterface';

vi.mock('posthog-js/react', () => ({
  usePostHog: () => ({ capture: vi.fn() }),
}));

// The bundle's own manifest supplies `{profile_term}` (GLO-241).
vi.mock('@/data/loaders/loadContextCopy', () => ({
  loadContextTokens: vi.fn(() =>
    Promise.resolve({ profile_term: 'condition profile' }),
  ),
  loadContextMinGroupSize: vi.fn(() => Promise.resolve(null)),
}));

const insight: InsightResponse = {
  gridCellId: 21812,
  text: 'An example insight.',
  meta: { latencyMs: 0, totalTokensUsed: 0 },
};

function renderChat(props: Partial<Parameters<typeof ChatInterface>[0]> = {}) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ChatInterface
        selectedCellId={21812}
        initialInsight={insight}
        {...props}
      />
    </QueryClientProvider>,
  );
}

const localSiteContext: LocalSiteContext = {
  siteName: 'Mngazana',
  country: 'South Africa',
  partner: 'University of the Western Cape (UWC)',
  year: 2026,
  conditions: [
    { siteType: 'Reference', totalDensity: 28.3, combinedSE: 2.4, samplesN: 6 },
  ],
};

function makeInsight(
  overrides: Partial<InsightResponse> = {},
): InsightResponse {
  return {
    gridCellId: null,
    text: 'Field monitoring summary.',
    sources: [],
    meta: { latencyMs: 1, totalTokensUsed: 1 },
    ...overrides,
  };
}

/** Renders with exactly the given props (no defaults) — GLO-207 cases. */
function renderChatWith(props: ComponentProps<typeof ChatInterface>) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ChatInterface {...props} />
    </QueryClientProvider>,
  );
}

describe('ChatInterface', () => {
  it('marks the assistant as Beta, with the same badge as the landing page', () => {
    renderChat();

    expect(screen.getByText('Beta')).toHaveClass('rounded-full', 'uppercase');
  });

  it('shows the disclaimer and the Sievers et al. (2021) source', () => {
    renderChat();

    expect(screen.getByText(/AI-generated interpretation/)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Sievers et al\. \(2021\)/ }),
    ).toHaveAttribute('href', 'https://doi.org/10.1016/j.ecolind.2021.108141');
  });

  it('shows or hides suggested questions via showSuggestions', () => {
    const { unmount } = renderChat({ showSuggestions: true });
    expect(screen.getByText('Suggested questions')).toBeInTheDocument();
    unmount();

    renderChat({ showSuggestions: false });
    expect(screen.queryByText('Suggested questions')).not.toBeInTheDocument();
  });

  it('gives the icon-only send button an accessible name', () => {
    renderChat();

    expect(
      screen.getByRole('button', { name: 'Send follow-up question' }),
    ).toHaveAttribute('type', 'submit');
  });

  it('keeps the input and suggestions interactive by default', () => {
    renderChat({ showSuggestions: true });

    expect(
      screen.getByPlaceholderText('Ask a follow-up question...'),
    ).toBeEnabled();
    expect(
      screen.getByRole('button', {
        name: 'What are the main ecological signals here?',
      }),
    ).toBeEnabled();
    expect(
      screen.getByRole('button', { name: 'Dismiss suggested questions' }),
    ).toBeInTheDocument();
  });

  it('disables the input and suggestions and shows the hint when readOnly', () => {
    renderChat({
      showSuggestions: true,
      readOnly: true,
      readOnlyHint: <a href="/map">Try it in the map</a>,
    });

    expect(
      screen.getByPlaceholderText('Ask a follow-up question...'),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', {
        name: 'What are the main ecological signals here?',
      }),
    ).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: 'Dismiss suggested questions' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Try it in the map' }),
    ).toBeInTheDocument();
  });

  it('highlights the given phrases in assistant messages, and nothing by default', () => {
    const { container, unmount } = renderChat();
    expect(container.querySelector('mark')).toBeNull();
    unmount();

    renderChat({ highlights: ['example insight'] });
    expect(
      screen.getByText('example insight', { selector: 'mark' }),
    ).toBeInTheDocument();
  });
});

describe('ChatInterface sources (GLO-207)', () => {
  afterEach(() => cleanup());

  it('global mode falls back to Sievers 2021 when no source is returned', () => {
    renderChatWith({
      mode: 'global',
      selectedCellId: 18684,
      initialInsight: makeInsight({ gridCellId: 18684 }),
    });

    expect(
      screen.getByText(/Sievers et al\. \(2021\) Ecological Indicators/),
    ).toBeInTheDocument();
  });

  it('global mode treats cell 0 as a real subject, not "no cell"', () => {
    renderChatWith({
      mode: 'global',
      selectedCellId: 0,
      initialInsight: makeInsight({
        gridCellId: 0,
        text: 'Cell zero insight.',
      }),
    });

    expect(screen.getByText('Cell zero insight.')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toBeEnabled();
  });

  it('local mode shows the partner field-monitoring source, never Sievers', () => {
    renderChatWith({
      mode: 'local',
      selectedSiteId: 'za-mngazana',
      localSiteContext,
      initialInsight: makeInsight(),
    });

    expect(
      screen.getByText(
        'Source: University of the Western Cape (UWC) field monitoring (2026)',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Sievers/)).not.toBeInTheDocument();
  });

  it('still renders the "AI-generated, verify with an expert" caption when sources is empty', () => {
    renderChatWith({
      mode: 'local',
      selectedSiteId: 'za-mngazana',
      localSiteContext,
      initialInsight: makeInsight({ sources: [] }),
    });

    expect(
      screen.getByText(
        /AI-generated interpretation · Always verify with an expert/,
      ),
    ).toBeInTheDocument();
  });

  it('local mode labels the conversation by site, with no cell or tile wording', () => {
    renderChatWith({
      mode: 'local',
      selectedSiteId: 'za-mngazana',
      localSiteContext,
      initialInsight: makeInsight(),
    });

    expect(screen.getByText('Mngazana · South Africa')).toBeInTheDocument();
    expect(screen.queryByText(/Cell ID/)).not.toBeInTheDocument();
    expect(screen.queryByText(/tile/i)).not.toBeInTheDocument();
  });

  it('local mode empty state asks for a monitoring location, not a grid cell', () => {
    renderChatWith({
      mode: 'local',
      selectedSiteId: null,
      localSiteContext: null,
    });

    expect(
      screen.getByText(
        'Select a monitoring location to view contextual analysis.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/grid cell/i)).not.toBeInTheDocument();
  });

  it('local mode shows a DOI-less source as plain text, never linked to Sievers', () => {
    renderChatWith({
      mode: 'local',
      selectedSiteId: 'za-mngazana',
      localSiteContext,
      initialInsight: makeInsight({
        sources: [{ citation: 'UWC field survey 2026', section: 'Methods' }],
      }),
    });

    expect(screen.getByText('UWC field survey 2026')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /UWC field survey/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Sievers/)).not.toBeInTheDocument();
  });
});

// Baseline for the live (legacy) dataset, taken before GLO-241's bundle work:
// these snapshots must not change.
describe('ChatInterface legacy snapshots (GLO-241)', () => {
  const legacyStatistics: InsightResponse['statistics'] = {
    summaries: [
      {
        key: 'mang_fish_dens',
        indicator: 'Fish density',
        groupingLabel: 'Cluster_3',
        cellValue: 2230,
        min: 0,
        q1: 25,
        median: 50,
        q3: 75,
        max: 100,
        percentile: 83,
        sampledDistribution: [],
      },
      {
        key: 'pressure_mangrove_climate_current',
        indicator: 'Climate pressure',
        groupingLabel: 'Cluster_3',
        cellValue: 1.51,
        min: 0,
        q1: 0.5,
        median: 1,
        q3: 1.5,
        max: 2,
        percentile: 91,
        sampledDistribution: [],
      },
    ],
  };

  it('global answer with statistics and no sources (Sievers fallback), detail open', () => {
    const { container } = renderChat({
      initialInsight: makeInsight({
        gridCellId: 21812,
        text: 'A legacy insight.',
        statistics: legacyStatistics,
      }),
    });
    fireEvent.click(screen.getByTestId('toggle-button'));

    expect(container).toMatchSnapshot();
  });

  it('global answer with returned sources', () => {
    const { container } = renderChat({
      initialInsight: makeInsight({
        gridCellId: 21812,
        text: 'A legacy insight.',
        sources: [
          {
            citation: 'Sievers et al. (2021)',
            section: 'Results',
            doi: '10.1016/j.ecolind.2021.108141',
          },
          { citation: 'Sievers et al. (2021)', section: 'Methods' },
        ],
      }),
    });

    expect(container).toMatchSnapshot();
  });

  it('global empty state', () => {
    const { container } = renderChat({ selectedCellId: null });

    expect(container).toMatchSnapshot();
  });
});

describe('ChatInterface with a context bundle (GLO-241)', () => {
  const bundleCell: NonNullable<ChatBundleContext['cell']> = {
    cellId: 21812,
    country: 'Kenya',
    iso: 'KEN',
    profileId: 1,
    alternativeProfileId: 2,
    confidence: { baseFitPct: 87, penaltyPct: 1, finalConfidencePct: 86 },
    mangAreaHa: 250.5,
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
          max: 4,
          n: 50,
          sampledDistribution: [],
        },
      },
    ],
  };
  const bundle: ChatBundleContext = {
    cell: bundleCell,
    indicators: [
      {
        key: 'mang_fish_dens',
        label: 'Fish density',
        units: 'individuals per 100 m²',
        dimension: 'function',
        habitat: 'all',
        direction: 1,
        description: 'Estimated density of commercially important fish',
      },
    ],
  };

  it('renders no sources footer when the API returns no sources', () => {
    renderChat({
      bundle,
      initialInsight: makeInsight({ gridCellId: 21812, sources: [] }),
    });

    expect(screen.queryByText('Sources')).not.toBeInTheDocument();
    expect(screen.queryByText(/Sievers/)).not.toBeInTheDocument();
    expect(screen.queryByTestId('bundle-sources')).not.toBeInTheDocument();
  });

  it('renders every returned source, linking the DOI or the URL', () => {
    renderChat({
      bundle,
      initialInsight: makeInsight({
        gridCellId: 21812,
        sources: [
          {
            key: 'gmw',
            citation: 'Bunting et al. (2022) Global Mangrove Watch',
            type: 'dataset',
            doi: '10.3390/rs14153657',
          },
          {
            key: 'fish',
            citation: 'zu Ermgassen et al. (2020) Fish density model',
            type: 'model',
            url: 'https://example.org/fish',
          },
          { key: 'notes', citation: 'Field notes', type: 'other' },
        ],
      }),
    });

    const footer = screen.getByTestId('bundle-sources');
    expect(screen.getByRole('link', { name: /Bunting et al/ })).toHaveAttribute(
      'href',
      'https://doi.org/10.3390/rs14153657',
    );
    expect(
      screen.getByRole('link', { name: /zu Ermgassen et al/ }),
    ).toHaveAttribute('href', 'https://example.org/fish');
    expect(screen.getByText('Field notes').closest('a')).toBeNull();
    expect(footer).not.toHaveTextContent(/Sievers/);
  });

  it('lists a repeated citation once and keeps a full-URL DOI intact', () => {
    // As the API returns retrieved literature: one entry per section, with
    // `doi` already a full URL.
    renderChat({
      bundle,
      initialInsight: makeInsight({
        gridCellId: 21812,
        sources: [
          {
            citation: 'Sievers et al. (2021)',
            section: 'Results',
            doi: 'https://doi.org/10.1016/j.ecolind.2021.108141',
          },
          {
            citation: 'Sievers et al. (2021)',
            section: 'Methods',
            doi: 'https://doi.org/10.1016/j.ecolind.2021.108141',
          },
        ],
      }),
    });

    const links = screen.getAllByRole('link', {
      name: 'Sievers et al. (2021)',
    });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute(
      'href',
      'https://doi.org/10.1016/j.ecolind.2021.108141',
    );
  });

  it('says "tile", not "cell", in its own text', () => {
    renderChat({ bundle, initialInsight: makeInsight({ gridCellId: 21812 }) });

    expect(screen.getByText('Tile ID: 21812')).toBeInTheDocument();
    expect(screen.queryByText(/Cell ID/)).not.toBeInTheDocument();
  });

  it('empty state asks for a tile', () => {
    renderChat({ bundle, selectedCellId: null });

    expect(
      screen.getByText('Click a tile to view contextual analysis.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/grid cell/)).not.toBeInTheDocument();
  });

  it('shows the bundle statistical detail, never the legacy one', () => {
    renderChat({
      bundle,
      initialInsight: makeInsight({
        gridCellId: 21812,
        statistics: {
          summaries: [
            {
              key: 'mang_fish_dens',
              indicator: 'Fish density',
              groupingLabel: 'Cluster_3',
              cellValue: 2230,
              min: 0,
              q1: 1,
              median: 2,
              q3: 3,
              max: 4,
              percentile: 83,
              sampledDistribution: [],
            },
          ],
        },
      }),
    });

    expect(screen.getByTestId('bundle-statistical-detail')).toBeInTheDocument();
    expect(
      screen.queryByTestId('statistical-detail-toggle'),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('toggle-button'));
    expect(screen.getByText('22nd percentile')).toBeInTheDocument();
    expect(screen.queryByText(/typology/)).not.toBeInTheDocument();
  });

  it('shows no statistical detail until the tile statistics load', () => {
    renderChat({
      bundle: { ...bundle, cell: null },
      initialInsight: makeInsight({ gridCellId: 21812 }),
    });

    expect(
      screen.queryByTestId('bundle-statistical-detail'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('statistical-detail-toggle'),
    ).not.toBeInTheDocument();
  });
});
