import { useEffect, useRef, useState } from "react";
import ShinyText from "./ShinyText.jsx";

export default function Counter({
  value,
  onChange,
  ariaLabel,
  size = "compact",
  step = 1,
  stepFast = 5,
  min = 0,
}) {
  const [flash, setFlash] = useState("");
  const [editing, setEditing] = useState(false);
  const [inputValue, setInputValue] = useState(String(value ?? 0));
  const clearFlashRef = useRef(0);
  const holdTimeoutRef = useRef(0);
  const holdIntervalRef = useRef(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.select();
    }
  }, [editing]);

  const applyDelta = (delta) => {
    if (!onChange) return;
    onChange(delta);
    setFlash(delta > 0 ? "inc" : delta < 0 ? "dec" : "");
    window.clearTimeout(clearFlashRef.current);
    clearFlashRef.current = window.setTimeout(() => setFlash(""), delta > 0 ? 760 : 190);
  };

  const commitEdit = () => {
    if (!onChange) {
      setEditing(false);
      return;
    }

    const parsed = parseInt(inputValue, 10);
    if (!Number.isNaN(parsed)) {
      const delta = parsed - (value ?? 0);
      if (delta !== 0) applyDelta(delta);
    }
    setEditing(false);
  };

  const cancelEdit = () => {
    setInputValue(String(value ?? 0));
    setEditing(false);
  };

  const stopHold = () => {
    window.clearTimeout(holdTimeoutRef.current);
    window.clearInterval(holdIntervalRef.current);
    holdTimeoutRef.current = 0;
    holdIntervalRef.current = 0;
  };

  const startHold = (delta) => {
    stopHold();
    holdTimeoutRef.current = window.setTimeout(() => {
      applyDelta(delta);
      holdIntervalRef.current = window.setInterval(() => applyDelta(delta), 90);
    }, 260);
  };

  useEffect(() => () => stopHold(), []);

  const decDisabled = (value ?? 0) <= min;

  return (
    <div
      className={[
        size === "large" ? "cc-counter--large" : "cc-counter--compact",
        "grid w-full min-w-0 overflow-hidden grid-cols-[34px_minmax(0,1fr)_34px] items-center gap-1 rounded-xl border border-white/[0.07] bg-white/[0.035] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,.05)]",
        "transition-all duration-200",
        flash === "inc" ? "cc-counter--inc" : "",
        flash === "dec" ? "border-rose-500/30 bg-rose-500/5" : "",
      ].join(" ")}
      aria-label={ariaLabel}
    >
      <button
        type="button"
        className={[
          "inline-flex h-8 w-8 items-center justify-center rounded-lg",
          "bg-transparent text-zinc-300 font-semibold text-base leading-none",
          "transition-all duration-100 select-none",
          "hover:bg-white/[0.08] hover:text-zinc-100 active:scale-90 disabled:cursor-not-allowed disabled:opacity-35",
        ].join(" ")}
        disabled={decDisabled}
        onClick={(e) => applyDelta(-(e.shiftKey ? stepFast : step))}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          if (decDisabled) return;
          startHold(-step);
        }}
        onPointerUp={stopHold}
        onPointerCancel={stopHold}
        onPointerLeave={stopHold}
        onContextMenu={(e) => {
          e.preventDefault();
          if (!decDisabled) applyDelta(-step);
        }}
        aria-label={`Giảm ${ariaLabel || "bộ đếm"}`}
      >
        −
      </button>

      {editing ? (
        <input
          ref={inputRef}
          type="number"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              commitEdit();
            } else if (e.key === "Escape") {
              cancelEdit();
            }
          }}
          className="no-spinner min-w-0 bg-transparent text-center font-black tabular-nums text-lg leading-none text-zinc-50 outline-none"
          aria-label={ariaLabel}
        />
      ) : (
        <div
          className="cc-counter-value group/value min-w-0 cursor-text overflow-hidden whitespace-nowrap text-center font-black tabular-nums text-lg leading-none text-zinc-50"
          aria-live="polite"
          role="button"
          tabIndex={0}
          onClick={() => {
            setInputValue(String(value ?? 0));
            setEditing(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setInputValue(String(value ?? 0));
              setEditing(true);
            }
          }}
          aria-label={`Sửa trực tiếp ${ariaLabel || "bộ đếm"}`}
          aria-valuenow={Number(value ?? 0)}
        >
          <span className="cc-counter-value__number">
            {flash === "inc" ? (
              <ShinyText
                key={`counter-shine-${value ?? 0}`}
                text={String(value ?? 0)}
                className="cc-counter-shine"
                color="var(--cc-game-accent)"
                shineColor="var(--cc-game-accent-2)"
                speed={0.7}
                delay={0}
                yoyo={false}
                spread={115}
              />
            ) : (value ?? 0)}
          </span>
          <span className="cc-counter-edit-hint" aria-hidden="true">✎</span>
        </div>
      )}

      <button
        type="button"
        className={[
          "inline-flex h-8 w-8 items-center justify-center rounded-lg",
          "bg-transparent text-zinc-300 font-semibold text-base leading-none",
          "transition-all duration-100 select-none",
          "hover:bg-white/[0.06] hover:text-zinc-100 active:scale-90",
        ].join(" ")}
        onClick={(e) => applyDelta(e.shiftKey ? stepFast : step)}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          startHold(step);
        }}
        onPointerUp={stopHold}
        onPointerCancel={stopHold}
        onPointerLeave={stopHold}
        onContextMenu={(e) => {
          e.preventDefault();
          applyDelta(-step);
        }}
        aria-label={`Tăng ${ariaLabel || "bộ đếm"}`}
      >
        +
      </button>
    </div>
  );
}
