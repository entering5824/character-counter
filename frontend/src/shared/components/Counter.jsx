import { translate } from "../i18n/language.js";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import ShinyText from "./ShinyText.jsx";
import "./Counter.css";

let feedbackAudioContext = null;

const COUNTER_FLASH_DURATION_MS = {
  inc: 760,
  dec: 190,
};

function playCounterTick() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  feedbackAudioContext ??= new AudioContext();
  const now = feedbackAudioContext.currentTime;
  const oscillator = feedbackAudioContext.createOscillator();
  const gain = feedbackAudioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(720, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.035, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
  oscillator.connect(gain);
  gain.connect(feedbackAudioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.05);
}

export default function Counter({
  value,
  onChange,
  canEditValue = true,
  ariaLabel,
  size = "compact",
  step = 1,
  stepFast = 5,
  min = 0,
  max = 99999,
  feedbackSound = false,
  className = "",
}) {
  const [flash, setFlash] = useState("");
  const [editing, setEditing] = useState(false);
  const [inputValue, setInputValue] = useState(String(value ?? 0));
  const [editError, setEditError] = useState("");
  const editErrorId = useId();
  const [isHolding, setIsHolding] = useState(false);
  const [isHoldPending, setIsHoldPending] = useState(false);
  const [holdDirection, setHoldDirection] = useState(1);
  const [holdAnnouncement, setHoldAnnouncement] = useState("");
  const clearFlashRef = useRef(0);
  const holdTimeoutRef = useRef(0);
  const holdIntervalRef = useRef(0);
  const valueNode = useRef(null);
  const inputRef = useRef(null);
  const valueRef = useRef(value ?? 0);
  const isHoldingRef = useRef(false);
  const suppressHoldClickRef = useRef(false);
  const ariaLabelRef = useRef(ariaLabel);

  useEffect(() => {
    valueRef.current = value ?? 0;
    ariaLabelRef.current = ariaLabel;
  }, [ariaLabel, value]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.select();
    }
  }, [editing]);

  const applyDelta = (delta) => {
    if (!onChange) return;
    const current = Number(valueRef.current);
    const bounded = Math.min(max, Math.max(min, current + delta)) - current;
    if (bounded !== delta) {
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        valueNode.current?.animate([
          { scale: "1" }, { scale: "0.91" }, { scale: "1.04" }, { scale: "1" },
        ], { duration: 220 });
      }
      if (!bounded) return;
      delta = bounded;
    }
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const node = valueNode.current;
      node?.animate([{scale:"1"},{scale:"1.1"},{scale:"1"}], {duration:240});
      node?.closest(".cc-character-card,.cc-limited-card,.cc-main-counter-card")?.animate(
        [{outline:"2px solid #ffd488"},{outline:"2px solid transparent"}], {duration:350});
    }
    onChange(delta);
    if (feedbackSound && delta !== 0) playCounterTick();
    setFlash(delta > 0 ? "inc" : delta < 0 ? "dec" : "");
    window.clearTimeout(clearFlashRef.current);
    clearFlashRef.current = window.setTimeout(
      () => setFlash(""),
      delta > 0 ? COUNTER_FLASH_DURATION_MS.inc : COUNTER_FLASH_DURATION_MS.dec,
    );
  };

  const commitEdit = () => {
    if (!onChange || !canEditValue) {
      setEditing(false);
      return;
    }

    const normalized = inputValue.trim();
    const parsed = Number(normalized);
    if (!normalized || !Number.isFinite(parsed)) {
      setEditError(translate("Nhập một số hợp lệ."));
      setInputValue(String(value ?? min));
      setEditing(false);
      return;
    }
    const clamped = Math.min(max, Math.max(min, Math.round(parsed)));
    const delta = clamped - (value ?? 0);
    if (delta !== 0) applyDelta(delta);
    setEditError("");
    setEditing(false);
  };

  const cancelEdit = () => {
    setInputValue(String(value ?? 0));
    setEditError("");
    setEditing(false);
  };

  const stopHold = useCallback(() => {
    const wasHolding = isHoldingRef.current || holdIntervalRef.current;
    window.clearTimeout(holdTimeoutRef.current);
    window.clearInterval(holdIntervalRef.current);
    holdTimeoutRef.current = 0;
    holdIntervalRef.current = 0;
    setIsHoldPending(false);
    if (wasHolding) {
      isHoldingRef.current = false;
      setIsHolding(false);
      setHoldAnnouncement(`${ariaLabelRef.current || translate("Bộ đếm")} ${valueRef.current}`);
    }
  }, []);

  const startHold = (delta) => {
    stopHold();
    suppressHoldClickRef.current = false;
    setHoldDirection(delta < 0 ? -1 : 1);
    setIsHoldPending(true);
    holdTimeoutRef.current = window.setTimeout(() => {
      setIsHoldPending(false);
      isHoldingRef.current = true;
      suppressHoldClickRef.current = true;
      setIsHolding(true);
      applyDelta(delta);
      holdIntervalRef.current = window.setInterval(() => {
        if (delta < 0 ? valueRef.current <= min : valueRef.current >= max) {
          stopHold();
          return;
        }
        applyDelta(delta);
      }, 90);
    }, 260);
  };

  useEffect(() => {
    if (!isHoldPending && !isHolding) return;
    window.addEventListener("blur", stopHold);
    window.addEventListener("pointerup", stopHold);
    document.addEventListener("visibilitychange", stopHold);
    return () => {
      window.removeEventListener("blur", stopHold);
      window.removeEventListener("pointerup", stopHold);
      document.removeEventListener("visibilitychange", stopHold);
    };
  }, [isHoldPending, isHolding, stopHold]);

  useEffect(() => () => {
    window.clearTimeout(clearFlashRef.current);
    window.clearTimeout(holdTimeoutRef.current);
    window.clearInterval(holdIntervalRef.current);
  }, []);

  const decDisabled = (value ?? 0) <= min;

  return (
    <div
      className={[
        size === "large" ? "cc-counter--large" : "cc-counter--compact",
        "cc-counter relative grid w-full min-w-0 items-center",
        className,
        flash === "inc" ? "cc-counter--inc" : "",
        flash === "dec" ? "cc-counter--dec" : "",
        isHolding ? "cc-counter--holding" : "",
      ].join(" ")}
      aria-label={ariaLabel}
    >
      <button
        type="button"
        className={[
          "cc-counter-button inline-flex items-center justify-center",
          "select-none disabled:cursor-not-allowed disabled:opacity-35",
        ].join(" ")}
        disabled={decDisabled}
        onClick={(e) => {
          if (e.detail > 0 && suppressHoldClickRef.current) { suppressHoldClickRef.current = false; return; }
          applyDelta(-(e.shiftKey ? stepFast : step));
        }}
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
        aria-label={translate("Giảm {}", ariaLabel || translate("bộ đếm"))}
      >
        −
      </button>

      {editing ? (
        <input
          ref={inputRef}
          type="number"
          min={min}
          max={max}
          step="1"
          value={inputValue}
          onChange={(e) => {
            const nextValue = e.target.value;
            const parsed = Number(nextValue);
            setInputValue(nextValue);
            setEditError(!nextValue.trim() || !Number.isFinite(parsed) || parsed < min || parsed > max ? translate("Giá trị sẽ được chuẩn hóa khi xác nhận.") : "");
          }}
          onBlur={commitEdit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              commitEdit();
            } else if (e.key === "Escape") {
              cancelEdit();
            }
          }}
          className={`cc-counter-value cc-counter-edit-input no-spinner min-w-0 bg-transparent text-center font-black tabular-nums text-lg leading-none text-zinc-50 outline-none${editError ? " is-invalid" : ""}`}
          aria-label={ariaLabel}
          aria-invalid={Boolean(editError)}
          aria-describedby={editError ? editErrorId : undefined}
        />
      ) : (
        <button
          type="button"
          ref={valueNode}
          className="cc-counter-value group/value min-w-0 cursor-text overflow-hidden whitespace-nowrap text-center font-black tabular-nums text-lg leading-none text-zinc-50"
          aria-live={isHolding ? "off" : "polite"}
          disabled={!canEditValue}
          onClick={() => {
            setInputValue(String(value ?? 0));
            setEditing(true);
          }}
          aria-label={translate("Sửa trực tiếp {}", ariaLabel || translate("bộ đếm"))}
        >
          <span className="cc-counter-value__number" style={{ "--cc-digits": String(value ?? 0).length }}>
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
        </button>
      )}

      {editing && editError ? <span id={editErrorId} className="sr-only" role="status">{editError}</span> : null}

      {(isHoldPending || isHolding) ? (
        <span
          className="cc-counter-hold-status pointer-events-none absolute left-1/2 top-full z-10 mt-1 -translate-x-1/2 whitespace-nowrap rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-zinc-200"
          role="status"
          aria-live="polite"
        >
          {isHolding
            ? translate("Đang {} liên tục · thả để dừng", holdDirection > 0 ? translate("tăng") : translate("giảm"))
            : translate("Giữ để thay đổi liên tục")}
        </span>
      ) : null}

      <span className="sr-only" aria-live="polite">{holdAnnouncement}</span>

      <button
        type="button"
        className={[
          "cc-counter-button inline-flex items-center justify-center",
          "select-none disabled:cursor-not-allowed disabled:opacity-35",
        ].join(" ")}
        disabled={(value ?? 0) >= max}
        onClick={(e) => {
          if (e.detail > 0 && suppressHoldClickRef.current) { suppressHoldClickRef.current = false; return; }
          applyDelta(e.shiftKey ? stepFast : step);
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          startHold(step);
        }}
        onPointerUp={stopHold}
        onPointerCancel={stopHold}
        onPointerLeave={stopHold}
        onContextMenu={(e) => {
          e.preventDefault();
          applyDelta(step);
        }}
        aria-label={translate("Tăng {}", ariaLabel || translate("bộ đếm"))}
      >
        +
      </button>
    </div>
  );
}
