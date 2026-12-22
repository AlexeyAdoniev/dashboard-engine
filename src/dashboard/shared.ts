export interface RowVirtualizationOptions {
  /** Whole table viewport height in pixels, including header/footer. Table heightPx takes precedence. Defaults to 480. */
  heightPx?: number;
  /** Initial row-height estimate in pixels; mounted rows are measured. Defaults to 56. */
  estimateRowHeightPx?: number;
  /** Extra mounted rows on each side of the viewport. Defaults to 5. */
  overscan?: number;
}

export function getVirtualOptions(virtualization: boolean | RowVirtualizationOptions | undefined) {
  return typeof virtualization === 'object' ? virtualization : {};
}

export function getScrollProps(heightPx: number, label: string) {
  return {
    role: 'region', 'aria-label': `${label} scroll area`, tabIndex: 0,
    style: { height: heightPx, overflow: 'auto' },
  };
}
