# Contract and boundaries

Fields are literal flat keys (including dots); column IDs are distinct from field names. Only schema-declared columns are rendered, in schema order, and rows retain stable IDs. Rows start in server order; optional user interaction applies [client-side display sorting](sorting.md), with unsorted state restoring server order. Multiple columns may present the same field differently. No cell joins or referenced-record requests occur.

Numbers support decimal/currency/percent and maximum fraction digits (currency style requires a code). Percent values are fractions. Dates use medium locale date formatting and optional short time; timestamps default to UTC or use the requested zone. Calendar dates never shift zones. Status maps declarative codes to labels and neutral/success/warning/danger variants. React escapes text; the schema supplies no executable content.

## Runtime schema validation

Schema validation is always enabled for fetched snapshots in both automatic and composed layouts; no prop or public validator export is needed. Before caching a response, `validateDashboardSnapshot` delegates to `validateDashboardSchema` and checks pagination metadata. Invalid schemas throw an `Error` through the existing query error/retry UI; they are not cached as successful responses.

Required fields are:

- Schema: `version: 1`, non-empty string `dashboardId` and `rowIdField`, and a `columns` array (which may be empty).
- Supported columns: non-empty string `id`, `field`, `label`, and `type` (`text`, `number`, `date`, or `status`). Whitespace-only strings are rejected.
- Status columns: an `options.values` object; each entry requires a non-empty `label` and a `variant` of `neutral`, `success`, `warning`, or `danger`. An empty status map is allowed.
- Currency number columns: `options.currency` must be a non-empty string when `options.style` is `currency`.

For example, this is a minimal valid schema in a data-source response:

```ts
return {
  schema: {
    version: 1,
    dashboardId: 'products',
    rowIdField: 'id',
    columns: [{ id: 'product', field: 'name', label: 'Product', type: 'text' }],
  },
  rows: [{ id: 'p1', name: 'Keyboard' }],
};
```

A column with an unsupported, non-empty string `type` is dropped before checking its other fields. Missing, empty, or non-string types are errors, not unsupported-type fallbacks. Supported columns retain their original order and references, and all-unsupported schemas become empty column arrays. Filtering naturally ignores IDs of dropped columns. Rows, aggregates, other schema metadata, and source objects are not modified; a new schema/snapshot is returned only when columns are dropped. Reload and other refetches apply the same validation again.

This is required-field validation, not a complete schema parser: optional formatting settings, column-ID uniqueness, row contents, stable-ID presence in rows, and aggregate values remain adapter responsibilities. Unknown status codes in rows, schema migration and server-side sorting remain out of scope. See [server pagination](pagination.md), [row actions](row-actions.md), [virtualization](virtualization.md), and [Error Boundaries](error-boundary.md).
