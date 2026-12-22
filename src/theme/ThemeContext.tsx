"use client";

import { createContext, useContext, useLayoutEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { appearanceStore, applyTheme, setStoredTheme } from "@/lib/appearance-storage";
import { getThemePreset, type ThemeId, type ThemePreset } from "./presets";

interface AppThemeContextValue {
  themeId: ThemeId;
  theme: ThemePreset;
  setTheme: (id: ThemeId) => void;
}
const AppThemeContext = createContext<AppThemeContextValue | null>(null);
export function AppThemeProvider({ children }: { children: ReactNode }) {
  const themeId = useSyncExternalStore(appearanceStore.subscribe, appearanceStore.getSnapshot, appearanceStore.getServerSnapshot);
  useLayoutEffect(() => { applyTheme(themeId); }, [themeId]);
  const value = useMemo(() => ({ themeId, theme: getThemePreset(themeId), setTheme: setStoredTheme }), [themeId]);
  return <AppThemeContext value={value}>{children}</AppThemeContext>;
}
export function useAppTheme() {
  const context = useContext(AppThemeContext);
  if (!context) throw new Error("useAppTheme must be used within AppThemeProvider");
  return context;
}
