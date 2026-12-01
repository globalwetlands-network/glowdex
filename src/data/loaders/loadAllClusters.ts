import { datasetClient } from '@/data/store/datasetClient';
import { parseCsv } from './csvParser';
import type { ClusterRaw } from '../types/cluster.types';

/**
 * Loads all typology cluster definitions from CSV
 *
 * Reads one row per grid cell: a `cluster_<N>` id per published scale, the
 * legacy `hex_<N>` colours where present, and habitat presence flags.
 *
 * @returns Promise resolving to array of raw cluster definitions
 *
 * @remarks Loads `all-clusters.csv` via datasetClient — from the canonical store
 * bundle pointed at by VITE_DATA_STORE_URL.
 */
export async function loadAllClusters(): Promise<ClusterRaw[]> {
  const response = await datasetClient.fetchAsset('all-clusters.csv');
  if (!response.ok) {
    throw new Error(`Failed to load clusters: ${response.statusText}`);
  }
  const text = await response.text();
  return parseCsv<ClusterRaw>(text);
}
