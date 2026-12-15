/**
 * Classification confidence bands for the side panel header (GLO-240).
 *
 * PROVISIONAL: cut-offs pending Nelson's confirmation. Low (below 60) matches
 * the assistant's low-confidence caveat (GLO-237, manifest
 * `low_confidence.final_below`).
 *
 * Colours: High's green is from the signed-off design. Moderate and Low are not
 * in the design and are provisional. Each meets WCAG AA contrast on the white
 * header card. Class names are spelled out in full so Tailwind compiles them.
 */
export const CONFIDENCE_SETTINGS = {
  highMin: 75,
  moderateMin: 60,
  textClass: {
    High: 'text-glowdex-green',
    Moderate: 'text-amber-700',
    Low: 'text-red-700',
  },
} as const;

export type ConfidenceBand = keyof typeof CONFIDENCE_SETTINGS.textClass;

export interface FormattedConfidence {
  /** Whole-number percentage, as shown. */
  pct: number;
  band: ConfidenceBand;
}

/**
 * Rounds `finalConfidencePct` and bands the rounded value, so the label always
 * agrees with the number shown (59.6 → "60%", Moderate).
 */
export function formatConfidence(finalPct: number): FormattedConfidence {
  const pct = Math.round(finalPct);
  const band: ConfidenceBand =
    pct >= CONFIDENCE_SETTINGS.highMin
      ? 'High'
      : pct >= CONFIDENCE_SETTINGS.moderateMin
        ? 'Moderate'
        : 'Low';
  return { pct, band };
}

/**
 * The confidence line as the side panel shows it, e.g. "82% — High
 * confidence". Shared with the summary download (GLO-249) so both read the
 * same.
 */
export function confidenceText({ pct, band }: FormattedConfidence): string {
  return `${pct}% — ${band} confidence`;
}
