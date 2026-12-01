import type { CopySection } from './parseMarkdownSections';

/**
 * Applies the bundle copy over the copy kept in the repo, with the same rule
 * for every file:
 *
 * - the bundle's sections set the list and its order;
 * - a placeholder section uses the repo entry with the same heading
 *   (case-insensitive) if there is one, and is dropped otherwise;
 * - with no bundle (`null`) or no written section, returns `null`, meaning
 *   "render the repo copy as it is".
 *
 * @param headingOf The repo entry's heading, matched against section headings
 * @param fromSection Builds an entry from a written bundle section
 */
export function mergeWithFallback<T>(
  sections: readonly CopySection[] | null,
  fallback: readonly T[],
  headingOf: (item: T) => string | null,
  fromSection: (section: CopySection) => T,
): T[] | null {
  if (!sections?.some((section) => !section.placeholder)) return null;

  const key = (heading: string) => heading.trim().toLowerCase();
  const byHeading = new Map<string, T>();
  for (const item of fallback) {
    const heading = headingOf(item);
    if (heading !== null) byHeading.set(key(heading), item);
  }

  return sections.flatMap((section) => {
    if (!section.placeholder) return [fromSection(section)];
    const kept = byHeading.get(key(section.heading));
    return kept === undefined ? [] : [kept];
  });
}
