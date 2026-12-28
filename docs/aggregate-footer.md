# Aggregate footer

The footer is opt-in: place `Dashboard.Footer` **inside** `Dashboard.Table`, not beside it. It renders a semantic `tfoot` after the body. The automatic layout remains unchanged.

```tsx
<Dashboard.Table>
  <Dashboard.Footer />
</Dashboard.Table>
```

The API/DataSource supplies optional, already-calculated `aggregates` alongside `schema` and `rows` in the same snapshot. Pagination metadata is required only for paginated snapshots. If pagination enabled (pagination.md), aggregates must represent the **complete server result set**, not the current page. Local filtering/sorting never alters them. Navigation belongs outside the table, not in this footer, since footers disappear for empty pages:


- Aggregate keys match **column IDs**, not field names. Values are numbers, strings, or `null`. Unknown keys are ignored; missing and null values render empty cells, preserving schema column order and alignment.
- All calculations, including dependencies between aggregates, belong to the API. The frontend only displays the supplied values; there are no calculation callbacks or aggregate props.
- Numbers use the column's number options; numeric aggregates on other column types use decimal formatting. Strings render as escaped text, not HTML.
- Values refresh with the queried snapshot; Toolbar filter only filters body rows: it does not recalculate, filter or hide the supplied aggregates, even when no rows match. The DataSource must return consistent schema, rows and aggregates together.
- No footer is rendered if `aggregates` is omitted. When placed inside `Dashboard.Table`, the footer is not rendered during initial loading, errors, or when the snapshot's `rows` array is empty. Zero filter matches do not count as an empty snapshot. It accepts native `tfoot` props for styling/accessibility, and optional children for additional footer rows.

See [`examples/demo.tsx`](../examples/demo.tsx) for an in-memory snapshot with precomputed stock totals.
