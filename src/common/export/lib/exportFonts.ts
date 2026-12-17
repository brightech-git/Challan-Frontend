export const EXPORT_FONT_FAMILY = "Times New Roman";
export const EXPORT_FONT_FILES = {
  regular: "/fonts/times-new-roman/regular.ttf",
  bold: "/fonts/times-new-roman/bold.ttf",
} as const;

export function exportFontFaces(regular = EXPORT_FONT_FILES.regular as string, bold = EXPORT_FONT_FILES.bold as string) {
  return [[regular, 400], [bold, 700]].map(([url, weight]) => `@font-face{font-family:"${EXPORT_FONT_FAMILY}";src:url("${url}") format("truetype");font-weight:${weight};font-style:normal}`).join("");
}

/** Inline local fonts so downloaded HTML and browser printing do not need a network. */
export async function embeddedExportFontFaces() {
  const sources = await Promise.all(Object.values(EXPORT_FONT_FILES).map(async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`The local ${EXPORT_FONT_FAMILY} font could not load. Please retry.`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = "";
    for (let index = 0; index < bytes.length; index += 8192) binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
    return `data:font/ttf;base64,${btoa(binary)}`;
  }));
  return exportFontFaces(sources[0], sources[1]);
}
