import { parseCsv } from '@/data/loaders/csvParser';
import type { ClusterRaw } from '@/data/types/cluster.types';
import type { Manifest } from '@/data/store/manifest.types';
import { resolveProfileScheme } from '../resolveProfileScheme';
import manifest from './k7/manifest.json';
import clustersCsv from './k7/all-clusters.csv?raw';
import profilesCsv from './k7/profiles.csv?raw';

/** A 7-profile dataset: `scales: [7]`, a `context_path`, mangrove-only. */
export const K7_MANIFEST = manifest as Manifest;
export const K7_CLUSTER_ROWS = parseCsv<ClusterRaw>(clustersCsv);
export const K7_PROFILES_CSV = profilesCsv;
export const K7_SCHEME = resolveProfileScheme(
  K7_MANIFEST,
  K7_CLUSTER_ROWS,
  K7_PROFILES_CSV,
);
