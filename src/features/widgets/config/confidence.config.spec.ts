import { describe, it, expect } from 'vitest';
import { formatConfidence } from './confidence.config';

describe('formatConfidence', () => {
  it.each([
    [82.4, 82, 'High'],
    [64.0, 64, 'Moderate'],
    [52.6, 53, 'Low'],
    [75, 75, 'High'],
    [60, 60, 'Moderate'],
    [74.4, 74, 'Moderate'],
    [74.6, 75, 'High'],
    [59.6, 60, 'Moderate'],
    [59.4, 59, 'Low'],
    [100, 100, 'High'],
    [0, 0, 'Low'],
  ])('%s → %s%% %s', (input, pct, band) => {
    expect(formatConfidence(input)).toEqual({ pct, band });
  });
});
