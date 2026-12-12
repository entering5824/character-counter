import { useEffect, useId, useRef, useState } from "react";
import { applyCharacterImport, previewCharacterImport } from "@/shared/api/catalogApi.js";
import Drawer from "@/shared/components/Drawer.jsx";
import CharacterImportPreviewTable from "./CharacterImportPreviewTable.jsx";

const TEMPLATE = "game,name,slug,pool,element,equipment.slug,equipment.name,rarity,order,active\nzzz,Anby Demara,anby-demara,standard,Electric,demara-battery-mark-ii,Demara Battery Mark II,A,10,true\n";

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && !cell.trim()) {
      quoted = true;
    } else if (character === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (character === "\n") {
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else if (character !== "\r") {
      cell += character;
    }
  }
  if (quoted) throw new Error("CSV có dấu ngoặc kép chưa đóng.");
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  const headers = (rows.shift() ?? []).map((header) => header.replace(/^\uFEFF/, "").trim());
  return rows.map((cells) => Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""])));
}

function parseRows(text) {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) return JSON.parse(trimmed);
  return parseCsv(trimmed);
}

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob([TEMPLATE], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "mau-import-nhan-vat.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export default function CharacterImportDialog({ gameId, open, onClose, onApplied }) {
  const titleId = useId();
  const closeRef = useRef(null);
  const [mode, setMode] = useState("upsert");
  const [text, setText] = useState("");
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const requestClose = () => {
    if (!busy) onClose();
  };

  useEffect(() => {
    if (open) return;
    setMode("upsert");
    setText("");
    setPreview(null);
    setError("");
    setBusy(false);
  }, [open]);

  if (!open) return null;

  const readFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setText(await file.text());
      setPreview(null);
      setError("");
    } catch {
      setError("Không thể đọc tệp đã chọn.");
    }
  };

  const runPreview = async () => {
    setBusy(true);
    setError("");
    try {
      const rows = parseRows(text);
      if (rows.length > 250) throw new Error("Mỗi lần import chỉ hỗ trợ tối đa 250 dòng.");
      setPreview(await previewCharacterImport({ game: gameId, mode, rows }));
    } catch (nextError) {
      setError(nextError.message || "Không thể xem trước dữ liệu import.");
    } finally {
      setBusy(false);
    }
  };

  const apply = async () => {
    if (!preview) return;
    setBusy(true);
    setError("");
    try {
      const rows = parseRows(text);
      await applyCharacterImport({ game: gameId, mode, rows, previewHash: preview.previewHash, operationId: `import-${Date.now()}-${Math.random().toString(16).slice(2)}`, confirm: true });
      onApplied();
    } catch (nextError) {
      setError(nextError.message || "Không thể áp dụng dữ liệu import.");
    } finally {
      setBusy(false);
    }
  };

  const hasErrors = preview?.rows?.some((row) => row.errors?.length);

  return (
    <Drawer open={open} onClose={requestClose} initialFocusRef={closeRef} labelledBy={titleId} panelClassName="cc-settings-drawer">
        <div className="cc-settings-drawer__header">
          <div><h2 id={titleId}>Import nhân vật</h2><p className="cc-form-hint">Dán CSV hoặc mảng JSON, tối đa 250 dòng mỗi lần.</p></div>
          <button ref={closeRef} type="button" className="cc-icon-close" aria-label={busy ? "Đang xử lý, không thể đóng" : "Đóng import"} onClick={requestClose} disabled={busy}>×</button>
        </div>
        <div className="flex flex-wrap gap-2"><label className="cc-setting-action cursor-pointer">Chọn tệp CSV/JSON<input className="sr-only" type="file" accept=".csv,.json,text/csv,application/json" onChange={readFile} /></label><button type="button" className="cc-setting-action" onClick={downloadTemplate}>Tải tệp mẫu</button></div>
        <label className="cc-form-label">Cách cập nhật<select className="cc-select" value={mode} onChange={(event) => { setMode(event.target.value); setPreview(null); }}><option value="create">Chỉ tạo mới</option><option value="upsert">Tạo mới hoặc cập nhật theo mã nhân vật</option><option value="update">Chỉ cập nhật nhân vật có sẵn</option></select></label>
        <label className="cc-form-label">Dữ liệu CSV hoặc JSON<textarea className="cc-input" rows={10} value={text} onChange={(event) => { setText(event.target.value); setPreview(null); }} placeholder="Dán dữ liệu theo mẫu đã tải xuống" /></label>
        {error ? <div className="cc-form-errors" role="alert">{error}</div> : null}
        <CharacterImportPreviewTable key={preview?.previewHash || "empty"} rows={preview?.rows ?? []} />
        <div className="cc-character-crud-form__actions cc-character-crud-form__actions--sticky"><button type="button" className="cc-setting-action" onClick={runPreview} disabled={busy || !text.trim()}>{busy ? "Đang xử lý…" : "Xem trước"}</button><button type="button" className="cc-setting-action cc-setting-action--primary" onClick={apply} disabled={busy || !preview || hasErrors}>Áp dụng</button></div>
    </Drawer>
  );
}
