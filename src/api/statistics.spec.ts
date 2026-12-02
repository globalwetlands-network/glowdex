import { describe, it, expect } from 'vitest';
import { isBundleStatistics } from './statistics';
import type { CellStatisticsResponse } from './types';

describe('isBundleStatistics', () => {
  it('is true for a bundle response', () => {
    const response = {
      gridCellId: 1,
      contextVersion: 'v1',
      cell: {},
    } as CellStatisticsResponse;
    expect(isBundleStatistics(response)).toBe(true);
  });

  it('is false for a legacy response', () => {
    const response: CellStatisticsResponse = {
      gridCellId: 1,
      statistics: { summaries: [] },
    };
    expect(isBundleStatistics(response)).toBe(false);
  });
});
