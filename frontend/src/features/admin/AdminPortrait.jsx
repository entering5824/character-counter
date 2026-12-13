import { translate } from "../../shared/i18n/language.js";
import { useState } from "react";
import CachedImage from "../../shared/components/CachedImage.jsx";

export default function AdminPortrait({ item, compact = false }) {
  const [failed, setFailed] = useState(false);
  const name = item?.name || item?.slug || translate("Nhân vật");
  const missing = !item?.image || failed;
  return (
    <span className={`admin-portrait${compact ? " admin-portrait--compact" : ""}`} title={failed ? translate("Không tải được ảnh: {}", name) : missing ? translate("Thiếu ảnh: {}", name) : name}>
      <CachedImage src={item?.image} alt="" fallbackLabel={name} onError={() => setFailed(true)} />
      {missing ? <span className="admin-portrait__missing">{failed ? translate("Lỗi ảnh") : translate("Thiếu ảnh")}</span> : null}
    </span>
  );
}
