import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FilterControls } from './FilterControls';
import { INITIAL_FILTER_STATE } from '../types/filter.types';
import { LEGACY_SCHEME } from '@/data/scheme/__fixtures__/legacyFixture';
import { K7_SCHEME } from '@/data/scheme/__fixtures__/k7Fixture';

describe('FilterControls (legacy dataset)', () => {
  it('renders the 5/18 toggle and the 5-typology guide', () => {
    const { container } = render(
      <FilterControls
        filterState={INITIAL_FILTER_STATE}
        onFilterChange={() => {}}
        scheme={LEGACY_SCHEME}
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
        scheme={LEGACY_SCHEME}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', { name: /what are typologies/i }),
    );
    expect(container).toMatchSnapshot();
  });

  it('ignores a click on the scale already shown', () => {
    const onFilterChange = vi.fn();
    render(
      <FilterControls
        filterState={INITIAL_FILTER_STATE}
        onFilterChange={onFilterChange}
        scheme={LEGACY_SCHEME}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '5 Typologies' }));
    expect(onFilterChange).not.toHaveBeenCalled();
  });

  it('switches to the 18 scale and hides the guide there', () => {
    const onFilterChange = vi.fn();
    const { container, rerender } = render(
      <FilterControls
        filterState={INITIAL_FILTER_STATE}
        onFilterChange={onFilterChange}
        scheme={LEGACY_SCHEME}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '18 Typologies' }));
    expect(onFilterChange).toHaveBeenCalledTimes(1);
    const next = onFilterChange.mock.calls[0][0];
    rerender(
      <FilterControls
        filterState={next}
        onFilterChange={onFilterChange}
        scheme={LEGACY_SCHEME}
      />,
    );
    expect(screen.queryByText('Typology Guide')).toBeNull();
    expect(container).toMatchSnapshot();
  });
});

describe('FilterControls (7-profile dataset)', () => {
  it('shows the profile guide and no scale toggle', () => {
    render(
      <FilterControls
        filterState={INITIAL_FILTER_STATE}
        onFilterChange={() => {}}
        scheme={K7_SCHEME}
      />,
    );
    expect(screen.queryByText('Profile Scale')).toBeNull();
    expect(screen.queryByRole('button', { name: /7 Profiles/ })).toBeNull();
    expect(screen.getByText('Profile Guide')).toBeInTheDocument();
    expect(
      screen.getAllByText('Profile 3 — Gamma Refuge').length,
    ).toBeGreaterThan(0);
  });
});
