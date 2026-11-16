import { useCallback, useMemo, useRef, useState } from "react";
import Dialog from "./Dialog.jsx";

export default function ResetDialog({ open, label, affectedCount, totalCount, requirePhrase = false, onCancel, onConfirm }) {
  const cancelRef = useRef(null);
  const [phrase, setPhrase] = useState("");
  const expectedPhrase = "ĐẶT LẠI";
  const canConfirm = useMemo(() => !requirePhrase || phrase.trim().toUpperCase() === expectedPhrase, [phrase, requirePhrase]);

  const handleCancel = useCallback(() => {
    setPhrase("");
    onCancel?.();
  }, [onCancel]);

  const handleConfirm = useCallback(() => {
    setPhrase("");
    onConfirm?.();
  }, [onConfirm]);

  return (
    <Dialog open={open} onClose={handleCancel} title={`Đặt lại ${label}`} initialFocusRef={cancelRef} panelClassName="cc-dialog cc-reset-dialog max-w-md">
        <p className="mt-2 text-sm leading-6 text-slate-300">
          Có <strong className="text-white">{affectedCount}</strong> trên tổng số <strong className="text-white">{totalCount}</strong> bộ đếm sẽ thay đổi về 0. Thao tác có thể hoàn tác ngay sau khi thực hiện.
        </p>
        {requirePhrase ? (
          <label className="mt-4 grid gap-2 text-xs font-semibold text-zinc-400">
            Nhập <strong className="cc-text-danger">{expectedPhrase}</strong> để xác nhận
             <input className="cc-reset-dialog__input cc-input font-bold" value={phrase} onChange={(event) => setPhrase(event.target.value)} autoComplete="off" />
          </label>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
           <button ref={cancelRef} type="button" className="cc-button-minimal px-4 py-2" onClick={handleCancel}>Giữ nguyên</button>
           <button type="button" className="cc-dialog-confirm cc-dialog-confirm--danger px-4 py-2 disabled:cursor-not-allowed disabled:opacity-35" disabled={!canConfirm} onClick={handleConfirm}>Đặt lại</button>
        </div>
    </Dialog>
  );
}
