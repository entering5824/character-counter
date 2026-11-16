import { useCallback, useEffect, useRef, useState } from "react";

export function useUnsavedChangesGuard(active, { onDiscard, message = "Bạn còn thay đổi liên kết chưa được lưu. Bỏ thay đổi và rời trang?" } = {}) {
  const activeRef = useRef(active);
  const restoringHistoryRef = useRef(false);
  const allowUnloadRef = useRef(false);
  const [pendingAction, setPendingAction] = useState(null);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    const warnBeforeUnload = (event) => {
      if (!activeRef.current || allowUnloadRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, []);

  const requestNavigation = useCallback((action) => {
    if (typeof action !== "function") return false;
    if (!activeRef.current) {
      action();
      return true;
    }
    setPendingAction(() => action);
    return false;
  }, []);

  useEffect(() => {
    const onDocumentClick = (event) => {
      if (!activeRef.current || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const target = new URL(anchor.href, window.location.href);
      if (target.origin !== window.location.origin || target.href === window.location.href) return;
      event.preventDefault();
      requestNavigation(() => window.location.assign(target.href));
    };

    document.addEventListener("click", onDocumentClick, true);
    return () => document.removeEventListener("click", onDocumentClick, true);
  }, [requestNavigation]);

  useEffect(() => {
    const onPopState = () => {
      if (restoringHistoryRef.current) {
        restoringHistoryRef.current = false;
        return;
      }
      if (!activeRef.current) return;
      const shouldLeave = window.confirm(message);
      if (shouldLeave) {
        activeRef.current = false;
        allowUnloadRef.current = true;
        onDiscard?.();
        return;
      }
      restoringHistoryRef.current = true;
      window.history.forward();
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [message, onDiscard]);

  const cancelNavigation = useCallback(() => setPendingAction(null), []);
  const confirmNavigation = useCallback(() => {
    const action = pendingAction;
    setPendingAction(null);
    activeRef.current = false;
    allowUnloadRef.current = true;
    onDiscard?.();
    action?.();
  }, [onDiscard, pendingAction]);

  return {
    blocked: Boolean(pendingAction),
    requestNavigation,
    cancelNavigation,
    confirmNavigation,
  };
}
