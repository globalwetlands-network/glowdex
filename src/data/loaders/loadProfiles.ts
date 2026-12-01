import { datasetClient } from '@/data/store/datasetClient';

/**
 * Loads `model/profiles.csv` from the context bundle (the manifest's
 * `context_path`). Only called for datasets that have one.
 *
 * @returns The raw CSV text, parsed by `parseProfilesCsv`
 */
export async function loadProfiles(): Promise<string> {
  const response = await datasetClient.fetchContext('model/profiles.csv');
  if (!response.ok) {
    throw new Error(`Failed to load profiles: ${response.statusText}`);
  }
  return response.text();
}
