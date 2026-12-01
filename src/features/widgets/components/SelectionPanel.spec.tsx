import { render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { LEGACY_SCHEME } from '@/data/scheme/__fixtures__/legacyFixture';
import type { RichGridCell } from '@/data/types/grid.types';
import { SelectionPanel } from './SelectionPanel';

const legacyCell = {
  id: 18684,
  country: 'South Africa',
  lat: -31.9,
  lng: 29.2,
  mangroves: true,
  clusters: { 5: 1, 18: 1 },
} as unknown as RichGridCell;

describe('SelectionPanel', () => {
  describe('legacy dataset', () => {
    it('matches the baseline snapshot', () => {
      const { container } = render(
        <SelectionPanel
          selectedCell={legacyCell}
          scheme={LEGACY_SCHEME}
          currentScale={5}
        />,
      );
      expect(container).toMatchSnapshot();
    });

    it('matches the baseline snapshot with no cell selected', () => {
      const { container } = render(
        <SelectionPanel
          selectedCell={null}
          scheme={LEGACY_SCHEME}
          currentScale={5}
        />,
      );
      expect(container).toMatchSnapshot();
    });
  });
});
