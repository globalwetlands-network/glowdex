import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FilterControls } from './FilterControls';
import { INITIAL_FILTER_STATE } from '../types/filter.types';
import { LEGACY_TYPOLOGIES } from '@/data/scheme/__fixtures__/legacyFixture';

describe('FilterControls (legacy dataset)', () => {
  it('renders the 5/18 toggle and the 5-typology guide', () => {
    const { container } = render(
      <FilterControls
        filterState={INITIAL_FILTER_STATE}
        onFilterChange={() => {}}
        typologies={LEGACY_TYPOLOGIES}
        activeClusterId={2}
      />,
    );
    expect(container).toMatchSnapshot();
  });

  it('renders the explainer when opened', () => {
    const { container } = render(
      <FilterControls
        filterState={INITIAL_FILTER_STATE}
        onFilterChange={() => {}}
        typologies={LEGACY_TYPOLOGIES}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', { name: /what are typologies/i }),
    );
    expect(container).toMatchSnapshot();
  });

  it('switches to the 18 scale and hides the guide there', () => {
    const onFilterChange = vi.fn();
    const { container, rerender } = render(
      <FilterControls
        filterState={INITIAL_FILTER_STATE}
        onFilterChange={onFilterChange}
        typologies={LEGACY_TYPOLOGIES}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '18 Typologies' }));
    expect(onFilterChange).toHaveBeenCalledTimes(1);
    const next = onFilterChange.mock.calls[0][0];
    rerender(
      <FilterControls
        filterState={next}
        onFilterChange={onFilterChange}
        typologies={LEGACY_TYPOLOGIES}
      />,
    );
    expect(screen.queryByText('Typology Guide')).toBeNull();
    expect(container).toMatchSnapshot();
  });
});
