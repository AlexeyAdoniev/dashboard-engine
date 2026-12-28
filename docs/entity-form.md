# Entity form drawer

## Activation and defaults

Place `<Dashboard.Features canAddEntity />` inside `Dashboard.Root`. Clicking `New [entity]` opens a modal drawer on the right, titled from `schema.entity` (fallback: `New entity`). It is at least 20% of the viewport width, normally 28rem, and fits narrow screens. The native dialog provides focus containment, Escape dismissal, and focus restoration to the opener. Cancel and Escape discard the draft; reopening starts empty.

Save is enabled when the data source implements the optional `createRow` method and at least one supported field exists. Read-only data sources remain valid; their drawer explains why Save is disabled. The automatic layout remains unchanged: opt into the control through composition.

```tsx
import { Dashboard, type DashboardDataSource } from '../src';
import { nativeStatusInput } from '../examples/status-input';

// In-memory mock server. Keep it stable outside the component.
let nextId = 1;
const source: DashboardDataSource = {
  cacheIdentity: 'demo:products',
  getDashboard: async (_dashboardId, _request, _signal) => ({
    schema: {
      version: 1, dashboardId: 'products', entity: 'Product', rowIdField: 'id',
      columns: [
        { id: 'product', field: 'name', label: 'Product', type: 'text' },
        { id: 'price', field: 'price', label: 'Price', type: 'number' },
        { id: 'status', field: 'status', label: 'Status', type: 'status', options: { values: {
          available: { label: 'In stock', variant: 'success' },
          unavailable: { label: 'Out of stock', variant: 'danger' },
        } } },
      ],
    },
    rows: [],
  }),
  createRow: async (_dashboardId, values, signal) => {
    signal.throwIfAborted();
    return { ...values, id: `new-${nextId++}` };
  },
};

// Under the consumer's QueryClientProvider:
<Dashboard.Root dataSource={source} dashboardId="products" inputs={{ status: nativeStatusInput }}>
  <Dashboard.Toolbar />
  <Dashboard.Features canAddEntity />
  <Dashboard.Table />
</Dashboard.Root>;
```

This minimal mock returns success without persistence; the [inventory demo](../examples/demo.tsx) also keeps created rows in its in-memory server snapshot for reloads. No real API is called by either example.

## Inputs and required values

`defaultInputs` is exported, analogous to `defaultRenderers`. Only text and number inputs are included by default. Status is opt-in through `DashboardRootProps.inputs`; date fields are intentionally skipped for now. Fields without an input are omitted, preserving schema column order. Every rendered field is required. Field keys are literal `column.field` values, not column IDs or nested paths. Number drafts remain strings while editing and become finite numbers on Save; zero is valid, and fractional values use `step="any"`.

The [demo](../examples/demo.tsx) injects its own [native status input](../examples/status-input.tsx) with `inputs={{ status: nativeStatusInput }}`. This implementation belongs to the example, not the library's defaults or exports. Without injection, status fields are omitted and the server supplies their values. The injected input uses a native required `<select>` with a disabled `Select status` placeholder. Options come from `column.options.values`: labels are displayed and the selected string code is submitted. There is no preselected status. Native browser keyboard and accessibility behavior are preserved; options are plain text, not colored badges. Status changes stay local to the form, just like text and number edits.

Use Root's `inputs` prop to override input functions. Each receives `{ id, column, value, onChange, isRequired }`; connect `id` to the native input for the label and call `onChange` with raw text. Overrides are render functions, not hook-using component slots. Explicitly setting a registry entry to `undefined` omits that field (including `status: undefined`):

```tsx
<Dashboard.Root dataSource={source} dashboardId="products" inputs={{
  number: undefined,
  text: ({ id, value, onChange, isRequired }) => (
    <input id={id} value={value} required={isRequired}
      onChange={event => onChange(event.currentTarget.value)} />
  ),
}}>
  <Dashboard.Features canAddEntity />
  <Dashboard.Table />
</Dashboard.Root>;
```

`EntityForm` is also exported for use under Root with explicit `schema`, `onCancel`, and `onSuccess` props.

## Save lifecycle and limitations

- Draft values, validation and mutation state live inside the form, not Root or the table. Input changes do not rerender dashboard rows.
- `createRow(dashboardId, values, signal)` receives only the rendered field values. It must return a complete, valid `DashboardRow`, including a unique stable row ID and any skipped fields (such as dates). Status selections are sent as schema-defined string codes; when the status input is omitted, the server must supply its default. The server owns defaults and validation.
- Pending saves disable inputs and Save to avoid duplicate submission. Cancel remains available and aborts the request; consumers must honor the signal. Late responses after dismissal are ignored. An abort cannot undo a write already committed by a server.
- In unpaginated mode, success immutably appends the returned row to the current Query snapshot, in existing row order, and closes the drawer. In [page mode](pagination.md), success cancels and invalidates every cached page in the dashboard/authorization scope, awaiting active refetches rather than appending to a page. The current page is retained and the created record may not appear there. Filter still applies, so a created row may be filtered out. Roots sharing that query key share the new row.
- Errors are normalized to `Error`, displayed in the form, and retain the draft for retry. No automatic mutation retries are configured.
- Cancel, Escape, unmount, or a change in dashboard/source cache identity or schema discard the form. Opening the drawer and typing do not make requests.
- This is create-only; no row editing or delete flow is included. No date inputs, client aggregate calculations, or optimistic rows are added. Aggregates remain unchanged until the next snapshot fetch. Reload is authoritative: persistence and updated aggregates belong to the consumer's server/data source.
