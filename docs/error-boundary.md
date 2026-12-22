# Rendering error boundary

`Dashboard` and `Dashboard.Root` automatically contain React rendering errors within each Root. No opt-in or additional provider is required beyond the normal `QueryClientProvider`.

```tsx
<QueryClientProvider client={client}>
  <Navigation />
  <Dashboard dataSource={source} dashboardId="products" />
  <Dashboard.Root dataSource={source} dashboardId="orders">
    <Dashboard.Toolbar />
    <Dashboard.Table />
  </Dashboard.Root>
</QueryClientProvider>
```

If a renderer, slot, Root content, or composed descendant throws during rendering, React replaces that Root's entire subtree (including its Reload button) with an accessible alert: “This dashboard could not be displayed. Please reload the page or contact support.” Sibling application UI and other Roots remain mounted and usable. The fallback does not expose exception details.

The boundary reports the caught error and React component stack through `console.error('Dashboard rendering failed.', error, info)`. Applications needing centralized reporting must capture console errors in their monitoring setup; this is not a telemetry service or a configurable reporting callback. Reports may contain application data, so apply your monitoring system's privacy and redaction policy.

## Query errors remain separate

Ordinary data-source request failures still use the existing `slots.Error` UI with its Retry action, and the Reload button in `Dashboard.Features` remains available when mounted. Rendering failures do not use `slots.Error` or trigger request retries. If a query error slot itself throws during rendering, the boundary handles that rendering failure.

## Recovery and limits

- The fallback persists until the Root is unmounted and remounted. Changing props, query cache data, or `dashboardId` alone does not reset it. After correcting the cause, reload the page or remount the Root (for example, change an application-owned React `key`). Remounting resets Root-local state; it does not clear the consumer's Query cache.
- React boundaries catch descendant render and lifecycle errors, not event-handler errors, asynchronous callbacks, rejected promises outside React, server-side rendering errors, or failures in the boundary itself. Handle those at their owning layer.
- UI outside Root is not protected by this boundary. Keep an application-level boundary for failures elsewhere. Standalone presentation components rendered outside Root are also not protected.
- There is no per-cell recovery, custom fallback, or built-in rendering retry. A retry cannot fix a deterministically broken renderer, and a query Retry is not a rendering recovery mechanism.
