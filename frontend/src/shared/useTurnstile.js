import { translate } from "./i18n/language.js";
import { useEffect, useRef, useState } from "react";

const turnstileWindow = /** @type {Window & { turnstile?: any }} */ (window);

export function useTurnstile(action, enabled, setError) {
  const [token, setToken] = useState("");
  const widget = useRef(null);
  const container = useRef(null);
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;

  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled || !siteKey || !container.current) return;
    let cancelled = false;
    let timer;
    const fail = () => {
      if (cancelled) return;
      clearTimeout(timer);
      setToken("");
      setFailed(true);
    };
    const render = () => {
      if (cancelled || !container.current || widget.current !== null) return;
      if (!turnstileWindow.turnstile) return fail();
      clearTimeout(timer);
      try {
        widget.current = turnstileWindow.turnstile.render(container.current, {
          sitekey: siteKey, language: document.documentElement.lang === "vi" ? "vi" : "auto",
          action, retry: "never", size: "flexible",
          callback: value => {
            if (cancelled) return;
            setToken(value);
            setFailed(false);
            const prompt = translate("Vui lòng hoàn tất xác minh bảo mật.");
            setError(previous => {
              if (typeof previous === "object") return previous?.message === prompt ? null : previous;
              return previous === prompt ? "" : previous;
            });
          },
          "expired-callback": fail, "error-callback": fail, "timeout-callback": fail,
        });
      } catch { fail(); }
    };
    let script = /** @type {HTMLScriptElement | null} */ (document.querySelector("script[data-turnstile]"));
    if (turnstileWindow.turnstile) {
      render();
    } else {
      if (!script) {
        script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.dataset.turnstile = "true";
      }
      script.addEventListener("load", render);
      script.addEventListener("error", fail);
      timer = setTimeout(fail, 15000);
      if (!script.isConnected) document.head.appendChild(script);
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
      script?.removeEventListener("load", render);
      script?.removeEventListener("error", fail);
      if (!turnstileWindow.turnstile) script?.remove();
      if (widget.current !== null) turnstileWindow.turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, [siteKey, action, enabled, setError, attempt]);

  function retry() {
    setToken("");
    setFailed(false);
    setAttempt(n => n + 1);
  }

  function reset() {
    setToken("");
    if (widget.current !== null && turnstileWindow.turnstile) {
      try { turnstileWindow.turnstile.reset(widget.current); }
      catch { setFailed(true); }
    }
  }
  return { token, container, siteKey, reset, failed, retry };
}
