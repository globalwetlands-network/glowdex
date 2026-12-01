import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TypologyLegend } from './TypologyLegend';
import { LEGACY_SCHEME } from '@/data/scheme/__fixtures__/legacyFixture';
import { K7_SCHEME } from '@/data/scheme/__fixtures__/k7Fixture';

describe('TypologyLegend (legacy dataset)', () => {
  it('renders the 5-typology legend', () => {
    const { container } = render(
      <TypologyLegend
        scheme={LEGACY_SCHEME}
        currentScale={5}
        activeClusterId={3}
      />,
    );
    expect(container).toMatchSnapshot();
  });

  it('renders the 18-typology source note', () => {
    const { container } = render(
      <TypologyLegend scheme={LEGACY_SCHEME} currentScale={18} />,
    );
    expect(container).toMatchSnapshot();
  });
});

describe('TypologyLegend (7-profile dataset)', () => {
  it('shows the 7 profiles with names and colours from profiles.csv', () => {
    const { container } = render(
      <TypologyLegend scheme={K7_SCHEME} currentScale={7} />,
    );
    expect(
      screen.getAllByText('Profile 1 — Alpha Stable').length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText('Profile 7 — Eta Fragmented').length,
    ).toBeGreaterThan(0);

    const swatches = Array.from(
      container.querySelectorAll<HTMLElement>('.w-3.h-3'),
    ).map((el) => el.style.backgroundColor);
    expect(swatches).toEqual([
      'rgb(230, 159, 0)',
      'rgb(86, 180, 233)',
      'rgb(0, 158, 115)',
      'rgb(240, 228, 66)',
      'rgb(0, 114, 178)',
      'rgb(213, 94, 0)',
      'rgb(204, 121, 167)',
    ]);
    expect(screen.queryByText(/Sievers/)).toBeNull();
  });
});
