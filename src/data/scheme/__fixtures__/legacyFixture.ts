import { parseCsv } from '@/data/loaders/csvParser';
import type { ClusterRaw } from '@/data/types/cluster.types';
import type { Manifest } from '@/data/store/manifest.types';
import { resolveProfileScheme } from '../resolveProfileScheme';
import manifest from './legacy/manifest.json';
import clustersCsv from './legacy/all-clusters.csv?raw';

/** The live (legacy) dataset: scales 5 and 18, no `context_path`. */
export const LEGACY_MANIFEST = manifest as Manifest;
export const LEGACY_CLUSTER_ROWS = parseCsv<ClusterRaw>(clustersCsv);
export const LEGACY_SCHEME = resolveProfileScheme(
  LEGACY_MANIFEST,
  LEGACY_CLUSTER_ROWS,
  null,
);
