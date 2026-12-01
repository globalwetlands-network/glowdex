import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { TypologyLegend } from './TypologyLegend';
import { LEGACY_TYPOLOGIES } from '@/data/scheme/__fixtures__/legacyFixture';

describe('TypologyLegend (legacy dataset)', () => {
  it('renders the 5-typology legend', () => {
    const { container } = render(
      <TypologyLegend
        typologies={LEGACY_TYPOLOGIES}
        currentScale="scale5"
        activeClusterId={3}
      />,
    );
    expect(container).toMatchSnapshot();
  });

  it('renders the 18-typology source note', () => {
    const { container } = render(
      <TypologyLegend typologies={LEGACY_TYPOLOGIES} currentScale="scale18" />,
    );
    expect(container).toMatchSnapshot();
  });
});
