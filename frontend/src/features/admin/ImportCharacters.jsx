import { translate } from "../../shared/i18n/language.js";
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
      if (!parsed.length || parsed.length > 250) throw new Error(translate("Mỗi lần import cần từ 1 đến 250 dòng."));
      setBusy(true);
      const result = await request("/api/settings/characters/import/preview", { token, method: "POST", body: { game, mode, rows: parsed } });
      setRows(parsed); setPreview(result);
    } catch (failure) { setError(failure.message || translate("Không xem trước được dữ liệu.")); }
    finally { setBusy(false); }
  }
  async function apply() {
    if (!preview || !rows || preview.summary.errors || busy || !window.confirm(translate("Áp dụng {} dòng cho {}?", preview.summary.total, game.toUpperCase()))) return;
    setBusy(true); setError("");
    let applied = false;
    try { await request("/api/settings/characters/import/apply", { token, method: "POST", body: { game, mode, rows, previewHash: preview.previewHash, confirm: true } }); applied = true; }
    catch (failure) { setPreview(null); setError(failure.status === 409 ? translate("Dữ liệu đã thay đổi. Hãy xem trước lại trước khi áp dụng.") : translate("Không áp dụng được dữ liệu. Hãy xem trước lại.")); }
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
    if (file.size > 1048576) { setError(translate("Tệp không được lớn hơn 1 MB.")); return; }
    try { setText(await file.text()); setPreview(null); setRows(null); setError(""); }
    catch { setError(translate("Không đọc được tệp.")); }
  }
  return <section className="editor import-editor"><button className="admin-link" type="button" disabled={busy} onClick={close}>{translate("← Danh sách nhân vật")}</button><div className="editor-heading"><h2>{translate("Import nhân vật ·")} {game.toUpperCase()}</h2><p>{translate("Dán CSV hoặc mảng JSON; tối đa 250 dòng. Xem trước trước khi áp dụng.")}</p></div><div className="editor-fields"><label>{translate("Chọn file CSV/JSON")}<input type="file" accept=".csv,.json,text/csv,application/json" disabled={busy} onChange={readFile} /></label><label>{translate("Chế độ")}<select value={mode} disabled={busy} onChange={(event) => { setMode(event.target.value); setPreview(null); }}><option value="upsert">{translate("Tạo mới hoặc cập nhật")}</option><option value="create">{translate("Chỉ tạo mới")}</option><option value="update">{translate("Chỉ cập nhật")}</option></select></label><label className="import-text">{translate("Dữ liệu CSV hoặc JSON")}<textarea rows="10" value={text} disabled={busy} onChange={(event) => { setText(event.target.value); setPreview(null); }} placeholder={translate("name,slug,pool\nVí dụ,vi-du,limited")} /></label></div>{error && <p role="alert" className="admin-error">{error}</p>}{preview && <section className="management-section"><h3>{translate("Xem trước ·")} {preview.summary.total} {translate("dòng ·")} {preview.summary.errors} {translate("lỗi")}</h3><div className="accounts-scroll"><table><thead><tr><th>{translate("Dòng")}</th><th>{translate("Nhân vật")}</th><th>{translate("Thao tác")}</th><th>{translate("Thay đổi")}</th><th>{translate("Trạng thái")}</th></tr></thead><tbody>{preview.rows.map((row) => <tr key={row.index}><td>{row.index + 1}</td><td>{row.input?.name || "—"}</td><td>{row.action === "create" ? translate("Tạo") : row.action === "update" ? translate("Cập nhật") : translate("Không hợp lệ")}</td><td>{row.changes?.length ? row.changes.map((change) => <div key={change.field}>{change.field}: {JSON.stringify(change.from)} → {JSON.stringify(change.to)}</div>) : "—"}</td><td>{row.errors.length ? row.errors.join(", ") : translate("Sẵn sàng")}</td></tr>)}</tbody></table></div></section>}<div className="editor-actions"><button className="admin-secondary" type="button" disabled={busy || !text.trim()} onClick={showPreview}>{translate("Xem trước")}</button><button className="primary" type="button" disabled={busy || !preview || preview.summary.errors > 0} onClick={apply}>{busy ? translate("Đang xử lý…") : translate("Áp dụng")}</button></div></section>;
}
