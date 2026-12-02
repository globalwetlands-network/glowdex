import type { ContextCopyState } from '@/data/hooks/useContextCopy';

/** Shown for a bundle dataset whose copy file is all placeholders. */
export const COPY_UNPUBLISHED =
  'This content has not been published for this dataset yet.';

/** Shown when a bundle dataset's copy (or the store manifest) can't be loaded. */
export const COPY_LOAD_FAILED = 'This content could not be loaded.';

/** The one-line status to show in place of the copy, if any. */
export function copyStatusText(copy: ContextCopyState): string | null {
  if (copy.kind === 'unpublished') return COPY_UNPUBLISHED;
  if (copy.kind === 'error') return COPY_LOAD_FAILED;
  return null;
}
