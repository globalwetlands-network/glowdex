import { describe, it, expect, vi } from 'vitest';
import { Habitat } from '@/types/enums/habitat.enum';
import { parseCsv } from './csvParser';
import {
  mapIndicatorDirection,
  transformBundleIndicators,
  type BundleIndicatorRow,
} from './loadIndicators';

const INDICATORS_CSV = `key,label,group,definition,units,temporal_range,source_key,direction,label_family,missing_pct,missing_reason,show_in_app
mang_loss,Mangrove extent loss rate,extent,Instantaneous rate of mangrove extent loss.,,2020 - 2025,src-a,negative_is_loss,rate,0.36,"Cloud cover, sensor gaps.",true
mang_fish_dens,Fish density,function,Mean mangrove fish density.,individuals/100 m²,,src-b,higher_is_more,ecological,15.12,Outside model extent.,true
pressure_hidden,Hidden pressure,pressure_current,Not shown in the app.,,,src-c,higher_is_more_stress,pressure,0,,false`;

describe('transformBundleIndicators', () => {
  const indicators = transformBundleIndicators(
    parseCsv<BundleIndicatorRow>(INDICATORS_CSV),
  );

  it('keeps only rows with show_in_app true', () => {
    expect(indicators.map((i) => i.key)).toEqual([
      'mang_loss',
      'mang_fish_dens',
    ]);
  });

  it('maps the row onto the Indicator type', () => {
    expect(indicators[1]).toEqual({
      key: 'mang_fish_dens',
      label: 'Fish density',
      units: 'individuals/100 m²',
      dimension: 'function',
      habitat: Habitat.MANGROVES,
      direction: 1,
      description: 'Mean mangrove fish density.',
    });
    expect(indicators[0].units).toBeUndefined();
  });
});

describe('mapIndicatorDirection', () => {
  it.each([
    ['higher_is_more', 1],
    ['negative_is_loss', 1],
    ['higher_is_more_stress', -1],
    ['higher_is_more_threat', -1],
    ['positive_is_increase', 1],
    ['neutral', 1],
  ] as const)('maps %s to %i', (direction, expected) => {
    expect(mapIndicatorDirection(direction)).toBe(expected);
  });

  it('warns and defaults to 1 for an unknown or missing value', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(mapIndicatorDirection('sideways')).toBe(1);
    expect(mapIndicatorDirection(undefined)).toBe(1);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
