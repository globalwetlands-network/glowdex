import { describe, it, expect } from 'vitest';
import {
  getCellProfileId,
  getScaleProfiles,
  resolveActiveScale,
  resolveProfileScheme,
} from './resolveProfileScheme';
import { parseProfilesCsv } from './bundleScheme';
import { LEGACY_SCALES } from './legacyScheme';
import {
  K7_CLUSTER_ROWS,
  K7_MANIFEST,
  K7_PROFILES_CSV,
  K7_SCHEME,
} from './__fixtures__/k7Fixture';
import {
  LEGACY_CLUSTER_ROWS,
  LEGACY_MANIFEST,
  LEGACY_SCHEME,
} from './__fixtures__/legacyFixture';

describe('resolveProfileScheme', () => {
  describe('7-profile dataset (manifest has context_path)', () => {
    it('builds one scale of 7 profiles from profiles.csv', () => {
      expect(K7_SCHEME.source).toBe('bundle');
      expect(K7_SCHEME.scales).toEqual([7]);
      expect(getScaleProfiles(K7_SCHEME, 7)).toHaveLength(7);
    });

    it('uses names and colours exactly as given in the file', () => {
      const profiles = getScaleProfiles(K7_SCHEME, 7);
      expect(profiles.map((p) => p.name)).toEqual([
        'Alpha Stable',
        'Beta Structured',
        'Gamma Refuge',
        'Delta Climatic',
        'Epsilon Mixed',
        'Zeta Productive',
        'Eta Fragmented',
      ]);
      expect(profiles.map((p) => p.color)).toEqual([
        '#E69F00',
        '#56B4E9',
        '#009E73',
        '#F0E442',
        '#0072B2',
        '#D55E00',
        '#CC79A7',
      ]);
      expect(profiles[0].fillColor).toBe('rgba(230, 159, 0, 0.3)');
    });

    it('parses quoted fields, blank descriptions and driving indicators', () => {
      const [first, second, third] = parseProfilesCsv(K7_PROFILES_CSV);
      expect(first.description).toBeNull();
      expect(second.shortDescription).toBe('tall canopy, high fragmentation');
      expect(third.description).toBe(
        'Highest biomass and soil carbon, with low pressures.',
      );
      expect(third.drivingIndicators).toEqual([
        'mang_mean_AGB_mg_ha',
        'pressure_mangrove_climate_current',
      ]);
    });

    it('rejects a colour that is not #RRGGBB', () => {
      const bad = K7_PROFILES_CSV.replace('#E69F00', 'E69F00');
      expect(() => parseProfilesCsv(bad)).toThrow(/profile 1 colour/);
    });

    it('uses [nclust] when a bundle manifest lists no scales', () => {
      const { scales, ...withoutScales } = K7_MANIFEST;
      expect(scales).toBeDefined();
      const scheme = resolveProfileScheme(
        { ...withoutScales, nclust: 7 },
        K7_CLUSTER_ROWS,
        K7_PROFILES_CSV,
      );
      expect(scheme.scales).toEqual([7]);
    });

    it('rejects a bundle manifest with more than one scale', () => {
      expect(() =>
        resolveProfileScheme(
          { ...K7_MANIFEST, scales: [7, 12] },
          K7_CLUSTER_ROWS,
          K7_PROFILES_CSV,
        ),
      ).toThrow(/one scale/);
    });

    it('fails loudly if profiles.csv was not loaded', () => {
      expect(() =>
        resolveProfileScheme(K7_MANIFEST, K7_CLUSTER_ROWS, null),
      ).toThrow(/profiles\.csv/);
    });
  });

  describe('legacy dataset (no context_path)', () => {
    it('keeps the 5 and 18 scales, coloured from the hex columns', () => {
      expect(LEGACY_SCHEME.source).toBe('legacy');
      expect(LEGACY_SCHEME.scales).toEqual([5, 18]);
      expect(LEGACY_SCHEME.profiles[5][1].color).toBe('#cd2626');
      expect(LEGACY_SCHEME.profiles[18][18].color).toBe('#FF6A6A');
    });

    it('names the 5 scale and leaves the 18 scale unnamed', () => {
      expect(LEGACY_SCHEME.profiles[5][3].name).toBe('High Climate Impacts');
      expect(LEGACY_SCHEME.profiles[5][3].label).toBe('Typology 3');
      expect(LEGACY_SCHEME.profiles[18][12].name).toBeNull();
      expect(LEGACY_SCHEME.citation?.label).toBe('Sievers et al. (2021)');
    });

    it('falls back to the legacy scales when the manifest lists none', () => {
      const { scales, ...withoutScales } = LEGACY_MANIFEST;
      expect(scales).toBeDefined();
      const scheme = resolveProfileScheme(
        withoutScales,
        LEGACY_CLUSTER_ROWS,
        null,
      );
      expect(scheme.scales).toEqual(LEGACY_SCALES);
    });
  });
});

describe('resolveActiveScale', () => {
  it("uses the dataset default when the user hasn't picked a scale", () => {
    expect(resolveActiveScale(LEGACY_SCHEME, null)).toBe(5);
    expect(resolveActiveScale(K7_SCHEME, null)).toBe(7);
  });

  it('keeps a published pick and ignores one the dataset lacks', () => {
    expect(resolveActiveScale(LEGACY_SCHEME, 18)).toBe(18);
    expect(resolveActiveScale(K7_SCHEME, 18)).toBe(7);
  });
});

describe('getCellProfileId', () => {
  it('reads the cell cluster at a scale', () => {
    expect(getCellProfileId({ clusters: { 7: 4 } }, 7)).toBe(4);
    expect(getCellProfileId({ clusters: { 7: 4 } }, 5)).toBeUndefined();
  });
});
