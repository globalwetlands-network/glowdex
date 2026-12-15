import { describe, expect, it } from 'vitest';
import type { BundleCellIndicator } from '@/api/types';
import {
  bandWording,
  describeIndicator,
  fillTokens,
  groupHeading,
} from './bundleIndicatorDetail';

function indicator(
  overrides: Partial<BundleCellIndicator> = {},
): BundleCellIndicator {
  return {
    key: 'mang_fish_dens',
    status: 'measured',
    value: 12,
    imputed: false,
    percentile: 50,
    band: null,
    tieShare: 0.05,
    profileStats: {
      min: 0,
      q1: 1,
      median: 2,
      q3: 3,
      max: 4,
      n: 50,
      sampledDistribution: [],
    },
    ...overrides,
  };
}

const TOKENS = { profile_term: 'condition profile' };

describe('groupHeading', () => {
  it.each([
    ['extent', 'Extent'],
    ['function', 'Function'],
    ['structure', 'Structure'],
    ['pressure_current', 'Pressure current'],
    ['pressure_rate', 'Pressure rate'],
  ])('%s → %s', (key, heading) => {
    expect(groupHeading(key)).toBe(heading);
  });
});

describe('fillTokens', () => {
  it('fills a known token', () => {
    expect(fillTokens('near median for this {profile_term}', TOKENS)).toBe(
      'near median for this condition profile',
    );
  });

  it('is null when a token has no value, so nothing unfilled is shown', () => {
    expect(
      fillTokens('{direction} for this {profile_term}', TOKENS),
    ).toBeNull();
    expect(fillTokens('for this {profile_term}', null)).toBeNull();
  });
});

describe('bandWording', () => {
  const RATE = '{direction} below typical rate for this {profile_term}';

  it('fills {direction} from the sign, as the API does', () => {
    expect(bandWording(RATE, -0.01, TOKENS)).toBe(
      'declining below typical rate for this condition profile',
    );
    expect(bandWording(RATE, 0.008, TOKENS)).toBe(
      'increasing below typical rate for this condition profile',
    );
  });

  it('reads "no net change" for a rate of exactly 0', () => {
    expect(bandWording(RATE, 0, TOKENS)).toBe('no net change');
  });

  it('leaves the wording out when {profile_term} is unknown', () => {
    expect(bandWording(RATE, -0.01, null)).toBeNull();
  });
});

describe('describeIndicator', () => {
  it('ranked: formatted value, filled band wording, correct ordinal', () => {
    expect(
      describeIndicator(
        indicator({
          value: 0.95600001,
          percentile: 21,
          band: {
            family: 'ecological',
            bandMin: 10,
            bandMax: 25,
            wording: 'below typical range for this {profile_term}',
          },
        }),
        'condition profile',
        TOKENS,
      ),
    ).toEqual({
      value: '0.956',
      reading: 'below typical range for this condition profile',
      percentile: '21st',
    });
  });

  it.each([
    [1, '1st'],
    [2, '2nd'],
    [3, '3rd'],
    [11, '11th'],
    [12, '12th'],
    [13, '13th'],
    [21, '21st'],
    [22, '22nd'],
    [100, '100th'],
  ])('percentile %d → %s', (p, ordinal) => {
    expect(
      describeIndicator(indicator({ percentile: p }), null, null).percentile,
    ).toBe(ordinal);
  });

  it('unranked: value, share of measured tiles, no band or percentile', () => {
    expect(
      describeIndicator(
        indicator({ value: 0, percentile: null, band: null, tieShare: 0.894 }),
        'condition profile',
        TOKENS,
      ),
    ).toEqual({
      value: '0',
      reading:
        'Not ranked: 89% of measured tiles in this condition profile share this value.',
      percentile: null,
    });
  });

  it('gap-filled: estimated, with no value', () => {
    expect(
      describeIndicator(
        indicator({ status: 'estimated', value: null, imputed: true }),
        'condition profile',
        TOKENS,
      ),
    ).toEqual({
      value: null,
      reading: 'Estimated (gap-filled)',
      percentile: null,
    });
  });

  it('too few tiles in the profile: value only, as the assistant says it', () => {
    const small = indicator({
      percentile: 92,
      profileStats: { ...indicator().profileStats!, n: 6 },
    });
    expect(describeIndicator(small, 'condition profile', TOKENS)).toEqual({
      value: '12',
      reading: 'Too few tiles in this condition profile to compare.',
      percentile: null,
    });
    // The manifest's min_group_size overrides the default of 20.
    expect(
      describeIndicator(small, 'condition profile', TOKENS, 5).percentile,
    ).toBe('92nd');
  });

  it('missing: not available', () => {
    expect(
      describeIndicator(
        indicator({ status: 'missing', value: null, percentile: null }),
        null,
        null,
      ),
    ).toEqual({ value: null, reading: 'Not available', percentile: null });
  });
});
