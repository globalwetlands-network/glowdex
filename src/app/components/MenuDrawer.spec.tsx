import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MENU_CONTENT, TERMINOLOGY } from '@/app/content/menuContent';
import {
  BUNDLE_MANIFEST,
  expectNoRepoCopy,
  LEGACY_MANIFEST,
  manifestRequests,
  renderWithQueryClient,
  requestedContext,
  resetContextStore,
  stubContextStore,
} from '@/data/appCopy/__fixtures__/contextStore';
import glossaryMixed from '@/data/appCopy/__fixtures__/glossary-mixed.md?raw';
import glossaryPlaceholders from '@/data/appCopy/__fixtures__/glossary-placeholders.md?raw';
import howItWorksMixed from '@/data/appCopy/__fixtures__/how-it-works-mixed.md?raw';
import howItWorksPlaceholders from '@/data/appCopy/__fixtures__/how-it-works-placeholders.md?raw';
import contextManifest from '@/data/appCopy/__fixtures__/manifest.json?raw';
import { COPY_LOAD_FAILED, COPY_UNPUBLISHED } from '@/data/appCopy/copyStatus';
import type { ContextCopyFile } from '@/data/loaders/loadContextCopy';
import { MenuDrawer } from './MenuDrawer';

/** Repo glossary text none of which may show on a bundle dataset. */
const REPO_TERMINOLOGY_TEXT = TERMINOLOGY.map((t) => t.definition);

/** Repo How to Use text none of which may show on a bundle dataset. */
const REPO_HELP_TEXT = MENU_CONTENT.help.sections.flatMap((s) =>
  s.heading ? [s.heading, s.body] : [s.body],
);

function openOn(activeItem: 'methods' | 'help') {
  return renderWithQueryClient(
    <MenuDrawer isOpen onClose={() => {}} activeItem={activeItem} />,
  );
}

function stubBundle(file: ContextCopyFile, text: string) {
  return stubContextStore({
    manifest: BUNDLE_MANIFEST,
    contextFiles: { [file]: text, 'manifest.json': contextManifest },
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

/** Help section headings as rendered. */
function helpHeadings() {
  return within(screen.getByRole('dialog'))
    .queryAllByRole('heading', { level: 3 })
    .map((heading) => heading.textContent);
}

describe('MenuDrawer', () => {
  afterEach(() => {
    resetContextStore();
  });

  describe('legacy dataset (no context_path)', () => {
    it('renders the Terminology panel unchanged', async () => {
      stubContextStore({ manifest: LEGACY_MANIFEST });
      openOn('methods');
      await screen.findByText(TERMINOLOGY[0].definition);

      expect(screen.getByRole('dialog')).toMatchSnapshot();
    });

    it('renders the How to Use panel unchanged', async () => {
      stubContextStore({ manifest: LEGACY_MANIFEST });
      openOn('help');
      await screen.findByText(MENU_CONTENT.help.sections[0].body);

      expect(screen.getByRole('dialog')).toMatchSnapshot();
    });

    it('makes no context request', async () => {
      const fetchMock = stubContextStore({ manifest: LEGACY_MANIFEST });
      openOn('methods');
      await screen.findByText(TERMINOLOGY[0].definition);

      expect(requestedContext(fetchMock)).toBe(false);
    });

    it('renders the repo copy after one failed manifest request', async () => {
      stubContextStore({ manifest: LEGACY_MANIFEST, manifestFailures: 1 });
      openOn('help');

      expect(
        await screen.findByText(MENU_CONTENT.help.sections[0].body),
      ).toBeInTheDocument();
      expect(screen.queryByText(COPY_LOAD_FAILED)).toBeNull();
    });
  });

  describe.each([
    ['methods', REPO_TERMINOLOGY_TEXT],
    ['help', REPO_HELP_TEXT],
  ] as const)('%s panel before the dataset kind is known', (item, repoText) => {
    it.each([
      ['legacy', LEGACY_MANIFEST],
      ['bundle', BUNDLE_MANIFEST],
    ])(
      'renders no copy and no status line (%s manifest)',
      async (_, manifest) => {
        const fetchMock = stubContextStore({ manifest, holdManifest: true });
        openOn(item);
        await waitFor(() => expect(manifestRequests(fetchMock)).toBe(1));

        expectNoRepoCopy(screen.getByRole('dialog'), repoText);
        expect(screen.queryByText(COPY_UNPUBLISHED)).toBeNull();
        expect(screen.queryByText(COPY_LOAD_FAILED)).toBeNull();
      },
    );
  });

  describe('Terminology from app/glossary.md', () => {
    it('renders only the written terms, never repo definitions', async () => {
      stubBundle('app/glossary.md', glossaryMixed);
      openOn('methods');
      await screen.findByText('Condition profile');

      // "Typology" and "Pressure" are placeholders: left out, not filled.
      expect(renderedTerms()).toEqual([
        [
          'Condition profile',
          'A group of mangrove areas that share similar characteristics and pressures.',
        ],
        [
          'Indicator',
          'A measured value describing one aspect of a mangrove area.',
        ],
      ]);
      expectNoRepoCopy(screen.getByRole('dialog'), REPO_TERMINOLOGY_TEXT);
    });

    it('shows the "not published" line when every term is a placeholder', async () => {
      stubBundle('app/glossary.md', glossaryPlaceholders);
      openOn('methods');

      expect(await screen.findByText(COPY_UNPUBLISHED)).toBeInTheDocument();
      expect(renderedTerms()).toEqual([]);
      expectNoRepoCopy(screen.getByRole('dialog'), REPO_TERMINOLOGY_TEXT);
    });

    it('shows the "could not load" line when the fetch fails', async () => {
      stubContextStore({ manifest: BUNDLE_MANIFEST, failContext: true });
      openOn('methods');

      expect(await screen.findByText(COPY_LOAD_FAILED)).toBeInTheDocument();
      expectNoRepoCopy(screen.getByRole('dialog'), REPO_TERMINOLOGY_TEXT);
    });
  });

  describe('How to Use from app/how-it-works.md', () => {
    it('renders only the written sections, never repo copy', async () => {
      stubBundle('app/how-it-works.md', howItWorksMixed);
      openOn('help');
      await screen.findByText('Global view');

      expect(helpHeadings()).toEqual(['Global view', 'Local view']);
      expect(
        screen.getByText(
          'Every mangrove area is coloured by its condition profile.',
        ),
      ).toBeInTheDocument();
      // "Confidence" is a placeholder: left out.
      expect(screen.queryByText('Confidence')).toBeNull();
      expectNoRepoCopy(screen.getByRole('dialog'), REPO_HELP_TEXT);
    });

    it('shows the "not published" line when every section is a placeholder', async () => {
      stubBundle('app/how-it-works.md', howItWorksPlaceholders);
      openOn('help');

      expect(await screen.findByText(COPY_UNPUBLISHED)).toBeInTheDocument();
      expect(helpHeadings()).toEqual([]);
      expectNoRepoCopy(screen.getByRole('dialog'), REPO_HELP_TEXT);
    });

    it('shows the "could not load" line when the fetch fails', async () => {
      stubContextStore({ manifest: BUNDLE_MANIFEST, failContext: true });
      openOn('help');

      expect(await screen.findByText(COPY_LOAD_FAILED)).toBeInTheDocument();
      expectNoRepoCopy(screen.getByRole('dialog'), REPO_HELP_TEXT);
    });
  });
});
