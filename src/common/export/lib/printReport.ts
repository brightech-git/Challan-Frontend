import { EXPORT_FONT_FAMILY } from "./exportFonts";

/** Print an isolated report without opening a visible report tab/window. */
export async function printReport(html: string, validate?: (document: Document) => void): Promise<void> {
  const frame = document.createElement("iframe");
  frame.title = "Print report";
  frame.setAttribute("aria-hidden", "true");
  Object.assign(frame.style, { position: "fixed", left: "-10000px", top: "0", width: "1100px", height: "800px", border: "0", pointerEvents: "none" });
  const loaded = new Promise<void>((resolve, reject) => {
    frame.addEventListener("load", () => resolve(), { once: true });
    frame.addEventListener("error", () => reject(new Error("The print document could not load. Please retry.")), { once: true });
  });
  frame.srcdoc = html;
  document.body.append(frame);
  try {
    await loaded;
    const target = frame.contentWindow;
    if (!target) throw new Error("Printing is unavailable in this browser.");
    validate?.(target.document);
    await Promise.all(Array.from(target.document.images).map((image) => image.decode()));
    await Promise.all([target.document.fonts.load(`10px "${EXPORT_FONT_FAMILY}"`), target.document.fonts.load(`700 10px "${EXPORT_FONT_FAMILY}"`)]);
    await target.document.fonts.ready;
    target.addEventListener("afterprint", () => frame.remove(), { once: true });
    target.focus();
    target.print();
  } catch (error) {
    frame.remove();
    throw error;
  }
}
