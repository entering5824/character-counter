import { useRef } from "react";
import Dialog from "./Dialog.jsx";

export default function ConfirmDialog({ open, title, body, confirmLabel = "Xác nhận", cancelLabel = "Hủy", tone = "danger", onConfirm, onCancel }) {
  const cancelRef = useRef(null);
  const toneClass = tone === "danger" ? "cc-dialog-confirm--danger" : "cc-dialog-confirm--accent";
  return (
    <Dialog open={open} onClose={onCancel} title={title} description={body} initialFocusRef={cancelRef} panelClassName="cc-dialog max-w-md">
        <div className="mt-5 flex justify-end gap-2">
           <button ref={cancelRef} type="button" className="cc-button-minimal px-4 py-2" onClick={onCancel}>{cancelLabel}</button>
           <button type="button" className={`cc-dialog-confirm px-4 py-2 ${toneClass}`} onClick={onConfirm}>{confirmLabel}</button>
        </div>
    </Dialog>
  );
}
