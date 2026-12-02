import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BUNDLE_MANIFEST,
  createTestQueryClient,
  LEGACY_MANIFEST,
  renderWithQueryClient,
  requestedContext,
  settleContext,
  stubContextStore,
} from '@/data/appCopy/__fixtures__/contextStore';
import faqPlaceholders from '@/data/appCopy/__fixtures__/faq-placeholders.md?raw';
import faqThree from '@/data/appCopy/__fixtures__/faq-three.md?raw';
import contextManifest from '@/data/appCopy/__fixtures__/manifest.json?raw';
import { datasetClient } from '@/data/store/datasetClient';
import { FAQ_GROUPS } from '../config/faqs';
import { Faqs } from './Faqs';

const SHOWN_FAQS = FAQ_GROUPS.flatMap((group) => group.faqs).filter(
  (faq) => !faq.hidden,
);

function groupHeadings() {
  return screen
    .getAllByRole('heading', { level: 3 })
    .map((heading) => heading.textContent);
}

describe('Faqs', () => {
  // Every test reads through a stubbed store; legacy unless it says otherwise.
  beforeEach(() => {
    stubContextStore({ manifest: LEGACY_MANIFEST });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    datasetClient.resetManifest();
  });

  it('shows the first 5 questions, then the rest on request', () => {
    const { container } = renderWithQueryClient(<Faqs />);

    expect(
      screen.getByRole('region', { name: 'Frequently asked questions' }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('details')).toHaveLength(5);

    const toggle = screen.getByRole('button', {
      name: 'Show 6 more questions',
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(container.querySelectorAll('details')).toHaveLength(11);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveAccessibleName('Show fewer questions');

    fireEvent.click(toggle);
    expect(container.querySelectorAll('details')).toHaveLength(5);
  });

  it('shows a group heading only once any of its questions is visible', () => {
    renderWithQueryClient(<Faqs />);
    expect(groupHeadings()).toEqual(['About MBCAM', 'How it works']);

    fireEvent.click(screen.getByRole('button', { name: /more questions/i }));
    expect(groupHeadings()).toEqual([
      'About MBCAM',
      'How it works',
      'Data & methods',
      'Download, cite & contribute',
    ]);
  });

  it('renders every question with its answer, in group order', () => {
    const { container } = renderWithQueryClient(<Faqs />);
    fireEvent.click(screen.getByRole('button', { name: /more questions/i }));

    const items = container.querySelectorAll('details');
    expect(items).toHaveLength(SHOWN_FAQS.length);

    SHOWN_FAQS.forEach((faq, index) => {
      const item = within(items[index] as HTMLElement);
      expect(item.getByText(faq.question)).toBeInTheDocument();
      // Bracketed gaps render as placeholders: same words, no brackets.
      const answer = items[index].querySelector('p')?.cloneNode(true) as
        | HTMLElement
        | undefined;
      answer
        ?.querySelectorAll('[role="tooltip"]')
        .forEach((tip) => tip.remove());
      expect(answer?.textContent).toBe(
        faq.answer?.replace(/\[([^\]]+)\]/g, '$1'),
      );
    });
    expect(screen.queryByText('To be confirmed')).toBeNull();
  });

  it('hides the questions kept back until confirmed', () => {
    renderWithQueryClient(<Faqs />);
    fireEvent.click(screen.getByRole('button', { name: /more questions/i }));

    expect(
      screen.queryByText('How confident is the classification?'),
    ).toBeNull();
    expect(
      screen.queryByText(
        "What's the difference between the Global assessments and Local wildlife data?",
      ),
    ).toBeNull();
    // Placeholder answers stay off the page until their copy is decided.
    expect(screen.queryByText('Can I download the data?')).toBeNull();
    expect(
      screen.queryByText('Can my organisation contribute monitoring data?'),
    ).toBeNull();
    expect(screen.getByText('How do I cite MBCAM?')).toBeInTheDocument();
  });

  it('marks each bracketed gap as a placeholder with a "Coming soon" tooltip', () => {
    renderWithQueryClient(
      <Faqs
        groups={[
          {
            heading: 'Group',
            faqs: [
              { question: 'One?', answer: 'Under [licence to be confirmed].' },
              {
                question: 'Two?',
                answer: '[Contact method to be confirmed] for now.',
              },
            ],
          },
        ]}
      />,
    );

    for (const gap of [
      'licence to be confirmed',
      'Contact method to be confirmed',
    ]) {
      const placeholder = screen.getByText(gap);
      expect(placeholder).toHaveClass('border-dashed');
      expect(placeholder).toHaveAccessibleDescription('Coming soon');
      // Out of the reading flow until hover/focus, so it's announced once.
      expect(
        document.getElementById(
          placeholder.getAttribute('aria-describedby') ?? '',
        ),
      ).toHaveClass('hidden');
    }
    expect(screen.queryByText(/\[/)).toBeNull();
  });

  it('never renders a hidden question, even from groups passed in', () => {
    renderWithQueryClient(
      <Faqs
        groups={[
          {
            heading: 'Group',
            faqs: [
              { question: 'Shown?', answer: 'A1' },
              { question: 'Hidden?', answer: 'A2', hidden: true },
            ],
          },
        ]}
        initiallyVisible={1}
      />,
    );

    expect(screen.getByText('Shown?')).toBeInTheDocument();
    expect(screen.queryByText('Hidden?')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('keeps the citation answer separate from the Sievers et al. method reference', () => {
    const answerTo = (question: string) =>
      SHOWN_FAQS.find((faq) => faq.question === question)?.answer;

    expect(answerTo('How do I cite MBCAM?')).not.toMatch(/Sievers/);
    expect(answerTo('Where does the data come from?')).toMatch(
      /Sievers and colleagues in 2021/,
    );
  });

  it('adds the indicator-selection FAQ, shown, under Data & methods', () => {
    const group = FAQ_GROUPS.find((g) => g.heading === 'Data & methods');
    const faq = group?.faqs.find(
      (f) => f.question === 'How are biodiversity indicators being selected?',
    );
    expect(faq).toEqual({
      question: 'How are biodiversity indicators being selected?',
      answer:
        'Indicators of biodiversity are selected based on extensive local knowledge at each location, in conjunction with their sensitivity to change and cost-effectiveness. Indicators that represent the status of wildlife and ecosystem condition more generally are preferred. Indicators can be for wildlife above (e.g. birds) and below (e.g. fish) water.',
    });
  });

  it('adds the monitoring-benefit FAQ as the third About question', () => {
    const about = FAQ_GROUPS.find((g) => g.heading === 'About MBCAM');
    expect(about?.faqs.map((f) => f.question)).toEqual([
      'What is MBCAM?',
      'Who is behind MBCAM?',
      'How does the monitoring program benefit wetland conservation and restoration?',
    ]);
    expect(about?.faqs[1].answer).toMatch(
      /working with global partners listed above\.$/,
    );
  });

  it('says "condition profile", never "typology", including hidden FAQs', () => {
    const all = FAQ_GROUPS.flatMap((g) => g.faqs);
    expect(all.map((f) => f.question)).toContain(
      'What is a condition profile?',
    );
    for (const faq of all) {
      expect(`${faq.question} ${faq.answer ?? ''}`).not.toMatch(/typolog/i);
    }
    const confidence = all.find(
      (f) => f.question === 'How confident is the classification?',
    );
    expect(confidence?.hidden).toBe(true);
    expect(confidence?.answer).toMatch(
      /^Each place shows a confidence score for its condition profile, plus the next-closest condition profile it could belong to\./,
    );
  });

  it('shows a placeholder for an answer still to be decided', () => {
    renderWithQueryClient(
      <Faqs
        groups={[
          { heading: 'Group', faqs: [{ question: 'Pending?', answer: null }] },
        ]}
      />,
    );

    expect(screen.getByText('To be confirmed')).toBeInTheDocument();
  });

  it('hides the toggle when every question already fits', () => {
    renderWithQueryClient(
      <Faqs
        groups={[
          { heading: 'Group', faqs: [{ question: 'Only?', answer: 'A' }] },
        ]}
        initiallyVisible={8}
      />,
    );

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('expands each question independently', () => {
    const { container } = renderWithQueryClient(
      <Faqs
        groups={[
          {
            heading: 'Group',
            faqs: [
              { question: 'One?', answer: 'A1' },
              { question: 'Two?', answer: 'A2' },
            ],
          },
        ]}
      />,
    );

    const [one, two] = container.querySelectorAll('details');
    fireEvent.click(screen.getByText('One?'));
    fireEvent.click(screen.getByText('Two?'));
    expect(one).toHaveAttribute('open');
    expect(two).toHaveAttribute('open');
  });

  describe('legacy dataset (no context_path)', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      datasetClient.resetManifest();
    });

    it('renders the current FAQ copy unchanged', () => {
      stubContextStore({ manifest: LEGACY_MANIFEST });
      const { container } = renderWithQueryClient(<Faqs />);
      fireEvent.click(screen.getByRole('button', { name: /more questions/i }));

      expect(container.querySelector('#faq')).toMatchSnapshot();
    });
  });

  describe('dataset with a context bundle', () => {
    function stubBundle(faq: string) {
      return stubContextStore({
        manifest: BUNDLE_MANIFEST,
        contextFiles: { 'app/faq.md': faq, 'manifest.json': contextManifest },
      });
    }

    it('renders the questions from app/faq.md, without group headings', async () => {
      const fetchMock = stubBundle(faqThree);
      const { container } = renderWithQueryClient(<Faqs />);
      await settleContext(fetchMock, 'manifest.json');

      const items = container.querySelectorAll('details');
      expect(
        Array.from(items, (item) => item.querySelector('summary')?.textContent),
      ).toEqual([
        // {profile_term} is filled from the bundle's manifest.json.
        'What is a condition profile?',
        'Where does the data come from?',
        'Is the assistant always right?',
      ]);
      // A blank line in an answer starts a new paragraph.
      expect(
        Array.from(items[1].querySelectorAll('p'), (p) => p.textContent),
      ).toEqual([
        'Global datasets analysed with a published method.',
        'Local partners add field measurements.',
      ]);
      // The placeholder question has no repo answer, so it is not rendered.
      expect(screen.queryByText('Can I adopt a mangrove?')).toBeNull();
      expect(screen.queryByRole('heading', { level: 3 })).toBeNull();
      expect(screen.queryByRole('button')).toBeNull();
    });

    it('renders the current FAQ copy when every question is a placeholder', async () => {
      const fetchMock = stubBundle(faqPlaceholders);
      const { container } = renderWithQueryClient(<Faqs />);
      await settleContext(fetchMock, 'manifest.json');

      expect(container.querySelectorAll('details')).toHaveLength(5);
      expect(groupHeadings()).toEqual(['About MBCAM', 'How it works']);
      expect(
        screen.getByRole('button', { name: 'Show 6 more questions' }),
      ).toBeInTheDocument();
    });

    it('renders the current FAQ copy when the fetch fails', async () => {
      const fetchMock = stubContextStore({
        manifest: BUNDLE_MANIFEST,
        failContext: true,
      });
      const { container } = renderWithQueryClient(<Faqs />);
      await settleContext(fetchMock, 'app/faq.md');

      expect(container.querySelectorAll('details')).toHaveLength(5);
      expect(screen.getByText('What is MBCAM?')).toBeInTheDocument();
    });

    it('renders bundle answers as written, without gap markers', async () => {
      const fetchMock = stubBundle(
        '## Where is the method?\n\nSee the assessment [1] and [the paper](https://example.org).\n',
      );
      renderWithQueryClient(<Faqs />);
      await settleContext(fetchMock, 'manifest.json');

      expect(
        screen.getByText(
          'See the assessment [1] and [the paper](https://example.org).',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByRole('tooltip', { hidden: true })).toBeNull();
    });

    it('keeps a question hidden in the repo copy hidden, even when the bundle answers it', async () => {
      const fetchMock = stubBundle(
        `${faqThree}\n## Can I download the data?\n\nYes, from the menu.\n`,
      );
      const { container } = renderWithQueryClient(<Faqs />);
      await settleContext(fetchMock, 'manifest.json');

      expect(container.querySelectorAll('details')).toHaveLength(3);
      expect(screen.queryByText('Can I download the data?')).toBeNull();
    });

    it('retries a failed load the next time the FAQ mounts', async () => {
      const client = createTestQueryClient();
      const failing = stubContextStore({
        manifest: BUNDLE_MANIFEST,
        failContext: true,
      });
      const first = renderWithQueryClient(<Faqs />, client);
      await settleContext(failing, 'app/faq.md');
      expect(screen.getByText('What is MBCAM?')).toBeInTheDocument();
      first.unmount();

      const working = stubBundle(faqThree);
      renderWithQueryClient(<Faqs />, client);
      await settleContext(working, 'manifest.json');

      expect(
        screen.getByText('What is a condition profile?'),
      ).toBeInTheDocument();
      expect(screen.queryByText('What is MBCAM?')).toBeNull();
    });
  });

  it('makes no context request for a dataset without a context_path', async () => {
    const fetchMock = stubContextStore({ manifest: LEGACY_MANIFEST });
    renderWithQueryClient(<Faqs />);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(requestedContext(fetchMock)).toBe(false);
    expect(screen.getByText('What is MBCAM?')).toBeInTheDocument();
  });
});
