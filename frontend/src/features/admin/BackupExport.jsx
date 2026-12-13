import { translate } from "../../shared/i18n/language.js";
import { useState } from "react";
import { request } from "../../shared/management/api.js";

export default function BackupExport({ auth }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [backup, setBackup] = useState(null);
  const [preview, setPreview] = useState(null);
  const [confirmation, setConfirmation] = useState("");
  const [restoreError, setRestoreError] = useState("");
  async function archive(scope) {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/ops/archive?scope=" + scope, { headers: { Authorization: "Bearer " + auth.token } });
      if (!response.ok) throw new Error();
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url; link.download = scope + ".ndjson"; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setStatus(translate("Đã tải xuống. Kiểm tra manifest bằng scripts/verify-archive.mjs."));
    } catch { setStatus(translate("Không tải được bản sao. Kiểm tra kết nối Storage.")); }
    finally { setBusy(false); }
  }
  async function download() {
    if (busy || !window.confirm(translate("Tệp sẽ chứa toàn bộ bản ghi tài khoản, kể cả dữ liệu xác thực. Tải bản sao lưu cơ sở dữ liệu?"))) return;
    setBusy(true); setStatus("");
    try {
      const backup = await request("/api/admin/ops/backup", { token: auth.token });
      const blob = new Blob([JSON.stringify(backup)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = `character-counter-records-${backup.exportedAt.slice(0, 10)}.json`;
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(translate("Đã chuẩn bị tệp sao lưu cơ sở dữ liệu."));
    } catch (error) { setStatus(error.status === 413 ? translate("Bản sao quá lớn để khôi phục trong ứng dụng. Hãy dùng công cụ sao lưu và khôi phục MongoDB chuyên dụng.") : translate("Không tạo được bản sao lưu. Kiểm tra kết nối và hỗ trợ MongoDB transactions.")); }
    finally { setBusy(false); }
  }
  async function selectFile(file) {
    setBackup(null); setPreview(null); setConfirmation(""); setRestoreError("");
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > 45 * 1024 * 1024) throw new Error(translate("Tệp lớn hơn giới hạn 45 MB."));
      const parsed = JSON.parse(await file.text());
      const result = await request("/api/admin/ops/backup/preview-restore", { token: auth.token, method: "POST", body: { backup: parsed } });
      setBackup(parsed); setPreview(result);
    } catch (error) { setRestoreError(error.message || translate("Không đọc hoặc kiểm tra được tệp sao lưu.")); }
    finally { setBusy(false); }
  }
  async function restore() {
    if (!backup || !preview || confirmation !== preview.database || busy) return;
    setBusy(true); setRestoreError("");
    try {
      const result = await request("/api/admin/ops/backup/restore", { token: auth.token, method: "POST", body: { backup, confirmation } });
      setRestoreError(""); setPreview({ ...preview, restored: result.counts }); setBackup(null); setConfirmation("");
    } catch (error) { setRestoreError(error.message || translate("Khôi phục thất bại.")); }
    finally { setBusy(false); }
  }
  return <>
    <section className="management-section"><h2>{translate("Sao lưu bản ghi")}</h2><p>{translate("Xuất snapshot nhất quán của dữ liệu tài khoản, danh mục, bộ đếm, theo định dạng MongoDB Extended JSON. Tệp chứa dữ liệu xác thực; hãy lưu giữ riêng tư.")}</p><p>{translate("Không bao gồm file ảnh trong Storage hoặc cấu hình index.")}</p><button className="primary" disabled={busy} onClick={download}>{busy ? translate("Đang tạo bản sao…") : translate("Tải bản sao lưu")}</button>{status && <p role="status">{status}</p>}</section>
    <section className="management-section"><h2>{translate("Kho ảnh đích")}</h2><p>{translate("Chỉ gồm ảnh nhân vật và trang bị trong gachaCharacterCounter. Bản kết hợp chứa cả thông tin xác thực MongoDB.")}</p><button className="admin-secondary" disabled={busy} onClick={() => archive("storage")}>{translate("Tải ảnh")}</button> <button className="admin-secondary" disabled={busy} onClick={() => archive("combined")}>{translate("Tải bản kết hợp")}</button></section>
    <section className="management-section"><h2>{translate("Khôi phục bản sao lưu")}</h2><p>{translate("Khôi phục sẽ thay thế toàn bộ dữ liệu trong bản sao lưu. Thao tác chạy trong một MongoDB transaction; file Storage không bị thay đổi.")}</p>
      <label className="backup-file">{translate("Chọn file JSON")} <input type="file" accept="application/json,.json" disabled={busy} onChange={(event) => { void selectFile(event.target.files?.[0]); event.target.value = ""; }} /></label>
      {preview && <><h3>{translate("Xem trước · cơ sở dữ liệu")} {preview.database}</h3><p>{preview.checksumVerified ? translate("Checksum hợp lệ") : translate("Bản cũ chưa có checksum")} · {preview.warnings?.length || 0} {translate("bộ đếm cần đối chiếu · Bỏ qua")} {preview.ignored?.join(", ") || "—"}</p><p>{translate("Nguồn:")} {preview.sourceDatabase || translate("không ghi rõ")}{preview.exportedAt ? translate(" · tạo lúc {}", preview.exportedAt) : ""}</p><table><thead><tr><th>Collection</th><th>{translate("Hiện tại")}</th><th>{translate("Sẽ thay bằng")}</th></tr></thead><tbody>{Object.keys(preview.incoming).map((name) => <tr key={name}><td>{name}</td><td>{preview.current[name]}</td><td>{preview.incoming[name]}</td></tr>)}</tbody></table>
        {preview.restored ? <p role="status">{translate("Khôi phục hoàn tất:")} {Object.entries(preview.restored).map(([name, count]) => `${name} ${count}`).join(" · ")}.</p> : <><label className="backup-confirm">{translate("Nhập chính xác tên database")} <strong>{preview.database}</strong><input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" /></label><button className="primary danger" disabled={busy || confirmation !== preview.database} onClick={() => void restore()}>{busy ? translate("Đang khôi phục…") : translate("Thay thế dữ liệu và khôi phục")}</button></>}
      </>}
      {restoreError && <p className="admin-error" role="alert">{restoreError}</p>}
    </section>
  </>;
}
