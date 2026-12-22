import { useEffect, useMemo, useState } from 'react';
import { functionalUpdate, type RowSelectionState, type Updater } from '@tanstack/react-table';
import type { DashboardSnapshot } from '../../contracts';

interface RowSelectionOptions {
  snapshot: DashboardSnapshot | undefined;
  selectionScope: string;
  isRowActionsEnabled: boolean;
}

const emptySelection: RowSelectionState = {};

export function useRowSelection({ snapshot, selectionScope, isRowActionsEnabled }: RowSelectionOptions) {
  const [selection, setSelection] = useState<{ scope: string; ids: RowSelectionState }>(() => ({
    scope: selectionScope, ids: emptySelection,
  }));
  const rowSelection = useMemo(() => {
    if (!isRowActionsEnabled || selection.scope !== selectionScope || !snapshot) return emptySelection;
    const availableIds = new Set(snapshot.rows.map(row => String(row[snapshot.schema.rowIdField])));
    const selectedIds = Object.keys(selection.ids).filter(id => selection.ids[id]);
    const remainingIds = selectedIds.filter(id => availableIds.has(id));
    return remainingIds.length === selectedIds.length
      ? selection.ids : Object.fromEntries(remainingIds.map(id => [id, true as const]));
  }, [isRowActionsEnabled, selection, selectionScope, snapshot]);
  // Prune removed IDs so a later snapshot cannot silently reselect a reintroduced row.
  useEffect(() => {
    setSelection(previous => previous.scope === selectionScope && previous.ids === rowSelection
      ? previous : { scope: selectionScope, ids: rowSelection });
  }, [selectionScope, rowSelection]);

  return {
    rowSelection,
    onRowSelectionChange: (updater: Updater<RowSelectionState>) => setSelection({
      scope: selectionScope, ids: functionalUpdate(updater, rowSelection),
    }),
  };
}
