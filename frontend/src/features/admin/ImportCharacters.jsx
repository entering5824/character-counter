import { useEffect, useState } from "react";
import { request } from "../../shared/management/api.js";
import { parseImportRows } from "./import-parser.js";

export default function ImportCharacters({ token, game, onClose, onApplied, onDraftState }) {
  const [text, setText] = useState("");
  const [mode, setMode] = useState("upsert");
  const [preview, setPreview] = useState(null);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    function warn(event) { if (text.trim()) { event.preventDefault(); event.returnValue = ""; } }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [text]);
  useEffect(() => {
    onDraftState?.({ dirty: Boolean(text.trim()), saving: busy });
    return () => onDraftState?.({ dirty: false, saving: false });
  }, [text, busy, onDraftState]);
  function close() { if (!busy) onClose(); }
  async function showPreview() {
    setError(""); setPreview(null); setRows(null);
    try {
      const parsed = parseImportRows(text);
      if (!parsed.length || parsed.length > 250) throw new Error("Mỗi lần import cần từ 1 đến 250 dòng.");
      setBusy(true);
      const result = await request("/api/settings/characters/import/preview", { token, method: "POST", body: { game, mode, rows: parsed } });
      setRows(parsed); setPreview(result);
    } catch (failure) { setError(failure.message || "Không xem trước được dữ liệu."); }
    finally { setBusy(false); }
  }
  async function apply() {
    if (!preview || !rows || preview.summary.errors || busy || !window.confirm(`Áp dụng ${preview.summary.total} dòng cho ${game.toUpperCase()}?`)) return;
    setBusy(true); setError("");
    let applied = false;
    try { await request("/api/settings/characters/import/apply", { token, method: "POST", body: { game, mode, rows, previewHash: preview.previewHash, confirm: true } }); applied = true; }
    catch (failure) { setPreview(null); setError(failure.status === 409 ? "Dữ liệu đã thay đổi. Hãy xem trước lại trước khi áp dụng." : "Không áp dụng được dữ liệu. Hãy xem trước lại."); }
    finally { setBusy(false); }
    if (applied) {
      setText(""); setPreview(null); setRows(null);
      onDraftState?.({ dirty: false, saving: false });
      onApplied();
    }
  }
  async function readFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 1048576) { setError("Tệp không được lớn hơn 1 MB."); return; }
    try { setText(await file.text()); setPreview(null); setRows(null); setError(""); }
    catch { setError("Không đọc được tệp."); }
  }
  return <section className="editor import-editor"><button className="admin-link" type="button" disabled={busy} onClick={close}>← Danh sách nhân vật</button><div className="editor-heading"><h2>Import nhân vật · {game.toUpperCase()}</h2><p>Dán CSV hoặc mảng JSON; tối đa 250 dòng. Xem trước trước khi áp dụng.</p></div><div className="editor-fields"><label>Chọn file CSV/JSON<input type="file" accept=".csv,.json,text/csv,application/json" disabled={busy} onChange={readFile} /></label><label>Chế độ<select value={mode} disabled={busy} onChange={(event) => { setMode(event.target.value); setPreview(null); }}><option value="upsert">Tạo mới hoặc cập nhật</option><option value="create">Chỉ tạo mới</option><option value="update">Chỉ cập nhật</option></select></label><label className="import-text">Dữ liệu CSV hoặc JSON<textarea rows="10" value={text} disabled={busy} onChange={(event) => { setText(event.target.value); setPreview(null); }} placeholder={'name,slug,pool\nVí dụ,vi-du,limited'} /></label></div>{error && <p role="alert" className="admin-error">{error}</p>}{preview && <section className="management-section"><h3>Xem trước · {preview.summary.total} dòng · {preview.summary.errors} lỗi</h3><div className="accounts-scroll"><table><thead><tr><th>Dòng</th><th>Nhân vật</th><th>Thao tác</th><th>Thay đổi</th><th>Trạng thái</th></tr></thead><tbody>{preview.rows.map((row) => <tr key={row.index}><td>{row.index + 1}</td><td>{row.input?.name || "—"}</td><td>{row.action === "create" ? "Tạo" : row.action === "update" ? "Cập nhật" : "Không hợp lệ"}</td><td>{row.changes?.length ? row.changes.map((change) => <div key={change.field}>{change.field}: {JSON.stringify(change.from)} → {JSON.stringify(change.to)}</div>) : "—"}</td><td>{row.errors.length ? row.errors.join(", ") : "Sẵn sàng"}</td></tr>)}</tbody></table></div></section>}<div className="editor-actions"><button className="admin-secondary" type="button" disabled={busy || !text.trim()} onClick={showPreview}>Xem trước</button><button className="primary" type="button" disabled={busy || !preview || preview.summary.errors > 0} onClick={apply}>{busy ? "Đang xử lý…" : "Áp dụng"}</button></div></section>;
}
