# Row actions

The example uses `source` from [Automatic rendering](getting-started.md).

Enable `isRowActionsEnabled` on either `Dashboard` or `Dashboard.Root` to add a **Row actions** column. Labeled native checkbox controls toggle rows independently with pointer or Space; Tab moves between controls. Selected rows are highlighted. In the automatic layout, a **Row actions** block appears above the table only while a row is selected. With exactly one selected row it contains **Edit** (disabled unless the data source provides `updateRow`) and, only when the data source provides `deleteRow`, **Delete**. Multiple selected rows offer **only Delete** when the data source provides `deleteBulk`, never Edit. Without `deleteBulk`, no row action buttons render for multi-selection. Delete opens the [confirm modal](confirm-modal.md), including the selected count for bulk deletion. Confirm deletes the selected rows; Cancel and Escape close the modal without changing data or selection. Click a checked checkbox again, or press Space while it is focused, to deselect that row. Deletion is never triggered by selection alone.

```tsx
<Dashboard.Root dataSource={source} dashboardId="products" isRowActionsEnabled>
  <Dashboard.ActionBar>
    <Dashboard.RowActions />
    <Dashboard.Features />
  </Dashboard.ActionBar>
  <Dashboard.Table />
  <SelectedProduct />
</Dashboard.Root>

function SelectedProduct() {
  const { selectedRows, clearSelection } = useDashboardRowActions();
  return <button type="button" disabled={selectedRows.length === 0} onClick={clearSelection}>
    {selectedRows.length ? `Clear ${selectedRows.length} selected rows` : 'No row selected'}
  </button>;
}
```

In composed layouts, place `Dashboard.RowActions` inside a mounted [`Dashboard.ActionBar`](composition.md) above `Dashboard.Table` to reserve space and prevent selection from moving the table. Put `Dashboard.Features` alongside it for right-aligned controls. Actions can also be placed elsewhere inside the same Root, without that layout guarantee. The block unmounts when selection becomes empty and renders nothing when row actions are disabled. `DashboardRowActions` is also a named export. Edit opens a populated [create-style drawer](entity-form.md) immediately, without a confirmation step. Changing the selection dismisses any open drawer or confirmation and aborts its request.

Import `useDashboardRowActions` from the public API. It returns `selectedRows` (loaded records in snapshot order), `selectedRow` (the record only when exactly one row is selected, otherwise `undefined`) and `clearSelection` (clears all selected rows). Selection belongs to each Root, independently of shared Query caches. With [server pagination](pagination.md), selection is page-local and navigation clears it immediately, including during loading and cached-page transitions. Cross-page selection and “select all results” are not supported. Stable string/number IDs preserve selection across reloads and row reordering; disappearing rows are individually pruned, while changed dashboard/source cache identity or row-ID field, and disabling the feature clear all selection. Unmounting also clears it. There is no Shift-range selection or selection persistence.

## Select all loaded rows

With `isRowActionsEnabled`, the leading header checkbox labeled **Select all loaded rows** selects every row in the loaded snapshot. With server pagination this means only the current page, never other pages or all server results. Local filtering and virtualization do not narrow this scope: hidden loaded rows are included. Sorting does not change selected IDs or the snapshot order supplied to row actions.

Click or focus with Tab and press Space to select all. The checkbox is unchecked for no selection, natively indeterminate for partial selection, and checked when all loaded rows are selected. Activating an indeterminate checkbox selects all; activating a checked checkbox clears selection. This uses the same selection lifecycle and Edit/Delete rules as individual checkboxes; selection alone never triggers a mutation. Initial loading and empty snapshots retain their existing slots (no checkbox); during background refresh the table is inert and the header checkbox is disabled.

## Editing rows

Implement optional `updateRow` to enable Edit in either layout. Omit it to keep Edit disabled; existing read-only and create/delete-only sources remain valid.

```tsx
const editableSource: DashboardDataSource = {
  ...source,
  async updateRow(dashboardId, rowId, values, signal) {
    const response = await fetch(`/api/dashboards/${encodeURIComponent(dashboardId)}/rows/${encodeURIComponent(rowId)}`, {
      method: 'PATCH', signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    if (!response.ok) throw new Error('Could not update the row.');
  },
};
```

`updateRow(dashboardId, rowId, values, signal)` returns `Promise<void>`. The ID is the original string or number from `schema.rowIdField`, including numeric zero. Values contain only rendered editable fields, keyed by literal field names, not column IDs. Preserve the stable ID and omitted server-owned fields on the server; subsequent reads must reflect the update.

The drawer starts with the selected record's values and uses the create form's input registry, validation, schema order and accent color. Text and number fields are included by default; status requires an injected input, and dates are skipped. The row-ID field is never editable or submitted. Every rendered field is required, numbers become finite numeric values, and status values remain schema codes. With no supported editable fields Save is disabled. No request occurs on opening or typing. Reopening takes a fresh draft from the currently loaded selected row.

Pending updates disable fields and Save, but Cancel and Escape remain available. Failures are normalized to `Error`, shown as an alert, and preserve the draft and selection for retry. Updates are not automatically retried. Cancel, Escape, selection/scope changes and unmount discard the draft, abort the request and ignore late success. Honor the signal; cancellation cannot undo a write already committed by the server.

On success, matching Query requests are cancelled and the dashboard/authorization **prefix** is invalidated, refetching active snapshots including schema, row order and server-calculated aggregates. If pagination enabled every cached page becomes stale and each active Root refetches its own request; unrelated scopes are untouched. Updates retain the current page, so an edited record is not guaranteed to appear there. Save stays pending until refresh finishes, then the drawer closes. No partial response is merged and no aggregates are calculated locally. Selection survives by stable ID unless the refreshed snapshot removes that row. Other Roots sharing the query key see the refreshed snapshot; unrelated dashboards are not invalidated. Refresh failures use the dashboard's existing query error/retry UI. Create and Delete retain their existing lifecycles.

## Deleting rows

Implement optional `deleteRow` to enable Delete for exactly one selected row in either layout. Implement optional `deleteBulk` to enable Delete for multiple selected rows. These capabilities are independent: `deleteBulk` does not enable single-row Delete, and `deleteRow` is never used as a bulk fallback.

```tsx
const deletableSource: DashboardDataSource = {
  ...source,
  async deleteRow(dashboardId, rowId, signal) {
    const response = await fetch(`/api/dashboards/${encodeURIComponent(dashboardId)}/rows/${encodeURIComponent(rowId)}`, {
      method: 'DELETE', signal,
    });
    if (!response.ok) throw new Error('Could not delete the row.');
  },
};
```

For bulk deletion, provide an atomic server operation:

```tsx
const bulkDeletableSource: DashboardDataSource = {
  ...deletableSource,
  async deleteBulk(dashboardId, rowIds, signal) {
    const response = await fetch(`/api/dashboards/${encodeURIComponent(dashboardId)}/rows/bulk-delete`, {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rowIds }),
    });
    if (!response.ok) throw new Error('Could not delete the selected rows.');
  },
};
```

`deleteRow(dashboardId, rowId, signal)` and `deleteBulk(dashboardId, rowIds, signal)` return `Promise<void>`. IDs are the original string or number values from `schema.rowIdField`, including numeric zero, not row indices or column IDs. `deleteBulk` receives a readonly array in snapshot order and is called once per confirmation. It must delete **all supplied IDs atomically**, or reject without deleting any rows. Do not implement it as a client-side loop of individual deletes. Omit it when the server cannot provide this guarantee.

Honor cancellation and reject with an `Error`. While pending, confirmation and cancellation are disabled, including Escape. Failures are normalized to `Error` and stay in the modal with an alert; all rows and selection remain unchanged, and no snapshot refresh occurs. Retry submits the same selection; requests are not automatically retried. Deselecting, changing selection/scope, or unmounting dismisses the modal, aborts its request, and ignores late success. Cancellation cannot undo an operation already committed by the server; reload to reconcile an uncertain outcome.

After success in unpaginated mode, the deleted rows are removed from the matching exact-request Query snapshot and their selection is cleared. If pagination enabled, selection clears immediately and no replacement rows, counts or aggregates are synthesized locally. All pages under the dashboard/authorization prefix are cancelled/invalidated; active pages refetch and inactive pages stay stale. Shrinking totals may move the current page to the new last valid page. The full snapshot is refetched so server-owned aggregates and ordering remain authoritative; aggregates are never calculated locally. Other Roots sharing the cache see the updated snapshot. Other dashboard keys are not invalidated automatically. The server must expose the deletion on subsequent reads.

Default presentation parts receive optional `isRowActionsEnabled` and `selection` (Header) and `selectionName` (Body/Row) props. Custom headers should include the leading selection column when enabled and forward `selection` to `Dashboard.Table.Header`, or render a labeled native checkbox using `selection.isChecked` for `checked`, `selection.isDisabled` for `disabled`, and `selection.onChange(event.target.checked)` for changes. Set the DOM input's `indeterminate` property from `selection.isIndeterminate` on every update (it is not an HTML attribute). `selection` is absent when disabled; without it the default Header renders a disabled unchecked checkbox if the column is explicitly enabled. Header stays query-independent. Custom Body/Row slots should render independent checkboxes. `selectionName` remains available for compatibility but does not couple native checkbox state. The default footer adds an empty leading cell to preserve aggregate alignment. Without the flag the table is unchanged.
