"use client";

import { useState } from "react";

/** State of a master page's entry dialog: closed, a new record, or the record being edited. */
export function useMasterDialog<T>() {
  const [state, setState] = useState<{ open: boolean; record: T | null; version: number }>({
    open: false,
    record: null,
    version: 0,
  });
  const set = (open: boolean, record: T | null) =>
    setState(({ version }) => ({ open, record, version: version + 1 }));

  return {
    open: state.open,
    editing: state.record,
    /** The dialog's key: changes whenever the form should start fresh. */
    version: state.version,
    create: () => set(true, null),
    edit: (record: T) => set(true, record),
    close: () => set(false, null),
  };
}
