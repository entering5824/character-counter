import { useState } from "react";

const PAGE_SIZE = 25;

export default function CharacterImportPreviewTable({ rows = [] }) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const visibleRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (!rows.length) return null;
  return (
    <section className="cc-import-preview-table" aria-label="Xem trước dữ liệu import">
      <div className="mb-2 flex items-center justify-between gap-3 text-xs text-zinc-400"><strong className="text-white">Xem trước {rows.length} dòng</strong><span>Trang {page}/{totalPages}</span></div>
      <div className="cc-import-preview-table__scroll"><table><thead><tr><th>Dòng</th><th>Thao tác</th><th>Mã nhân vật</th><th>Thay đổi (cũ → mới)</th><th>Lỗi</th></tr></thead><tbody>{visibleRows.map((row) => <tr key={row.index} className={row.errors?.length ? "is-error" : ""}><td>{row.index + 1}</td><td>{row.action === "create" ? "Tạo mới" : row.action === "update" ? "Cập nhật" : "Không hợp lệ"}</td><td>{row.input?.slug || "—"}</td><td>{row.changes?.length ? <ul className="cc-import-preview-table__changes">{row.changes.map((change) => <li key={change.field}><strong>{change.label}:</strong> {change.from} → {change.to}</li>)}</ul> : <span className="text-zinc-500">Không có thay đổi</span>}</td><td>{row.errors?.join("; ")}</td></tr>)}</tbody></table></div>
      {totalPages > 1 ? <div className="mt-3 flex justify-end gap-2"><button type="button" className="cc-setting-action" disabled={page === 1} onClick={() => setPage((value) => value - 1)}>Trang trước</button><button type="button" className="cc-setting-action" disabled={page === totalPages} onClick={() => setPage((value) => value + 1)}>Trang sau</button></div> : null}
    </section>
  );
}
