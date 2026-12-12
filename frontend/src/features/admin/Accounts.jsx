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
    if (newPassword !== newConfirmation) { setError("Mật khẩu nhập lại không khớp."); return; }
    if (!window.confirm(`Đặt lại mật khẩu cho “${resetTarget.username}”? Các phiên hiện tại sẽ bị thu hồi.`)) return;
    setBusy("reset"); setError("");
    try { await request(`/api/admin/users/${encodeURIComponent(resetTarget.username)}/password`, { token: auth.token, method: "POST", body: { password: newPassword } }); closeReset(); onChanged(); }
    catch { setError("Không đặt lại được mật khẩu. Kiểm tra kết nối và thử lại."); }
    finally { setBusy(""); }
  }
  async function create(event) {
    event.preventDefault();
    if (busy) return;
    if (password !== confirmation) { setError("Mật khẩu nhập lại không khớp."); return; }
    setBusy("create"); setError("");
    try {
      await request("/api/admin/users", { token: auth.token, method: "POST", body: { username, password, role } });
      setPassword(""); setConfirmation(""); setUsername(""); setCreating(false); onChanged();
    } catch (failure) { setError(failure instanceof ApiError && failure.status === 409 ? "Tên tài khoản đã tồn tại." : "Không tạo được tài khoản. Kiểm tra thông tin và thử lại."); }
    finally { setBusy(""); }
  }
  async function update(user, patch, description) {
    if (busy || !window.confirm(`${description} tài khoản “${user.username}”? Các phiên hiện tại của tài khoản sẽ bị thu hồi.`)) return;
    setBusy(user.username); setError("");
    try { await request(`/api/admin/moderation/owners/${encodeURIComponent(user.username)}`, { token: auth.token, method: "PATCH", body: patch }); onChanged(); }
    catch { setError("Không cập nhật được tài khoản. Hãy tải lại và thử lại."); }
    finally { setBusy(""); }
  }
  return <section className="management-section"><div className="accounts-heading"><h2>Tài khoản</h2><button className="admin-secondary" disabled={Boolean(busy)} onClick={() => { setCreating(!creating); closeReset(); setPassword(""); setConfirmation(""); }}>{creating ? "Đóng" : "Tạo tài khoản"}</button></div>{error && <p className="admin-error" role="alert">{error}</p>}{resetTarget && <form className="account-create" onSubmit={reset}><p>Đặt lại mật khẩu cho <strong>{resetTarget.username}</strong></p><label>Mật khẩu mới<input type="password" required minLength="8" maxLength="500" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label><label>Nhập lại mật khẩu mới<input type="password" required minLength="8" maxLength="500" autoComplete="new-password" value={newConfirmation} onChange={(event) => setNewConfirmation(event.target.value)} /></label><div><button type="button" className="admin-secondary" disabled={Boolean(busy)} onClick={closeReset}>Hủy</button> <button className="primary" disabled={Boolean(busy)}>{busy === "reset" ? "Đang lưu…" : "Đặt lại mật khẩu"}</button></div></form>}{creating && <form className="account-create" onSubmit={create}><label>Tên tài khoản<input required minLength="3" maxLength="80" pattern="[A-Za-z0-9_.-]+" autoComplete="off" value={username} onChange={(event) => setUsername(event.target.value)} /><small>3–80 ký tự: chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.</small></label><label>Mật khẩu<input type="password" required minLength="8" maxLength="500" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label><label>Nhập lại mật khẩu<input type="password" required autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label><label>Vai trò<select value={role} onChange={(event) => setRole(event.target.value)}><option value="user">Người dùng</option><option value="admin">Quản trị viên</option></select></label><button className="primary" disabled={Boolean(busy)}>{busy === "create" ? "Đang tạo…" : "Tạo"}</button></form>}{data.users.length ? <div className="accounts-scroll"><table><thead><tr><th>Tài khoản</th><th>Vai trò</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{data.users.map((user) => <tr key={user.id || user.username}><td>{user.username}</td><td>{user.role === "admin" ? "Quản trị viên" : "Người dùng"}</td><td>{user.active ? "Hoạt động" : "Đã khóa"}</td><td className="accounts-actions"><button className="admin-secondary" disabled={Boolean(busy) || user.username === auth.user.username} onClick={() => update(user, { role: user.role === "admin" ? "user" : "admin" }, user.role === "admin" ? "Hạ quyền" : "Cấp quyền quản trị cho")}>{user.role === "admin" ? "Hạ quyền" : "Cấp quyền"}</button><button className="admin-secondary" disabled={Boolean(busy) || user.username === auth.user.username} onClick={() => update(user, { active: !user.active }, user.active ? "Khóa" : "Mở khóa")}>{user.active ? "Khóa" : "Mở khóa"}</button><button className="admin-secondary" disabled={Boolean(busy) || user.username === auth.user.username} onClick={() => { setCreating(false); setPassword(""); setConfirmation(""); setError(""); setResetTarget(user); setNewPassword(""); setNewConfirmation(""); }}>Đặt mật khẩu</button></td></tr>)}</tbody></table></div> : <p>Chưa có tài khoản.</p>}</section>;
}
