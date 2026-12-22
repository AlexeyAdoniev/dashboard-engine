# Optional create button and accent color

The example uses `source` from [Automatic rendering](getting-started.md).

Place `Dashboard.Features` inside `Dashboard.ActionBar` above the table to align the optional button to the right, alongside row actions on the left.  Features always includes Reload. With `canAddEntity`, it also displays `New [entity]` using `schema.entity` (or `New entity` when absent). Omit the prop or set it to `false` to hide only the create button; Reload remains visible. Clicking opens the [entity form drawer](entity-form.md) on the right; the automatic layout does not enable the create button. Supply the optional data-source `createRow` method to enable Save.

```tsx
<div className="products-dashboard">
  <Dashboard.Root dataSource={source} dashboardId="products">
    <Dashboard.Toolbar />
    <Dashboard.ActionBar>
      <Dashboard.RowActions />
      <Dashboard.Features canAddEntity />
    </Dashboard.ActionBar>
    <Dashboard.Table />
  </Dashboard.Root>
</div>
```

Set inherited CSS variables in the client stylesheet to customize the accent:

```css
.products-dashboard {
  --dashboard-accent: #7c3aed;
  --dashboard-accent-foreground: #fff;
}
```

The defaults are blue (`#2563eb`) and white. Choose foreground/background colors with sufficient contrast. `Dashboard.Features` also accepts native `div` props and children.
