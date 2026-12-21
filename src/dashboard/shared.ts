export interface RowVirtualizationOptions {
  /** Scroll viewport height in pixels. Defaults to 480. */
  heightPx?: number;
  /** Initial row-height estimate in pixels; mounted rows are measured. Defaults to 56. */
  estimateRowHeightPx?: number;
  /** Extra mounted rows on each side of the viewport. Defaults to 5. */
  overscan?: number;
}

export function getVirtualOptions(virtualization: boolean | RowVirtualizationOptions | undefined) {
  return typeof virtualization === 'object' ? virtualization : {};
}

export function getScrollProps(virtualization: boolean | RowVirtualizationOptions | undefined, label: string) {
  return virtualization ? {
    role: 'region', 'aria-label': `${label} scroll area`, tabIndex: 0,
    style: { height: getVirtualOptions(virtualization).heightPx ?? 480, overflow: 'auto' },
  } : {};
}
