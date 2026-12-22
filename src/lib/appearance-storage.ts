import { DEFAULT_THEME_ID, getThemePreset, THEME_PRESETS, themeCssVariables, type ThemeId } from "@/theme/presets";

const STORAGE_KEY = "challan.appearance";
const listeners = new Set<() => void>();
let fallback: ThemeId = DEFAULT_THEME_ID;
function getSnapshot(): ThemeId {
  if (typeof window === "undefined") return DEFAULT_THEME_ID;
  try { return getThemePreset(window.localStorage.getItem(STORAGE_KEY)).id; } catch { return fallback; }
}
export function applyTheme(id: ThemeId) {
  for (const [name, value] of Object.entries(themeCssVariables(id))) document.documentElement.style.setProperty(name, value);
}
export function setStoredTheme(id: ThemeId) {
  const next = getThemePreset(id).id;
  fallback = next;
  try { window.localStorage.setItem(STORAGE_KEY, next); } catch { /* Keep this session usable without storage. */ }
  applyTheme(next);
  listeners.forEach((listener) => listener());
}
export const appearanceStore = {
  getSnapshot,
  getServerSnapshot: (): ThemeId => DEFAULT_THEME_ID,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    const onStorage = (event: StorageEvent) => { if (event.key === STORAGE_KEY || event.key === null) listener(); };
    window.addEventListener("storage", onStorage);
    return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
  },
};
const initialVariables = Object.fromEntries(THEME_PRESETS.map((preset) => [preset.id, themeCssVariables(preset.id)]));
// Apply before hydration, just like the existing colour-mode script. Only known preset IDs are accepted.
export const APPEARANCE_INIT_SCRIPT = `(function(){try{var t=${JSON.stringify(initialVariables)};var k=localStorage.getItem("${STORAGE_KEY}");var v=Object.prototype.hasOwnProperty.call(t,k)?t[k]:t.${DEFAULT_THEME_ID};for(var p in v)document.documentElement.style.setProperty(p,v[p]);}catch(e){}})();`;
