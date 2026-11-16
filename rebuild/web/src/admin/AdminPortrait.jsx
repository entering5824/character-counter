import { useState } from "react";
import CachedImage from "../../../../src/shared/components/CachedImage.jsx";

export default function AdminPortrait({ item, compact = false }) {
  const [failed, setFailed] = useState(false);
  const name = item?.name || item?.slug || "Nhân vật";
  const missing = !item?.image || failed;
  return (
    <span className={`admin-portrait${compact ? " admin-portrait--compact" : ""}`} title={failed ? `Không tải được ảnh: ${name}` : missing ? `Thiếu ảnh: ${name}` : name}>
      <CachedImage src={item?.image} alt="" fallbackLabel={name} onError={() => setFailed(true)} />
      {missing ? <span className="admin-portrait__missing">{failed ? "Lỗi ảnh" : "Thiếu ảnh"}</span> : null}
    </span>
  );
}
