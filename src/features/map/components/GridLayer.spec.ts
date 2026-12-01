import { describe, it, expect } from 'vitest';
import { createColorExpression } from '../utils/colorExpression';
import { LEGACY_SCHEME } from '@/data/scheme/__fixtures__/legacyFixture';

describe('createColorExpression (legacy dataset)', () => {
  it('maps 5-scale cluster ids to fill colours', () => {
    expect(createColorExpression(LEGACY_SCHEME, 5)).toMatchSnapshot();
  });

  it('maps 18-scale cluster ids to fill colours', () => {
    expect(createColorExpression(LEGACY_SCHEME, 18)).toMatchSnapshot();
  });
});
