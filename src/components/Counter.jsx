import { useEffect, useRef, useState } from "react";

export default function Counter({
  value,
  onChange,
  ariaLabel,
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
    clearFlashRef.current = window.setTimeout(() => setFlash(""), 160);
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
        "grid w-full min-w-0 overflow-hidden grid-cols-[34px_minmax(0,1fr)_34px] items-center gap-2 rounded-xl border border-zinc-700/70 bg-zinc-950/35 px-2 py-1.5",
        "transition-[transform,background-color,border-color,box-shadow] duration-150",
        flash === "inc"
          ? "border-violet-400/70 bg-violet-500/15 shadow-[0_0_14px_rgba(124,58,237,0.2)]"
          : "",
        flash === "dec"
          ? "border-rose-400/70 bg-rose-500/15 shadow-[0_0_12px_rgba(244,63,94,0.18)]"
          : "",
      ].join(" ")}
      aria-label={ariaLabel}
    >
      <button
        type="button"
        className={[
          "inline-flex h-[34px] w-[34px] items-center justify-center rounded-xl",
          "border border-zinc-700 bg-zinc-800/90 text-white font-black text-lg leading-none",
          "transition-[transform,background-color,border-color] duration-100 select-none",
          "hover:border-violet-400/70 hover:bg-zinc-700 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed",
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
        aria-label="Giảm"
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
          className="no-spinner min-w-0 bg-transparent text-center font-black tabular-nums text-[22px] leading-none text-zinc-100 outline-none"
          aria-label={ariaLabel}
        />
      ) : (
        <div
          className="min-w-0 overflow-hidden text-center font-black tabular-nums text-[22px] leading-none text-zinc-100 whitespace-nowrap cursor-text"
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
        >
          {value ?? 0}
        </div>
      )}

      <button
        type="button"
        className={[
          "inline-flex h-[34px] w-[34px] items-center justify-center rounded-xl",
          "border border-zinc-700 bg-zinc-800/90 text-white font-black text-lg leading-none",
          "transition-[transform,background-color,border-color] duration-100 select-none",
          "hover:border-violet-400/70 hover:bg-zinc-700 active:scale-95",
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
        aria-label="Tăng"
      >
        +
      </button>
    </div>
  );
}

