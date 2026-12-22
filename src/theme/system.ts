import { createSystem, defaultConfig, defineConfig } from "@chakra-ui/react";
import {
  cardAnatomy,
  comboboxAnatomy,
  dialogAnatomy,
  nativeSelectAnatomy,
} from "@chakra-ui/react/anatomy";
import { brandColors, secondaryColors } from "./colors";

/**
 * App-wide Chakra v3 theme, carrying over the Saving Scheme app's design:
 * white surfaces, hairline borders, a blue primary, 12px base radius, Inter.
 *
 * - `brand` / `secondary` define the semantic steps (solid, fg, subtle, ...)
 *   that colorPalette="..." reads. Without them a solid button has no fill.
 * - `globalCss.html.colorPalette` makes brand the default palette everywhere,
 *   so plain buttons, checkboxes and focus rings match without extra props.
 * - Overriding bg/fg/border re-colors every built-in component at once.
 *
 * Light/dark follows the class set on <html> (see components/ui/color-mode.tsx).
 */
const fontStack =
  'var(--font-inter), -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';

const mode = (light: string, dark: string) => ({
  value: { _light: light, _dark: dark },
});

/** The semantic steps Chakra components read from a colorPalette. */
const palette = (name: "brand" | "secondary") => ({
  contrast: mode("white", "white"),
  fg: mode(`{colors.${name}.700}`, `{colors.${name}.300}`),
  subtle: mode(`{colors.${name}.100}`, `{colors.${name}.900}`),
  muted: mode(`{colors.${name}.200}`, `{colors.${name}.800}`),
  emphasized: mode(`{colors.${name}.300}`, `{colors.${name}.700}`),
  solid: mode(`{colors.${name}.600}`, `{colors.${name}.600}`),
  focusRing: mode(`{colors.${name}.500}`, `{colors.${name}.400}`),
  border: mode(`{colors.${name}.300}`, `{colors.${name}.700}`),
});

const config = defineConfig({
  globalCss: {
    html: { colorPalette: "brand" },
    body: { bg: "pageBg", color: "fg" },
    "*::-webkit-scrollbar": { width: "6px", height: "6px" },
    "*::-webkit-scrollbar-track": { bg: "transparent" },
    "*::-webkit-scrollbar-thumb": { bg: "scrollbar", borderRadius: "full" },
  },
  theme: {
    tokens: {
      colors: {
        brand: brandColors,
        blue: brandColors,
        secondary: secondaryColors,
      },
      fonts: {
        heading: { value: fontStack },
        body: { value: fontStack },
      },
      // In px so text stays readable while the root size in globals.css scales the rest.
      fontSizes: {
        "2xs": { value: "11px" },
        xs: { value: "12px" },
        sm: { value: "13px" },
        md: { value: "14px" },
        lg: { value: "16px" },
        xl: { value: "18px" },
        "2xl": { value: "21px" },
      },
      // 12px base radius, scaled like the reference app.
      radii: {
        sm: { value: "7px" },
        md: { value: "10px" },
        lg: { value: "12px" },
        xl: { value: "16px" },
        "2xl": { value: "20px" },
      },
    },
    semanticTokens: {
      radii: {
        l1: { value: "5px" },
        l2: { value: "{radii.md}" },
        l3: { value: "{radii.xl}" },
      },
      colors: {
        brand: palette("brand"),
        blue: palette("brand"),
        secondary: palette("secondary"),

        primary: mode("{colors.brand.600}", "{colors.brand.400}"),

        bg: {
          DEFAULT: mode("white", "#131822"),
          subtle: mode("#f9fafb", "#181e29"),
          muted: mode("#f3f4f6", "#212730"),
          emphasized: mode("#e5e7eb", "#2b323d"),
          panel: mode("white", "#131822"),
        },
        fg: {
          DEFAULT: mode("#111826", "#eceff3"),
          muted: mode("#5d636f", "#9aa2ae"),
          subtle: mode("#8b939f", "#757d89"),
        },
        border: {
          DEFAULT: mode("#e5e7eb", "#2a303b"),
          muted: mode("#eef0f3", "#222833"),
          subtle: mode("#f3f4f6", "#1c222c"),
          emphasized: mode("#d5dae3", "#3a4250"),
        },

        pageBg: mode("#fafbfd", "#0b0f18"),
        scrollbar: mode("{colors.brand.300}", "{colors.brand.800}"),
        tableHeaderBg: mode("{colors.brand.100}", "{colors.brand.900}"),
        /** Faint brand wash: row hover, active surfaces, toolbars. */
        brandTint: mode("{colors.brand.50}", "{colors.brand.900}"),

        // Light navigation rail (Sidebar.tsx): white card, primary accents.
        sidebar: {
          border: mode("{colors.brand.200}", "#2a303b"),
          fg: mode("#414857", "#c3c9d3"),
          hoverBg: mode("{colors.brand.50}", "{colors.brand.900}"),
          activeBg: mode("{colors.brand.100}", "{colors.brand.900}"),
          activeFg: mode("{colors.brand.600}", "{colors.brand.300}"),
          tileBg: mode("#f3f4f6", "#212730"),
          tileFg: mode("#5d636f", "#9aa2ae"),
        },
      },
      shadows: {
        card: mode(
          "0 1px 2px rgba(17, 24, 38, 0.04), 0 4px 20px -14px rgba(17, 24, 38, 0.2)",
          "0 1px 2px rgba(0, 0, 0, 0.4)"
        ),
        rail: mode(
          "0 1px 2px rgba(17, 24, 38, 0.05), 0 12px 32px -12px rgba(var(--app-primary-rgb, 30, 58, 138), 0.2)",
          "0 1px 2px rgba(0, 0, 0, 0.4)"
        ),
        header: mode(
          "0 8px 24px -18px rgba(var(--app-primary-rgb, 30, 58, 138), 0.4)",
          "0 1px 2px rgba(0, 0, 0, 0.4)"
        ),
        tile: { value: "0 4px 12px -4px rgba(var(--app-primary-rgb, 30, 58, 138), 0.6)" },
      },
      gradients: {
        brand: { value: "linear-gradient(135deg, var(--chakra-colors-brand-600), var(--chakra-colors-brand-500))" },
        banner: mode(
          "linear-gradient(100deg, var(--chakra-colors-brand-200), var(--chakra-colors-brand-100) 55%, var(--chakra-colors-brand-50))",
          "linear-gradient(100deg, var(--chakra-colors-brand-900), var(--chakra-colors-brand-950) 55%, var(--chakra-colors-brand-800))"
        ),
      },
    },
    recipes: {
      button: {
        variants: {
          variant: {
            solid: {
              boxShadow:
                "inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 8px 18px -10px var(--chakra-colors-color-palette-solid)",
            },
            outline: {
              bg: "bg.panel",
              borderColor: "border.emphasized",
            },
          },
        },
      },
      badge: { base: { borderRadius: "full" } },
      input: {
        variants: {
          variant: {
            outline: {
              bg: "bg.panel",
              borderColor: "border.emphasized",
              boxShadow: "0 1px 2px rgba(17, 24, 38, 0.05)",
            },
          },
        },
      },
      textarea: {
        variants: {
          variant: {
            outline: { bg: "bg.panel", borderColor: "border.emphasized" },
          },
        },
      },
    },
    slotRecipes: {
      nativeSelect: {
        slots: nativeSelectAnatomy.keys(),
        variants: {
          variant: {
            outline: {
              field: { bg: "bg.panel", borderColor: "border.emphasized" },
            },
          },
        },
      },
      combobox: {
        slots: comboboxAnatomy.keys(),
        variants: {
          variant: {
            outline: {
              input: { bg: "bg.panel", borderColor: "border.emphasized" },
            },
          },
        },
      },
      card: {
        slots: cardAnatomy.keys(),
        variants: { variant: { outline: { root: { boxShadow: "card" } } } },
      },
      dialog: {
        slots: dialogAnatomy.keys(),
        base: {
          backdrop: { bg: "rgba(13, 23, 48, 0.35)", backdropFilter: "blur(3px)" },
          positioner: { px: { base: "3", md: "4" } },
          content: { borderWidth: "1px", borderColor: "border" },
          header: {
            px: { base: "4", md: "6" },
            py: "4",
            borderBottomWidth: "1px",
            borderColor: "border",
          },
          title: { textStyle: "md" },
          body: { px: { base: "4", md: "6" }, pt: "5" },
          footer: { px: { base: "4", md: "6" }, pt: "4", borderTopWidth: "1px", borderColor: "border" },
        },
        variants: {
          placement: {
            top: {
              content: {
                "--dialog-base-margin": { base: "spacing.4", md: "spacing.16" },
              },
            },
          },
          size: { full: { positioner: { px: "0" } } },
        },
      },
    },
  },
});

export const system = createSystem(defaultConfig, config);
