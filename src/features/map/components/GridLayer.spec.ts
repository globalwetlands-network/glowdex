import { describe, it, expect } from 'vitest';
import { createColorExpression } from './GridLayer';
import { LEGACY_TYPOLOGIES } from '@/data/scheme/__fixtures__/legacyFixture';

describe('createColorExpression (legacy dataset)', () => {
  it('maps 5-scale cluster ids to fill colours', () => {
    expect(
      createColorExpression(LEGACY_TYPOLOGIES, 'scale5'),
    ).toMatchSnapshot();
  });

  it('maps 18-scale cluster ids to fill colours', () => {
    expect(
      createColorExpression(LEGACY_TYPOLOGIES, 'scale18'),
    ).toMatchSnapshot();
  });
});
