/**
 * App brand scale with #1E3A8A as the requested primary colour.
 * Lighter and darker steps support highlights, hover states and dark mode.
 *
 * Both scales anchor the base hex at the 600 step (Chakra's own
 * convention). `brand` also replaces Chakra's built-in "blue" in
 * ./system.ts, so colorPalette="blue" and "brand" are the same color.
 *
 * Keep these as hex: html2canvas (receipt PDF download) can't parse
 * oklch() or color-mix().
 */
export const brandColors = {
  50: { value: "#f2f5fc" },
  100: { value: "#e5ebf8" },
  200: { value: "#c8d4ee" },
  300: { value: "#a4b7e2" },
  400: { value: "#7892cc" },
  500: { value: "#4f6bb5" },
  600: { value: "#1E3A8A" }, // primary
  700: { value: "#1a3278" },
  800: { value: "#162a65" },
  900: { value: "#11204d" },
  950: { value: "#0b1533" },
};

export const secondaryColors = {
  50: { value: "#f1f7f6" },
  100: { value: "#ddeceb" },
  200: { value: "#b7d6d4" },
  300: { value: "#87bab6" },
  400: { value: "#529c97" },
  500: { value: "#2c867f" },
  600: { value: "#0f766e" }, // secondary
  700: { value: "#0c615a" },
  800: { value: "#0a4c46" },
  900: { value: "#073633" },
  950: { value: "#042321" },
};
