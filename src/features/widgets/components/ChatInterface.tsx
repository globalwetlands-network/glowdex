import { Children, useState, useEffect, type ReactNode } from 'react';
import {
  Send,
  User,
  AlertCircle,
  Loader2,
  Sparkles,
  BookOpen,
  X,
} from 'lucide-react';
import { CrabIcon } from '@/components/icons/CrabIcon';
import ReactMarkdown from 'react-markdown';

import type {
  BundleCellContext,
  InsightMode,
  InsightResponse,
  InsightSource,
  LocalSiteContext,
} from '@/api/types';
import type { Indicator } from '@/features/widgets/types/indicator.types';
import { useContextSettings } from '@/data/hooks/useContextSettings';
import { useAIAnalytics } from '@/features/analytics';

const AI_SUGGESTIONS_ENABLED =
  import.meta.env.VITE_PUBLIC_FEATURE_AI_SUGGESTIONS === 'true';

const BASE_SUGGESTIONS = [
  'What are the main ecological signals here?',
  'How does this compare to similar systems?',
] as const;

// Local mode (GLO-207) answers only from the site's field data, so its
// suggestions are site-scoped rather than typology comparisons.
const LOCAL_SUGGESTIONS = [
  'What does the local field data show?',
  'How do the site conditions compare?',
] as const;

const SIEVERS_2021_DOI = 'https://doi.org/10.1016/j.ecolind.2021.108141';
const SIEVERS_2021_LABEL =
  'Sievers et al. (2021) Ecological Indicators 131:108141';
import { useChatMessages } from '@/features/widgets/hooks/useChatMessages';
import { useAskMutation } from '@/features/widgets/hooks/useAskMutation';
import { useAutoScroll } from '@/features/widgets/hooks/useAutoScroll';
import { StatisticalDetailToggle } from './StatisticalDetailToggle';
import { BundleStatisticalDetail } from './BundleStatisticalDetail';
import { AssistantHeader } from './AssistantHeader';
import { assistantSubtitle } from '../utils/assistantSubtitle';

/** Wraps each occurrence of `phrases` in the given text children in a <mark>. */
function highlightPhrases(children: ReactNode, phrases: string[]): ReactNode {
  const escaped = phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`(${escaped.join('|')})`, 'g');
  return Children.map(children, (child) =>
    typeof child === 'string'
      ? child.split(pattern).map((part, i) =>
          i % 2 === 1 ? (
            <mark
              key={i}
              className="rounded bg-orange-200/70 px-0.5 text-gray-900"
            >
              {part}
            </mark>
          ) : (
            part
          ),
        )
      : child,
  );
}

/**
 * Present only for a dataset with a context bundle (GLO-241): the chat then
 * uses bundle data and wording only, never the legacy fallbacks.
 */
export interface ChatBundleContext {
  /** The selected tile from `GET /statistics/:id`; null until it loads. */
  cell: BundleCellContext | null;
  /** `indicators.csv` rows with `show_in_app` true. */
  indicators: Indicator[];
}

/**
 * DOI link, else URL, else none, for a bundle source. A `doi` may already be
 * a full URL (the API sends `https://doi.org/…`), so only a bare DOI gets the
 * resolver prefix.
 */
function sourceHref(source: InsightSource): string | null {
  if (source.doi) {
    return /^https?:\/\//i.test(source.doi)
      ? source.doi
      : `https://doi.org/${source.doi}`;
  }
  return source.url ?? null;
}

/**
 * One entry per source: the API can return the same citation once per
 * retrieved section, so repeats (by `key`, else citation) are dropped,
 * keeping the first.
 */
function uniqueSources(sources: InsightSource[]): InsightSource[] {
  const seen = new Set<string>();
  return sources.filter((source) => {
    const id = source.key ?? source.citation;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

interface ChatInterfaceProps {
  /** Workflow mode (GLO-207). Defaults to global. */
  mode?: InsightMode;
  selectedCellId?: number | null;
  /** Selected monitoring site — the conversation subject in local mode. */
  selectedSiteId?: string | null;
  initialInsight?: InsightResponse;
  initialError?: Error | null;
  localSiteContext?: LocalSiteContext | null;
  /**
   * Static showcase mode: suggestions and the follow-up input render but are
   * disabled, `readOnlyHint` is shown under the input instead, and link
   * clicks are not captured as analytics.
   */
  readOnly?: boolean;
  readOnlyHint?: ReactNode;
  /** Overrides the VITE_PUBLIC_FEATURE_AI_SUGGESTIONS flag when set. */
  showSuggestions?: boolean;
  /** Phrases to highlight in assistant messages (e.g. a showcase's key finding). */
  highlights?: string[];
  /** Set for a dataset with a context bundle; absent for the legacy dataset. */
  bundle?: ChatBundleContext;
}

export function ChatInterface({
  mode = 'global',
  selectedCellId,
  selectedSiteId,
  initialInsight,
  initialError,
  localSiteContext,
  readOnly = false,
  readOnlyHint,
  showSuggestions = AI_SUGGESTIONS_ENABLED,
  highlights,
  bundle,
}: ChatInterfaceProps) {
  const isLocal = mode === 'local';
  const isBundle = bundle !== undefined;
  const contextSettings = useContextSettings(isBundle && !isLocal);
  // The conversation subject: the cell in global mode, the site in local
  // mode. Null when the current mode has nothing selected.
  const subjectKey = isLocal
    ? localSiteContext
      ? `site-${selectedSiteId ?? localSiteContext.siteName}`
      : null
    : selectedCellId != null // 0 is a valid cell id
      ? `cell-${selectedCellId}`
      : null;

  const [inputValue, setInputValue] = useState('');
  // Tracks which subject the user dismissed suggestions for.
  // Derived: suggestions are visible whenever the current subject differs.
  const [suggestionsDismissedFor, setSuggestionsDismissedFor] = useState<
    string | null
  >(null);
  const suggestionsVisible = subjectKey !== suggestionsDismissedFor;

  const { captureOutboundLinkClicked } = useAIAnalytics({
    mode,
    selectedCellId,
    selectedSiteId,
    localSiteContext,
  });

  const { messages, setMessages } = useChatMessages();

  /**
   * Initial AI insight derived from props.
   * Not stored in state to avoid async synchronization issues.
   */
  const initialMessage =
    subjectKey && initialInsight?.text
      ? {
          id: `initial-${subjectKey}`,
          role: 'assistant' as const,
          content: initialInsight.text,
        }
      : null;

  /**
   * Full visible conversation.
   */
  const conversation = initialMessage
    ? [initialMessage, ...messages]
    : messages;

  const { askMutation, handleAsk } = useAskMutation({
    mode,
    selectedCellId,
    selectedSiteId,
    conversationMessages: conversation,
    setMessages,
    localSiteContext,
  });

  const { ref: scrollRef, scrollToTop, scrollToBottom } = useAutoScroll();

  // Reset scroll position when the selected cell or site changes.
  useEffect(() => {
    if (!subjectKey) return;
    scrollToTop();
  }, [subjectKey, scrollToTop]);

  // Scroll to top when the initial insight loads so the user reads from the start.
  useEffect(() => {
    if (initialInsight) scrollToTop();
  }, [initialInsight, scrollToTop]);

  // Scroll to bottom when a follow-up exchange is added.
  useEffect(() => {
    if (messages.length > 0) scrollToBottom();
  }, [messages, scrollToBottom]);

  const isLoading = askMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (
      !inputValue.trim() ||
      !subjectKey ||
      readOnly ||
      isLoading ||
      inputValue.length > 500
    ) {
      return;
    }

    const question = inputValue.trim();
    setInputValue('');

    handleAsk(question);
  };

  if (!subjectKey) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-gray-500 bg-gray-50 rounded-lg border border-gray-100 p-6 text-center shadow-inner">
        <div className="bg-gray-100 p-3 rounded-full mb-3">
          <CrabIcon size={32} className="opacity-40 text-gray-600" />
        </div>

        <p className="text-sm font-semibold text-gray-700">
          No Location Selected
        </p>

        <p className="text-xs mt-2 opacity-80 max-w-[200px]">
          {isLocal
            ? 'Select a monitoring location to view contextual analysis.'
            : isBundle
              ? 'Click a tile to view contextual analysis.'
              : 'Click a grid cell to view contextual analysis.'}
        </p>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col border border-gray-200 rounded-lg overflow-hidden bg-white shadow-sm ${
        // A static showcase has no growing conversation: size to content.
        readOnly ? '' : 'h-[400px]'
      }`}
    >
      <AssistantHeader
        subtitle={assistantSubtitle(
          mode,
          selectedCellId,
          localSiteContext,
          isBundle,
        )}
      />

      {/* Messages */}
      <div
        ref={scrollRef}
        className={`p-4 space-y-4 bg-gray-50/50 ${
          readOnly ? '' : 'flex-1 overflow-y-auto'
        }`}
      >
        {initialError && (
          <div className="flex items-start space-x-2 text-red-600 bg-red-50 p-3 rounded-md text-sm border border-red-100">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <p>
              {isLocal
                ? 'Failed to load context for this monitoring location. Data may be missing.'
                : isBundle
                  ? 'Failed to load context for this tile. Data may be missing.'
                  : 'Failed to load context for this grid cell. Data may be missing.'}
            </p>
          </div>
        )}

        {conversation.map((msg, idx) => (
          <div key={msg.id}>
            <div
              className={`flex items-start space-x-3 max-w-[90%] ${
                msg.role === 'user'
                  ? 'ml-auto flex-row-reverse space-x-reverse'
                  : ''
              }`}
            >
              <div
                className={`shrink-0 rounded-full p-1.5 mt-0.5 ${
                  msg.role === 'user'
                    ? 'bg-gray-800 text-white'
                    : 'bg-blue-600 text-white'
                }`}
              >
                {msg.role === 'user' ? (
                  <User className="w-3.5 h-3.5" />
                ) : (
                  <CrabIcon size={14} />
                )}
              </div>

              <div
                className={`rounded-xl px-4 py-2.5 text-sm shadow-sm ${
                  msg.role === 'user'
                    ? 'bg-gray-800 text-white'
                    : 'bg-white border border-gray-100 text-gray-700 prose prose-sm'
                }`}
              >
                {msg.role === 'assistant' ? (
                  <ReactMarkdown
                    components={{
                      a: ({ node, ...props }) => {
                        void node; // non-DOM remark AST prop, excluded from spread
                        return (
                          <a
                            {...props}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 underline hover:text-blue-800"
                          />
                        );
                      },
                      ...(highlights?.length && {
                        p: ({ node, children, ...props }) => {
                          void node; // non-DOM remark AST prop, excluded from spread
                          return (
                            <p {...props}>
                              {highlightPhrases(children, highlights)}
                            </p>
                          );
                        },
                      }),
                    }}
                  >
                    {msg.content}
                  </ReactMarkdown>
                ) : (
                  msg.content
                )}
              </div>
            </div>

            {idx === 0 &&
              msg.role === 'assistant' &&
              !isLocal &&
              bundle?.cell && (
                <BundleStatisticalDetail
                  cell={bundle.cell}
                  indicators={bundle.indicators}
                  tokens={contextSettings.tokens}
                  minGroupSize={contextSettings.minGroupSize}
                  selectedCellId={selectedCellId}
                />
              )}

            {idx === 0 &&
              msg.role === 'assistant' &&
              !isLocal &&
              !isBundle &&
              initialInsight?.statistics && (
                <StatisticalDetailToggle
                  statistics={initialInsight.statistics}
                  selectedCellId={selectedCellId}
                />
              )}

            {idx === 0 &&
              msg.role === 'assistant' &&
              initialInsight &&
              isBundle &&
              !isLocal &&
              !!initialInsight.sources?.length && (
                // Bundle: only what the API returned, no fallback (GLO-241).
                <div
                  className="mt-1.5 px-1 border-t border-gray-100 pt-1.5"
                  data-testid="bundle-sources"
                >
                  <div className="flex items-center gap-1 text-[10px] text-gray-400 mb-1">
                    <BookOpen className="w-3 h-3" />
                    Sources
                  </div>
                  <ul className="text-[10px] text-gray-400 leading-relaxed space-y-0.5">
                    {uniqueSources(initialInsight.sources).map((source, i) => {
                      const href = sourceHref(source);
                      return (
                        <li key={source.key ?? `${source.citation}-${i}`}>
                          {href ? (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline hover:text-gray-600 transition-colors"
                              onClick={(e) => {
                                if (readOnly) return;
                                captureOutboundLinkClicked(
                                  e.currentTarget.href,
                                  source.doi ? 'doi_citation' : 'source_url',
                                );
                              }}
                            >
                              {source.citation}
                            </a>
                          ) : (
                            <span>{source.citation}</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

            {idx === 0 &&
              msg.role === 'assistant' &&
              initialInsight &&
              !(isBundle && !isLocal) && (
                <div className="mt-1.5 px-1 border-t border-gray-100 pt-1.5">
                  <div className="flex items-center gap-1 text-[10px] text-gray-400 mb-1">
                    <BookOpen className="w-3 h-3" />
                    Sources
                  </div>
                  <div className="text-[10px] text-gray-400 leading-relaxed">
                    {(() => {
                      const source = initialInsight.sources?.[0];
                      // Local answers rest only on the site's field data, so
                      // the fallback names the partner monitoring — never the
                      // global Sievers 2021 paper.
                      if (isLocal && !source) {
                        return localSiteContext ? (
                          <span>
                            {`Source: ${localSiteContext.partner} field monitoring (${localSiteContext.year})`}
                          </span>
                        ) : null;
                      }
                      const label = source?.citation ?? SIEVERS_2021_LABEL;
                      // A local source without a DOI has nothing to link to;
                      // falling back to the Sievers DOI would credit the
                      // global paper for a local answer.
                      if (isLocal && !source?.doi) {
                        return <span>{label}</span>;
                      }
                      const href = source?.doi
                        ? `https://doi.org/${source.doi}`
                        : SIEVERS_2021_DOI;
                      return (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline hover:text-gray-600 transition-colors"
                          onClick={(e) => {
                            // A read-only showcase isn't real assistant usage.
                            if (readOnly) return;
                            captureOutboundLinkClicked(
                              e.currentTarget.href,
                              'doi_citation',
                            );
                          }}
                        >
                          {label}
                        </a>
                      );
                    })()}
                    {initialInsight.sources &&
                      initialInsight.sources.length > 0 && (
                        <span className="ml-1 text-gray-300">
                          ·{' '}
                          {initialInsight.sources
                            .map((s) => s.section)
                            .join(' · ')}
                        </span>
                      )}
                  </div>
                </div>
              )}
          </div>
        ))}

        {isLoading && (
          <div className="flex items-start space-x-2">
            <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
          </div>
        )}
      </div>

      {/* Prompt suggestions — shown before first follow-up when feature flag is on.
          The local field data suggestion is only included when localSiteContext
          is present — showing it without data would be misleading. */}
      {showSuggestions &&
        messages.length === 0 &&
        !!initialInsight &&
        suggestionsVisible && (
          <div className="px-3 pt-2 pb-1 bg-white border-t border-gray-100 shrink-0">
            <div className="flex items-center justify-between w-full mb-1.5">
              <span className="flex items-center gap-1 text-[10px] text-gray-400">
                <Sparkles className="w-3 h-3" />
                Suggested questions
              </span>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => setSuggestionsDismissedFor(subjectKey)}
                  className="p-0.5 rounded text-gray-300 hover:text-gray-500 transition-colors cursor-pointer"
                  aria-label="Dismiss suggested questions"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(isLocal ? LOCAL_SUGGESTIONS : BASE_SUGGESTIONS).map(
                (suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={isLoading || readOnly}
                    onClick={() => handleAsk(suggestion)}
                    className="text-[11px] px-2.5 py-1 rounded-full border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {suggestion}
                  </button>
                ),
              )}
            </div>
          </div>
        )}

      {/* Input */}
      <div className="p-3 bg-white border-t border-gray-200 shrink-0">
        <form onSubmit={handleSubmit} className="relative flex items-center">
          <input
            type="text"
            value={inputValue}
            maxLength={500}
            onChange={(e) => setInputValue(e.target.value)}
            disabled={isLoading || readOnly}
            placeholder="Ask a follow-up question..."
            className="w-full pl-4 pr-12 py-2.5 bg-gray-50 border rounded-lg text-sm"
          />

          <button
            type="submit"
            disabled={!inputValue.trim() || isLoading || readOnly}
            className="absolute right-2 p-1.5 text-gray-400 hover:text-blue-600 cursor-pointer disabled:cursor-not-allowed"
            aria-label="Send follow-up question"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
        {readOnly && readOnlyHint && (
          <div className="text-xs text-center pt-2">{readOnlyHint}</div>
        )}
        <p className="text-[10px] text-gray-400 text-center px-3 pb-2 leading-relaxed">
          AI-generated interpretation · Always verify with an expert ·{' '}
          <a
            href="https://globalwetlandsproject.org"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-gray-600 transition-colors"
          >
            Get expert guidance
          </a>
        </p>
      </div>
    </div>
  );
}
