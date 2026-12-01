import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MENU_CONTENT, TERMINOLOGY } from '@/app/content/menuContent';
import {
  BUNDLE_MANIFEST,
  LEGACY_MANIFEST,
  renderWithQueryClient,
  requestedContext,
  settleContext,
  stubContextStore,
} from '@/data/appCopy/__fixtures__/contextStore';
import glossaryPlaceholders from '@/data/appCopy/__fixtures__/glossary-placeholders.md?raw';
import glossary from '@/data/appCopy/__fixtures__/glossary.md?raw';
import howItWorksPlaceholders from '@/data/appCopy/__fixtures__/how-it-works-placeholders.md?raw';
import howItWorks from '@/data/appCopy/__fixtures__/how-it-works.md?raw';
import contextManifest from '@/data/appCopy/__fixtures__/manifest.json?raw';
import { datasetClient } from '@/data/store/datasetClient';
import { MenuDrawer } from './MenuDrawer';

function stubBundle(files: Record<string, string>) {
  return stubContextStore({
    manifest: BUNDLE_MANIFEST,
    contextFiles: { ...files, 'manifest.json': contextManifest },
  });
}

/** Terminology entries as rendered: [term, definition]. */
function renderedTerms() {
  return Array.from(
    screen.getByRole('dialog').querySelectorAll('.border-l-2'),
    (entry) => {
      const [term, ...definition] = Array.from(
        entry.children,
        (child) => child.textContent,
      );
      return [term, definition.join('\n')];
    },
  );
}

/** Help section headings as rendered (the repo copy's first has none). */
function helpHeadings() {
  return within(screen.getByRole('dialog'))
    .queryAllByRole('heading', { level: 3 })
    .map((heading) => heading.textContent);
}

describe('MenuDrawer', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    datasetClient.resetManifest();
  });

  describe('legacy dataset (no context_path)', () => {
    it('renders the Terminology panel unchanged', () => {
      stubContextStore({ manifest: LEGACY_MANIFEST });
      renderWithQueryClient(
        <MenuDrawer isOpen onClose={() => {}} activeItem="methods" />,
      );

      expect(screen.getByRole('dialog')).toMatchSnapshot();
    });

    it('renders the How to Use panel unchanged', () => {
      stubContextStore({ manifest: LEGACY_MANIFEST });
      renderWithQueryClient(
        <MenuDrawer isOpen onClose={() => {}} activeItem="help" />,
      );

      expect(screen.getByRole('dialog')).toMatchSnapshot();
    });

    it('makes no context request', async () => {
      const fetchMock = stubContextStore({ manifest: LEGACY_MANIFEST });
      renderWithQueryClient(
        <MenuDrawer isOpen onClose={() => {}} activeItem="methods" />,
      );
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(requestedContext(fetchMock)).toBe(false);
    });
  });

  describe('Terminology from app/glossary.md', () => {
    it('renders the bundle terms; a placeholder term keeps its current definition', async () => {
      const fetchMock = stubBundle({ 'app/glossary.md': glossary });
      renderWithQueryClient(
        <MenuDrawer isOpen onClose={() => {}} activeItem="methods" />,
      );
      await settleContext(fetchMock, 'manifest.json');

      const typology = TERMINOLOGY.find((t) => t.term === 'Typology');
      expect(renderedTerms()).toEqual([
        [
          'Condition profile',
          'A group of mangrove areas that share similar characteristics and pressures.',
        ],
        ['Typology', typology?.definition],
        [
          'Indicator',
          'A measured value describing one aspect of a mangrove area.',
        ],
        // "Pressure" is a placeholder with no current definition: dropped.
      ]);
    });

    it('renders the current terms when every term is a placeholder', async () => {
      const fetchMock = stubBundle({ 'app/glossary.md': glossaryPlaceholders });
      renderWithQueryClient(
        <MenuDrawer isOpen onClose={() => {}} activeItem="methods" />,
      );
      await settleContext(fetchMock, 'manifest.json');

      expect(renderedTerms()).toEqual(
        TERMINOLOGY.map((t) => [t.term, t.definition]),
      );
    });

    it('renders the current terms when the fetch fails', async () => {
      const fetchMock = stubContextStore({
        manifest: BUNDLE_MANIFEST,
        failContext: true,
      });
      renderWithQueryClient(
        <MenuDrawer isOpen onClose={() => {}} activeItem="methods" />,
      );
      await settleContext(fetchMock, 'app/glossary.md');

      expect(renderedTerms()).toEqual(
        TERMINOLOGY.map((t) => [t.term, t.definition]),
      );
    });
  });

  describe('How to Use from app/how-it-works.md', () => {
    const currentHeadings = MENU_CONTENT.help.sections.flatMap((s) =>
      s.heading ? [s.heading] : [],
    );

    it('renders the bundle sections, dropping placeholders', async () => {
      const fetchMock = stubBundle({ 'app/how-it-works.md': howItWorks });
      renderWithQueryClient(
        <MenuDrawer isOpen onClose={() => {}} activeItem="help" />,
      );
      await settleContext(fetchMock, 'manifest.json');

      expect(helpHeadings()).toEqual(['Global view', 'Local view']);
      expect(
        screen.getByText(
          'Every mangrove area is coloured by its condition profile.',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByText('Confidence')).toBeNull();
    });

    it('renders the current sections when every section is a placeholder', async () => {
      const fetchMock = stubBundle({
        'app/how-it-works.md': howItWorksPlaceholders,
      });
      renderWithQueryClient(
        <MenuDrawer isOpen onClose={() => {}} activeItem="help" />,
      );
      await settleContext(fetchMock, 'manifest.json');

      expect(helpHeadings()).toEqual(currentHeadings);
    });

    it('renders the current sections when the fetch fails', async () => {
      const fetchMock = stubContextStore({
        manifest: BUNDLE_MANIFEST,
        failContext: true,
      });
      renderWithQueryClient(
        <MenuDrawer isOpen onClose={() => {}} activeItem="help" />,
      );
      await settleContext(fetchMock, 'app/how-it-works.md');

      expect(helpHeadings()).toEqual(currentHeadings);
    });
  });
});
