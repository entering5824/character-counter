import { useEffect, useRef, useState } from "react";

const turnstileWindow = /** @type {Window & { turnstile?: any }} */ (window);

export function useTurnstile(action, enabled, setError) {
  const [token, setToken] = useState("");
  const widget = useRef(null);
  const container = useRef(null);
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;

  useEffect(() => {
    if (!enabled || !siteKey || !container.current) return;
    let cancelled = false;
    const render = () => {
      if (!cancelled && container.current && turnstileWindow.turnstile && widget.current === null) widget.current = turnstileWindow.turnstile.render(container.current, { sitekey: siteKey, action, callback: value => { setToken(value); setError(""); }, "expired-callback": () => setToken(""), "error-callback": () => setToken("") });
    };
    let script = /** @type {HTMLScriptElement | null} */ (document.querySelector('script[data-turnstile]'));
    if (!script) { script = document.createElement("script"); script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; script.async = true; script.dataset.turnstile = "true"; document.head.appendChild(script); }
    script.addEventListener("load", render);
    render();
    return () => { cancelled = true; script.removeEventListener("load", render); if (widget.current !== null && turnstileWindow.turnstile) turnstileWindow.turnstile.remove(widget.current); widget.current = null; };
  }, [siteKey, action, enabled, setError]);

  function reset() {
    setToken("");
    if (widget.current !== null && turnstileWindow.turnstile) turnstileWindow.turnstile.reset(widget.current);
  }
  return { token, container, siteKey, reset };
}
