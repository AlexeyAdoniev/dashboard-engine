# Row actions (beta)

The example uses `source` from [Automatic rendering](getting-started.md).

Enable `isRowActionsEnabled` on either `Dashboard` or `Dashboard.Root` to add a **Row actions (beta)** column. Labeled native radio controls support single-row keyboard selection, and the selected row is highlighted. In the automatic layout, a **Row actions** block appears above the table only while a row is selected. It contains an **Edit** placeholder and, only when the data source provides `deleteRow`, a **Delete** button that opens the [confirm modal](confirm-modal.md). Confirm deletes the selected row; Cancel and Escape close the modal without changing data or selection. Click the selected radio again, or press Space while it is focused, to clear selection. Arrow keys continue to move selection between rows. Deletion is never triggered by selection alone.

```tsx
<Dashboard.Root dataSource={source} dashboardId="products" isRowActionsEnabled>
  <Dashboard.Actions />
  <Dashboard.Table />
  <SelectedProduct />
</Dashboard.Root>

function SelectedProduct() {
  const { selectedRow, clearSelection } = useDashboardRowActions();
  return <button type="button" disabled={!selectedRow} onClick={clearSelection}>
    {selectedRow ? `Clear selection: ${selectedRow.sku}` : 'No row selected'}
  </button>;
}
```

In composed layouts, place `Dashboard.Actions` above `Dashboard.Table` (or elsewhere inside the same Root). The block unmounts on deselection and renders nothing when row actions are disabled. `DashboardActions` is also a named export. Edit remains a placeholder and does not open a form. Deselecting the row unmounts the action controls and dismisses any open confirmation.

Import `useDashboardRowActions` from the public API. It returns the selected loaded record (or `undefined`) and `clearSelection`. Selection belongs to each Root, independently of shared Query caches. Stable string/number IDs preserve selection across reloads and row reordering; disappearing rows, changed dashboard/source cache identity or row-ID field, and disabling the feature clear selection. Unmounting also clears it. There is no select-all, bulk selection, or selection persistence.

## Deleting rows

Implement the optional data-source method to enable Delete (omitting it hides the button in both layouts):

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

`deleteRow(dashboardId, rowId, signal)` returns `Promise<void>`. The ID is the original string or number from `schema.rowIdField`, not the row index or a column ID. Honor cancellation and reject with an `Error`. While pending, confirmation and cancellation are disabled, including Escape. Failures stay in the modal with an alert and allow retry or cancellation; the row stays selected. Requests are not automatically retried. Deselecting, changing selection/scope, or unmounting dismisses the modal and aborts its request.

After success, the row is removed from the matching Query snapshot and selection is cleared. The full snapshot is refetched so server-owned aggregates and ordering remain authoritative; aggregates are never calculated locally. Other Roots sharing the cache see the updated snapshot. Other dashboard keys are not invalidated automatically. The server must expose the deletion on subsequent reads.

Default presentation parts receive optional `isRowActionsEnabled` (Header) and `selectionName` (Body/Row) props. Custom headers should include the leading selection column when enabled; custom Body/Row slots should forward `selectionName` so radio groups remain isolated. The default footer adds an empty leading cell to preserve aggregate alignment. Without the flag the table is unchanged.
