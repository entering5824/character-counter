import { useRef, useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import Dialog from "./Dialog.jsx";

const options = {
  main: ["Điểm chính", "Thắng, thua, X2 và X3"],
  limited: ["Nhân vật giới hạn", "Gồm cả trang bị đang hiển thị"],
  standard: ["Nhân vật thường", "Chỉ nhóm thường đang hiển thị"],
  all: ["Đặt lại tất cả", "Mọi bộ đếm của game này, kể cả nhân vật ẩn"],
};

export default function ResetDialog({ scopes, initialScope, onCancel, onConfirm }) {
  const cancelRef = useRef(null);
  const [selected, setSelected] = useState(initialScope.id);
  const choose = initialScope.id === "choose";
  const scope = selected === "selection" ? initialScope : scopes.find(item => item.id === selected);
  const title = choose ? "Đặt lại bộ đếm" : `Đặt lại ${initialScope.label}`;
  return <Dialog open onClose={onCancel} title={title} initialFocusRef={cancelRef}
    backdropClassName="fixed inset-0 z-[95] grid place-items-center overflow-y-auto bg-black/75 px-4 py-8" panelClassName="cc-dialog cc-reset-dialog">
    {choose && <div className="cc-reset-choices" role="group" aria-label="Chọn phạm vi">
      {scopes.map(({ id, affectedCount }) => <button key={id} type="button"
        disabled={!affectedCount} aria-pressed={selected === id} data-kind={id}
        aria-label={options[id][0]} onClick={() => setSelected(id)}>
        <span className="cc-reset-check">{selected === id && <Check size={15}/>}</span>
        <span><strong>{options[id][0]}</strong><small>{options[id][1]}</small></span>
        <b>{affectedCount}</b>
      </button>)}
    </div>}
    <p className="cc-reset-note" aria-live="polite">
      {scope ? <><strong>{scope.affectedCount} bộ đếm</strong> sẽ về 0. Bạn có thể hoàn tác.</> : "Chọn nhóm bộ đếm cần đưa về 0."}
    </p>
    <div className="cc-reset-buttons">
      <button ref={cancelRef} type="button" onClick={onCancel}>Giữ nguyên</button>
      <button type="button" className="cc-reset-apply" disabled={!scope?.affectedCount} onClick={() => onConfirm(scope)}>
        <RotateCcw size={16} aria-hidden="true"/>Đặt lại
      </button>
    </div>
  </Dialog>;
}
