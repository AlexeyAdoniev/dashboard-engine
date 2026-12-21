# Row actions (beta)

The example uses `source` from [Automatic rendering](getting-started.md).

Enable `isRowActionsEnabled` on either `Dashboard` or `Dashboard.Root` to add a **Row actions (beta)** column. Labeled native radio controls support single-row keyboard selection, and the selected row is highlighted. In the automatic layout, a **Row actions** block appears above the table only while a row is selected. It contains an **Edit** placeholder and a **Delete** button that opens the [confirm modal](confirm-modal.md). Confirm and Cancel only close the modal for now; neither deletes data or changes selection. Click the selected radio again, or press Space while it is focused, to clear selection. Arrow keys continue to move selection between rows. No mutations or action callbacks are executed.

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

In composed layouts, place `Dashboard.Actions` above `Dashboard.Table` (or elsewhere inside the same Root). The block unmounts on deselection and renders nothing when row actions are disabled. `DashboardActions` is also a named export. The buttons do not open forms, delete records, or call the data source. Escape also closes the confirmation. Deselecting the row unmounts the action controls and dismisses any open confirmation.

Import `useDashboardRowActions` from the public API. It returns the selected loaded record (or `undefined`) and `clearSelection`. Selection belongs to each Root, independently of shared Query caches. Stable string/number IDs preserve selection across reloads and row reordering; disappearing rows, changed dashboard/source cache identity or row-ID field, and disabling the feature clear selection. Unmounting also clears it. There is no select-all, bulk selection, persistence, or backend action yet.

Default presentation parts receive optional `isRowActionsEnabled` (Header) and `selectionName` (Body/Row) props. Custom headers should include the leading selection column when enabled; custom Body/Row slots should forward `selectionName` so radio groups remain isolated. The default footer adds an empty leading cell to preserve aggregate alignment. Without the flag the table is unchanged.
