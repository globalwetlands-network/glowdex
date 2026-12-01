import { describe, expect, it } from 'vitest';
import { mergeWithFallback } from './mergeWithFallback';
import type { CopySection } from './parseMarkdownSections';

interface Entry {
  heading: string | null;
  body: string;
}

const FALLBACK: Entry[] = [
  { heading: null, body: 'Intro' },
  { heading: 'Typology', body: 'Repo typology' },
  { heading: 'Habitat', body: 'Repo habitat' },
];

const written = (heading: string, body = `Bundle ${heading}`): CopySection => ({
  heading,
  body,
  placeholder: false,
});
const pending = (heading: string): CopySection => ({
  heading,
  body: 'Placeholder: not yet written.',
  placeholder: true,
});

function merge(sections: CopySection[] | null) {
  return mergeWithFallback<Entry>(
    sections,
    FALLBACK,
    (entry) => entry.heading,
    (section) => ({ heading: section.heading, body: section.body }),
  );
}

describe('mergeWithFallback', () => {
  it('returns null (use the repo copy) without a bundle', () => {
    expect(merge(null)).toBeNull();
  });

  it('returns null when no section is written', () => {
    expect(merge([])).toBeNull();
    expect(merge([pending('Typology'), pending('Trend')])).toBeNull();
  });

  it('follows the bundle order; placeholders keep the matching repo entry or are dropped', () => {
    expect(
      merge([
        written('Indicator'),
        pending('typology '),
        pending('Trend'),
        written('Condition profile'),
      ]),
    ).toEqual([
      { heading: 'Indicator', body: 'Bundle Indicator' },
      { heading: 'Typology', body: 'Repo typology' },
      { heading: 'Condition profile', body: 'Bundle Condition profile' },
    ]);
  });
});
