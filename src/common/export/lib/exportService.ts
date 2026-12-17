import type { ExportData, ExportFormat, ExportSettings } from "../types/exportTypes";
import { delimited, htmlDocument, jsonDocument, plainText, rtfDocument, safeFileName, xmlDocument } from "./exportSerializers";
import { embeddedExportFontFaces } from "./exportFonts";
import { printReport } from "./printReport";

function download(content: string | Uint8Array, mime: string, name: string) {
  const part = typeof content === "string" ? content : new Uint8Array(content).buffer;
  const url = URL.createObjectURL(new Blob([part], { type: mime }));
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = name;
  document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function exportDocument(data: ExportData, format: ExportFormat, settings: ExportSettings) {
  if (!data.columns.length || !data.rows.length) throw new Error("Choose at least one column and a row scope containing records.");
  const file = safeFileName(settings.fileName);
  switch (format) {
    case "xlsx": {
      const { excelDocument } = await import("./exportExcel");
      download(await excelDocument(data), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", `${file}.xlsx`); break;
    }
    case "pdf": {
      const { pdfDocument } = await import("./exportPdf");
      download(await pdfDocument(data, settings), "application/pdf", `${file}.pdf`); break;
    }
    case "csv": download(`\ufeff${delimited(data)}`, "text/csv;charset=utf-8", `${file}.csv`); break;
    case "tsv": download(`\ufeff${delimited(data, "\t")}`, "text/tab-separated-values;charset=utf-8", `${file}.tsv`); break;
    case "txt": download(`\ufeff${plainText(data)}`, "text/plain;charset=utf-8", `${file}.txt`); break;
    case "json": download(jsonDocument(data), "application/json;charset=utf-8", `${file}.json`); break;
    case "xml": download(xmlDocument(data), "application/xml;charset=utf-8", `${file}.xml`); break;
    case "html": download(htmlDocument(data, settings.orientation, await embeddedExportFontFaces()), "text/html;charset=utf-8", `${file}.html`); break;
    case "rtf": download(rtfDocument(data, settings.orientation), "application/rtf", `${file}.rtf`); break;
    case "copy":
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable. Download TSV instead.");
      await navigator.clipboard.writeText(delimited(data, "\t")); break;
    case "print":
      await printReport(htmlDocument(data, settings.orientation, await embeddedExportFontFaces()));
      break;
  }
}
