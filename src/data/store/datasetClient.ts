/**
 * Client for the canonical data store (GLO-174/175).
 *
 * The app loads its dataset from the remote store pointed at by
 * `VITE_DATA_STORE_URL`: resolve `manifest.json` once (cached), then read the
 * immutable bundle it points at. Local monitoring data lives at a fixed
 * `local/` path, on its own monthly cadence — NOT behind the manifest.
 *
 * `VITE_DATA_STORE_URL` is required. If it is unset/empty every request fails
 * loudly with a `DataStoreError` — there is no same-origin fallback (removed in
 * GLO-185, along with the repo copies under `public/data/`). A missing or wrong
 * store URL therefore surfaces immediately rather than silently serving stale
 * data.
 */
import type { Manifest } from './manifest.types';

/** How long to wait on a store request before aborting (cross-origin, can stall). */
const STORE_TIMEOUT_MS = 30000;

/** Thrown when a store request cannot be resolved (unreachable / malformed / timed out). */
export class DataStoreError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'DataStoreError';
  }
}

/** Read lazily (not a module-level const) so tests can `vi.stubEnv`. */
function storeUrl(): string | undefined {
  const value = import.meta.env.VITE_DATA_STORE_URL as string | undefined;
  const trimmed = value?.trim();
  return trimmed ? trimmed.replace(/\/+$/, '') : undefined;
}

/**
 * `fetch` with an abort timeout, translating network/timeout failures into a
 * `DataStoreError`. Same shape as the API client's timeout handling
 * (`src/api/client.ts`); cross-origin store requests can otherwise hang forever.
 */
async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), STORE_TIMEOUT_MS);
  try {
    return await fetch(url, { signal: controller.signal });
  } catch (cause) {
    if (cause instanceof Error && cause.name === 'AbortError') {
      throw new DataStoreError(
        `Data store request to ${url} timed out after ${STORE_TIMEOUT_MS}ms`,
        { cause },
      );
    }
    throw new DataStoreError(`Could not reach the data store at ${url}`, {
      cause,
    });
  } finally {
    clearTimeout(timer);
  }
}

let manifestPromise: Promise<Manifest> | null = null;

function isValidManifest(value: unknown): value is Manifest {
  const m = value as Partial<Manifest> | null;
  return (
    typeof m === 'object' &&
    m !== null &&
    typeof m.path === 'string' &&
    m.path.length > 0 &&
    typeof m.dataset_version === 'string' &&
    m.dataset_version.length > 0
  );
}

async function fetchManifest(base: string): Promise<Manifest> {
  const url = `${base}/manifest.json`;
  const response = await fetchWithTimeout(url);

  if (!response.ok) {
    throw new DataStoreError(
      `Data store manifest request failed: ${response.status} ${response.statusText}`.trim(),
    );
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch (cause) {
    throw new DataStoreError(
      `Data store manifest at ${url} was not valid JSON`,
      { cause },
    );
  }

  if (!isValidManifest(parsed)) {
    throw new DataStoreError(
      `Data store manifest at ${url} is missing a valid "path"/"dataset_version"`,
    );
  }
  return parsed;
}

/**
 * Resolve the store manifest, fetching it at most once. On failure the cached
 * promise is cleared so a later retry re-fetches rather than replaying the
 * rejection. Only valid in store mode.
 */
function resolveManifest(): Promise<Manifest> {
  const base = storeUrl();
  if (!base) {
    return Promise.reject(
      new DataStoreError('VITE_DATA_STORE_URL is not configured'),
    );
  }
  if (!manifestPromise) {
    manifestPromise = fetchManifest(base).catch((error) => {
      manifestPromise = null;
      throw error;
    });
  }
  return manifestPromise;
}

/** Clear the cached manifest promise so the next resolve re-fetches (retry). */
function resetManifest(): void {
  manifestPromise = null;
}

/** Absolute base URL of the active bundle, e.g. `${store}/datasets/2026.09.0/`. */
async function bundleBase(): Promise<string> {
  const base = storeUrl() as string; // resolveManifest already guards for undefined
  const manifest = await resolveManifest();
  const path = manifest.path.replace(/^\/+/, '');
  const normalized = path.endsWith('/') ? path : `${path}/`;
  return `${base}/${normalized}`;
}

/** URL for a versioned bundle asset (e.g. `grid-items.csv`). */
async function assetUrl(filename: string): Promise<string> {
  return `${await bundleBase()}${filename}`;
}

/**
 * URL for a file in the context bundle (e.g. `model/profiles.csv`), at the
 * manifest's `context_path` from the store root. Throws a `DataStoreError` if
 * the manifest has no `context_path` (legacy datasets).
 */
async function contextUrl(filename: string): Promise<string> {
  const base = storeUrl() as string; // resolveManifest already guards for undefined
  const manifest = await resolveManifest();
  if (!manifest.context_path) {
    throw new DataStoreError(
      `Data store manifest has no "context_path"; cannot load ${filename}`,
    );
  }
  const path = manifest.context_path.replace(/^\/+/, '');
  const normalized = path.endsWith('/') ? path : `${path}/`;
  return `${base}/${normalized}${filename}`;
}

/**
 * URL for a local-data asset at the fixed `local/` path (e.g.
 * `local-sites.csv`). Not behind the manifest — local data has its own cadence.
 * Throws if the store URL is unset (no fallback).
 */
function localUrl(filename: string): string {
  const base = storeUrl();
  if (!base) {
    throw new DataStoreError('VITE_DATA_STORE_URL is not configured');
  }
  return `${base}/local/${filename}`;
}

/** Fetch a versioned bundle asset (resolves the manifest first) with a timeout. */
async function fetchAsset(filename: string): Promise<Response> {
  return fetchWithTimeout(await assetUrl(filename));
}

/** Fetch a context bundle file (resolves the manifest first) with a timeout. */
async function fetchContext(filename: string): Promise<Response> {
  return fetchWithTimeout(await contextUrl(filename));
}

/** Fetch a local-data asset from the fixed `local/` path with a timeout. */
async function fetchLocal(filename: string): Promise<Response> {
  return fetchWithTimeout(localUrl(filename));
}

export const datasetClient = {
  resolveManifest,
  resetManifest,
  bundleBase,
  assetUrl,
  contextUrl,
  localUrl,
  fetchAsset,
  fetchContext,
  fetchLocal,
};
