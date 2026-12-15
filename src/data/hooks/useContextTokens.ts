import { useQuery } from '@tanstack/react-query';

import { loadContextTokens } from '@/data/loaders/loadContextCopy';

/** Query key for the `{token}` values from the bundle's own `manifest.json`. */
export const CONTEXT_TOKENS_QUERY_KEY = ['dataset', 'context', 'tokens'];

/**
 * The context bundle's `{token}` values (e.g. `profile_term`), or `null`
 * while loading, on error, or when `enabled` is false. Only call with
 * `enabled` for a dataset with a context bundle: a legacy dataset has no
 * context manifest to read.
 */
export function useContextTokens(
  enabled: boolean,
): Record<string, string> | null {
  const { data } = useQuery({
    queryKey: CONTEXT_TOKENS_QUERY_KEY,
    queryFn: loadContextTokens,
    staleTime: Infinity,
    enabled,
  });
  return enabled ? (data ?? null) : null;
}
