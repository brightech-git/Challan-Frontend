import { EXPORT_FONT_FAMILY, exportFontFaces } from "./exportFonts";
import { exportTheme } from "./exportTheme";
import { exportCellStyle, rowStyleCss } from "./exportRowStyles";
import type { ExportData, ExportValue } from "../types/exportTypes";
import { exportAppearance, exportFontSize, exportRows, exportSummary, exportDateTime, exportFooterParts, exportHeaderLines, exportHeaderParts, EXPORT_TIME_ZONE } from "./exportLayout";

export const textValue = (value: ExportValue) => value == null ? "" : String(value);
export const escapeMarkup = (value: string) => value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
export const exportFooter = (data: ExportData) => data.branding ? [Object.values(exportFooterParts(data)).filter(Boolean).join(" | ")] : [];
export function safeFileName(name: string) {
  const clean = name.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").replace(/[. ]+$/, "").slice(0, 120);
  return !clean || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(clean) ? "export" : clean;
}

// Keep text beginning with a spreadsheet formula as literal text. Real numbers
// remain numeric, including zero/negative numbers; JSON/XML retain exact values.
function spreadsheetText(value: ExportValue) {
  const text = textValue(value);
  return typeof value === "string" && /^[\s]*[=+\-@\t\r\n]/.test(text) ? `'${text}` : text;
}
export function delimited(data: ExportData, delimiter = ",") {
  const quote = (value: ExportValue) => {
    const text = spreadsheetText(value);
    return /["\r\n]/.test(text) || text.includes(delimiter) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const header = data.branding ? [...exportHeaderLines(data).map((line) => [line]), ...(data.branding.logo && exportAppearance(data).companyHeader ? [["Logo", data.branding.logo.sourceUrl]] : []), [data.title], []] : [];
  const footer = data.branding ? [[], ...exportFooter(data).map((line) => [line])] : [];
  return [...header, data.columns.map((column) => column.label), ...exportRows(data), ...exportSummary(data).map((line) => [line]), ...footer].map((row) => row.map(quote).join(delimiter)).join("\r\n");
}
export function jsonDocument(data: ExportData) {
  const rows = exportRows(data).map((row) => Object.fromEntries(data.columns.map((column, index) => [column.key, row[index]])));
  const brand = data.branding;
  const view = exportAppearance(data);
  return JSON.stringify(brand ? { header: { ...(view.companyHeader ? { companyName: brand.companyName, logo: brand.logo ?? null, address: brand.address ?? [], areaCode: brand.areaCode ?? "", phone: brand.phone, email: brand.email, panNo: brand.panNo ?? "", gstNo: brand.gstNo ?? "" } : {}), title: data.title }, rows, summary: exportSummary(data),
    footer: { ...(view.printUser ? { generatedBy: brand.generatedBy } : {}), ...(view.pageNumbers ? { page: null } : {}), ...(view.printDateTime ? { dateTime: exportDateTime(brand.generatedAt), timeZone: EXPORT_TIME_ZONE } : {}) } } : rows, null, 2);
}
export function xmlDocument(data: ExportData) {
  const brand = data.branding;
  const view = exportAppearance(data);
  const header = brand && view.companyHeader ? `<header><companyName>${escapeMarkup(brand.companyName)}</companyName><logo>${escapeMarkup(brand.logo?.dataUrl ?? "")}</logo><address>${(brand.address ?? []).map((line) => `<line>${escapeMarkup(line)}</line>`).join("")}</address><areaCode>${escapeMarkup(brand.areaCode ?? "")}</areaCode><phone>${escapeMarkup(brand.phone)}</phone><email>${escapeMarkup(brand.email)}</email><panNo>${escapeMarkup(brand.panNo ?? "")}</panNo><gstNo>${escapeMarkup(brand.gstNo ?? "")}</gstNo></header>\n` : "";
  const footer = brand ? `\n<footer>${view.printUser ? `<generatedBy>${escapeMarkup(brand.generatedBy)}</generatedBy>` : ""}${view.pageNumbers ? '<page null="true"/>' : ""}${view.printDateTime ? `<dateTime>${escapeMarkup(exportDateTime(brand.generatedAt))}</dateTime><timeZone>${EXPORT_TIME_ZONE}</timeZone>` : ""}</footer>` : "";
  return `<?xml version="1.0" encoding="UTF-8"?>\n<export title="${escapeMarkup(data.title)}">\n${header}${exportRows(data).map((row) => `  <row>${data.columns.map((column, i) => row[i] == null ? `<field name="${escapeMarkup(column.key)}" null="true"/>` : `<field name="${escapeMarkup(column.key)}">${escapeMarkup(textValue(row[i]))}</field>`).join("")}</row>`).join("\n")}<summary>${exportSummary(data).map((line) => `<line>${escapeMarkup(line)}</line>`).join("")}</summary>${footer}\n</export>`;
}
export function plainText(data: ExportData) {
  const rows = [data.columns.map((column) => column.label), ...exportRows(data).map((row) => row.map(textValue))]
    .map((row) => row.map((cell) => cell.replace(/[\r\n\t]/g, " ")));
  const widths = data.columns.map((_, i) => rows.reduce((width, row) => Math.max(width, row[i].length), 0));
  const brand = data.branding;
  const header = brand && exportAppearance(data).companyHeader ? `${exportHeaderLines(data).join("\r\n")}\r\n${brand.logo ? `Logo: ${brand.logo.sourceUrl}\r\n` : ""}` : "";
  return `${header}${data.title}\r\n\r\n${rows.map((row) => row.map((cell, i) => cell.padEnd(widths[i])).join("  ")).join("\r\n")}\r\n${exportSummary(data).join("\r\n")}\r\n${exportFooter(data).join("\r\n")}`;
}
export function htmlDocument(data: ExportData, orientation = "landscape", fontFaces = exportFontFaces()) {
  const theme = exportTheme();
  const bodyRows = exportRows(data);
  // Reserve enough room for complete numbers, IDs and dates. Long prose can
  // wrap at spaces; wide reports reduce typography instead of splitting digits.
  const compactColumns = data.columns.map((column, index) =>
    /(?:^id$|id$|date|weight|wt$|rate|amount|amt$|total|value|percent|code|type|mode|status)/i.test(column.key)
    || bodyRows.every((row) => row[index] == null || typeof row[index] === "number"
      || /^[-+\d.,%/ :]+$/.test(textValue(row[index])))
  );
  const weights = data.columns.map((column, index) => {
    let longest = Math.max(...column.label.split(/\s+/).map((word) => word.length), 4);
    for (const row of bodyRows) {
      for (const line of textValue(row[index]).split(/\r?\n/)) longest = Math.max(longest, line.length);
    }
    return compactColumns[index] ? longest + 2 : Math.max(12, Math.min(38, longest));
  });
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0) || 1;
  const printablePoints = (orientation === "portrait" ? 186 : 273) * 72 / 25.4;
  const fontSize = Math.min(exportFontSize(data), printablePoints / (totalWeight * 0.56 + data.columns.length * 5));
  const padding = Math.min(5, fontSize * 0.55);
  const columnWidths = `<colgroup>${weights.map((weight) => `<col style="width:${weight / totalWeight * 100}%">`).join("")}</colgroup>`;
  const cells = (row: ExportValue[], tag: string, index = -1) => row.map((cell, column) => `<${tag}${tag === "td" && compactColumns[column] ? ' class="compact-value"' : ""}${index >= 0 ? ` style="${rowStyleCss(data, index, column)}"` : ""}>${escapeMarkup(textValue(cell))}</${tag}>`).join("");
  const view = exportAppearance(data);
  const brand = view.companyHeader ? data.branding : undefined;
  const logo = brand?.logo ? `<img alt="${escapeMarkup(brand.companyName || "Company logo")}" src="${escapeMarkup(brand.logo.dataUrl)}">` : "";
  const header = exportHeaderParts(data);
  const branding = brand ? `<div class="brand"><div class="brand-company">${logo || (header.name ? `<strong>${escapeMarkup(header.name)}</strong>` : "")}${header.addressLines.map((line) => `<span>${escapeMarkup(line)}</span>`).join("")}</div><div class="brand-contact">${header.contactRows.map((row) => `<div><span>${escapeMarkup(row.label)}</span><span>:</span><span>${escapeMarkup(row.value)}</span></div>`).join("")}</div></div>` : "";
  const titleBand = `<div class="report-title-band"><span></span><h1>${escapeMarkup(data.title)}</h1><small>${exportSummary(data).map(escapeMarkup).join(" · ")}</small></div>`;
  const foot = exportFooterParts(data);
  const footer = `<tfoot><tr><td colspan="${data.columns.length}" class="report-footer"><div class="footer-line"><span>${escapeMarkup(foot.left)}</span><span>${escapeMarkup(foot.center)}</span><span>${escapeMarkup(foot.right)}</span></div></td></tr></tfoot>`;
  // CSS strings need separate escaping from HTML text, including </style>.
  const cssString = (text: string) => `"${text.replace(/[\\"\r\n<>]/g, (character) => `\\${character.charCodeAt(0).toString(16)} `)}"`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeMarkup(data.title)}</title><style>${fontFaces}
    @page{size:A4 ${orientation === "portrait" ? "portrait" : "landscape"};margin:12mm 12mm 16mm;
    @top-left{content:none}@top-right{content:none}
    @bottom-left{content:${cssString(foot.left)};font:8pt "${EXPORT_FONT_FAMILY}"}
    @bottom-center{content:${view.pageNumbers ? '"Page " counter(page) " of " counter(pages)' : '""'};font:8pt "${EXPORT_FONT_FAMILY}"}
    @bottom-right{content:${cssString(foot.right)};font:8pt "${EXPORT_FONT_FAMILY}"}}
    body{font:${exportFontSize(data)}pt "${EXPORT_FONT_FAMILY}",serif;color:${theme.text};margin:24px}h1{font-size:15px;margin:0;font-weight:700;line-height:1.4}table{border-collapse:collapse;box-sizing:border-box;width:calc(100% - 2px);max-width:calc(100% - 2px);margin-inline:1px;table-layout:fixed}th,td{border:${view.borders ? `1px solid ${theme.border}` : "0"};padding:6px 8px;text-align:left;box-sizing:border-box;min-width:0;white-space:pre-wrap;word-break:normal;overflow-wrap:break-word;line-height:1.45}th{background:${view.colors ? theme.header : theme.paper};font-weight:${view.boldHeadings ? "700" : "400"}}thead{display:${view.repeatHeader ? "table-header-group" : "table-row-group"}}tr{break-inside:avoid}small{color:${theme.text}}.report-header,.report-footer{border:0;padding:0 0 10px}.report-header{text-align:center}.report-title-band{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;padding:8px 10px;border-top:1px solid ${theme.border};border-bottom:1px solid ${theme.border};background:${view.colors ? theme.stripe : theme.paper}}.report-title-band small{font-size:10px;text-align:right}.report-footer{padding-top:10px;border-top:1px solid ${theme.border};font-size:10px}.footer-line{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;white-space:nowrap}.footer-line span:last-child{text-align:right}.brand{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,34%);align-items:start;gap:12px;padding:0 0 7px}.brand-company{text-align:left;overflow-wrap:anywhere}.brand-contact{display:grid;grid-template-columns:34px 5px minmax(0,1fr);column-gap:4px;text-align:left;overflow-wrap:anywhere}.brand-contact>div{display:contents}.brand strong{display:block;font-size:20px;line-height:1.25;letter-spacing:.3px}.brand span{display:block;font-size:10px;line-height:1.35}.brand img{display:block;width:260px;max-width:100%;height:auto;margin-bottom:4px}
    /* Keep preview and print on the same physical page width. In particular,
       a narrow preview viewport must not dictate printed column widths. */
    body{font-family:Arial,Helvetica,sans-serif;font-size:${fontSize}pt;width:${orientation === "portrait" ? 186 : 273}mm;max-width:none;margin:12px auto}
    table{width:100%;max-width:none}
    th,td{padding:${padding}pt ${padding * 0.7}pt;line-height:1.3;overflow-wrap:normal;word-break:normal}
    th{white-space:normal;background:${view.colors ? theme.header : theme.paper};color:${view.colors ? theme.headerText : theme.text}}
    td{white-space:normal;overflow-wrap:anywhere}
    td.compact-value{white-space:nowrap;overflow-wrap:normal;word-break:normal}
    tbody tr:nth-child(even){background:${view.colors ? theme.stripe : "transparent"}}
    @media print{body{margin:0;print-color-adjust:exact;-webkit-print-color-adjust:exact}tfoot{display:none}}
    </style></head><body><header class="report-header">${branding}${titleBand}</header><table>${columnWidths}<thead><tr>${cells(data.columns.map((column) => column.label), "th")}</tr></thead><tbody>${exportRows(data).map((row, index) => `<tr style="${rowStyleCss(data, index)}">${cells(row, "td", index)}</tr>`).join("")}</tbody>${footer}</table></body></html>`;
}
export function rtfDocument(data: ExportData, orientation = "landscape") {
  const rtf = (text: string) => text.replace(/[\\{}\n\r\t\u0080-\uffff]/g, (character) => {
    if (character === "\n") return "\\line ";
    if (character === "\r") return "";
    if (character === "\t") return "\\tab ";
    const code = character.charCodeAt(0);
    return code >= 128 ? `\\u${code > 32767 ? code - 65536 : code}?` : `\\${character}`;
  });
  const view = exportAppearance(data);
  const contentWidth = orientation === "portrait" ? 10400 : 14500;
  const cellWidth = Math.floor(contentWidth / data.columns.length);
  const palette = [...new Set(data.rows.flatMap((_, index) => data.columns.flatMap((_, column) => { const style = exportCellStyle(data, index, column); return [style.color, style.background].filter((value): value is string => !!value); })))];
  const colorIndex = (value: string) => palette.indexOf(value) + 2;
  const paletteRtf = palette.map((value) => `\\red${parseInt(value.slice(1, 3), 16)}\\green${parseInt(value.slice(3, 5), 16)}\\blue${parseInt(value.slice(5, 7), 16)};`).join("");
  const row = (values: ExportValue[], heading = false, index = -1) => {
    const styles = data.columns.map((_, column) => exportCellStyle(data, index, column));
    return `\\trowd${heading && view.repeatHeader ? "\\trhdr" : ""}${data.columns.map((_, i) => { const style = styles[i]; return `${view.borders ? "\\clbrdrt\\brdrs\\clbrdrl\\brdrs\\clbrdrb\\brdrs\\clbrdrr\\brdrs" : ""}${heading && view.colors ? "\\clcbpat1" : style.background ? `\\clcbpat${colorIndex(style.background)}` : ""}\\cellx${(i + 1) * cellWidth}`; }).join("")} ${values.map((value, column) => { const style = styles[column]; return `\\intbl {${(heading ? view.boldHeadings : style.bold) ? "\\b " : ""}${style.color ? `\\cf${colorIndex(style.color)} ` : ""}${rtf(textValue(value))}}\\cell `; }).join("")}\\row\n`;
  };
  const brand = view.companyHeader ? data.branding : undefined;
  const logo = brand?.logo;
  const logoWidth = logo ? Math.min(4200, 1080 * logo.width / logo.height) : 0;
  const logoHeight = logo ? Math.round(logoWidth * logo.height / logo.width) : 0;
  const picture = logo ? `{\\pict\\${logo.dataUrl.startsWith("data:image/png") ? "pngblip" : "jpegblip"}\\picwgoal${Math.round(logoWidth)}\\pichgoal${logoHeight} ${Array.from(atob(logo.dataUrl.split(",")[1]), (c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join("")}}\\par ` : "";
  const parts = exportHeaderParts(data);
  const centerEnd = Math.round(contentWidth * .66);
  const header = brand ? `\\titlepg{\\headerf\\trowd\\trleft0\\cellx${centerEnd}\\cellx${contentWidth}\\intbl\\ql ${picture || (parts.name ? `\\fs28\\b ${rtf(parts.name)}\\b0\\line ` : "")}\\fs16 ${rtf(parts.address)}\\cell\\pard\\intbl\\ql\\tql\\tx550\\tql\\tx700\\fs16 ${parts.contactRows.map((row) => `${rtf(row.label)}\\tab :\\tab ${rtf(row.value)}`).join("\\line ")}\\cell\\row\\pard\\par}` : "";
  const foot = exportFooterParts(data);
  const footerContent = `\\pard\\fs16\\tqc\\tx${contentWidth / 2}\\tqr\\tx${contentWidth} ${rtf(foot.left)}\\tab ${view.pageNumbers ? 'Page {\\field{\\*\\fldinst PAGE}{\\fldrslt 1}}' : ""}\\tab ${rtf(foot.right)}\\par`;
  const footer = `{\\footer${footerContent}}${brand ? `{\\footerf${footerContent}}` : ""}`;
  const paper = orientation === "portrait" ? "\\paperw11906\\paperh16838" : "\\landscape\\paperw16838\\paperh11906";
  const addressLines = parts.addressLines.reduce((count, line) => count + Math.ceil(line.length / Math.max(20, centerEnd / 90)), 0);
  const headerHeight = Math.max(1100, addressLines * 200 + (logo ? logoHeight + 600 : 800), parts.contacts.length * 200 + 400);
  return `{\\rtf1\\ansi\\uc1\\deff0{\\fonttbl{\\f0 ${EXPORT_FONT_FAMILY};}}{\\colortbl;\\red237\\green242\\blue250;${paletteRtf}}${paper}\\margl720\\margr720\\margt${headerHeight}\\margb720\\headery360\\footery360\\fs${exportFontSize(data) * 2}${header}${footer}\\pard\\qc\\brdrt\\brdrs\\brdrw10\\brdrb\\brdrs\\brdrw10\\sb80\\sa80\\b ${rtf(data.title)}\\b0\\fs16  ${exportSummary(data).map(rtf).join(" | ")}\\par\\pard\\fs${exportFontSize(data) * 2}\n${row(data.columns.map((column) => column.label), true)}${exportRows(data).map((values, index) => row(values, false, index)).join("")}}`;
}
