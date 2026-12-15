import { describe, expect, it } from 'vitest';
import { assistantSubtitle } from './assistantSubtitle';

describe('assistantSubtitle', () => {
  it('legacy global: Cell ID, as before', () => {
    expect(assistantSubtitle('global', 21812, null)).toBe('Cell ID: 21812');
  });

  it('bundle global: Tile ID (GLO-241)', () => {
    expect(assistantSubtitle('global', 21812, null, true)).toBe(
      'Tile ID: 21812',
    );
  });

  it('keeps 0 as a valid id and is null with no cell', () => {
    expect(assistantSubtitle('global', 0, null, true)).toBe('Tile ID: 0');
    expect(assistantSubtitle('global', null, null, true)).toBeNull();
  });
});
