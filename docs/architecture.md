# glowdex — Architecture

Deep-dive companion to [`CLAUDE.md`](../CLAUDE.md). Start there for the fast orientation;
come here for how data flows, how the map renders, and how the app is wired.

---

## 1. The big picture

`glowdex` is a React 19 + Vite single-page app served from GitHub Pages. It renders an
interactive Mapbox map of mangrove **grid cells** colored by ecological **typology**, and lets
the user select a cell to see statistics, species, partners, and an AI-generated insight.

```
Canonical data store (CSV/GeoJSON) ─┐
                                    ├─▶ React state (selected cell, scale, filters)
Backend API (glowdex-api) ──────────┘        │
                                             ▼
        Map (react-map-gl layers)  +  Widgets (panels, charts, chat)
```

Two data sources feed the UI:

- **Static dataset** — grid geometry, typology clusters, and per-cell attributes fetched from
  the **canonical data store** (a plain HTTP file store) at `VITE_DATA_STORE_URL`, then
  transformed under `src/data/` (loaders → transforms → typed `RichGridCell` / `GridGeoJSON`).
  The store holds the CSV/GeoJSON files; the repo ships **no** dataset copies. See
  [The canonical data store](#6-the-canonical-data-store) below.
- **Backend API** — statistics, species, partners, and AI insight fetched from `glowdex-api`
  through `src/api/`.

## Routing

`src/main.tsx` mounts a `BrowserRouter` with two routes: `/` renders the public
`LandingPage` (`Hero`, `FactSheet`, See it in action; `src/features/landing/`) and `/map` renders the map app (`App.tsx`); anything else
redirects to `/`. The map's TopBar menu has a **Home** item that navigates back to `/`. `basename` is `import.meta.env.BASE_URL`, so the same routes work at `/`
in dev and under the Pages base path (`PAGES_BASE_PATH`, default `/glowdex/`) on GitHub Pages.

The map app is **lazy-loaded** (`React.lazy` + `Suspense` with `LoadingState`), so `/` doesn't
download mapbox-gl, plotly, etc. Once the Hero has painted and the browser is idle (skipped on
Data Saver / slow connections), and on hover/focus/touch of any `/map` link, `preloadMapApp()`
(`src/features/landing/preloadMapApp.ts`) fetches that chunk and starts the dataset loads.
The data hooks read through shared caches in `src/data/preload.ts` (`createCachedLoader`), so
`/map` picks up the preloaded data and skips `LoadingState`, and remounts (Home → map) reuse
it. Each hook's `reload()` clears its cache entry, so the retry flow still refetches.

**Charts load on demand.** Plotly is not in the map app's or the carousel's up-front code. Every
chart renders through `Plot` (`src/components/charts/Plot.tsx`), which lazy-loads
`PlotlyChart.tsx`, a partial Plotly bundle (core + violin + bar only), and shows a placeholder
of the chart's height meanwhile. The map fetches that chunk once it is interactive (`onLoad` →
`preloadChartsWhenIdle`); the carousel fetches it once it scrolls into view. To add a chart type,
register its trace module in `PlotlyChart.tsx`; never import `react-plotly.js` directly, which
pulls in the full Plotly bundle.

Below the hero, the lazily loaded **"See it in action"** carousel
(`src/features/landing/components/SeeItInAction/`) renders the app's **real** widgets
(`LocalSiteTooltip`, `LocalWetlandsAnalysisWidget`, `MapTooltip`, `SelectionPanel`,
`GroupedViolinPlot`, `AnalysisAssistantWidget`) for one worked example: tile 21812, Bayhead,
South Africa. Their data is `src/features/landing/fixtures/workedExample.json`, a raw
data-store snapshot made by `node scripts/snapshot-landing-example.mjs` and run through the
app's own transforms. A dedicated pre-seeded `QueryClient` means the showcase makes no API
calls, and the assistant runs in its `staticInsight` + `readOnly` mode.

GitHub Pages has no rewrite rules, so a direct visit to `<base>/map` would 404. The deploy
workflow (`deploy-pages.yml`) copies `dist/index.html` to `dist/404.html`: Pages serves that for any unknown
path, the SPA boots, and the router renders the matching route. (Deep links therefore return
HTTP 404 with the correct page, which browsers ignore; a crawler would see the status.)

The hero media (mangrove video vs static photo) is selected by `resolveHeroMediaVariant`
(`src/features/landing/config/heroMedia.ts`): the `?hero=photo|video` query param wins, then
`VITE_PUBLIC_HERO_MEDIA`, then `video`. The video falls back to its poster for
`prefers-reduced-motion`, Data Saver / slow connections, and playback errors. Viewports
below 768px get a lighter mobile video, chosen once with `matchMedia` in `HeroMedia.tsx`, and
the video has a keyboard-operable pause button. File sizes and encode commands are in
`src/assets/hero/CREDITS.md`.

## Layout & composition

`src/app/` is the composition root. `AppProviders.tsx` wraps the tree (React Query client,
PostHog, context). `App.tsx` + `AppLayout.tsx` lay out the map alongside the side/mobile
panels. App-level hooks (`useSelectedCell`, `useActiveScale`, `useMobilePanel`, …) hold the
top-level interaction state and pass it down to the map and widgets as props.

---

## 2. The map

The map is built declaratively with **react-map-gl** (Mapbox GL under the hood):

- **`features/map/components/Map.tsx`** — the map shell (viewport, base style, sources).
- **`features/map/components/GridLayer.tsx`** — the grid cells as a `<Source>` + fill/line
  `<Layer>`. Coloring and highlighting are **Mapbox expressions** computed in `useMemo`:
  - a `['match', ['get', 'cluster'], …]` expression maps each typology cluster ID to its fill color;
  - an `['in', 'ID', …]` / `['==', 'ID', -1]` filter drives hover + selection highlighting.
- **`features/map/hooks/`** — `useMapInteraction` (hover/click → selected cell) and
  `useMapViewState` (pan/zoom state).

Because layers are React components driven by props, there's no imperative map mutation — to
change what's drawn, change the data/props feeding the expressions. Adding a new layer means
adding another `<Source>`/`<Layer>` pair, not touching a central map-setup function.

### Profile scheme

Profile names, colours and descriptions come from the dataset, as a `ProfileScheme` keyed by
the manifest's `scales[]` (`src/data/scheme/`). `resolveProfileScheme` builds it once at load:

- **Bundle** (the manifest has a `context_path`): profiles come from
  `<context_path>model/profiles.csv`, with colours used as given. A 7-profile dataset lists
  `scales: [7]` and reads `cluster_7` from `all-clusters.csv`.
- **Legacy** (no `context_path`): `legacyScheme.ts`, the only module that knows the Sievers
  et al. (2021) 5- and 18-typology definitions, builds profiles from the `cluster_<N>`/`hex_<N>`
  columns.

A cell's profile at a scale is `cell.clusters[scale]`. `filterState.typologyScale` is the
user's pick, or `null` for the default (`scales[0]`); `useActiveScale` resolves it, and the
active scale flows from app state into the colour expression. The scale toggle renders only
when the dataset lists more than one scale.

---

## 3. Widgets

Widgets are the analysis surfaces shown for the selected cell. Each is a self-contained
feature component that receives data via props and owns its own hooks:

| Widget                         | Location                                                               | Purpose                                           |
| ------------------------------ | ---------------------------------------------------------------------- | ------------------------------------------------- |
| Selection panel                | `features/widgets/components/SelectionPanel.tsx`                       | Cell identity, typology, coordinates              |
| Filter controls                | `features/widgets/components/FilterControls.tsx`                       | Filter grid cells by indicator                    |
| Violin plot                    | `features/widgets/components/ViolinPlot.tsx`                           | Plotly distribution of an indicator               |
| Chat / AI insights             | `features/widgets/components/ChatInterface.tsx`, `ChartAIInsights.tsx` | AI assistant conversation                         |
| Species / Partner / Local data | `components/widgets/*`                                                 | Species spotlight, partner links, local site data |

Supporting hooks live in `features/widgets/hooks/` (`useAskMutation`, `useChatMessages`,
`useFilteredGridCells`, `useIndicatorDistributions`, …). Widgets are assembled into the
side/mobile panels in `src/app/components/` (`SidePanel`, `BiodiversityPanel`,
`AnalysisAssistantWidget`, etc.).

---

## 4. Server state & the API layer

All server communication goes through `src/api/`, and all server state is managed by
**TanStack Query** — components never call `fetch` or `apiClient` directly.

```
component ──▶ useQuery/useMutation hook ──▶ fetchX() in src/api/*.ts ──▶ apiClient<T>() ──▶ backend
             (src/api/hooks, features/*/hooks)                          (src/api/client.ts)
```

- **`apiClient<T>(endpoint, options)`** (`src/api/client.ts`) — thin `fetch` wrapper: prefixes
  `API_BASE_URL`, injects the `x-api-key` header, adds a JSON content-type on bodies, enforces
  a timeout via `AbortController`, and throws a typed `ApiError` on failure.
- **Per-resource modules** — `insight.ts`, `statistics.ts`, `species.ts`, `partners.ts` expose
  typed `fetchX` functions. `insight.ts` also forwards the PostHog `distinctId`/`sessionId` so
  the backend's `$ai_generation` events attribute to the same person/session.
- **Query hooks** — `src/api/hooks/` and feature `hooks/` wrap the fetchers with `useQuery`
  (reads, with sensible `staleTime`) or `useMutation` (the AI ask flow), giving components
  loading/error/data state for free.
- **Config** — `src/api/config.ts` reads `VITE_API_BASE_URL` (default `/api`, proxied to
  `localhost:8080` in dev), `VITE_API_TIMEOUT_MS`, and `VITE_API_KEY`.

---

## 5. Configuration & deployment

- **Build/deploy:** `npm run build` (`tsc -b && vite build`) → `dist/`, published to GitHub
  Pages by `.github/workflows/deploy-pages.yml` on push to `main` (the live site). The test site
  is built from `develop` by the separate `globalwetlands-network/mbcam-test` repo; see
  CLAUDE.md → _Environments_. The Vite `base` is
  the Pages base path from the `PAGES_BASE_PATH` repo variable (unset/empty → `/glowdex/`; `/`
  for the root of a custom domain), read by `vite.config.ts` at build time.
- **Env vars are build-time only.** All `VITE_` vars are read at build and baked into the
  bundle; there is no runtime config. GitHub Actions injects them from repo **Secrets**
  (sensitive — Mapbox/API/PostHog keys) and **Variables** (config — hosts, feature flags) in the
  `env:` blocks of both `deploy-pages.yml` and `ci.yml`. See CLAUDE.md → _Adding a new
  environment variable_ for the full checklist.
- **Feature flags:** `VITE_PUBLIC_CONFERENCE_MODE`, `VITE_PUBLIC_FEATURE_AI_SUGGESTIONS`, and
  `VITE_GMW_LAYER_ENABLED` gate optional UI/behavior.
- **Analytics:** PostHog (`posthog-js`) initialised in `src/main.tsx` with options from
  `src/features/analytics/posthogOptions.ts`; disabled unless `VITE_PUBLIC_POSTHOG_ENABLED=true`.
  A test build (`VITE_PUBLIC_ENVIRONMENT=test`) tags every event with `environment: test` via
  PostHog's `before_send` hook.

`.env.example` is the authoritative list of every variable.

---

## 6. The canonical data store

The dataset files live in **one canonical HTTP file store** shared by the frontend and
`glowdex-api` — the repo ships no copies of them. The frontend reads the store through
`datasetClient` (`src/data/store/datasetClient.ts`); the loaders under `src/data/loaders/`
call it and never `fetch` a dataset path directly.

```
loader ──▶ datasetClient.fetchAsset('grid-items.csv') ──▶ VITE_DATA_STORE_URL/<manifest.path>/grid-items.csv
       └─▶ datasetClient.fetchLocal('local-sites.csv') ──▶ VITE_DATA_STORE_URL/local/local-sites.csv
```

- **`VITE_DATA_STORE_URL`** is the store's base URL and is **required**. There is no
  same-origin fallback: if the var is unset/empty or wrong, `datasetClient` throws a
  `DataStoreError` and the app surfaces a load error rather than silently serving stale data.
- **Versioned bundle (behind the manifest).** `datasetClient` resolves `manifest.json` once
  (cached for the session), reads its `path` + `dataset_version`, and loads the immutable
  bundle assets — `grid-items.csv`, `grid-items-residuals.csv`, `all-clusters.csv`,
  `grid.geojson`, and (legacy only) `indicator-labels.json` — from `${store}/${manifest.path}/`.
  The resolved `dataset_version` drives the landing page footer's version line and the
  backend-skew check.
- **Context bundle (when the manifest has `context_path`).** `datasetClient.fetchContext`
  reads `model/profiles.csv` (the profile scheme) and `model/indicators.csv` (indicator
  definitions, in place of `indicator-labels.json`) from `${store}/${manifest.context_path}`,
  which is relative to the store root. A `habitat_scope: mangrove` dataset has no presence
  columns in `all-clusters.csv`; its cells count as mangrove.
- **App copy from the context bundle.** The landing FAQ (`app/faq.md`), the menu drawer's
  Terminology (`app/glossary.md`) and its How to Use panel (`app/how-it-works.md`) are the
  same files the assistant reads. Old and new copy never mix (`useContextCopy`):
  - Until the store manifest resolves (retried 3 times), neither copy renders.
  - No `context_path`: the repo copy (`features/landing/config/faqs.ts`,
    `app/content/menuContent.ts`) renders exactly as before.
  - With a `context_path`: only the file's written `## ` sections render, split as the backend
    does, with `{profile_term}` filled from the bundle's own `manifest.json`. A
    `Placeholder: not yet written.` section is left out. A section with an unknown `{token}` is
    left out with a console warning.
  - All placeholders: "This content has not been published for this dataset yet." A failed
    load (file, context manifest, or the store manifest after its retries): "This content
    could not be loaded." Never the repo copy.
  - To hide a question, leave it out of `faq.md`. Bodies render as plain-text paragraphs.
- **Local monitoring data (fixed path).** `local-sites.csv`, `local-observations.csv`, and
  `local-meta.json` are served from a fixed `${store}/local/` path on their own monthly
  cadence — **not** behind the manifest.
- **Bundled app assets stay in the repo.** Static assets such as the logo and species images
  live under `src/assets/` and are imported directly (`import logo from '@/assets/…'`, so Vite
  fingerprints and bundles them at build). Those are app assets, not dataset files, and never
  touch the store.
