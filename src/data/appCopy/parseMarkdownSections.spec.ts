import { describe, expect, it } from 'vitest';
import {
  fillTokens,
  parseMarkdownSections,
  PLACEHOLDER_LINE,
  toParagraphs,
} from './parseMarkdownSections';

describe('parseMarkdownSections', () => {
  it('splits ## sections in order and drops the # title', () => {
    expect(
      parseMarkdownSections(
        '# FAQ\n\nIntro text.\n\n## One?\nFirst.\n\n## Two? ##\r\nSecond.\r\n',
      ),
    ).toEqual([
      { heading: 'One?', body: 'First.', placeholder: false },
      { heading: 'Two?', body: 'Second.', placeholder: false },
    ]);
  });

  it('keeps ### subheadings and fenced ## lines in the body', () => {
    const [section] = parseMarkdownSections(
      '## One\n### Detail\nText\n```\n## not a heading\n```\n',
    );
    expect(section.heading).toBe('One');
    expect(section.body).toBe('### Detail\nText\n```\n## not a heading\n```');
  });

  it('marks a section whose only content is the placeholder line', () => {
    expect(
      parseMarkdownSections(
        `## Written\nText\n\n## Pending\n\n${PLACEHOLDER_LINE}\n`,
      ).map((s) => s.placeholder),
    ).toEqual([false, true]);
  });

  it('returns no sections for a file that is only a placeholder', () => {
    expect(
      parseMarkdownSections(
        `# Frequently asked questions\n\n${PLACEHOLDER_LINE}\n`,
      ),
    ).toEqual([]);
  });
});

describe('fillTokens', () => {
  it('fills known tokens in headings and bodies', () => {
    expect(
      fillTokens(
        [
          {
            heading: 'What is a {profile_term}?',
            body: 'Each {profile_term} groups areas.',
            placeholder: false,
          },
        ],
        { profile_term: 'condition profile' },
      ),
    ).toEqual([
      {
        heading: 'What is a condition profile?',
        body: 'Each condition profile groups areas.',
        placeholder: false,
      },
    ]);
  });

  it('treats a section with an unknown token as a placeholder', () => {
    const [section] = fillTokens(
      [{ heading: 'Cite', body: 'Cite {citation}.', placeholder: false }],
      { profile_term: 'condition profile' },
    );
    expect(section.placeholder).toBe(true);
    expect(section.unresolved).toEqual(['citation']);
  });
});

describe('toParagraphs', () => {
  it('splits at blank lines and drops empty paragraphs', () => {
    expect(toParagraphs('One\nstill one\n\n  \nTwo\n\n')).toEqual([
      'One\nstill one',
      'Two',
    ]);
  });
});
