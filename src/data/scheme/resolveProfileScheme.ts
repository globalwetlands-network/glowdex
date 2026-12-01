import type { Manifest } from '../store/manifest.types';
import type { ClusterRaw } from '../types/cluster.types';
import type { RichGridCell } from '../types/grid.types';
import { buildBundleScheme, parseProfilesCsv } from './bundleScheme';
import { buildLegacyScheme, LEGACY_SCALES } from './legacyScheme';
import type { Profile, ProfileScheme } from './profileScheme.types';

/** True when the dataset carries a context bundle (profiles, indicators). */
export function hasContextBundle(manifest: Manifest): boolean {
  return Boolean(manifest.context_path);
}

/**
 * Scales the dataset publishes: the manifest's `scales`; else `[nclust]` for a
 * bundle dataset; else the legacy pair.
 */
export function manifestScales(manifest: Manifest): number[] {
  if (manifest.scales?.length) return manifest.scales;
  if (hasContextBundle(manifest) && manifest.nclust) return [manifest.nclust];
  return LEGACY_SCALES;
}

/**
 * Resolves the dataset's profile scheme: from `profiles.csv` when the manifest
 * has a `context_path`, otherwise from the legacy definitions.
 */
export function resolveProfileScheme(
  manifest: Manifest,
  rawClusters: ClusterRaw[],
  profilesCsv: string | null,
): ProfileScheme {
  const scales = manifestScales(manifest);
  if (hasContextBundle(manifest)) {
    if (profilesCsv === null) {
      throw new Error(
        'Dataset has a context_path but model/profiles.csv was not loaded',
      );
    }
    return buildBundleScheme(scales, parseProfilesCsv(profilesCsv));
  }
  return buildLegacyScheme(rawClusters, scales);
}

/**
 * The scale to show: the requested one if the scheme publishes it, otherwise
 * the scheme's default (`scales[0]`). 0 while no scheme is loaded.
 */
export function resolveActiveScale(
  scheme: ProfileScheme | null,
  requested: number | null,
): number {
  if (!scheme) return requested ?? 0;
  return requested !== null && scheme.scales.includes(requested)
    ? requested
    : scheme.scales[0];
}

/** The cell's profile id at `scale`, if assigned. */
export function getCellProfileId(
  cell: Pick<RichGridCell, 'clusters'>,
  scale: number,
): number | undefined {
  return cell.clusters[scale];
}

/** The profile with `id` at `scale`, if the scheme has it. */
export function getProfile(
  scheme: ProfileScheme | null,
  scale: number,
  id: number | undefined,
): Profile | undefined {
  if (!scheme || id === undefined) return undefined;
  return scheme.profiles[scale]?.[id];
}

/** The profiles of `scale`, sorted by id. */
export function getScaleProfiles(
  scheme: ProfileScheme,
  scale: number,
): Profile[] {
  return Object.values(scheme.profiles[scale] ?? {}).sort(
    (a, b) => a.id - b.id,
  );
}
