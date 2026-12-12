import { useId } from "react";
import useModalDialog from "./useModalDialog.js";

export default function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  initialFocusRef,
  className = "",
  panelClassName = "cc-settings-drawer",
  labelledBy,
  describedBy,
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
      className={["cc-settings-drawer-backdrop", className].filter(Boolean).join(" ")}
      role="presentation"
      onMouseDown={(event) => { if (closeOnBackdrop && event.target === event.currentTarget) onClose?.(); }}
    >
      <aside
        ref={panelRef}
        className={panelClassName}
        role="dialog"
        aria-modal="true"
        aria-labelledby={resolvedTitleId}
        aria-describedby={resolvedDescriptionId}
      >
        {title ? <h2 id={titleId} className="sr-only">{title}</h2> : null}
        {description ? <p id={descriptionId} className="sr-only">{description}</p> : null}
        {children}
      </aside>
    </div>
  );
}
