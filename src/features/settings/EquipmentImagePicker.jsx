import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EquipmentImage } from "@/shared/components/AssetImage.jsx";
import "./EquipmentImagePicker.css";

function getPopoverPosition(trigger) {
  const rect = trigger.getBoundingClientRect();
  const width = Math.min(360, window.innerWidth - 16);
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
  const below = window.innerHeight - rect.bottom - 8;
  const above = rect.top - 8;
  const openAbove = below < 280 && above > below;
  const maxHeight = Math.max(120, Math.min(360, (openAbove ? above : below) - 8));
  return {
    left,
    top: openAbove ? Math.max(8, rect.top - maxHeight - 8) : rect.bottom + 8,
    width,
    maxHeight,
  };
}

export default function EquipmentImagePicker({
  options,
  value,
  onChange,
  gameId,
  label,
  placeholder = "Chưa liên kết",
  allowClear = true,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const searchRef = useRef(null);
  const selected = options.find((item) => item.id === value);
  const normalizedQuery = query.trim().toLocaleLowerCase("vi");
  const filtered = normalizedQuery
    ? options.filter((item) => `${item.label} ${item.id}`.toLocaleLowerCase("vi").includes(normalizedQuery))
    : options;

  useEffect(() => {
    if (!open) return undefined;
    const updatePosition = () => {
      if (triggerRef.current) setPosition(getPopoverPosition(triggerRef.current));
    };
    const handlePointerDown = (event) => {
      if (!triggerRef.current?.contains(event.target) && !panelRef.current?.contains(event.target)) setOpen(false);
    };
    updatePosition();
    searchRef.current?.focus();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open]);

  const choose = (nextValue) => {
    onChange(nextValue);
    setOpen(false);
    setQuery("");
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const optionsInPanel = [...panelRef.current.querySelectorAll('[role="option"]')];
      if (!optionsInPanel.length) return;
      event.preventDefault();
      const currentIndex = optionsInPanel.indexOf(document.activeElement);
      const nextIndex = currentIndex < 0
        ? event.key === "ArrowDown" ? 0 : optionsInPanel.length - 1
        : (currentIndex + (event.key === "ArrowDown" ? 1 : -1) + optionsInPanel.length) % optionsInPanel.length;
      optionsInPanel[nextIndex].focus();
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="cc-equipment-picker-trigger"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => {
          setQuery("");
          setOpen((current) => !current);
        }}
      >
        {selected?.slug ? <EquipmentImage src={selected.image} game={gameId} slug={selected.slug} alt="" loading="lazy" /> : <span className="cc-equipment-picker-empty" aria-hidden="true">—</span>}
        <span className="cc-equipment-picker-trigger__label">{selected?.label || placeholder}</span>
        <span className="cc-equipment-picker-chevron" aria-hidden="true">⌄</span>
      </button>
      {open && !disabled && createPortal(
        <div
          ref={panelRef}
          className="cc-equipment-picker-panel"
          role="dialog"
          aria-label={label}
          style={position || { visibility: "hidden" }}
          onKeyDown={handleKeyDown}
        >
          <input
            ref={searchRef}
            className="cc-equipment-picker-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tìm theo tên hoặc mã trang bị…"
            aria-label="Tìm trang bị"
          />
          <div className="cc-equipment-picker-options" role="listbox" aria-label="Danh sách trang bị">
            {allowClear && !normalizedQuery ? (
              <button type="button" role="option" aria-selected={!value} className="cc-equipment-picker-option" onClick={() => choose("")}>
                <span className="cc-equipment-picker-option__empty" aria-hidden="true">—</span>
                <span>Chưa liên kết</span>
              </button>
            ) : null}
            {filtered.map((item) => (
              <button key={item.id} type="button" role="option" aria-selected={item.id === value} className="cc-equipment-picker-option" onClick={() => choose(item.id)}>
                <EquipmentImage src={item.image} game={gameId} slug={item.slug} alt="" loading="lazy" />
                <span>{item.label}</span>
                {item.id === value ? <span className="cc-equipment-picker-check" aria-hidden="true">✓</span> : null}
              </button>
            ))}
            {!filtered.length ? <p className="cc-equipment-picker-no-results">Không tìm thấy trang bị.</p> : null}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
