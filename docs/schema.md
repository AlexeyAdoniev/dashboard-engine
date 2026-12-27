# Contract and boundaries

Fields are literal flat keys (including dots); column IDs are distinct from field names. Only schema-declared columns are rendered, in schema order, and rows retain stable IDs. Rows start in server order; optional user interaction applies [client-side display sorting](sorting.md), with unsorted state restoring server order. Multiple columns may present the same field differently. No cell joins or referenced-record requests occur.

Numbers support decimal/currency/percent and maximum fraction digits (currency style requires a code). Percent values are fractions. Dates use medium locale date formatting and optional short time; timestamps default to UTC or use the requested zone. Calendar dates never shift zones. Status maps declarative codes to labels and neutral/success/warning/danger variants. React escapes text; the schema supplies no executable content.

Valid bounded snapshots are assumed. Runtime validation, malformed/null recovery, unknown-type/status fallback, schema migration, server-side sorting and pagination remain out of scope. See the guides for [row actions](row-actions.md), [virtualization](virtualization.md), and [Error Boundaries](error-boundary.md).
