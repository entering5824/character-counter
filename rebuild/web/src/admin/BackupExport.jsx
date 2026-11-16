import { useState } from "react";
import { request } from "../api.js";

export default function BackupExport({ auth }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [backup, setBackup] = useState(null);
  const [preview, setPreview] = useState(null);
  const [confirmation, setConfirmation] = useState("");
  const [restoreError, setRestoreError] = useState("");
  async function download() {
    if (busy || !window.confirm("Tệp sẽ chứa toàn bộ bản ghi tài khoản, kể cả dữ liệu xác thực. Tải bản sao lưu cơ sở dữ liệu?")) return;
    setBusy(true); setStatus("");
    try {
      const backup = await request("/api/admin/ops/backup", { token: auth.token });
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = `character-counter-records-${backup.exportedAt.slice(0, 10)}.json`;
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus("Đã chuẩn bị tệp sao lưu cơ sở dữ liệu.");
    } catch { setStatus("Không tạo được bản sao lưu. Kiểm tra kết nối và hỗ trợ MongoDB transactions."); }
    finally { setBusy(false); }
  }
  async function selectFile(file) {
    setBackup(null); setPreview(null); setConfirmation(""); setRestoreError("");
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > 45 * 1024 * 1024) throw new Error("Tệp lớn hơn giới hạn 45 MB.");
      const parsed = JSON.parse(await file.text());
      const result = await request("/api/admin/ops/backup/preview-restore", { token: auth.token, method: "POST", body: { backup: parsed } });
      setBackup(parsed); setPreview(result);
    } catch (error) { setRestoreError(error.message || "Không đọc hoặc kiểm tra được tệp sao lưu."); }
    finally { setBusy(false); }
  }
  async function restore() {
    if (!backup || !preview || confirmation !== preview.database || busy) return;
    setBusy(true); setRestoreError("");
    try {
      const result = await request("/api/admin/ops/backup/restore", { token: auth.token, method: "POST", body: { backup, confirmation } });
      setRestoreError(""); setPreview({ ...preview, restored: result.counts }); setBackup(null); setConfirmation("");
    } catch (error) { setRestoreError(error.message || "Khôi phục thất bại."); }
    finally { setBusy(false); }
  }
  return <>
    <section className="management-section"><h2>Sao lưu bản ghi</h2><p>Xuất snapshot nhất quán của users, characters và scores theo định dạng MongoDB Extended JSON. Tệp chứa dữ liệu xác thực; hãy lưu giữ riêng tư.</p><p>Không bao gồm file ảnh trong Storage hoặc cấu hình index.</p><button className="primary" disabled={busy} onClick={download}>{busy ? "Đang tạo bản sao…" : "Tải bản sao lưu"}</button>{status && <p role="status">{status}</p>}</section>
    <section className="management-section"><h2>Khôi phục bản sao lưu</h2><p>Khôi phục sẽ thay thế toàn bộ bản ghi trong ba collection users, characters và scores. Thao tác chạy trong một MongoDB transaction; file Storage không bị thay đổi.</p>
      <label className="backup-file">Chọn file JSON <input type="file" accept="application/json,.json" disabled={busy} onChange={(event) => { void selectFile(event.target.files?.[0]); event.target.value = ""; }} /></label>
      {preview && <><h3>Xem trước · cơ sở dữ liệu {preview.database}</h3><p>Nguồn: {preview.sourceDatabase || "không ghi rõ"}{preview.exportedAt ? ` · tạo lúc ${preview.exportedAt}` : ""}</p><table><thead><tr><th>Collection</th><th>Hiện tại</th><th>Sẽ thay bằng</th></tr></thead><tbody>{Object.keys(preview.incoming).map((name) => <tr key={name}><td>{name}</td><td>{preview.current[name]}</td><td>{preview.incoming[name]}</td></tr>)}</tbody></table>
        {preview.restored ? <p role="status">Khôi phục hoàn tất: {Object.entries(preview.restored).map(([name, count]) => `${name} ${count}`).join(" · ")}.</p> : <><label className="backup-confirm">Nhập chính xác tên database <strong>{preview.database}</strong><input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" /></label><button className="primary danger" disabled={busy || confirmation !== preview.database} onClick={() => void restore()}>{busy ? "Đang khôi phục…" : "Thay thế dữ liệu và khôi phục"}</button></>}
      </>}
      {restoreError && <p className="admin-error" role="alert">{restoreError}</p>}
    </section>
  </>;
}
