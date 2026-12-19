let guard = null;

export function setAdminHistoryGuard(next) {
  guard = next;
  return () => { if (guard === next) guard = null; };
}

// Install before BrowserRouter subscribes so a rejected Back/Forward navigation
// cannot unmount the editor and discard its draft first.
export function installAdminHistoryGuard() {
  window.addEventListener("popstate", (event) => {
    const current = guard?.();
    if (!current) return;
    event.stopImmediatePropagation();
    window.history.replaceState(current.state, "", current.url);
  });
}
