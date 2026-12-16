/**
 * Brand color scales, matched to the Saving Scheme app's default
 * "Ocean command" preset so both products share one look:
 *   primary (brand)  #2f67ff
 *   accent tint      #eaf1ff  (brand.100)
 *   deep navy        #0d1730  (brand.950)
 *
 * Both scales anchor the base hex at the 600 step (Chakra's own
 * convention). `brand` also replaces Chakra's built-in "blue" in
 * ./system.ts, so colorPalette="blue" and "brand" are the same color.
 *
 * Keep these as hex: html2canvas (receipt PDF download) can't parse
 * oklch() or color-mix().
 */
export const brandColors = {
  50: { value: "#f5f8ff" },
  100: { value: "#eaf1ff" },
  200: { value: "#d0deff" },
  300: { value: "#a6c0ff" },
  400: { value: "#6594fa" },
  500: { value: "#4a7dff" },
  600: { value: "#2f67ff" }, // primary
  700: { value: "#1f52e0" },
  800: { value: "#1c44b5" },
  900: { value: "#1a3272" },
  950: { value: "#0d1730" },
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
