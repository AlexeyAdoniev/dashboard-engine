import { useEffect, useMemo, useState } from 'react';
import { functionalUpdate, type RowSelectionState, type Updater } from '@tanstack/react-table';
import type { DashboardSnapshot } from '../contracts';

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
    const selectedId = Object.keys(selection.ids).find(id => selection.ids[id]);
    return selectedId !== undefined && snapshot.rows.some(row => String(row[snapshot.schema.rowIdField]) === selectedId)
      ? selection.ids : emptySelection;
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
