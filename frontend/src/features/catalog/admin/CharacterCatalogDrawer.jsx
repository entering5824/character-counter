import { useEffect, useMemo, useRef, useState } from "react";
import { createGameCatalog } from "@/shared/lib/games/catalog.js";
import {
  checkSettingsCharacterAvailability,
} from "@/shared/api/catalogApi.js";
import {
  formFromCatalogItem,
  normalizeCharacterFormSnapshot,
  slugifyCharacterFormName,
  validateCharacterForm,
} from "@/features/catalog/characterCatalogForm.js";
import ConfirmDialog from "@/shared/components/ConfirmDialog.jsx";
import { CharacterImage } from "@/shared/components/AssetImage.jsx";
import Drawer from "@/shared/components/Drawer.jsx";
import { fetchRosterAssets } from "@/shared/api/rosterAssetsApi.js";
import { getGameUiMeta } from "@/shared/lib/games/ui.js";

const GAME_IDS = ["zzz", "gi", "hsr", "ww"];
const POOL_TYPES = ["limited", "standard"];

function emptyForm(game, poolType) {
  return {
    game,
    name: "",
    slug: "",
    aliases: [],
    poolType,
    equipmentId: "",
    element: "",
    rarity: "",
    sortOrder: 10,
    isActive: true,
    updatedAt: "",
    revision: 0,
  };
}

export default function CharacterCatalogDrawer({ open, initialItem, gameId, poolType, saving, onSubmit, onClose }) {
  const firstInputRef = useRef(null);
  const [form, setForm] = useState(() => initialItem ? formFromCatalogItem(initialItem) : emptyForm(gameId, poolType));
  const [initialSnapshot, setInitialSnapshot] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [availability, setAvailability] = useState(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);
  const [assets, setAssets] = useState([]);
  const [assetError, setAssetError] = useState("");
  useEffect(() => {
    if (!open || !initialItem) return undefined;
    let active = true;
    fetchRosterAssets(form.game).then((data) => { if (active) { setAssets(data.assets.filter((asset) => asset.kind === "character" && asset.status === "ready")); setAssetError(""); } }).catch((error) => { if (active) { setAssets([]); setAssetError(error.message); } });
    return () => { active = false; };
  }, [open, initialItem, form.game]);

  const equipment = useMemo(() => createGameCatalog(form.game).equipment.filter((item) => item.id), [form.game]);
  const currentSnapshot = useMemo(() => normalizeCharacterFormSnapshot(form), [form]);
  const dirty = Boolean(initialSnapshot && currentSnapshot !== initialSnapshot);
  const requestClose = () => {
    if (saving) return;
    if (dirty) setCloseConfirmOpen(true);
    else onClose();
  };

  useEffect(() => {
    if (!open) return;
    const next = initialItem ? formFromCatalogItem(initialItem) : emptyForm(gameId, poolType);
    setForm(next);
    setInitialSnapshot(normalizeCharacterFormSnapshot(next));
    setFieldErrors({});
    setAvailability(null);
    window.setTimeout(() => firstInputRef.current?.focus(), 0);
  }, [gameId, initialItem, open, poolType]);

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    const name = form.name.trim();
    const slug = form.slug.trim();
    if (!name && !slug) {
      setAvailability(null);
      return () => controller.abort();
    }
    setCheckingAvailability(true);
    const timer = window.setTimeout(async () => {
      try {
        const result = await checkSettingsCharacterAvailability({
          game: form.game,
          name,
          slug,
          id: form.id,
        }, { signal: controller.signal });
        setAvailability(result);
      } catch (error) {
        if (error.name !== "AbortError") setAvailability(null);
      } finally {
        setCheckingAvailability(false);
      }
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [form.game, form.id, form.name, form.slug, open]);

  const updateField = (key, value) => {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "name" && !current.id) next.slug = slugifyCharacterFormName(value);
      if (key === "game") next.equipmentId = "";
      return next;
    });
    setFieldErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
  };

  const validateField = (key) => {
    const errors = validateCharacterForm(form, { availability });
    setFieldErrors((current) => ({ ...current, [key]: errors[key] }));
  };

  const submitForm = async (event) => {
    event.preventDefault();
    const errors = validateCharacterForm(form, { availability });
    setFieldErrors(errors);
    if (Object.keys(errors).length || checkingAvailability) return;
    await onSubmit(form, setFieldErrors);
  };

  if (!open) return null;

  return (
    <>
      <Drawer open={open} onClose={requestClose} initialFocusRef={firstInputRef} labelledBy="character-drawer-title" panelClassName="cc-settings-drawer cc-character-catalog-drawer">
          <form className="cc-character-crud-form" onSubmit={submitForm}>
            <div className="cc-settings-drawer__header">
              <div>
                <h2 id="character-drawer-title">{form.id ? "Chỉnh sửa nhân vật" : "Thêm nhân vật"}</h2>
                <p className="cc-form-hint">{dirty ? "Có thay đổi chưa lưu" : "Dữ liệu đã đồng bộ với bản đang mở"}</p>
              </div>
              <button type="button" className="cc-icon-close" aria-label="Đóng" onClick={requestClose}>×</button>
            </div>

            <fieldset className="cc-character-form-section">
              <legend>Thông tin</legend>
              <label>Tên nhân vật
                <input ref={firstInputRef} value={form.name} onChange={(event) => updateField("name", event.target.value)} onBlur={() => validateField("name")} aria-invalid={Boolean(fieldErrors.name)} />
                {fieldErrors.name ? <span className="cc-field-error">{fieldErrors.name}</span> : null}
              </label>
              <label>Mã nhân vật
                <div className="cc-input-status-wrap">
                  <input value={form.slug} onChange={(event) => updateField("slug", event.target.value)} onBlur={() => validateField("slug")} aria-invalid={Boolean(fieldErrors.slug)} />
                  <span role="status">{checkingAvailability ? "Đang kiểm tra…" : availability?.available ? "Mã nhân vật khả dụng" : availability ? "Mã hoặc tên nhân vật đã được dùng" : ""}</span>
                </div>
                {fieldErrors.slug ? <span className="cc-field-error">{fieldErrors.slug}</span> : null}
              </label>
              <label>Tên gọi khác
                <textarea rows={3} value={(form.aliases || []).join("\n")} onChange={(event) => updateField("aliases", event.target.value.split(/\n|,/).map((alias) => alias.trim()).filter(Boolean))} placeholder="Mỗi tên một dòng" />
                <span className="cc-form-hint">Dùng để tìm kiếm và nhận diện nhân vật.</span>
              </label>
              <label>Game
                <select value={form.game} onChange={(event) => updateField("game", event.target.value)}>{GAME_IDS.map((id) => <option key={id} value={id}>{id}</option>)}</select>
              </label>
            </fieldset>

            <fieldset className="cc-character-form-section">
              <legend>Ảnh nhân vật</legend>
              <div className="cc-image-preview">
                <CharacterImage key={`${form.game}:${form.slug}:${form.characterAssetPath}`} src={assets.find((asset) => asset.storagePath === form.characterAssetPath)?.url || (form.characterAssetPath === initialItem?.characterAsset?.storagePath ? form.image : null)} game={form.game} slug={form.slug} alt={form.name || form.slug} />
                <span>Chọn ảnh đã đồng bộ hoặc nhập đường dẫn trong bucket Supabase.</span>
              </div>
              {form.id ? <label>Đường dẫn file ảnh
                <input list="character-asset-paths" value={form.characterAssetPath || ""} onChange={(event) => updateField("characterAssetPath", event.target.value)} placeholder="assets/games/.../characters/ten-anh.webp" />
                <datalist id="character-asset-paths">{assets.map((asset) => <option key={asset.id} value={asset.storagePath}>{asset.displayName}</option>)}</datalist>
              </label> : <p className="cc-form-hint">Lưu nhân vật trước, sau đó mở lại để chọn ảnh.</p>}
              {assetError ? <p className="cc-form-hint">Không tải được danh sách ảnh: {assetError}. Bạn vẫn có thể nhập đường dẫn.</p> : null}
              <p className="cc-form-hint">Đường dẫn được lưu cùng dữ liệu nhân vật. Ảnh chưa đồng bộ có thể cần kiểm tra quyền truy cập Storage.</p>
            </fieldset>

            <fieldset className="cc-character-form-section">
              <legend>Phân loại</legend>
              <label>Nhóm
                <select value={form.poolType} onChange={(event) => updateField("poolType", event.target.value)}>{POOL_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}</select>
              </label>
              <label>Thuộc tính
                <select value={form.element || ""} onChange={(event) => updateField("element", event.target.value)}><option value="">Chưa chọn</option>{Object.keys(getGameUiMeta(form.game).elements).map((element) => <option key={element} value={element}>{element}</option>)}</select>
              </label>
              <label>Equipment
                <input list="character-equipment-options" value={form.equipmentId} onChange={(event) => updateField("equipmentId", event.target.value)} placeholder="Tìm theo mã hoặc tên trang bị" />
                <datalist id="character-equipment-options">{equipment.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</datalist>
              </label>
              <div className="cc-character-form-grid">
                <label>Độ hiếm
                  <input inputMode="numeric" value={form.rarity} onChange={(event) => updateField("rarity", event.target.value)} onBlur={() => validateField("rarity")} />
                  {fieldErrors.rarity ? <span className="cc-field-error">{fieldErrors.rarity}</span> : null}
                </label>
                <label>Thứ tự hiển thị
                  <input inputMode="numeric" value={form.sortOrder} onChange={(event) => updateField("sortOrder", event.target.value)} onBlur={() => validateField("sortOrder")} />
                  {fieldErrors.sortOrder ? <span className="cc-field-error">{fieldErrors.sortOrder}</span> : null}
                </label>
              </div>
              <label className="cc-checkbox-row"><input type="checkbox" checked={form.isActive} onChange={(event) => updateField("isActive", event.target.checked)} /> Đang hoạt động</label>
            </fieldset>

            {fieldErrors.form ? <div className="cc-form-errors">{fieldErrors.form}</div> : null}
            <div className="cc-character-crud-form__actions cc-character-crud-form__actions--sticky">
              <button type="button" className="cc-setting-action" onClick={requestClose}>Đóng</button>
              <button type="submit" className="cc-setting-action cc-setting-action--primary" disabled={saving || checkingAvailability || Object.values(fieldErrors).some(Boolean)}>
                {saving ? "Đang lưu…" : form.id ? "Lưu thay đổi" : "Thêm nhân vật"}
              </button>
            </div>
          </form>
      </Drawer>

      <ConfirmDialog
        open={closeConfirmOpen}
        title="Bỏ các thay đổi chưa lưu?"
        body="Các thay đổi trong drawer sẽ bị mất nếu đóng lúc này."
        confirmLabel="Bỏ thay đổi"
        cancelLabel="Tiếp tục chỉnh sửa"
        onCancel={() => setCloseConfirmOpen(false)}
        onConfirm={() => { setCloseConfirmOpen(false); onClose(); }}
      />
    </>
  );
}
