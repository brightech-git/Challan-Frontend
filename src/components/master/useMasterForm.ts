"use client";

import { useState } from "react";

/** State of a master page's entry form: which record it edits, or none for a new one. */
export function useMasterForm<T>() {
  const [state, setState] = useState<{ record: T | null; version: number }>({ record: null, version: 0 });
  // A new version gives the page a fresh form.
  const open = (record: T | null) => setState(({ version }) => ({ record, version: version + 1 }));

  return {
    editing: state.record,
    version: state.version,
    edit: (record: T) => {
      open(record);
      // The form is above the list on narrow screens.
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    /** Back to an empty form, after saving or on Exit. */
    reset: () => open(null),
  };
}
