# Schema-driven React Dashboard — Beta Specification

## 1. Goal and scope

Provide a reusable, read-only React dashboard that renders tabular data automatically from a backend-provided schema and corresponding dashboard-specific data projection. New dashboards using supported renderer types must not require frontend changes or domain-specific table components.

Beta supports dynamic columns, four renderer types (Text, Number, Date, Status), multiple independent dashboard instances, loading/empty/request-error states, and automatic or composable rendering. The dashboard displays all returned rows in server-provided order.

## 2. Architecture and technologies

| Layer | Responsibility | Technology |
|---|---|---|
| Backend | Provide versioned schema, authorization and flat display-ready row projections | Backend-independent |
| Injected DataSource | Retrieve dashboard snapshot and adapt API responses | Consumer-provided |
| Server state | Fetch lifecycle, caching, cancellation and refetching | TanStack Query |
| Dashboard UI state | Instance-scoped state, optional external control | Zustand |
| Table model | Convert schema to column definitions and rows to table models | TanStack Table |
| React integration | Context, controller hooks, compound components, renderer registry and slots | React |
| Presentation | Accessible table and cell renderers | shadcn/ui + Tailwind CSS |

The dashboard core owns orchestration, schema-to-table mapping and renderer resolution. It does not depend on business APIs, a global store, business entity relationships or the application's HTTP transport. Keep pure schema mapping and formatting logic independent of React; React integration can use the chosen libraries directly.

## 3. DataSource and read model

The root receives a DataSource instance via props. Its beta operation, conceptually named `getDashboard`, accepts a dashboard identifier and a cancellation signal and returns a snapshot containing the schema and all rows. The DataSource exposes a stable cache identity so that query keys distinguish source, dashboard and any relevant authentication/tenant scope (without including raw credentials).

The DataSource is responsible for transport, API adaptation and standardized request failures. TanStack Query owns the fetch lifecycle, cache, loading and request-error state. The dashboard does not invoke fetch directly.

A single snapshot is recommended for beta to prevent mismatches between schema and rows. The DataSource may obtain it from one or several endpoints, provided it returns a consistent snapshot.

The backend returns a dashboard-specific projection, not raw domain entities. It resolves references needed for display (for example, customerName rather than only customerId). The dashboard never joins entities or fetches referenced records from within cells. The DataSource may adapt legacy APIs when unavoidable, but the dashboard consumes only the resulting read model. Preserve server authorization boundaries.

## 4. State ownership

- Each mounted dashboard has its own Zustand store, created once for the lifetime of the instance.
- The consuming application may optionally supply a compatible external store or control specific UI state slices. Each controlled slice has one authoritative owner; internal state must not mirror it.
- React context distributes the instance's store and stable dependencies, and focused hooks/selectors subscribe to relevant slices.
- Zustand holds only dashboard UI state where needed. The beta has few interactive state requirements; do not add column visibility, ordering, selection or preferences as mandatory beta features.
- TanStack Query owns fetched schema, rows and network state. Do not duplicate these in Zustand.
- Derived table models are computed from query data and applicable UI state; ephemeral presentation state remains component-local.
- Application-level authentication, tenant context and QueryClient may be shared; no global Zustand store is required. If the consumer intentionally shares a store between instances, it is responsible for the resulting shared UI state.

## 5. Backend schema contract (proposed v1)

The following is an illustrative JSON response, not a frontend implementation.

```json
{
  "schema": {
    "dashboardId": "orders",
    "title": "Orders",
    "rowIdField": "id",
    "columns": [
      {
        "id": "orderNumber",
        "field": "orderNumber",
        "label": "Order",
        "type": "text"
      },
      {
        "id": "customer",
        "field": "customerName",
        "label": "Customer",
        "type": "text"
      },
      {
        "id": "amount",
        "field": "amount",
        "label": "Amount",
        "type": "number",
        "options": {
          "style": "currency",
          "currency": "USD",
          "maximumFractionDigits": 2
        }
      },
      {
        "id": "createdAt",
        "field": "createdAt",
        "label": "Created",
        "type": "date",
        "options": {
          "format": "date",
          "timeZone": "UTC"
        }
      },
      {
        "id": "status",
        "field": "status",
        "label": "Status",
        "type": "status",
        "options": {
          "values": {
            "pending": { "label": "Pending", "variant": "warning" },
            "completed": { "label": "Completed", "variant": "success" },
            "cancelled": { "label": "Cancelled", "variant": "danger" }
          }
        }
      }
    ]
  },
  "rows": [
    {
      "id": "1001",
      "orderNumber": "ORD-1001",
      "customerName": "Acme Ltd.",
      "amount": 450.5,
      "createdAt": "2026-10-12T09:30:00Z",
      "status": "completed"
    },
    {
      "id": "1002",
      "orderNumber": "ORD-1002",
      "customerName": "Northstar",
      "amount": 320,
      "createdAt": "2026-10-13T14:15:00Z",
      "status": "pending"
    }
  ]
}
```

### Schema fields

| Field | Type | Requirement |
|---|---|---|
| dashboardId | String | Required; stable dashboard identifier within source |
| title | String | Optional; display title |
| rowIdField | String | Required; field containing the row's stable unique string ID |
| columns | Ordered array of column definitions | Required; explicit order and displayed fields |

### Column fields

| Field | Type | Requirement |
|---|---|---|
| id | String | Required; stable unique column identifier |
| field | String | Required; flat property in the row projection |
| label | String | Required; visible column heading |
| type | text, number, date, status | Required; registered renderer discriminator |
| options | Renderer-specific object | Optional for text, number and date; required for status |

Define a discriminated union by column type in the eventual TypeScript contract rather than accepting arbitrary option bags. Keep column ID separate from the data field so the same value can appear in different columns with different presentation rules.

### Renderer contract

| Renderer | Expected wire value | Supported options |
|---|---|---|
| Text | String | None for beta |
| Number | JSON number | Style: decimal, currency or percent; currency code when currency; maximumFractionDigits |
| Date | ISO 8601 datetime with explicit offset or YYYY-MM-DD calendar date | Format: date or datetime; timeZone for timestamps |
| Status | String code | Required map of code to label and semantic variant: neutral, success, warning, danger |

Percent values are fractions (0.25 displays as 25%). Date-only values represent calendar dates and must not be shifted across time zones. Timestamps use the specified time zone or UTC by default. Locale is supplied by the consuming application or falls back to its environment locale. Formatting options describe presentation intent, not CSS classes. The frontend maps status variants to its design system; the server does not send HTML, React component names, code or executable expressions.

### Data invariants (backend obligations)

- Each row has a stable, nonempty, unique string ID under rowIdField, even when that field is hidden.
- Every explicitly declared column field exists in each row and conforms to its renderer's expected type; status codes are declared in their map.
- Field names are literal flat properties; no nested paths or computed expressions in beta.
- Column IDs are unique and the ordered schema array is authoritative; extra row fields are not automatically rendered.
- The schema and data describe the same dashboard and projection.

Beta assumes these invariants are satisfied. Runtime schema validation, corrupted-record recovery, handling nulls or duplicate IDs, unknown renderer/status fallback policies and schema migration are deferred. The version field establishes a contract marker, not a beta runtime migration system.

## 6. Component composition

Provide a default Dashboard convenience component and a composable interface using the same root/controller.

- Dashboard.Root: receives DataSource, dashboard ID, optional external state control, locale and custom renderer/slot overrides; initializes the store and query integration and provides context.
  - Dashboard.Toolbar: optional structural slot for heading and future controls; no beta filter/filter/action UI.
  - Dashboard.Table: reads the schema, rows and table model via focused hooks.
    - Table.Header: receives header model.
    - Table.Body: receives row models.
      - Table.Row: receives its row model.
        - Table.Cell: receives value, row and column definition.
          - Cell renderer: receives value and type-specific options; no network dependency.
  - Loading, Empty and Error state slots: ordinary request lifecycle states (not a React Error Boundary).

Use children/compound components for structural layout. Use named component slots for large replaceable components and renderer registry or render functions for small contextual render customizations. A render function returns presentation; a component slot can own hooks and local state.

Pass instance-specific information through props: DataSource and identifier to Root; row model to Row; cell value, row and column to Cell; value and formatting options to renderers; ordinary callbacks to presentational components where necessary.

Use context and focused hooks for shared dependencies and state, for example useDashboardSchema, useDashboardRows, useDashboardStatus, useDashboardTable and a selector-based UI store hook. Do not drill the entire controller/store down the tree or require each cell to subscribe to it.

The renderer registry maps text, number, date and status to default frontend renderers and supports consumer overrides for supported types. The backend never supplies executable renderers. Connected components adapt state and derived models into explicit props for independently testable presentational components.

## 7. Beta acceptance criteria

- A valid snapshot renders the correct header labels, column order, rows and cell formats without hard-coded domain fields in the dashboard.
- Adding a dashboard using the existing contract and renderer types requires only new backend data/schema and DataSource configuration.
- Rows keep backend-provided identities; no client-side entity joins are required.
- Two dashboard instances maintain independent UI state by default; optional external control works without duplicating authority.
- The dashboard works with a mocked/in-memory DataSource without HTTP.
- Loading, empty success and ordinary API request failures have distinct presentation states.
- Automatic and composable consumption modes use the same data/controller architecture.
- No deferred feature is implemented or exposed as a beta requirement.

## 8. TODO — explicitly out of beta scope

- Filtering, sorting, filtering and pagination (prefer server-side semantics for large datasets).
- Row, bulk and dashboard actions.
- React Error Boundary.
- Virtualization.
- API response/schema validation and version compatibility/migration handling.
- Corrupted-record handling: missing or duplicate IDs, missing/nullable required values, incorrect types, unknown status/renderer, diagnostics, quarantine and tolerant/strict policies.

Future features may add query parameters and declarative capabilities without coupling them to UI renderers.

## 9. Proposed choices results:
- Return the schema and rows together through a single DataSource operation
- Column definitions reference direct properties of a record, rather than nested property paths.
- Support a limited set of declarative formatting options (for numbers and dates) in beta.
- Semantic status variants: The backend specifies the meaning of a status rather than its exact visual colors and styling.
- Support basic API lifecycle states even though the Error Boundary is deferred.
  - Loading: Waiting for data.
  - Empty: Successful response containing no records.
  - Success: Display the table.
  - Error: API request failed.
- Assume valid, bounded datasets


