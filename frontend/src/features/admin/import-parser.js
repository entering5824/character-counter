import { translate } from "../../shared/i18n/language.js";
export function parseImportRows(text) {
  const input = text.trim();
  if (!input) throw new Error(translate("Chưa có dữ liệu import."));
  if (input.startsWith("[")) {
    const rows = JSON.parse(input);
    if (!Array.isArray(rows)) throw new Error(translate("JSON phải là một mảng."));
    return rows;
  }
  const table = []; let row = []; let cell = ""; let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') { cell += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && !cell.trim()) quoted = true;
    else if (char === ",") { row.push(cell.trim()); cell = ""; }
    else if (char === "\n") { row.push(cell.trim()); if (row.some(Boolean)) table.push(row); row = []; cell = ""; }
    else if (char !== "\r") cell += char;
  }
  if (quoted) throw new Error(translate("CSV có dấu ngoặc kép chưa đóng."));
  row.push(cell.trim()); if (row.some(Boolean)) table.push(row);
  const headers = (table.shift() || []).map((value) => value.replace(/^\uFEFF/, "").trim());
  if (!headers.includes("name") || new Set(headers).size !== headers.length || headers.some((value) => !value)) throw new Error(translate("CSV cần cột name và không được có tiêu đề trùng hoặc trống."));
  if (table.some((cells) => cells.length !== headers.length)) throw new Error(translate("Số cột CSV không khớp tiêu đề."));
  return table.map((cells) => Object.fromEntries(headers.map((header, index) => [header, cells[index]])));
}
