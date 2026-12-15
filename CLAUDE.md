# CLAUDE.md — glowdex

Frontend for **GLOWdex / MBCAM** (Mangrove Biodiversity & Condition Action Map): an
interactive Mapbox map of mangrove grid cells with typology coloring, statistical analysis
widgets, and an AI insight assistant. Talks to the `glowdex-api` backend.

For deeper internals (data flow, map rendering, state), see
[`docs/architecture.md`](docs/architecture.md). Read this file first; reach for the
architecture doc when you need detail.

## Stack

- **React 19** + **TypeScript** (strict), built with **Vite**. Deployed to **GitHub Pages**.
- **Tailwind CSS v4** (via `@tailwindcss/postcss`) — utility-first, this is the ONLY styling mechanism.
- **Mapbox GL** via **react-map-gl v7** for the map; **@turf/\*** for geo math.
- **@tanstack/react-query** for all server state; **plotly.js** for charts, always through the
  lazy `Plot` wrapper in `@/components/charts/Plot` (a partial bundle; never import `react-plotly.js` directly).
- **papaparse** for CSV data, **react-markdown** for AI responses, **posthog-js** for analytics.
- **Vitest** + **Testing Library** for tests; **ESLint + Prettier + Husky**.

## Path alias

`@` → `src/` (configured in `vite.config.ts` and `tsconfig.app.json`). Always import as
`@/features/...`, `@/api/...`, `@/data/...` — never long relative `../../..` chains.

## Project structure

| Path                                                                                      | Responsibility                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/app/`                                                                                | Composition root: `App.tsx`, `AppProviders.tsx`, top-level layout, panels, and app-level hooks                                                                                                                                                                                                                                                         |
| `src/features/landing/`                                                                   | Public landing page at `/` (`LandingPage`): shared `SiteHeader` (transparent over the hero, solid below), `Hero`, `FactSheet`, the "See it in action" carousel of real app widgets (fixture: `fixtures/workedExample`), then Who it's for, How it works, Why it matters, Partners, FAQs, Closing CTA and `SiteFooter`. Section copy lives in `config/` |
| `src/features/map/`                                                                       | Map shell (`Map.tsx`), layers (`GridLayer.tsx`), map hooks (interaction, view state)                                                                                                                                                                                                                                                                   |
| `src/features/widgets/`                                                                   | Analysis widgets (selection panel, filters, violin plot, chat/AI insights) + their hooks/types/config                                                                                                                                                                                                                                                  |
| `src/features/analytics/`                                                                 | PostHog wiring                                                                                                                                                                                                                                                                                                                                         |
| `src/api/`                                                                                | Backend access: `client.ts` (fetch wrapper), per-resource modules, `hooks/` (React Query), `config.ts`, `types.ts`                                                                                                                                                                                                                                     |
| `src/data/`                                                                               | Dataset loading, transforms, and types (grid cells, typologies, GeoJSON)                                                                                                                                                                                                                                                                               |
| `src/components/`                                                                         | Shared / legacy UI: `widgets/` (SpeciesSpotlight, Partner, LocalData), `icons/`, `map/markers`, `shared/`, `TypologyLegend/`                                                                                                                                                                                                                           |
| `src/context/`, `src/hooks/`, `src/utils/`, `src/constants/`, `src/types/`, `src/styles/` | Cross-cutting helpers                                                                                                                                                                                                                                                                                                                                  |

Newer code lives under `src/features/` and `src/app/`; `src/components/` holds shared and
some legacy widgets still in use. Prefer `features/` for new feature work.

**Routing:** `react-router-dom` in `src/main.tsx` — `/` → `LandingPage` (hero, fact sheet, See it in action), `/map` → the map
app (`App.tsx`). The router's `basename` is `import.meta.env.BASE_URL`, i.e. the Vite
`base`: the Pages base path from `PAGES_BASE_PATH` (default `/glowdex/`) in builds, `/` in dev.
The Pages deploy workflow copies `dist/index.html` to `dist/404.html` so deep links like
`<base>/map` work on GitHub Pages.

## Conventions & patterns

- **Styling — Tailwind only.** Style with Tailwind utility classes in `className`. No CSS
  modules, styled-components, or inline `style` objects — except for genuinely dynamic values
  that can't be expressed as utilities (e.g. a typology fill color computed at runtime).
  Global CSS lives in `src/styles/`. Brand colors are the custom tokens `glowdex-green`
  (`#0a5c47`) and `glowdex-teal` (`#1d9e75`), defined in the `@theme` block in
  `src/styles/globals.css` (Tailwind v4 CSS-first config; there is no `tailwind.config.js`).
  **Gotcha:** Tailwind only compiles class names it finds spelled out in full in source, so a
  class built dynamically (e.g. `` `bg-${color}` ``) is dropped at build. Prefer static,
  fully-spelled class names; if you truly can't, list them with `@source inline("…")` in
  `globals.css`.
- **API calls — never `fetch` directly.** Call `apiClient<T>(endpoint, options)` from
  `@/api/client` inside a per-resource function in `src/api/*.ts` (e.g. `fetchPartners`,
  `fetchInsight`). `apiClient` injects the `x-api-key` header and base URL, applies a timeout,
  and throws a typed `ApiError`. Then wrap that function in a **TanStack Query** hook
  (`useQuery`/`useMutation`) under `src/api/hooks/` or a feature `hooks/` folder. Components
  consume the hook, not `apiClient`. See `src/api/hooks/usePartners.ts`.
- **Map layers — declarative `<Source>` + `<Layer>`.** Add map layers as react-map-gl
  `<Source>`/`<Layer>` components (see `features/map/components/GridLayer.tsx`). Drive
  coloring/filtering with **Mapbox expressions** built in `useMemo` from data — e.g. a `match`
  expression mapping cluster IDs → fill colors, an `in`/`==` filter for hover/selection
  highlight. Don't imperatively mutate the map; keep layer state in React props.
- **Widgets — self-contained feature components.** A widget lives in
  `features/widgets/components/`, pairs with hooks in `features/widgets/hooks/` and types in
  `features/widgets/types/`, receives the selected cell / data via props, and renders analysis
  (Plotly charts, chat). Widgets are composed into panels in `src/app/components/`.
- **Components.** Function components with **named exports** (`export function Foo`), a
  `FooProps` interface declared above the component, `@/` imports, `lucide-react` for icons.
  Colocate tests as `*.spec.tsx` next to the component (Vitest + Testing Library).

## Key commands

```bash
npm run dev          # Vite dev server (proxies /api → http://localhost:8080)
npm run build        # tsc -b && vite build → dist/
npm run preview      # preview the production build
npm run lint         # eslint (npm run lint:fix to auto-fix)
npm run format       # prettier --write (format:check to verify)
npm run type-check   # tsc --noEmit
npm run test         # vitest run (test:watch, test:ui for interactive)
```

## Environment variables

All frontend vars are prefixed **`VITE_`** and defined in `.env.example` (the source of
truth). Copy it to `.env` for local dev. **⚠️ `VITE_` vars are bundled into client-side JS and
visible in the browser** — never put a real secret in one; `VITE_API_KEY` only deters casual
abuse. In dev, `VITE_API_BASE_URL=/api` is proxied to the backend by Vite.

The one non-`VITE_` build var is **`PAGES_BASE_PATH`** (repo Variable, in both workflows), read
by `vite.config.ts` from the shell environment, not `.env`. Unset/empty builds for `/glowdex/`;
set it to `/` to serve from the root of a custom domain.

### Adding a new environment variable (do all four, or prod breaks)

Env vars are injected at **build time** from GitHub Actions — they are NOT read at runtime.
When you add a `VITE_` var:

1. Add it to **`.env.example`** (documented default).
2. Read it via `import.meta.env.VITE_FOO` (centralize in `src/api/config.ts` or a constants file).
3. Add it to the **GitHub Actions** env blocks in **both** `.github/workflows/deploy-pages.yml`
   **and** `.github/workflows/ci.yml` — as `${{ secrets.VITE_FOO }}` for sensitive values or
   `${{ vars.VITE_FOO }}` for non-sensitive config.
4. Create the secret/variable in the repo: **Settings → Secrets and variables → Actions**
   (Secrets for tokens/keys, Variables for config like hosts and feature flags).

Miss step 3 or 4 and the build ships with the var empty/undefined. The test site builds in
a separate repo, so also add the var to `mbcam-test`'s `deploy.yml` and its Actions settings
(see _Environments_).

## Environments

|                 | Live                           | Test                                                                 |
| --------------- | ------------------------------ | -------------------------------------------------------------------- |
| Address         | [mbcam.org](https://mbcam.org) | https://globalwetlands-network.github.io/mbcam-test/                 |
| Frontend source | `main` of `glowdex`            | `develop` of `glowdex`, built by `globalwetlands-network/mbcam-test` |
| API             | `glowdex-api-prod`             | `glowdex-api-develop`                                                |
| Data bucket     | `mbcam-data-public`            | `mbcam-data-test`                                                    |

- **Live** deploys from `main` only: `deploy-pages.yml` triggers on `main`, and the
  `github-pages` environment only accepts `main`.
- **Test** is built by the separate `mbcam-test` repo (deploy keys are disabled in the
  organisation, so it builds itself). It rebuilds from `develop` every 15 minutes; to deploy
  now, run `gh workflow run deploy.yml -R globalwetlands-network/mbcam-test`. Its build vars
  (including `PAGES_BASE_PATH`, since it is served under `/mbcam-test/`) are set in
  `mbcam-test`'s own Actions settings and `deploy.yml`.
- **Analytics label:** a build with `VITE_PUBLIC_ENVIRONMENT=test` adds `environment: test`
  to every PostHog event (`src/features/analytics/posthogOptions.ts`). Live hard-codes it
  empty in `deploy-pages.yml`, so live events are unchanged. Turn PostHog on for the test site (`VITE_PUBLIC_POSTHOG_ENABLED` in
  `mbcam-test`) only once its build sets this label.

## Standing rules (7-profile model)

- **Old model and new model never mix** (decided 2 December 2026). A dataset with a context
  bundle uses bundle data and text only; a dataset without one uses the legacy code path only.
  No fallback from one to the other: a missing or placeholder bundle item is left out or
  reported as unavailable, never filled from legacy text.
- **The term is "tile"** in all new-model text: prompts, UI copy and docs. Code identifiers,
  API fields and file and column names (`cell_id`, `gridCellId`, `ai-context-cells.csv`) keep
  "cell". Legacy text is unchanged.
- **Machine-specific notes** (reference folders, the local model delivery, `.env` for
  worktrees, Google Cloud account, local publish commands) live in a CLAUDE.md in the parent
  folder, outside this repository. Never add personal machine paths here.

## Workflow

- One Linear issue, one worktree, one branch, one PR. Create it with `git worktree add --no-track -b feature/glo-<number>-<kebab-slug> ~/Code/mbcam/worktrees/web-glo-<number> origin/develop` (or `chore/<slug>`). Without `--no-track`, a push can land on `develop`.
- Start in plan mode. Build only after the plan is approved.
- When the work is done: run test, lint and type-check, and stop if anything fails. Then commit with a Conventional Commits message, e.g. `feat(ai): context bundle loader (GLO-233)`, and push with `git push -u origin HEAD`.
- Then run `/pr-review` against the Linear issue's Definition of Done, then `/ship-pr`.
- Sessions may commit and push their own feature branch. Never merge, never push to `develop` or `main`, never force-push. The maintainer merges.
- Set the Linear issue to **In Progress** when the session starts work on it and to **In Review** when the PR opens. Never set **Done**; the maintainer does.
- `/ship-pr` waits at most 10 minutes for Copilot's review (and stops at once on a quota error), then finishes without it. Later, the maintainer asks for `/copilot-comments`.
- PRs target `develop` (though `main` remains the default branch). Fill out `.github/pull_request_template.md`.
- **Release PRs (`develop` → `main`) must use "Create a merge commit", never squash.** A squash
  leaves `main` with a commit `develop` doesn't have, so the next release PR conflicts on every
  file touched since (this happened after #60). If it does happen, merge `main` back into
  `develop` with a real merge commit, resolving to `develop`'s side once you've confirmed `main`
  has no unique content.

## Claude Code skills

- Repo skills (`.claude/skills/`): `issue-spec` (draft a Linear issue), `pr-review` (check a diff against the issue's Definition of Done).
- Personal skills (`~/.claude/skills/`, available in every repo): `ship-pr` (self-review with `/code-review`, open the PR, request a Copilot review) and `copilot-comments` (check Copilot's comments, propose fixes and replies). `ship-pr` needs `/code-review` installed at user level.
