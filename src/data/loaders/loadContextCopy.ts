import {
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

/**
 * Loads and splits a copy file from the context bundle, or returns `null` for
 * a dataset without a `context_path` (no context request is made).
 *
 * @throws If the manifest or the file can't be loaded
 */
export async function loadContextSections(
  file: ContextCopyFile,
): Promise<CopySection[] | null> {
  const manifest = await datasetClient.resolveManifest();
  if (!manifest.context_path) return null;

  const response = await datasetClient.fetchContext(file);
  if (!response.ok) {
    throw new Error(`Failed to load ${file}: ${response.statusText}`);
  }
  return parseMarkdownSections(await response.text());
}

/** The `ai-context/manifest.json` fields that fill `{token}`s in copy files. */
interface ContextManifest {
  profile_term?: unknown;
}

/**
 * Loads the values for `{token}`s in copy files from the context bundle's own
 * `manifest.json` (not the store manifest), e.g. `profile_term`.
 *
 * @throws If the file can't be loaded or isn't JSON
 */
export async function loadContextTokens(): Promise<Record<string, string>> {
  const response = await datasetClient.fetchContext('manifest.json');
  if (!response.ok) {
    throw new Error(
      `Failed to load the context manifest: ${response.statusText}`,
    );
  }
  const manifest = (await response.json()) as ContextManifest | null;
  const tokens: Record<string, string> = {};
  if (typeof manifest?.profile_term === 'string') {
    tokens.profile_term = manifest.profile_term;
  }
  return tokens;
}
