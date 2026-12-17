import { ReactNode } from "react";

export interface ColumnConfig<T> {
  key: string;
  header: string;
  /** Custom cell renderer; defaults to String(row[key]). */
  render?: (row: T) => ReactNode;
  /** Raw value used by exports when the cell is a custom component. */
  exportValue?: (row: T) => string | number | boolean | null;
  align?: "left" | "right" | "center";
}
