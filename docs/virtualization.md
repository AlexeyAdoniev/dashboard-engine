# Row virtualization

Virtualization is opt-in on the composed `Dashboard.Table`. It uses TanStack Virtual with the full final TanStack Table v9 row model, including filtering, in server order. Without the prop (or with `false`), every matching row renders exactly as before. The automatic layout remains nonvirtual; compose a Root to opt in.

```tsx
<Dashboard.Root dataSource={source} dashboardId="inventory">
  <Dashboard.Toolbar />
  <Dashboard.Table virtualization={{ heightPx: 480, estimateRowHeightPx: 56, overscan: 5 }}>
    <Dashboard.Footer />
  </Dashboard.Table>
</Dashboard.Root>
```

`virtualization={true}` uses those same defaults. `heightPx` is a positive bounded scroll viewport height; `estimateRowHeightPx` is a positive initial estimate, not a fixed row height. Mounted rows are measured with ResizeObserver, including custom renderer content. `overscan` is a nonnegative number of extra rows on either side. Use finite numeric values.

The scroll area is keyboard-focusable and named from the dashboard title or ID. The table keeps native `table`, `thead`, `tbody`, `tr`, and `td` markup. Spacer rows are hidden from accessibility APIs. The header and optional footer stay in the same table and scroll normally; neither is sticky. Only rows near the viewport are mounted, so browser find, printing, and assistive technology cannot inspect all offscreen rows at once. Disable virtualization when a fully mounted accessible document or print view is required. Native table auto-layout is retained, so column widths may change as different content scrolls into view; consumer CSS can provide fixed widths if needed.

## Slots

Header, Body, Row, Cell, and renderer overrides still work. Custom Cell slots must return a `td`; custom Row slots must return a `tr`. Row wrappers that delegate to `Dashboard.Table.Row` should forward **all** received props, including optional `virtualIndex` and `measureElement`. A fully custom Row must apply `data-index={virtualIndex}` and `ref={measureElement}` to its `tr`, as well as the usual stable row ID/selection behavior. Without measurement, estimated row heights can produce inaccurate scrolling.

The Body slot receives only the mounted slice, plus an optional `virtualization` layout object. Forward all Body props to `Dashboard.Table.Body` to retain spacers and measurement. A fully custom Body must render that layout's top/bottom spacers and pass `startIndex + index` and `measureElement` to each Row. Omitting this geometry is not supported. Nonvirtual Body props are unchanged.

## State and data

Virtual items are keyed by the table's stable row IDs, never by viewport position. Scroll updates mount the corresponding rows. A changed final row model (filter changes, refreshed snapshots, creates, or deletes) resets the viewport to the top; clearing a filter restores the full server ordering. Row selection continues to belong to Root even when a selected row scrolls out of view. Local component state in unmounted custom rows/cells is not retained.

Virtualization reduces DOM work, not data fetching or model processing. It does not paginate, request cells, load more rows, or calculate aggregates. The consumer still supplies a complete bounded snapshot and server-provided totals; the optional footer displays those totals unchanged, including while filtering.

The [demo](../examples/demo.tsx) starts with exactly 100 rows and enables virtualization in a 480px viewport.
