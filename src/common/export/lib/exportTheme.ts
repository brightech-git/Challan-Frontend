import { brandColors } from "../../../theme/colors";

/** Resolve app tokens before exporting: isolated print frames have no Chakra CSS. */
function themeColor(token: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return fallback;
  context.fillStyle = fallback;
  context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(`--chakra-colors-${token}`).trim() || fallback;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

export function exportTheme() {
  return {
    header: themeColor("brand-solid", brandColors[600].value),
    headerText: themeColor("brand-contrast", "#ffffff"),
    stripe: themeColor("brand-50", brandColors[50].value),
    total: themeColor("brand-100", brandColors[100].value),
    border: themeColor("brand-200", brandColors[200].value),
    text: themeColor("brand-950", brandColors[950].value),
    paper: "#ffffff",
  };
}

export const colorRgb = (hex: string): [number, number, number] =>
  [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
