import { translate } from "../../shared/i18n/language.js";
import { useEffect, useState } from "react";
import { request } from "../../shared/management/api.js";
import AssetEditor from "./AssetEditor.jsx";
import BackupExport from "./BackupExport.jsx";

function Records({ data, game, view }) {
  const [search, setSearch] = useState("");
  const integrity = view === "integrity";
  const rows = data.rows.filter(row => row.game === game && (!integrity || !row.owner || row.characters.length || row.equipment.length) && [row.owner, row.counter, row.id].join(" ").toLowerCase().includes(search.toLowerCase()));
  return <section className="management-section">
    <h2>{integrity ? translate("Kiểm tra dữ liệu") : translate("Bộ đếm")} · {game.toUpperCase()}</h2>
    <input aria-label={translate("Tìm bộ đếm")} placeholder={translate("Tài khoản, counter hoặc ID")} value={search} onChange={e => setSearch(e.target.value)} />
    {integrity && <p>{translate("Đối chiếu ID với bản sao lưu trước khi gán chủ sở hữu. Trang bị ngoài danh mục trấn có thể hợp lệ.")}</p>}
    {rows.length ? <table><thead><tr><th>{translate("Tài khoản")}</th><th>Counter</th><th>Win / Lose / ×2 / ×3</th><th>{translate("Khóa ngoài danh mục")}</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.id}><td>{row.owner || translate("Chưa rõ chủ sở hữu")}<br/><small>{row.id}</small></td><td>{row.counter}</td><td>{Object.values(row.summary).join(" / ")}</td><td>{[...row.characters, ...row.equipment.map(s => "eq:" + s)].join(", ") || "—"}</td></tr>)}</tbody></table> : <p>{translate("Không có bản ghi phù hợp.")}</p>}
    {integrity && data.missing && <details><summary>{translate("Ảnh đích còn thiếu ·")} {data.missing.length}</summary>{data.missing.map((path,i) => <div key={i}>{path}</div>)}</details>}
  </section>;
}

export default function DataWorkspace({ auth, game, view, items, reload, close }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [id, setId] = useState("");
  useEffect(() => {
    if (view === "backup") return;
    const controller = new AbortController();
    request("/api/admin/ops/records", { token: auth.token, signal: controller.signal }).then(setData).catch(() => {
      if (!controller.signal.aborted) setError(translate("Không tải được trạng thái hệ thống."));
    });
    return () => controller.abort();
  }, [auth.token, view]);
  const item = items.find(c => c.id === id) || items[0];
  if (view === "backup") return <main className="admin-main"><BackupExport auth={auth}/></main>;
  if (!data) return <main className="admin-main" role="status">{error || translate("Đang kiểm tra…")}</main>;
  const status = <p>{data.bucket} · {data.objects === null ? translate("Chưa kết nối") : data.objects === 0 ? translate("Bucket trống, đang chờ ảnh") : data.objects + translate(" ảnh")} · {data.live ? translate("Đang sử dụng") : translate("Chưa chuyển nguồn ảnh")}</p>;
  if (view === "assets") return <><div className="admin-main">{status}
    {item && <label>{translate("Gán ảnh cho")} <select value={item.id} onChange={e => setId(e.target.value)}>{items.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}</div>
    {item && <AssetEditor key={item.id} auth={auth} game={game} item={item} onSaved={reload} onClose={close}/>}</>;
  return <main className="admin-main">{view === "health" ? <section className="management-section"><h2>{translate("Tình trạng hệ thống")}</h2>{status}
    <p>{translate("MongoDB đã kết nối")}</p>{Object.entries(data.counts).map(([name,count]) => <p key={name}>{name} · {count}</p>)}
    <p>{translate("Ảnh đích còn thiếu ·")} {data.missing?.length ?? translate("Chưa xác định")}</p></section> : <Records data={data} game={game} view={view}/>}</main>;
}
