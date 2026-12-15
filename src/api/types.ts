export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface LocalSiteConditionContext {
  siteType: 'Reference' | 'Degraded' | 'Rehabilitated';
  totalDensity: number;
  combinedSE: number;
  samplesN: number;
  /**
   * Distinguishes sampling points that share a siteType ("Reference 1",
   * "Reference 2"); the plain condition name when it has one point.
   */
  label?: string;
}

/**
 * Local field monitoring context passed to the AI when
 * a monitoring site is associated with the selected cell.
 * Mirrors LocalSiteContextDto on the backend.
 */
export interface LocalSiteContext {
  siteName: string;
  country: string;
  /** Full institution name from the partners API. */
  partner: string;
  year: number;
  conditions: LocalSiteConditionContext[];
}

/**
 * Insight workflow (GLO-207). Mirrors InsightRequestDto.mode on the backend.
 * `global` interprets a grid cell; `local` interprets one monitoring site's
 * field data. Responses never blend the two.
 */
export type InsightMode = 'local' | 'global';

/**
 * What an insight is about: a grid cell in global mode, one site's field
 * monitoring data in local mode — never both, so a request can't blend them.
 */
export type InsightSubject =
  | { mode: 'global'; gridCellId: number }
  | { mode: 'local'; localSiteContext: LocalSiteContext };

export type InsightRequest = InsightSubject & {
  /** Legacy single-turn question. Prefer messages[] for multi-turn conversations. */
  question?: string;
  /** Multi-turn conversation history including the current user message as the last entry. */
  messages?: ConversationMessage[];
  contextId?: string;
};

/**
 * One source behind an answer. Legacy answers carry `section`; a dataset with
 * a context bundle uses the agreed shape `{ key, citation, type, doi?, url? }`
 * (GLO-238, GLO-241).
 */
export interface InsightSource {
  citation: string;
  section?: string;
  doi?: string;
  key?: string;
  type?: string;
  url?: string;
}

export interface InsightResponse {
  /** null in local mode (no grid cell involved). */
  gridCellId: number | null;
  text: string;
  statistics?: AIStatisticalContextV1;
  sources?: InsightSource[];
  meta: {
    latencyMs: number;
    totalTokensUsed: number;
  };
}

export interface AIStatisticalIndicatorSummary {
  key: string;
  indicator: string;
  groupingLabel: string;
  cellValue: number;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  percentile: number;
  sampledDistribution: number[];
}

export interface AIStatisticalContextV1 {
  summaries: AIStatisticalIndicatorSummary[];
}

/** Legacy shape of `GET /statistics/:gridCellId` (no context bundle). */
export interface StatisticsResponse {
  gridCellId: number;
  statistics: AIStatisticalContextV1;
}

// Bundle mode (GLO-235). Mirrors glowdex-api `statistics-response.dto.ts`: a
// dataset with a context bundle returns `{ gridCellId, contextVersion, cell }`
// instead of `statistics`. Tell them apart with `isBundleStatistics`.

/** One `labels.csv` band. `wording` may contain `{profile_term}` and `{direction}`. */
export interface LabelBand {
  family: string;
  bandMin: number;
  bandMax: number;
  wording: string;
}

/** Distribution of one indicator within one profile. */
export interface ProfileIndicatorStats {
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  n: number;
  sampledDistribution: number[];
}

/** `estimated`: gap-filled by the model, no value to quote. */
export type CellIndicatorStatus = 'measured' | 'estimated' | 'missing';

export interface BundleCellIndicator {
  key: string;
  status: CellIndicatorStatus;
  value: number | null;
  imputed: boolean;
  /** Percentile rank 0–100 within the cell's profile. */
  percentile: number | null;
  band: LabelBand | null;
  /**
   * Share (0–1) of measured cells in the profile with the same value; null
   * when there is no value. A measured value with a null `percentile` is
   * unranked because this share is too high (GLO-246).
   */
  tieShare: number | null;
  profileStats: ProfileIndicatorStats | null;
}

/** Confidence values as percentages 0–100. */
export interface CellConfidence {
  baseFitPct: number;
  penaltyPct: number;
  finalConfidencePct: number;
}

export interface BundleCellContext {
  cellId: number;
  country: string;
  iso: string;
  profileId: number;
  alternativeProfileId: number;
  confidence: CellConfidence;
  mangAreaHa: number | null;
  indicators: BundleCellIndicator[];
}

export interface BundleStatisticsResponse {
  gridCellId: number;
  contextVersion: string;
  cell: BundleCellContext;
}

/** Either shape of `GET /statistics/:gridCellId`. */
export type CellStatisticsResponse =
  | StatisticsResponse
  | BundleStatisticsResponse;

/** How the backend resolved its dataset at boot. Mirrors the backend enum. */
export type DatasetSourceMode = 'manifest' | 'legacy' | 'local';

/**
 * Shape of `GET /api/meta/dataset` — the dataset the backend is currently
 * serving. Mirrors `DatasetMetaResponse` in glowdex-api. `dataset_version` is
 * present only in `manifest` mode; in `legacy`/`local` mode there is no
 * manifest, so version fields are absent — the frontend skew check treats that
 * as "nothing to compare" rather than diffing against a missing value.
 */
export interface DatasetMetaResponse {
  mode: DatasetSourceMode;
  hash: string;
  buildDate: string;
  row_count: number;
  dataset_version?: string;
  schema_version?: string;
  typology_scheme?: string;
  nclust?: number;
  habitat_scope?: string;
  built?: string;
}
