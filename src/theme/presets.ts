import { brandColors } from "./colors";

export const DEFAULT_THEME_ID = "navy";
export const THEME_PRESETS = [
  { id: "navy", name: "Classic Navy", primary: "#1E3A8A", description: "Your default navy theme" },
  { id: "ocean", name: "Ocean Blue", primary: "#1D4ED8", description: "Clear blue accents" },
  { id: "teal", name: "Teal", primary: "#0F766E", description: "Calm teal accents" },
  { id: "emerald", name: "Emerald", primary: "#047857", description: "Deep green accents" },
  { id: "violet", name: "Violet", primary: "#6D28D9", description: "Rich violet accents" },
  { id: "rose", name: "Rose", primary: "#BE185D", description: "Warm rose accents" },
  { id: "amber", name: "Amber", primary: "#92400E", description: "Earthy amber accents" },
  { id: "slate", name: "Slate", primary: "#334155", description: "Subtle slate accents" },
] as const;
export type ThemeId = typeof THEME_PRESETS[number]["id"];
export type ThemePreset = typeof THEME_PRESETS[number];

export function getThemePreset(id?: string | null): ThemePreset {
  return THEME_PRESETS.find((preset) => preset.id === id) ?? THEME_PRESETS[0];
}
function mix(hex: string, target: number, ratio: number): string {
  const value = parseInt(hex.slice(1), 16);
  return `#${[16, 8, 0].map((shift) => Math.round(((value >> shift) & 255) * (1 - ratio) + target * ratio).toString(16).padStart(2, "0")).join("")}`;
}
export function themeScale(preset: ThemePreset): Record<number, string> {
  if (preset.id === DEFAULT_THEME_ID) return Object.fromEntries(Object.entries(brandColors).map(([step, token]) => [step, token.value]));
  return {
    50: mix(preset.primary, 255, 0.96), 100: mix(preset.primary, 255, 0.90),
    200: mix(preset.primary, 255, 0.78), 300: mix(preset.primary, 255, 0.60),
    400: mix(preset.primary, 255, 0.40), 500: mix(preset.primary, 255, 0.18),
    600: preset.primary, 700: mix(preset.primary, 0, 0.15), 800: mix(preset.primary, 0, 0.30),
    900: mix(preset.primary, 0, 0.48), 950: mix(preset.primary, 0, 0.65),
  };
}
export function themeCssVariables(id: ThemeId): Record<string, string> {
  const preset = getThemePreset(id), scale = themeScale(preset);
  const result: Record<string, string> = {};
  for (const [step, color] of Object.entries(scale)) {
    result[`--chakra-colors-brand-${step}`] = color;
    result[`--chakra-colors-blue-${step}`] = color;
  }
  const primary = parseInt(preset.primary.slice(1), 16);
  result["--app-primary-rgb"] = [16, 8, 0].map((shift) => (primary >> shift) & 255).join(", ");
  return result;
}
