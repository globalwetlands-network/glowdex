import { describe, expect, it } from 'vitest';
import { siteTypeLabel } from './localWetlands.constants';

describe('siteTypeLabel', () => {
  it('shows Rehabilitated as Restored, in any case', () => {
    expect(siteTypeLabel('Rehabilitated')).toBe('Restored');
    expect(siteTypeLabel('rehabilitated')).toBe('Restored');
    expect(siteTypeLabel('REHABILITATED')).toBe('Restored');
  });

  it('passes other site types through unchanged', () => {
    expect(siteTypeLabel('Reference')).toBe('Reference');
    expect(siteTypeLabel('Degraded')).toBe('Degraded');
    expect(siteTypeLabel('Mixed')).toBe('Mixed');
  });
});
