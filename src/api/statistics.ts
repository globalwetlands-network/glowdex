import type { BundleStatisticsResponse, CellStatisticsResponse } from './types';
import { apiClient } from './client';

/**
 * Fetch deterministic statistical summaries for a specific grid cell.
 * This is faster than fetchInsight as it does not involve LLM execution.
 * The shape depends on the dataset: see `isBundleStatistics`.
 */
export async function fetchStatistics(
  gridCellId: number,
): Promise<CellStatisticsResponse> {
  return apiClient<CellStatisticsResponse>(`/statistics/${gridCellId}`);
}

/** Bundle responses carry a top-level `cell`; legacy ones carry `statistics`. */
export function isBundleStatistics(
  response: CellStatisticsResponse,
): response is BundleStatisticsResponse {
  return 'cell' in response;
}
