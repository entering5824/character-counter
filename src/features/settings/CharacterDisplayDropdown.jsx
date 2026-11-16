import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { CharacterImage } from "@/shared/components/AssetImage.jsx";
import "./CharacterDisplayDropdown.css";

function defaultCharacterKey(character) {
  return character?.slug || character?.name || "";
}

export default function CharacterDisplayDropdown({
  characters = [],
  tracked = [],
  onToggle,
  onSelectAll,
  onDeselectAll,
  onRemoveKey,
  disabled = false,
  gameId,
  characterKey = defaultCharacterKey,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterTab, setFilterTab] = useState("all");
  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);

  const deferredQuery = useDeferredValue(searchQuery.trim().toLocaleLowerCase("vi"));

  // Tracked set and mapping
  const trackedSet = useMemo(() => new Set(tracked), [tracked]);

  const characterByKey = useMemo(() => {
    const map = new Map();
    for (const char of characters) {
      map.set(characterKey(char), char);
    }
    return map;
  }, [characterKey, characters]);

  const trackedCharacters = useMemo(() => {
    return tracked.map((key) => characterByKey.get(key)).filter(Boolean);
  }, [characterByKey, tracked]);

  // Counts for tabs
  const limitedCount = useMemo(() => characters.filter((c) => c.poolType !== "standard").length, [characters]);
  const standardCount = useMemo(() => characters.filter((c) => c.poolType === "standard").length, [characters]);
  const visibleCount = trackedCharacters.length;
  const hiddenCount = Math.max(0, characters.length - visibleCount);

  // Filtered characters inside dropdown
  const filteredList = useMemo(() => {
    return characters.filter((char) => {
      const key = characterKey(char);
      const isVisible = trackedSet.has(key);

      if (filterTab === "visible" && !isVisible) return false;
      if (filterTab === "hidden" && isVisible) return false;
      if (filterTab === "limited" && char.poolType === "standard") return false;
      if (filterTab === "standard" && char.poolType !== "standard") return false;

      if (!deferredQuery) return true;
      const name = char.name?.toLocaleLowerCase("vi") || "";
      const slug = char.slug?.toLocaleLowerCase("vi") || "";
      return name.includes(deferredQuery) || slug.includes(deferredQuery);
    });
  }, [characterKey, characters, deferredQuery, filterTab, trackedSet]);

  // Close dropdown on click outside
  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // Focus search input when opened
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleToggleItem = useCallback(
    (char) => {
      if (disabled) return;
      onToggle?.(char);
    },
    [disabled, onToggle],
  );

  const handleRemoveChip = useCallback(
    (key, name, event) => {
      event.stopPropagation();
      if (disabled) return;
      if (onRemoveKey) {
        onRemoveKey(key, name);
      } else {
        const char = characterByKey.get(key);
        if (char) onToggle?.(char);
      }
    },
    [characterByKey, disabled, onRemoveKey, onToggle],
  );

  return (
    <div className="cc-char-dropdown-container" ref={dropdownRef}>
      <div className="cc-char-dropdown-card">
        <div className="cc-char-dropdown-header">
          <div className="cc-char-dropdown-title-group">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: "var(--cc-game-accent)" }}>
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <h2>Chọn nhân vật hiển thị</h2>
            <span className="cc-char-dropdown-title-badge">Home & OBS</span>
          </div>
          <span className="cc-char-dropdown-footer-text">
            Đang chọn <strong>{trackedCharacters.length}</strong>/{characters.length} nhân vật
          </span>
        </div>

        {/* Dropdown Trigger Button */}
        <button
          type="button"
          className={`cc-char-dropdown-trigger ${isOpen ? "is-open" : ""}`}
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-label="Chọn nhân vật xuất hiện trên Home và OBS"
          disabled={disabled && characters.length === 0}
        >
          <div className="cc-char-dropdown-trigger-content">
            {trackedCharacters.length > 0 ? (
              <div className="cc-char-dropdown-avatars-preview">
                {trackedCharacters.slice(0, 4).map((char) => (
                  <CharacterImage
                    key={characterKey(char)}
                    src={char.image}
                    game={char.game || gameId}
                    slug={char.slug}
                    alt={char.name}
                    className="cc-char-dropdown-avatar-thumb"
                    loading="lazy"
                  />
                ))}
                {trackedCharacters.length > 4 && (
                  <div className="cc-char-dropdown-avatar-overflow">
                    +{trackedCharacters.length - 4}
                  </div>
                )}
              </div>
            ) : null}

            <div className="cc-char-dropdown-trigger-text">
              <span className="cc-char-dropdown-trigger-title">
                {trackedCharacters.length > 0
                  ? `Đã chọn ${trackedCharacters.length} nhân vật hiển thị`
                  : "Bấm để chọn nhân vật xuất hiện trên Home và OBS…"}
              </span>
              <span className="cc-char-dropdown-trigger-hint">
                {trackedCharacters.length > 0
                  ? trackedCharacters.map((c) => c.name).join(", ")
                  : "Các nhân vật được chọn sẽ tự động đồng bộ trên Home và màn hình OBS overlay."}
              </span>
            </div>
          </div>

          <svg
            className="cc-char-dropdown-trigger-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>

        {/* Selected Chips Row */}
        {trackedCharacters.length > 0 ? (
          <div className="cc-char-selected-chips-wrap">
            <span className="cc-char-selected-chips-label">Nhân vật đang kích hoạt:</span>
            <div className="cc-char-selected-chips-list" role="list" aria-label="Danh sách nhân vật đang hiển thị">
              {trackedCharacters.map((char) => {
                const key = characterKey(char);
                return (
                  <div key={key} className="cc-char-chip" role="listitem">
                    <CharacterImage
                      src={char.image}
                      game={char.game || gameId}
                      slug={char.slug}
                      alt={char.name}
                      className="cc-char-chip__avatar"
                      loading="lazy"
                    />
                    <span className="cc-char-chip__name">{char.name}</span>
                    {!disabled ? (
                      <button
                        type="button"
                        className="cc-char-chip__remove"
                        onClick={(event) => handleRemoveChip(key, char.name, event)}
                        title={`Bỏ hiển thị ${char.name} trên Home và OBS`}
                        aria-label={`Bỏ hiển thị ${char.name}`}
                      >
                        ×
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Dropdown Menu Popover */}
        {isOpen ? (
          <div className="cc-char-dropdown-menu" role="listbox" aria-multiselectable="true">
            {/* Toolbar: Search, Filters, Quick Actions */}
            <div className="cc-char-dropdown-menu-toolbar">
              <div className="cc-char-dropdown-search-box">
                <svg className="cc-char-dropdown-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <input
                  ref={searchInputRef}
                  className="cc-char-dropdown-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Tìm nhân vật theo tên hoặc mã…"
                  aria-label="Tìm kiếm nhân vật"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    className="cc-char-dropdown-search-clear"
                    onClick={() => setSearchQuery("")}
                    aria-label="Xóa từ khóa tìm kiếm"
                  >
                    ×
                  </button>
                ) : null}
              </div>

              <div className="cc-char-dropdown-tabs-row">
                <div className="cc-char-dropdown-filter-tabs" role="tablist">
                  {[
                    ["all", `Tất cả (${characters.length})`],
                    ["visible", `Đang hiển thị (${visibleCount})`],
                    ["hidden", `Đã ẩn (${hiddenCount})`],
                    ["limited", `Giới hạn (${limitedCount})`],
                    ["standard", `Thường (${standardCount})`],
                  ].map(([tabId, label]) => (
                    <button
                      key={tabId}
                      type="button"
                      role="tab"
                      aria-selected={filterTab === tabId}
                      className={`cc-char-dropdown-tab-btn ${filterTab === tabId ? "is-active" : ""}`}
                      onClick={() => setFilterTab(tabId)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {!disabled ? (
                  <div className="cc-char-dropdown-actions">
                    {onSelectAll ? (
                      <button
                        type="button"
                        className="cc-char-dropdown-action-btn"
                        onClick={onSelectAll}
                        title="Chọn tất cả nhân vật"
                      >
                        Chọn tất cả
                      </button>
                    ) : null}
                    {onDeselectAll ? (
                      <button
                        type="button"
                        className="cc-char-dropdown-action-btn"
                        onClick={onDeselectAll}
                        title="Bỏ chọn tất cả"
                      >
                        Bỏ chọn hết
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Scrollable list of characters */}
            <div className="cc-char-dropdown-list">
              {filteredList.map((char) => {
                const key = characterKey(char);
                const isSelected = trackedSet.has(key);
                const isLimited = char.poolType !== "standard";

                return (
                  <button
                    key={key}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`cc-char-dropdown-item ${isSelected ? "is-selected" : ""}`}
                    onClick={() => handleToggleItem(char)}
                    disabled={disabled}
                  >
                    <div className="cc-char-dropdown-item-left">
                      <div className="cc-char-dropdown-item-avatar-wrap">
                        <CharacterImage
                          src={char.image}
                          game={char.game || gameId}
                          slug={char.slug}
                          alt={char.name}
                          className="cc-char-dropdown-item-avatar"
                          loading="lazy"
                        />
                      </div>
                      <div className="cc-char-dropdown-item-info">
                        <span className="cc-char-dropdown-item-name">{char.name}</span>
                        <div className="cc-char-dropdown-item-badges">
                          <span className={`cc-char-dropdown-item-type ${isLimited ? "is-limited" : ""}`}>
                            {isLimited ? "Giới hạn" : "Thường"}
                          </span>
                          {char.slug ? (
                            <span className="cc-char-dropdown-item-slug">· {char.slug}</span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="cc-char-dropdown-item-check" aria-hidden="true">
                      {isSelected ? (
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      ) : null}
                    </div>
                  </button>
                );
              })}

              {filteredList.length === 0 ? (
                <div className="cc-char-dropdown-empty">
                  Không tìm thấy nhân vật phù hợp với bộ lọc.
                </div>
              ) : null}
            </div>

            {/* Dropdown Footer */}
            <div className="cc-char-dropdown-footer">
              <span className="cc-char-dropdown-footer-text">
                {trackedCharacters.length > 0
                  ? `Đã chọn ${trackedCharacters.length} nhân vật xuất hiện trên Home & OBS`
                  : "Chưa chọn nhân vật nào hiển thị"}
              </span>
              <button
                type="button"
                className="cc-char-dropdown-close-btn"
                onClick={() => setIsOpen(false)}
              >
                Đóng
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
