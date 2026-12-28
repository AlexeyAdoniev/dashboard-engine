# Dashboard Engine (beta)

Dashboard Engine renders React tables from a schema and rows supplied by your application. Use the default layout or compose a custom dashboard with filter, multi-row selection, and precomputed totals.

Built on TanStack Table v9 and TanStack Query. No backend or transport is included.

## Run the demo

Use a [supported Node.js version](package.json) (22.13+ on Node 22, Node 24, or Node 26+).

```sh
npm install
npm run dev
```

The [inventory demo](examples/demo.tsx) runs entirely in memory.

## Documentation

- [Getting started: data source, automatic rendering, and styling](docs/getting-started.md)
- [Schema, formatting, and limitations](docs/schema.md)
- [Composition, reload, filter, and overrides](docs/composition.md)
- [Rendering error boundary and recovery limits](docs/error-boundary.md)
- [Create button and accent color](docs/create-button.md)
- [Entity form drawer and default inputs](docs/entity-form.md)
- [Confirm modal](docs/confirm-modal.md)
- [Aggregate footer](docs/aggregate-footer.md)
- [Column sorting: local display order](docs/sorting.md)
- [Server pagination: requests, navigation, and limitations](docs/pagination.md)
- [Table scrolling, sticky sections, and row virtualization](docs/virtualization.md)
- [Row actions: multi-row selection](docs/row-actions.md)
- [State ownership](docs/state.md)

## Source structure

- [`src/index.ts`](src/index.ts): public API and named exports.
- [`src/features/`](src/features/): dashboard composition and feature-owned UI, hooks, and helpers.
- [`src/components/`](src/components/): shared UI primitives.

See [source organization and boundaries](docs/composition.md#source-layout) for the feature layout.

## Development

```sh
npm run build     # typecheck + production demo build
npm run lint
npx playwright install chromium
npm test          # unit + browser tests
```

Enable the pre-push hook once per clone:

```sh
git config core.hooksPath .githooks
```

The hook runs build, lint, and all tests in order, blocking the push if any check fails. Browser tests require Chromium (`npx playwright install chromium`).
