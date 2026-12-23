<!-- intent-skills:start -->
## Skill Loading

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.
Before editing files for a substantial task:
- Run `yarn --silent exec -- intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `yarn --silent exec -- intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.
<!-- intent-skills:end -->
# Dashboard Engine

Read-only, schema-driven React tables. Start with the [demo](examples/demo.tsx) and [public exports](src/index.ts). Read the relevant [feature guide](README.md#documentation) before changing behavior.

## Architecture and boundaries

- [Contracts](src/features/contracts.ts) and [schema rules](docs/schema.md): assume valid, bounded snapshots. Fields are literal flat keys. Preserve stable row IDs, server row order and schema column order. Column IDs are not field names.
- [Data source](docs/getting-started.md): the consumer owns transport, the data source and `QueryClientProvider`. Honor cancellation and normalize failures to `Error`. Scope `cacheIdentity` by tenant and authorization, never credentials. Fetch schema, rows and [aggregates](docs/aggregate-footer.md) together. No cell requests or client-side aggregate calculations.
- [Dashboard](src/features/dashboard.tsx) assembles the public namespace; [automatic](src/features/automatic.tsx) and [composed layouts](docs/composition.md) share one [Root](src/features/root.tsx). [Query](src/features/use-dashboard-query.ts) owns snapshots and requests; [shared context](src/features/context.ts) provides dependencies. Keep public exports in [src/index.ts](src/index.ts) stable.
- [Table](src/features/table/) owns its context, model, columns, slots, presentation, cell renderers, footer, and virtualization. Use TanStack Table v9 (`useTable`, explicit `tableFeatures`, scoped column metadata, `FlexRender`), not legacy adapters. Keep Header/Body/Row/Cell and cell renderers query-independent; preserve native table semantics and accessible controls.
- Co-locate UI, hooks, and helpers with their feature: [tools/filter](src/features/tools/), [actions](src/features/actions/) (including create and row actions), and [form](src/features/form/). [Row selection](docs/row-actions.md) is opt-in and local to each Root; its hooks live with row actions. [Shared UI](src/components/) contains the confirm modal, spinner, and table primitives. See [source organization](docs/composition.md#source-layout), [create button and theming](docs/create-button.md), and [demo styles](examples/styles.css).


## Adding or changing a feature

1. Check existing contracts, examples and tests. Decide who owns the state and how the feature behaves in automatic and composed layouts. Preserve existing defaults for optional features.
2. Update public types and exports as needed. Demonstrate user-facing changes in the demo and cover the default and enabled behavior with tests co-located beside the code they exercise (for example, `src/features/table/foo.test.tsx` beside the table feature). Do not create a separate top-level test directory for feature tests; shared test utilities may live under `src/test-utils/`.
3. Update the relevant guide in `docs/` in the same change. For a distinct feature, create `docs/<feature-name>.md` and link it from the [README documentation list](README.md#documentation). Include activation, defaults, a usage example, limitations and relevant state or lifecycle behavior.
4. Keep feature details out of README and AGENTS. Update this file only when session-wide guidance, architecture, workflows or key entry points change. Verify relative links and examples against the public API.

## Verification

- Run `npm run lint`, `npm run build` (typecheck + demo build) and `npm test` for code changes. Use `npm run test:unit` or `npm run test:browser` for focused checks.
- Use vitest-browser-react for tests with render and vitest for units
- During adding or changing a feature, try to run only tests relevant to the changed code and affected behavior. . Run the broader test suite before declaring completion when practical.
- Use in-memory data sources or MSW, never a real API. The generated `public/mockServiceWorker.js` is for tests only.