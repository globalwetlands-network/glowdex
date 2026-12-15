import {
  fillTokens,
  parseMarkdownSections,
  type CopySection,
} from '@/data/appCopy/parseMarkdownSections';
import { datasetClient } from '@/data/store/datasetClient';

/** Bundle files holding copy shared by the site and the assistant. */
export const CONTEXT_COPY_FILES = {
  faq: 'app/faq.md',
  glossary: 'app/glossary.md',
  howItWorks: 'app/how-it-works.md',
} as const;

export type ContextCopyFile =
  (typeof CONTEXT_COPY_FILES)[keyof typeof CONTEXT_COPY_FILES];

/** A copy file from the bundle: its written sections, or none written yet. */
export type ContextCopy =
  | { kind: 'bundle'; sections: CopySection[] }
  | { kind: 'unpublished' };

/**
 * True when the store manifest has a `context_path`, i.e. the dataset is a
 * new-model (bundle) dataset. Same test as `hasContextBundle` in
 * `@/data/scheme`, which isn't imported here to keep both profile schemes out
 * of the landing page's chunk.
 *
 * @throws If the store manifest can't be resolved
 */
export async function datasetHasContextBundle(): Promise<boolean> {
  const manifest = await datasetClient.resolveManifest();
  return Boolean(manifest.context_path);
}

/**
 * Loads a copy file from the context bundle with its `{token}`s filled. Only
 * written sections are kept: a placeholder section is left out, and a section
 * with an unknown `{token}` is left out with a console warning, so a typo in
 * the content is not silently hidden. Only call for a bundle dataset.
 *
 * @throws If the file or the context manifest can't be loaded
 */
export async function loadContextCopy(
  file: ContextCopyFile,
): Promise<ContextCopy> {
  const [text, tokens] = await Promise.all([
    loadContextFile(file),
    loadContextTokens(),
  ]);
  const sections = fillTokens(parseMarkdownSections(text), tokens);

  for (const { heading, unresolved } of sections) {
    if (unresolved?.length) {
      console.warn(
        `[app copy] ${file}: "${heading}" left out: unresolved ${unresolved
          .map((token) => `{${token}}`)
          .join(', ')}`,
      );
    }
  }

  const written = sections.filter((section) => !section.placeholder);
  return written.length > 0
    ? { kind: 'bundle', sections: written }
    : { kind: 'unpublished' };
}

async function loadContextFile(file: ContextCopyFile): Promise<string> {
  const response = await datasetClient.fetchContext(file);
  if (!response.ok) {
    throw new Error(`Failed to load ${file}: ${response.statusText}`);
  }
  return response.text();
}

/** The `ai-context/manifest.json` fields the frontend reads. */
interface ContextManifest {
  profile_term?: unknown;
  min_group_size?: unknown;
}

let manifestPromise: Promise<ContextManifest | null> | null = null;

/**
 * The context bundle's own `manifest.json` (not the store manifest). Fetched
 * at most once; a failure clears the cache so the next call retries, as
 * `datasetClient.resolveManifest` does.
 *
 * @throws If the file can't be loaded or isn't JSON
 */
function loadContextManifest(): Promise<ContextManifest | null> {
  if (!manifestPromise) {
    manifestPromise = fetchContextManifest().catch((error: unknown) => {
      manifestPromise = null;
      throw error;
    });
  }
  return manifestPromise;
}

/**
 * Values for `{token}`s in copy files, from the context bundle's own
 * `manifest.json`, e.g. `profile_term`.
 *
 * @throws If the file can't be loaded or isn't JSON
 */
export async function loadContextTokens(): Promise<Record<string, string>> {
  const manifest = await loadContextManifest();
  const tokens: Record<string, string> = {};
  if (typeof manifest?.profile_term === 'string') {
    tokens.profile_term = manifest.profile_term;
  }
  return tokens;
}

/**
 * The manifest's `min_group_size`: the fewest tiles an indicator must be
 * ranked among before its percentile is stated (GLO-236). Null when the
 * manifest doesn't set a valid one.
 *
 * @throws If the file can't be loaded or isn't JSON
 */
export async function loadContextMinGroupSize(): Promise<number | null> {
  const manifest = await loadContextManifest();
  const value = manifest?.min_group_size;
  return typeof value === 'number' && Number.isInteger(value) && value >= 1
    ? value
    : null;
}

/** Clears the cached context manifest so the next load re-fetches (tests). */
export function resetContextTokens(): void {
  manifestPromise = null;
}

async function fetchContextManifest(): Promise<ContextManifest | null> {
  const response = await datasetClient.fetchContext('manifest.json');
  if (!response.ok) {
    throw new Error(
      `Failed to load the context manifest: ${response.statusText}`,
    );
  }
  return (await response.json()) as ContextManifest | null;
}
