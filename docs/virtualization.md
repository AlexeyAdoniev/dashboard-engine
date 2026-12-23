# Table scrolling and row virtualization

## Scrolling and sticky sections

Every `Dashboard.Table`, including the automatic layout, uses a fixed-height, keyboard-focusable scroll region. The default height is **480px**, even when there are only a few rows. Scrolling does not require virtualization.

```tsx
<Dashboard.Root dataSource={source} dashboardId="inventory">
  <Dashboard.Table heightPx={360}>
    <Dashboard.Footer />
  </Dashboard.Table>
</Dashboard.Root>
```

`heightPx` is a positive finite number of pixels for the **whole viewport**, not the body alone. The header, optional footer, and any horizontal scrollbar occupy space inside that height; the remaining space shows body rows. Keep the height large enough to fit the header/footer and useful body content. The automatic layout uses the default; compose a Root and Table to configure it. Initial loading, error, and empty-snapshot slots replace the table and do not reserve this height.

The native `thead` sticks to the top and native `tfoot` sticks to the bottom while body rows scroll. `Dashboard.Footer` remains optional: include it as a Table child in composed layouts when server aggregates should be shown. No footer space is reserved when it is absent or there are no aggregates. Filtering to zero matches keeps the table and its footer. During refetching an existing snapshot, the table viewport retains its size and contents behind the reload overlay.

Horizontal and vertical overflow share one named region (`<dashboard title or ID> scroll area`). Header, body, and footer share native column layout and move horizontally together. There is no `display: block` body, detached header, or synchronized secondary table. Default header/footer backgrounds are opaque; customize them with `--dashboard-table-header-background` and `--dashboard-table-footer-background`. Custom Header slots should return a native `thead` with sticky positioning, top offset zero, an opaque background and suitable stacking order, or delegate to `Dashboard.Table.Header`.

## Opt-in row virtualization

Virtualization is opt-in on the composed `Dashboard.Table`. It uses TanStack Virtual with the full final TanStack Table v9 row model, including filtering, in server order. Without the prop (or with `false`), every matching row stays mounted inside the same fixed-height scroll region. The automatic layout remains nonvirtual; compose a Root to opt in.

```tsx
<Dashboard.Root dataSource={source} dashboardId="inventory">
  <Dashboard.Toolbar />
  <Dashboard.Table heightPx={480} virtualization={{ estimateRowHeightPx: 56, overscan: 5 }}>
    <Dashboard.Footer />
  </Dashboard.Table>
</Dashboard.Root>
```

`virtualization={true}` uses those same defaults. Table `heightPx` takes precedence over the existing `virtualization.heightPx` option; the latter remains supported when Table height is omitted. `estimateRowHeightPx` is a positive initial estimate, not a fixed row height. Mounted rows are measured with ResizeObserver, including custom renderer content. `overscan` is a nonnegative number of extra rows on either side. Use finite numeric values.

The table keeps native `table`, `thead`, `tbody`, `tr`, and `td` markup, with the same sticky header and optional footer. Spacer rows are hidden from accessibility APIs. Only rows near the viewport are mounted, so browser find, printing, and assistive technology cannot inspect all offscreen rows at once. Disable virtualization when a fully mounted accessible document or print view is required. Virtualized tables use fixed table layout at the scroll region's width, so mounting different rows cannot resize columns. Data columns share the available width equally by default; the optional row-selection column reserves 48px. Long text wraps, including unbroken strings, and rows are remeasured as needed. Consumer CSS can target the table's `col` elements to customize widths or give the table a minimum width for horizontal scrolling. Nonvirtual tables retain native auto-layout.

### Slots

Header, Body, Row, Cell, and renderer overrides still work. Custom Cell slots must return a `td`; custom Row slots must return a `tr`. Row wrappers that delegate to `Dashboard.Table.Row` should forward **all** received props, including optional `virtualIndex` and `measureElement`. A fully custom Row must apply `data-index={virtualIndex}` and `ref={measureElement}` to its `tr`, as well as the usual stable row ID/selection behavior. Without measurement, estimated row heights can produce inaccurate scrolling.

The Body slot receives only the mounted slice, plus an optional `virtualization` layout object. Forward all Body props to `Dashboard.Table.Body` to retain spacers and measurement. A fully custom Body must render that layout's top/bottom spacers and pass `startIndex + index` and `measureElement` to each Row. Omitting this geometry is not supported. Nonvirtual Body props are unchanged.

### State and data

Virtual items are keyed by the table's stable row IDs, never by viewport position. Scroll updates mount the corresponding rows. A changed final row model (filter changes, refreshed snapshots, creates, or deletes) resets the viewport to the top; clearing a filter restores the full server ordering. Row selection continues to belong to Root even when a selected row scrolls out of view. Local component state in unmounted custom rows/cells is not retained.

Virtualization reduces DOM work, not data fetching or model processing. It does not paginate, request cells, load more rows, or calculate aggregates. The consumer still supplies a complete bounded snapshot and server-provided totals; the optional footer displays those totals unchanged, including while filtering.

The [demo](../examples/demo.tsx) starts with exactly 100 rows and enables virtualization in a 480px viewport.
