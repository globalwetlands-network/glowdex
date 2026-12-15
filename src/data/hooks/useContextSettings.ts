import { useQuery } from '@tanstack/react-query';

import {
  loadContextMinGroupSize,
  loadContextTokens,
} from '@/data/loaders/loadContextCopy';

/**
 * Fewest tiles an indicator must be ranked among before its percentile is
 * stated, when the bundle manifest sets no `min_group_size`. Matches the
 * API's `DEFAULT_MIN_GROUP_SIZE` (glowdex-api `context-bundle.schema.ts`), so
 * the panel and the assistant agree.
 */
export const DEFAULT_MIN_GROUP_SIZE = 20;

/** Query key for the settings read from the bundle's own `manifest.json`. */
export const CONTEXT_SETTINGS_QUERY_KEY = ['dataset', 'context', 'settings'];

export interface ContextSettings {
  /** `{token}` values, e.g. `profile_term`; null until loaded or on error. */
  tokens: Record<string, string> | null;
  /** The manifest's `min_group_size`, else `DEFAULT_MIN_GROUP_SIZE`. */
  minGroupSize: number;
}

/**
 * Settings from the context bundle's `manifest.json`. Only enable for a
 * dataset with a context bundle: a legacy dataset has no context manifest.
 */
export function useContextSettings(enabled: boolean): ContextSettings {
  const { data } = useQuery({
    queryKey: CONTEXT_SETTINGS_QUERY_KEY,
    queryFn: async () => {
      const [tokens, minGroupSize] = await Promise.all([
        loadContextTokens(),
        loadContextMinGroupSize(),
      ]);
      return { tokens, minGroupSize };
    },
    staleTime: Infinity,
    enabled,
  });
  return {
    tokens: enabled ? (data?.tokens ?? null) : null,
    minGroupSize: data?.minGroupSize ?? DEFAULT_MIN_GROUP_SIZE,
  };
}
