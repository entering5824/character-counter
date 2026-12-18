import { useRef, useState } from "react";
import { locale, translate } from "../../shared/i18n/language.js";
import { request } from "../../shared/management/api.js";

const endpoint = "/api/admin/users/inactive";
const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });

export default function InactiveAccounts({ token }) {
  const dialog = useRef(null);
  const previewRequest = useRef(null);
  const [preview, setPreview] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function loadPreview() {
    previewRequest.current?.abort();
    const controller = new AbortController();
    previewRequest.current = controller;
    setPreview(null);
    setSelected(new Set());
    setResult(null);
    setError("");
    setLoading(true);
    try {
      const data = await request(endpoint, { token, signal: controller.signal });
      if (!controller.signal.aborted) setPreview(data);
    } catch {
      if (!controller.signal.aborted) setError(translate("Không tải được danh sách tài khoản cần rà soát."));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  async function remove(event) {
    event.preventDefault();
    if (!preview || !selected.size || deleting) return;
    setDeleting(true);
    setError("");
    try {
      setResult(await request(endpoint, { token, method: "DELETE", body: { ids: [...selected] } }));
    } catch {
      setError(translate("Không xác nhận được kết quả xóa. Hãy tải lại danh sách để kiểm tra."));
    } finally {
      setPreview(null);
      setSelected(new Set());
      setDeleting(false);
    }
  }

  function close() {
    if (deleting) return;
    previewRequest.current?.abort();
    dialog.current.close();
  }

  const allSelected = preview?.users.length > 0 && selected.size === preview.users.length;

  return <>
    <button type="button" className="admin-secondary roster-page__cleanup-button" onClick={() => { dialog.current.showModal(); void loadPreview(); }}>{translate("Dọn tài khoản quá 90 ngày")}</button>
    <dialog ref={dialog} className="roster-page__cleanup" aria-labelledby="inactive-accounts-title" onCancel={(event) => { event.preventDefault(); close(); }}>
      <form onSubmit={remove}>
        <h2 id="inactive-accounts-title">{translate("Dọn tài khoản quá 90 ngày")}</h2>
        <p>{translate("Chỉ liệt kê tài khoản người dùng quá 90 ngày và chưa có dữ liệu bộ đếm. Tài khoản cũ thiếu lịch sử hoạt động được xét theo ngày tạo và cập nhật tài khoản.")}</p>
        {loading && <p role="status">{translate("Đang rà soát tài khoản…")}</p>}
        {error && <p className="admin-error" role="alert">{error}</p>}
        {result && <p role="status">{translate("Đã xóa {} tài khoản. Bỏ qua {} tài khoản đã thay đổi hoặc đã được xóa.", result.deleted, result.skipped)}</p>}
        {preview && (preview.users.length ? <>
          <label className="roster-page__cleanup-account"><input type="checkbox" checked={allSelected} disabled={deleting} onChange={() => setSelected(new Set(allSelected ? [] : preview.users.map((user) => user.id)))} />{translate("Chọn cả {} tài khoản", preview.users.length)}</label>
          <ul className="roster-page__cleanup-list">
            {preview.users.map((user) => <li key={user.id}><label className="roster-page__cleanup-account">
              <input type="checkbox" checked={selected.has(user.id)} disabled={deleting} onChange={() => setSelected((current) => {
                const next = new Set(current);
                if (next.has(user.id)) next.delete(user.id);
                else next.add(user.id);
                return next;
              })} />
              <span><strong>{user.username}</strong><small>{user.lastActiveAt ? translate("Hoạt động ghi nhận gần nhất {}", date.format(new Date(user.lastActiveAt))) : translate("Cập nhật tài khoản gần nhất {}", date.format(new Date(user.updatedAt)))}</small></span>
            </label></li>)}
          </ul>
          {preview.hasMore && <p>{translate("Danh sách còn tài khoản. Tải lại để rà soát lượt tiếp theo sau khi xóa.")}</p>}
          <p>{translate("Các tài khoản đã xóa sẽ không khôi phục được từ trang này.")}</p>
        </> : <p role="status">{translate("Không có tài khoản đủ điều kiện xóa.")}</p>)}
        <div className="roster-page__cleanup-actions">
          <button type="button" className="admin-secondary" disabled={deleting} onClick={close}>{translate("Đóng")}</button>
          {(result || error) && <button type="button" className="admin-secondary" onClick={loadPreview}>{translate("Tải lại")}</button>}
          {preview?.users.length > 0 && <button type="submit" className="admin-secondary roster-page__cleanup-button" disabled={!selected.size || deleting}>{deleting ? translate("Đang xóa…") : translate("Xóa vĩnh viễn {} tài khoản", selected.size)}</button>}
        </div>
      </form>
    </dialog>
  </>;
}
