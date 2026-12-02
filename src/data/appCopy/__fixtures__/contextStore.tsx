/**
 * Test helpers for components that read copy from the context bundle: a
 * stubbed data store (`fetch` routed by URL) and a render wrapper with a fresh
 * React Query client.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { expect, vi } from 'vitest';
import { resetContextTokens } from '@/data/loaders/loadContextCopy';
import { datasetClient } from '@/data/store/datasetClient';
import type { Manifest } from '@/data/store/manifest.types';

export const STORE = 'https://store.test';

/** A legacy dataset: no `context_path`, so no context files are read. */
export const LEGACY_MANIFEST: Manifest = {
  dataset_version: '2026.09.0',
  path: 'datasets/2026.09.0/',
};

/** A dataset with a context bundle. */
export const BUNDLE_MANIFEST: Manifest = {
  dataset_version: '2026.12.0',
  path: 'datasets/2026.12.0/',
  context_path: 'datasets/2026.12.0/ai-context/',
};

export const CONTEXT_BASE = `${STORE}/${BUNDLE_MANIFEST.context_path}`;

interface StubStoreOptions {
  manifest: Manifest;
  /** Context files by path relative to `context_path`, e.g. `app/faq.md`. */
  contextFiles?: Record<string, string>;
  /** Make every context request fail as a network error. */
  failContext?: boolean;
  /** Fail this many store-manifest requests before serving it. */
  manifestFailures?: number;
  /** Never answer the store-manifest request (the dataset kind stays unknown). */
  holdManifest?: boolean;
}

function textResponse(body: string, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Not Found',
    text: () => Promise.resolve(body),
    json: () => Promise.resolve(JSON.parse(body) as unknown),
  } as Response;
}

/**
 * Points `VITE_DATA_STORE_URL` at a fake store and stubs `fetch` to serve its
 * manifest and context files. Returns the `fetch` mock. Pair with
 * `resetContextStore()` in `afterEach`.
 */
export function stubContextStore({
  manifest,
  contextFiles = {},
  failContext = false,
  manifestFailures = 0,
  holdManifest = false,
}: StubStoreOptions) {
  vi.stubEnv('VITE_DATA_STORE_URL', STORE);
  let failuresLeft = manifestFailures;
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    if (url === `${STORE}/manifest.json`) {
      if (holdManifest) return new Promise<Response>(() => {});
      if (failuresLeft > 0) {
        failuresLeft -= 1;
        return Promise.reject(new TypeError('Failed to fetch'));
      }
      return Promise.resolve(textResponse(JSON.stringify(manifest)));
    }
    if (url.startsWith(CONTEXT_BASE)) {
      if (failContext) {
        return Promise.reject(new TypeError('Failed to fetch'));
      }
      const file = contextFiles[url.slice(CONTEXT_BASE.length)];
      return Promise.resolve(
        file === undefined ? textResponse('', 404) : textResponse(file),
      );
    }
    return Promise.resolve(textResponse('', 404));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** Undoes `stubContextStore` and clears the cached manifest and tokens. */
export function resetContextStore() {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  datasetClient.resetManifest();
  resetContextTokens();
}

/** Store-manifest requests the stubbed `fetch` received. */
export function manifestRequests(
  fetchMock: ReturnType<typeof stubContextStore>,
) {
  return fetchMock.mock.calls.filter(
    ([input]) => String(input) === `${STORE}/manifest.json`,
  ).length;
}

/**
 * Asserts that none of `repoTexts` (the repo copy's questions, answers,
 * definitions, ...) appears in `container`: old and new copy never mix.
 */
export function expectNoRepoCopy(
  container: HTMLElement,
  repoTexts: readonly string[],
) {
  const text = container.textContent ?? '';
  const found = repoTexts.filter((repoText) => text.includes(repoText));
  expect(found).toEqual([]);
}

/** True if any stubbed `fetch` call went to the context bundle. */
export function requestedContext(
  fetchMock: ReturnType<typeof stubContextStore>,
) {
  return fetchMock.mock.calls.some(([input]) =>
    String(input).startsWith(CONTEXT_BASE),
  );
}

/**
 * A React Query client for tests: no retries unless a query asks for them
 * (the dataset-kind query does), and no delay between retries.
 */
export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0 } },
  });
}

/** Renders `ui` inside a React Query client, fresh unless one is passed. */
export function renderWithQueryClient(
  ui: ReactElement,
  client = createTestQueryClient(),
) {
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

/**
 * Waits until the stubbed store has served `file` from the context bundle,
 * then lets React Query and React finish rendering the result.
 */
export async function settleContext(
  fetchMock: ReturnType<typeof stubContextStore>,
  file: string,
) {
  await waitFor(() =>
    expect(fetchMock).toHaveBeenCalledWith(
      `${CONTEXT_BASE}${file}`,
      expect.anything(),
    ),
  );
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
}
