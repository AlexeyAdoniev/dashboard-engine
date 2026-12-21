import { useCallback, useLayoutEffect, useState, type ComponentType, type RefObject } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { BodyProps } from './presentation';

export interface RowVirtualizationOptions {
  /** Scroll viewport height in pixels. Defaults to 480. */
  heightPx?: number;
  /** Initial row-height estimate in pixels; mounted rows are measured. Defaults to 56. */
  estimateRowHeightPx?: number;
  /** Extra mounted rows on each side of the viewport. Defaults to 5. */
  overscan?: number;
}
interface VirtualBodyProps extends Omit<BodyProps, 'virtualization'> {
  BodyComponent: ComponentType<BodyProps>;
  scrollRef: RefObject<HTMLDivElement | null>;
  options: RowVirtualizationOptions;
  columnCount: number;
}
export function VirtualBody({ BodyComponent, scrollRef, options, columnCount, rows, ...props }: VirtualBodyProps) {
  const [headerHeightPx, setHeaderHeightPx] = useState(0);
  const getItemKey = useCallback((index: number) => rows[index]!.id, [rows]);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => options.estimateRowHeightPx ?? 56,
    getItemKey,
    overscan: options.overscan ?? 5,
    scrollMargin: headerHeightPx,
  });
  useLayoutEffect(() => {
    const header = scrollRef.current?.querySelector('thead');
    if (!header) return;
    const observer = new ResizeObserver(() => setHeaderHeightPx(header.getBoundingClientRect().height));
    setHeaderHeightPx(header.getBoundingClientRect().height);
    observer.observe(header);
    return () => observer.disconnect();
  }, [scrollRef]);
  // A new final row model (filter or snapshot) starts at the top, including when
  // the previous viewport would be beyond the end of the new result set.
  useLayoutEffect(() => {
    virtualizer.scrollToOffset(0);
  }, [rows, virtualizer]);
  const items = virtualizer.getVirtualItems();
  const first = items[0];
  const last = items.at(-1);
  return <BodyComponent {...props} rows={items.map(item => rows[item.index]!)} virtualization={{
    paddingTopPx: first ? Math.max(0, first.start - headerHeightPx) : 0,
    paddingBottomPx: last ? Math.max(0, virtualizer.getTotalSize() - (last.end - headerHeightPx)) : 0,
    columnCount,
    startIndex: first?.index ?? 0,
    measureElement: virtualizer.measureElement,
  }} />;
}
