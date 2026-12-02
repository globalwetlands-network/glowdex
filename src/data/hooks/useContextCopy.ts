import { useQuery } from '@tanstack/react-query';

import {
  datasetHasContextBundle,
  loadContextCopy,
  type ContextCopy,
  type ContextCopyFile,
} from '@/data/loaders/loadContextCopy';

/**
 * What a copy surface (landing FAQ, Terminology, How to Use) should render.
 * Old and new model never mix:
 * - `loading`: the dataset kind isn't known yet, so render neither copy;
 * - `legacy`: no `context_path`, so render the repo copy, as before;
 * - `bundle`: the file's written sections, and nothing from the repo;
 * - `unpublished`: every section is still a placeholder;
 * - `error`: the store manifest (after retries), the file or the context
 *   manifest failed to load. Never falls back to the repo copy.
 */
export type ContextCopyState =
  | { kind: 'loading' }
  | { kind: 'legacy' }
  | { kind: 'error' }
  | ContextCopy;

/** Query key for whether the dataset has a context bundle. */
export const DATASET_KIND_QUERY_KEY = ['dataset', 'manifest', 'has-context'];

/** Query key prefix for copy files read from the context bundle. */
export const CONTEXT_COPY_QUERY_KEY = ['dataset', 'context', 'copy'];

/** React Query's default; the landing page's client turns retries off. */
const MANIFEST_RETRIES = 3;

const LOADING: ContextCopyState = { kind: 'loading' };
const LEGACY: ContextCopyState = { kind: 'legacy' };
const ERROR: ContextCopyState = { kind: 'error' };

interface UseContextCopyOptions {
  /** False skips every request (e.g. when the caller was given its copy). */
  enabled?: boolean;
}

/**
 * Resolves which copy a surface renders for `file` (e.g. `app/faq.md`). The
 * store manifest is retried before giving up, so one failed request on the
 * live (legacy) site still ends with the repo copy. Failed loads are not
 * cached, so a later mount tries again.
 */
export function useContextCopy(
  file: ContextCopyFile,
  { enabled = true }: UseContextCopyOptions = {},
): ContextCopyState {
  const hasBundle = useQuery({
    queryKey: DATASET_KIND_QUERY_KEY,
    queryFn: datasetHasContextBundle,
    retry: MANIFEST_RETRIES,
    staleTime: Infinity,
    enabled,
  });

  const copy = useQuery({
    queryKey: [...CONTEXT_COPY_QUERY_KEY, file],
    queryFn: () => loadContextCopy(file),
    staleTime: Infinity,
    enabled: enabled && hasBundle.data === true,
  });

  if (hasBundle.data === undefined) {
    return hasBundle.isError ? ERROR : LOADING;
  }
  if (!hasBundle.data) return LEGACY;
  if (copy.data) return copy.data;
  return copy.isError ? ERROR : LOADING;
}
