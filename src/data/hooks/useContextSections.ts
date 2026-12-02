import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import {
  fillTokens,
  type CopySection,
} from '@/data/appCopy/parseMarkdownSections';
import {
  loadContextSections,
  loadContextTokens,
  type ContextCopyFile,
} from '@/data/loaders/loadContextCopy';

/** Query key prefix for copy read from the context bundle. */
export const CONTEXT_COPY_QUERY_KEY = ['dataset', 'context', 'copy'];

/**
 * Sections of a copy file in the context bundle (e.g. `app/faq.md`), with
 * `{token}`s filled.
 *
 * Returns `null` while loading, for a dataset without a `context_path`, and
 * when the file or the context manifest can't be loaded. Callers render the
 * copy kept in the repo for `null`, so a legacy dataset or a failed fetch
 * looks exactly as before. Pair with `mergeWithFallback`.
 */
export function useContextSections(
  file: ContextCopyFile,
): CopySection[] | null {
  const { data: sections } = useQuery({
    queryKey: [...CONTEXT_COPY_QUERY_KEY, file],
    // A failed load rejects rather than caching `null`, so React Query retries
    // it (e.g. when the panel mounts again). Only a legacy dataset resolves to
    // `null`.
    queryFn: () => loadContextSections(file),
    staleTime: Infinity,
  });

  const { data: tokens } = useQuery({
    queryKey: [...CONTEXT_COPY_QUERY_KEY, 'tokens'],
    queryFn: loadContextTokens,
    // Only datasets with a bundle (sections loaded) read the context manifest.
    enabled: Boolean(sections),
    staleTime: Infinity,
  });

  return useMemo(
    () => (sections && tokens ? fillTokens(sections, tokens) : null),
    [sections, tokens],
  );
}
