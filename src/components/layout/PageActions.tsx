"use client";

import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** The spot in the page's title banner that PageActions renders into. */
export const PageActionsContext = createContext<HTMLElement | null>(null);

/** Puts a page's main buttons (e.g. Add New) on the right of its title banner. */
export function PageActions({ children }: { children: ReactNode }) {
  const target = useContext(PageActionsContext);
  return target && createPortal(children, target);
}
