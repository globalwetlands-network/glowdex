/**
 * Splits a context-bundle Markdown file (`app/faq.md`, `app/glossary.md`,
 * `app/how-it-works.md`) into its `## ` sections, the same way the backend
 * does (`glowdex-api/src/ai/context/parse-markdown-sections.ts`), so the site
 * and the assistant read the same copy.
 */

/** A section (or whole file) whose only content is this line is not yet written. */
export const PLACEHOLDER_LINE = 'Placeholder: not yet written.';

export interface CopySection {
  heading: string;
  /** Section text, trimmed; paragraphs are separated by blank lines. */
  body: string;
  /** True when the body is only the placeholder line (or still has a `{token}`). */
  placeholder: boolean;
  /** Token names `fillTokens` could not fill, e.g. `['citaton']`. */
  unresolved?: string[];
}

const H2 = /^##\s+(.+?)\s*#*\s*$/;
const FENCE = /^\s*(```|~~~)/;
const TOKEN = /\{([a-z_]+)\}/g;

/**
 * Returns the file's `## ` sections in order. Headings inside fenced code
 * blocks are ignored, and text before the first `## ` (the `# ` title) is
 * dropped.
 */
export function parseMarkdownSections(text: string): CopySection[] {
  const sections: { heading: string; body: string[] }[] = [];
  let inFence = false;

  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    if (FENCE.test(line)) inFence = !inFence;
    const h2 = inFence ? null : H2.exec(line);
    if (h2) {
      sections.push({ heading: h2[1], body: [] });
    } else if (sections.length > 0) {
      sections[sections.length - 1].body.push(line);
    }
  }

  return sections.map(({ heading, body }) => {
    const text = body.join('\n').trim();
    return { heading, body: text, placeholder: text === PLACEHOLDER_LINE };
  });
}

/**
 * Fills `{token}`s (e.g. `{profile_term}`) in each heading and body. A section
 * that still has an unknown token is marked as a placeholder, so raw braces
 * never reach the page, and lists the token names in `unresolved`.
 */
export function fillTokens(
  sections: readonly CopySection[],
  tokens: Readonly<Record<string, string>>,
): CopySection[] {
  return sections.map((section) => {
    const unresolved = new Set<string>();
    const fill = (text: string) =>
      text.replace(TOKEN, (match, name: string) => {
        if (name in tokens) return tokens[name];
        unresolved.add(name);
        return match;
      });
    const heading = fill(section.heading);
    const body = fill(section.body);
    if (unresolved.size === 0) return { ...section, heading, body };
    return {
      heading,
      body,
      placeholder: true,
      unresolved: [...unresolved],
    };
  });
}

/** Splits a body into paragraphs at blank lines. */
export function toParagraphs(body: string): string[] {
  return body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}
