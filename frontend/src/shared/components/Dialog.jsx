import { useId } from "react";
import useModalDialog from "./useModalDialog.js";

export default function Dialog({
  open,
  onClose,
  title = undefined,
  description = undefined,
  children,
  initialFocusRef = undefined,
  className = "",
  backdropClassName = "fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-black/70 px-4 py-8 backdrop-blur-sm",
  panelClassName = "cc-dialog",
  labelledBy = undefined,
  describedBy = undefined,
  closeOnBackdrop = true,
}) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useModalDialog(open, onClose, initialFocusRef);
  const resolvedTitleId = labelledBy || (title ? titleId : undefined);
  const resolvedDescriptionId = describedBy || (description ? descriptionId : undefined);

  if (!open) return null;

  return (
    <div
      className={[backdropClassName, className].filter(Boolean).join(" ")}
      role="presentation"
      onMouseDown={(event) => { if (closeOnBackdrop && event.target === event.currentTarget) onClose?.(); }}
    >
      <div
        ref={panelRef}
        className={["w-full", panelClassName].filter(Boolean).join(" ")}
        role="dialog"
        aria-modal="true"
        aria-labelledby={resolvedTitleId}
        aria-describedby={resolvedDescriptionId}
      >
        {title ? <h2 id={titleId} className="text-lg font-bold tracking-[-.02em] text-white">{title}</h2> : null}
        {description ? <p id={descriptionId} className="mt-2 text-sm leading-6 text-slate-300">{description}</p> : null}
        {children}
      </div>
    </div>
  );
}
