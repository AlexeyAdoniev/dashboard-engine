# Confirm modal

`ConfirmModal` is an optional standalone component for guarding critical actions. It works outside `Dashboard.Root` and `QueryClientProvider`, in both automatic and composed layouts. The [row-actions Delete button](row-actions.md) opens it when a row is selected and the data source supports deletion; only Confirm invokes the deletion. Other actions are not guarded automatically.

```tsx
import { useState } from 'react';
import { ConfirmModal } from '../src';

function CriticalAction({ onProceed }: { onProceed: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  return <>
    <button type="button" onClick={() => setIsOpen(true)}>Critical action</button>
    <ConfirmModal
      isOpen={isOpen}
      title="Continue with this action?"
      description="Review the consequences before proceeding."
      onCancel={() => setIsOpen(false)}
      onConfirm={() => {
        setIsOpen(false);
        onProceed();
      }}
    />
  </>;
}
```

## Behavior and defaults

- Required props: `isOpen`, `title`, `description`, `onConfirm`, and `onCancel`.
- Exactly two buttons, labeled **Confirm** and **Cancel** by default. Override them with `confirmLabel` and `cancelLabel` (including for localization).
- Fully controlled: callbacks notify the consumer; the consumer sets `isOpen` to `false` to close. Changing `isOpen` or unmounting does not invoke either callback.
- Uses native `<dialog>.showModal()` for modal focus containment and inert background content. Cancel receives initial focus; closing restores focus to the opener when it remains available.
- Escape invokes `onCancel`, never `onConfirm`. Backdrop clicks do not dismiss the modal.
- Optional `isPending` defaults to `false`; when true, both buttons and Escape cancellation are disabled. Optional `error` displays an `Error` message as an alert.
- Title and description provide the accessible name and description. Confirm uses the existing `--dashboard-accent` and `--dashboard-accent-foreground` variables (blue/white defaults). Use the existing Tailwind styling setup described in [getting started](getting-started.md).

The component does not run requests or change query/cache or selection state. Consumers own the action and its lifecycle; callbacks are synchronous notifications. For asynchronous work, pass `isPending` and `error` from the action owner and close after success. Native modal dialog support is required. In the [demo](../examples/demo.tsx), select a row and click Delete to try confirmed deletion.
