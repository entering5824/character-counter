import { translate } from "../../shared/i18n/language.js";
import { useState } from "react";
import { request, ApiError } from "../../shared/management/api.js";

export default function Accounts({ auth, data, onChanged }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [role, setRole] = useState("user");
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [newConfirmation, setNewConfirmation] = useState("");
  function closeReset() { setResetTarget(null); setNewPassword(""); setNewConfirmation(""); setError(""); }
  async function reset(event) {
    event.preventDefault();
    if (busy || !resetTarget) return;
    if (newPassword !== newConfirmation) { setError(translate("Mật khẩu nhập lại không khớp.")); return; }
    if (!window.confirm(translate("Đặt lại mật khẩu cho “{}”? Các phiên hiện tại sẽ bị thu hồi.", resetTarget.username))) return;
    setBusy("reset"); setError("");
    try { await request(`/api/admin/users/${encodeURIComponent(resetTarget.username)}/password`, { token: auth.token, method: "POST", body: { password: newPassword } }); closeReset(); onChanged(); }
    catch { setError(translate("Không đặt lại được mật khẩu. Kiểm tra kết nối và thử lại.")); }
    finally { setBusy(""); }
  }
  async function create(event) {
    event.preventDefault();
    if (busy) return;
    if (password !== confirmation) { setError(translate("Mật khẩu nhập lại không khớp.")); return; }
    setBusy("create"); setError("");
    try {
      await request("/api/admin/users", { token: auth.token, method: "POST", body: { username, password, role } });
      setPassword(""); setConfirmation(""); setUsername(""); setCreating(false); onChanged();
    } catch (failure) { setError(failure instanceof ApiError && failure.status === 409 ? translate("Tên tài khoản đã tồn tại.") : translate("Không tạo được tài khoản. Kiểm tra thông tin và thử lại.")); }
    finally { setBusy(""); }
  }
  async function update(user, patch, description) {
    if (busy || !window.confirm(translate("{} tài khoản “{}”? Các phiên hiện tại của tài khoản sẽ bị thu hồi.", description, user.username))) return;
    setBusy(user.username); setError("");
    try { await request(`/api/admin/moderation/owners/${encodeURIComponent(user.username)}`, { token: auth.token, method: "PATCH", body: patch }); onChanged(); }
    catch { setError(translate("Không cập nhật được tài khoản. Hãy tải lại và thử lại.")); }
    finally { setBusy(""); }
  }
  return <section className="management-section"><div className="accounts-heading"><h2>{translate("Tài khoản")}</h2><button className="admin-secondary" disabled={Boolean(busy)} onClick={() => { setCreating(!creating); closeReset(); setPassword(""); setConfirmation(""); }}>{creating ? translate("Đóng") : translate("Tạo tài khoản")}</button></div>{error && <p className="admin-error" role="alert">{error}</p>}{resetTarget && <form className="account-create" onSubmit={reset}><p>{translate("Đặt lại mật khẩu cho")} <strong>{resetTarget.username}</strong></p><label>{translate("Mật khẩu mới")}<input type="password" required minLength={8} maxLength={500} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label><label>{translate("Nhập lại mật khẩu mới")}<input type="password" required minLength={8} maxLength={500} autoComplete="new-password" value={newConfirmation} onChange={(event) => setNewConfirmation(event.target.value)} /></label><div><button type="button" className="admin-secondary" disabled={Boolean(busy)} onClick={closeReset}>{translate("Hủy")}</button> <button className="primary" disabled={Boolean(busy)}>{busy === "reset" ? translate("Đang lưu…") : translate("Đặt lại mật khẩu")}</button></div></form>}{creating && <form className="account-create" onSubmit={create}><label>{translate("Tên tài khoản")}<input required minLength={3} maxLength={80} pattern="[A-Za-z0-9_.-]+" autoComplete="off" value={username} onChange={(event) => setUsername(event.target.value)} /><small>{translate("3–80 ký tự: chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.")}</small></label><label>{translate("Mật khẩu")}<input type="password" required minLength={8} maxLength={500} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label><label>{translate("Nhập lại mật khẩu")}<input type="password" required autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label><label>{translate("Vai trò")}<select value={role} onChange={(event) => setRole(event.target.value)}><option value="user">{translate("Người dùng")}</option><option value="admin">{translate("Quản trị viên")}</option></select></label><button className="primary" disabled={Boolean(busy)}>{busy === "create" ? translate("Đang tạo…") : translate("Tạo")}</button></form>}{data.users.length ? <div className="accounts-scroll"><table><thead><tr><th>{translate("Tài khoản")}</th><th>{translate("Vai trò")}</th><th>{translate("Trạng thái")}</th><th>{translate("Thao tác")}</th></tr></thead><tbody>{data.users.map((user) => <tr key={user.id || user.username}><td>{user.username}</td><td>{user.role === "admin" ? translate("Quản trị viên") : translate("Người dùng")}</td><td>{user.active ? translate("Hoạt động") : translate("Đã khóa")}</td><td className="accounts-actions"><button className="admin-secondary" disabled={Boolean(busy) || user.username === auth.user.username} onClick={() => update(user, { role: user.role === "admin" ? "user" : "admin" }, user.role === "admin" ? translate("Hạ quyền") : translate("Cấp quyền quản trị cho"))}>{user.role === "admin" ? translate("Hạ quyền") : translate("Cấp quyền")}</button><button className="admin-secondary" disabled={Boolean(busy) || user.username === auth.user.username} onClick={() => update(user, { active: !user.active }, user.active ? translate("Khóa") : translate("Mở khóa"))}>{user.active ? translate("Khóa") : translate("Mở khóa")}</button><button className="admin-secondary" disabled={Boolean(busy) || user.username === auth.user.username} onClick={() => { setCreating(false); setPassword(""); setConfirmation(""); setError(""); setResetTarget(user); setNewPassword(""); setNewConfirmation(""); }}>{translate("Đặt mật khẩu")}</button></td></tr>)}</tbody></table></div> : <p>{translate("Chưa có tài khoản.")}</p>}</section>;
}
