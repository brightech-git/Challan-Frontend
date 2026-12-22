import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Provider } from "@/components/ui/provider";
import { InlineScript } from "@/components/ui/inline-script";
import { THEME_INIT_SCRIPT } from "@/lib/theme-storage";
import { APPEARANCE_INIT_SCRIPT } from "@/lib/appearance-storage";
import "./globals.css";

// Self-hosted at build time; supplies the app-wide Chakra and Tailwind font.
// public/fonts/Poppins is still needed by the logistics PDF export.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Challan",
  description: "Challan management",
  icons: {
    icon: "/icon-rounded.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} h-full antialiased`}
    >
      <head>
        {/* Sets the light/dark class on <html> before first paint, so
            there's no flash of the wrong theme. See
            components/ui/color-mode.tsx and lib/theme-storage.ts. */}
        <InlineScript html={`${THEME_INIT_SCRIPT};${APPEARANCE_INIT_SCRIPT}`} />
      </head>
      <body className="min-h-full flex flex-col">
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
