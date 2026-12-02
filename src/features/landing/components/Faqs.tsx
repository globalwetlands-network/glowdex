import { Fragment, useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { mergeWithFallback } from '@/data/appCopy/mergeWithFallback';
import {
  toParagraphs,
  type CopySection,
} from '@/data/appCopy/parseMarkdownSections';
import { useContextSections } from '@/data/hooks/useContextSections';
import { CONTEXT_COPY_FILES } from '@/data/loaders/loadContextCopy';
import {
  FAQ_GROUPS,
  FAQS_HEADING,
  FAQS_INITIALLY_VISIBLE,
  type Faq,
  type FaqGroup,
} from '../config/faqs';

interface FaqsProps {
  /** Defaults to the bundle's `app/faq.md`, or `FAQ_GROUPS` without one. */
  groups?: readonly FaqGroup[];
  initiallyVisible?: number;
}

/**
 * Grouped accordion of FAQs; each question expands independently (native
 * `<details>`). Only the first few questions (counted across groups) show
 * until the visitor asks for the rest, and a group's heading appears once any
 * of its questions does. Questions marked `hidden` are never shown. Answers not
 * yet decided show a labelled placeholder.
 *
 * For a dataset with a context bundle, the questions come from `app/faq.md`
 * (one `## ` heading per question, shown as a single group with no heading),
 * the same copy the assistant reads. Without a bundle, while it loads, or if
 * every question is still a placeholder, `FAQ_GROUPS` renders.
 */
export function Faqs({
  groups,
  initiallyVisible = FAQS_INITIALLY_VISIBLE,
}: FaqsProps) {
  const headingId = useId();
  const listId = useId();
  const [showAll, setShowAll] = useState(false);
  const bundleGroups = useBundleFaqGroups();
  const { visibleGroups, total } = takeQuestions(
    groups ?? bundleGroups ?? FAQ_GROUPS,
    showAll ? Infinity : initiallyVisible,
  );
  const hiddenCount = Math.max(total - initiallyVisible, 0);

  return (
    <section
      id="faq"
      aria-labelledby={headingId}
      className="bg-white px-6 pt-16 pb-20 md:px-16"
    >
      <div className="mx-auto max-w-3xl">
        <h2
          id={headingId}
          className="m-0 mb-6 text-2xl font-bold text-gray-900 md:text-4xl"
        >
          {FAQS_HEADING}
        </h2>
        <div id={listId} className="flex flex-col gap-10">
          {visibleGroups.map((group, index) => (
            <div key={group.heading ?? index}>
              {group.heading && (
                <h3 className="m-0 mb-2 text-sm font-semibold tracking-wide text-glowdex-green uppercase">
                  {group.heading}
                </h3>
              )}
              <div className="divide-y divide-gray-100 border-t border-b border-gray-100">
                {group.faqs.map((faq) => (
                  <FaqItem key={faq.question} faq={faq} />
                ))}
              </div>
            </div>
          ))}
        </div>
        {hiddenCount > 0 && (
          <button
            type="button"
            aria-expanded={showAll}
            aria-controls={listId}
            onClick={() => setShowAll((prev) => !prev)}
            className="mt-6 inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-glowdex-green hover:underline"
          >
            {showAll
              ? 'Show fewer questions'
              : `Show ${hiddenCount} more question${hiddenCount === 1 ? '' : 's'}`}
            <ChevronDown
              aria-hidden
              className={`h-4 w-4 transition-transform ${showAll ? 'rotate-180' : ''}`}
            />
          </button>
        )}
      </div>
    </section>
  );
}

/** Every repo question, matched by text against placeholder bundle questions. */
const FALLBACK_FAQS = FAQ_GROUPS.flatMap((group) => group.faqs);

/**
 * Repo questions kept off the page (`hidden: true`), by lower-cased text. A
 * written bundle answer to one of these stays hidden too, until the repo copy
 * un-hides it.
 */
const HIDDEN_QUESTIONS = new Set(
  FALLBACK_FAQS.filter((faq) => faq.hidden).map((faq) =>
    faq.question.trim().toLowerCase(),
  ),
);

function faqFromSection(section: CopySection): Faq {
  const faq: Faq = { question: section.heading, answer: section.body };
  if (HIDDEN_QUESTIONS.has(section.heading.trim().toLowerCase())) {
    faq.hidden = true;
  }
  return faq;
}

/**
 * The bundle's FAQ as one group without a heading, or `null` to render
 * `FAQ_GROUPS` (no bundle, still loading, failed, or all placeholders).
 */
function useBundleFaqGroups(): FaqGroup[] | null {
  const sections = useContextSections(CONTEXT_COPY_FILES.faq);
  const faqs = mergeWithFallback(
    sections,
    FALLBACK_FAQS,
    (faq) => faq.question,
    faqFromSection,
  );
  return faqs ? [{ faqs }] : null;
}

/**
 * Drops `hidden` questions, then keeps the first `limit` of the rest across
 * groups, in reading order, leaving out groups with none left. `total` counts
 * every shown question, before the limit.
 */
function takeQuestions(
  groups: readonly FaqGroup[],
  limit: number,
): { visibleGroups: FaqGroup[]; total: number } {
  const visibleGroups: FaqGroup[] = [];
  let total = 0;
  for (const group of groups) {
    const shown = group.faqs.filter((faq) => !faq.hidden);
    const faqs = shown.slice(0, Math.max(limit - total, 0));
    total += shown.length;
    if (faqs.length > 0) visibleGroups.push({ ...group, faqs });
  }
  return { visibleGroups, total };
}

interface FaqItemProps {
  faq: Faq;
}

function FaqItem({ faq }: FaqItemProps) {
  return (
    <details className="group py-5">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-gray-900 [&::-webkit-details-marker]:hidden">
        {faq.question}
        <ChevronDown
          aria-hidden
          className="h-4 w-4 shrink-0 text-gray-400 transition-transform group-open:rotate-180"
        />
      </summary>
      {faq.answer ? (
        toParagraphs(faq.answer).map((paragraph, index) => (
          <p
            key={index}
            className="m-0 mt-2 text-sm leading-relaxed text-gray-600"
          >
            <AnswerText text={paragraph} />
          </p>
        ))
      ) : (
        <p className="m-0 mt-2 text-sm text-gray-500 italic">To be confirmed</p>
      )}
    </details>
  );
}

interface AnswerTextProps {
  text: string;
}

/**
 * Renders an answer, turning each `[bracketed]` gap into a placeholder. A
 * Markdown link (`[text](url)`) is left as written, not marked as a gap.
 */
function AnswerText({ text }: AnswerTextProps) {
  return text.split(/(\[[^\]]+\](?!\())/).map((part, index) => {
    const placeholder = part.match(/^\[(.+)\]$/);
    return placeholder ? (
      <ComingSoonPlaceholder key={index}>
        {placeholder[1]}
      </ComingSoonPlaceholder>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    );
  });
}

interface ComingSoonPlaceholderProps {
  children: string;
}

/**
 * Amber, dashed marker for copy that's still outstanding, with a "Coming soon"
 * tooltip on hover or keyboard focus. The tooltip is `display: none` until
 * then, so it isn't read inline or copied with the answer; screen readers get
 * it once, as the marker's description.
 */
function ComingSoonPlaceholder({ children }: ComingSoonPlaceholderProps) {
  const tooltipId = useId();

  return (
    <span className="group/placeholder relative inline-block">
      <span
        tabIndex={0}
        aria-describedby={tooltipId}
        className="cursor-help rounded border border-dashed border-amber-400 bg-amber-50 px-1.5 font-medium text-amber-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        {children}
      </span>
      <span
        id={tooltipId}
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 hidden -translate-x-1/2 rounded bg-gray-900 px-2 py-1 text-xs whitespace-nowrap text-white group-focus-within/placeholder:block group-hover/placeholder:block"
      >
        Coming soon
      </span>
    </span>
  );
}
