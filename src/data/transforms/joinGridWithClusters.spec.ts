import { describe, it, expect, vi } from 'vitest';
import { joinGridData } from './joinGridWithClusters';
import {
  K7_CLUSTER_ROWS,
  K7_MANIFEST,
} from '@/data/scheme/__fixtures__/k7Fixture';
import { LEGACY_CLUSTER_ROWS } from '@/data/scheme/__fixtures__/legacyFixture';

const gridItem = (id: number) => ({ id, country: 'Testland', iso3: 'TST' });

describe('joinGridData', () => {
  it('reads cluster_7 and counts cells of a mangrove-only dataset as mangrove', () => {
    const [cell] = joinGridData([gridItem(203)], [], K7_CLUSTER_ROWS, {
      scales: [7],
      habitatScope: K7_MANIFEST.habitat_scope,
    });
    expect(cell.clusters).toEqual({ 7: 3 });
    expect(cell.mangroves).toBe(true);
    expect(cell.saltmarsh).toBe(false);
    expect(cell.seagrass).toBe(false);
  });

  it('does not count a cell with no clusters row as mangrove', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const [cell] = joinGridData([gridItem(999)], [], K7_CLUSTER_ROWS, {
      scales: [7],
      habitatScope: 'mangrove',
    });
    expect(cell.mangroves).toBe(false);
    warn.mockRestore();
  });

  it('reads every legacy scale and the presence flags', () => {
    const [present, absent] = joinGridData(
      [gridItem(102), gridItem(104)],
      [],
      LEGACY_CLUSTER_ROWS,
      { scales: [5, 18] },
    );
    expect(present.clusters).toEqual({ 5: 2, 18: 3 });
    expect(present.mangroves).toBe(true);
    expect(present.saltmarsh).toBe(true);
    expect(absent.mangroves).toBe(false);
  });

  it('keeps presence flags authoritative even on a mangrove-scope dataset', () => {
    const [cell] = joinGridData([gridItem(104)], [], LEGACY_CLUSTER_ROWS, {
      scales: [5],
      habitatScope: 'mangrove',
    });
    expect(cell.mangroves).toBe(false);
  });
});
