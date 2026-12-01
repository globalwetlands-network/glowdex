import { useMemo } from 'react';

import { resolveActiveScale, type ProfileScheme } from '@/data/scheme';

/**
 * The typology scale to show: the user's pick if the dataset publishes it,
 * otherwise the dataset's default scale (`scales[0]`).
 *
 * @param scheme - The dataset's profile scheme, or null while loading
 * @param requested - `filterState.typologyScale`
 */
export function useActiveScale(
  scheme: ProfileScheme | null,
  requested: number | null,
): number {
  return useMemo(
    () => resolveActiveScale(scheme, requested),
    [scheme, requested],
  );
}
