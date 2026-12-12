import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useToast } from "@astryxdesign/core/Toast";
import { checkSettingsCharacterAvailability, createSettingsCharacter } from "@/shared/api/catalogApi.js";
import ConfirmDialog from "@/shared/components/ConfirmDialog.jsx";
import { CharacterImage } from "@/shared/components/AssetImage.jsx";
import { createGameCatalog } from "@/shared/lib/games/catalog.js";
import { GAME_IDS, getGameConfig } from "@/shared/lib/games/registry.js";
import { getGameUiMeta } from "@/shared/lib/games/ui.js";
import AdminShell from "@/features/shell/AdminShell.jsx";
import { notifyCharacterCatalogChanged } from "./useCharacterCatalog.js";
import { normalizeCharacterFormSnapshot, slugifyCharacterFormName, validateCharacterForm } from "./characterCatalogForm.js";
import { useUnsavedChangesGuard } from "@/features/settings/useUnsavedChangesGuard.js";
import "./CharacterProfileScreen.css";

const POOLS = ["limited", "standard"];
const initialForm = (game) => ({ game, name: "", slug: "", aliases: [], poolType: "limited", equipmentId: "", element: "", rarity: "", sortOrder: 10, isActive: true, revision: 0 });

export default function CharacterCreateScreen() {
  const { game } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(() => initialForm(game));
  const [baseline] = useState(() => normalizeCharacterFormSnapshot(initialForm(game)));
  const [slugTouched, setSlugTouched] = useState(false);
  const [availability, setAvailability] = useState(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const equipment = useMemo(() => createGameCatalog(form.game).equipment.filter((item) => item.id), [form.game]);
  const dirty = useMemo(() => normalizeCharacterFormSnapshot(form) !== baseline, [baseline, form]);
  const navigationGuard = useUnsavedChangesGuard(dirty, { message: "Thông tin nhân vật chưa được tạo. Bỏ thông tin và rời trang?" });
  const config = getGameConfig(form.game);

  useEffect(() => {
    if (!form.name && !form.slug) { setAvailability(null); setCheckingAvailability(false); return undefined; }
    const controller = new AbortController();
    setAvailability(null);
    setCheckingAvailability(true);
    const timer = window.setTimeout(async () => {
      try {
        setAvailability(await checkSettingsCharacterAvailability({ game: form.game, name: form.name, slug: form.slug }, { signal: controller.signal }));
      } catch (error) {
        if (error.name !== "AbortError") setAvailability(null);
      } finally {
        if (!controller.signal.aborted) setCheckingAvailability(false);
      }
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); setCheckingAvailability(false); };
  }, [form.game, form.name, form.slug]);

  const update = (key, value) => {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "name" && !slugTouched) next.slug = slugifyCharacterFormName(value);
      if (key === "game") next.equipmentId = "";
      return next;
    });
    setFieldErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
  };
  const save = async (event) => {
    event.preventDefault();
    if (saving || checkingAvailability) return;
    const errors = validateCharacterForm(form, { availability });
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    setSaving(true);
    try {
      const result = await createSettingsCharacter({
        game: form.game, name: form.name, slug: form.slug, aliases: form.aliases, poolType: form.poolType,
        equipment: form.equipmentId ? { slug: form.equipmentId, name: equipment.find((item) => item.id === form.equipmentId)?.label || form.equipmentId.replace(/-/g, " "), relation: "signature" } : null,
        element: form.element || null, rarity: form.rarity === "" ? null : Number(form.rarity), sortOrder: Number(form.sortOrder), isActive: form.isActive,
      });
      const item = result.item || result;
      notifyCharacterCatalogChanged(form.game);
      toast({ body: `Đã tạo hồ sơ ${item.name}.`, uniqueID: "character-profile-create" });
      navigate(`/admin/${form.game}/characters/${encodeURIComponent(item.slug)}`, { replace: true });
    } catch (error) {
      setFieldErrors({ form: error.message || "Không thể tạo nhân vật." });
    } finally {
      setSaving(false);
    }
  };
  const leave = () => navigationGuard.requestNavigation(() => navigate(`/admin/${game}/characters`));

  return (
    <AdminShell title="Tạo nhân vật" subtitle={`Thêm nhân vật mới · ${config.label}`} gameId={game} routeBase="/admin" routeSuffix="characters" requestNavigation={navigationGuard.requestNavigation}>
      <div className="cc-profile-breadcrumb"><button className="cc-setting-action" type="button" onClick={leave}>← Danh sách nhân vật</button><span>Hồ sơ mới</span></div>
      <form className={`cc-profile${saving ? " is-saving" : ""}`} onSubmit={save} aria-busy={saving}>
        <section className="cc-profile-hero">
          <div className="cc-profile-portrait"><CharacterImage key={`${form.game}:${form.slug}`} game={form.game} slug={form.slug} alt={form.name || "Ảnh nhân vật xem trước"} loading="eager" /></div>
          <div className="cc-profile-identity"><div className="cc-profile-eyebrow">{config.label} <span>·</span> Tạo hồ sơ</div><h2>{form.name || "Nhân vật mới"}</h2><p>{form.slug || "mã-nhân-vật"} <span>·</span> {form.poolType === "standard" ? "Standard" : "Limited"}</p><div className="cc-profile-badges"><span>Chưa tạo</span><span>{form.rarity ? `${form.rarity}★` : "Chưa đặt độ hiếm"}</span></div><div className="cc-profile-hero-actions"><span className="cc-profile-note">Ảnh được nạp tự động theo game và mã nhân vật. Có thể kiểm tra asset sau khi tạo.</span></div></div>
        </section>
        <div className="cc-profile-layout">
          <div className="cc-profile-main">
            <section className="cc-profile-panel"><div className="cc-profile-panel__heading"><div><span>01 / ĐỊNH DANH</span><h3>Thông tin cơ bản</h3></div><small>Tên và mã là thông tin định danh của hồ sơ.</small></div><div className="cc-profile-fields">
              <label className="cc-profile-field cc-profile-field--wide">Tên hiển thị<input disabled={saving} autoFocus value={form.name} onChange={(event) => update("name", event.target.value)} aria-invalid={Boolean(fieldErrors.name)} placeholder="Ví dụ: Astra Yao" />{fieldErrors.name ? <small className="cc-field-error">{fieldErrors.name}</small> : null}</label>
              <label className="cc-profile-field">Mã nhân vật<input disabled={saving} value={form.slug} onChange={(event) => { setSlugTouched(true); update("slug", event.target.value); }} aria-invalid={Boolean(fieldErrors.slug)} placeholder="astra-yao" />{fieldErrors.slug ? <small className="cc-field-error">{fieldErrors.slug}</small> : availability?.available ? <small>Mã nhân vật đang khả dụng.</small> : availability ? <small className="cc-field-error">Mã hoặc tên đã được sử dụng.</small> : checkingAvailability ? <small>Đang kiểm tra mã…</small> : null}</label>
              <label className="cc-profile-field">Game<select disabled={saving} value={form.game} onChange={(event) => { update("game", event.target.value); navigate(`/admin/${event.target.value}/characters/new`, { replace: true }); }}>{GAME_IDS.map((id) => <option key={id} value={id}>{getGameConfig(id).label}</option>)}</select></label>
              <label className="cc-profile-field">Tên gọi khác<textarea disabled={saving} rows={4} value={form.aliases.join("\n")} onChange={(event) => update("aliases", event.target.value.split(/\n|,/).map((alias) => alias.trim()).filter(Boolean))} placeholder="Mỗi tên một dòng" /><small>Dùng để tìm nhân vật bằng tên phiên âm hoặc tên cũ.</small></label>
            </div></section>
            <section className="cc-profile-panel"><div className="cc-profile-panel__heading"><div><span>02 / PHÂN LOẠI</span><h3>Thông tin game</h3></div></div><div className="cc-profile-fields">
              <label className="cc-profile-field">Nhóm nhân vật<select disabled={saving} value={form.poolType} onChange={(event) => update("poolType", event.target.value)}>{POOLS.map((pool) => <option key={pool} value={pool}>{pool === "standard" ? "Standard" : "Limited"}</option>)}</select></label>
              <label className="cc-profile-field">Độ hiếm<input disabled={saving} type="number" min="1" max="10" value={form.rarity} onChange={(event) => update("rarity", event.target.value)} placeholder="5" />{fieldErrors.rarity ? <small className="cc-field-error">{fieldErrors.rarity}</small> : null}</label>
              <label className="cc-profile-field">Thuộc tính<select disabled={saving} value={form.element} onChange={(event) => update("element", event.target.value)}><option value="">Chưa chọn</option>{Object.keys(getGameUiMeta(form.game).elements).map((element) => <option key={element} value={element}>{element}</option>)}</select></label>
              <label className="cc-profile-field">Thứ tự hiển thị<input disabled={saving} type="number" step="1" value={form.sortOrder} onChange={(event) => update("sortOrder", event.target.value)} />{fieldErrors.sortOrder ? <small className="cc-field-error">{fieldErrors.sortOrder}</small> : null}</label>
              <label className="cc-profile-field">{config.equipmentLabel}<select disabled={saving} value={form.equipmentId} onChange={(event) => update("equipmentId", event.target.value)}><option value="">Chưa liên kết</option>{equipment.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
              <label className="cc-profile-active"><input disabled={saving} type="checkbox" checked={form.isActive} onChange={(event) => update("isActive", event.target.checked)} /> Đưa vào danh sách đang hoạt động</label>
            </div></section>
            {fieldErrors.form ? <div className="cc-form-errors" role="alert">{fieldErrors.form}</div> : null}
          </div>
          <aside className="cc-profile-side"><section className="cc-profile-panel cc-profile-preview"><span>XEM TRƯỚC ẢNH</span><CharacterImage key={`preview:${form.game}:${form.slug}`} game={form.game} slug={form.slug} alt={form.name} /><strong>{form.name || "Nhân vật mới"}</strong><small>{form.slug || "mã-nhân-vật"}</small><p>Asset ảnh sẽ được đối chiếu với slug sau khi tạo.</p></section></aside>
        </div>
        <div className="cc-profile-savebar"><span>{dirty ? "Thông tin chưa được tạo" : "Nhập thông tin để bắt đầu"}</span><div><button className="cc-setting-action" type="button" onClick={leave} disabled={saving}>Hủy</button><button className="cc-setting-action cc-setting-action--primary" type="submit" disabled={saving || checkingAvailability || availability?.available === false}>{saving ? "Đang tạo…" : checkingAvailability ? "Đang kiểm tra…" : "Tạo nhân vật"}</button></div></div>
      </form>
      <ConfirmDialog open={navigationGuard.blocked} title="Rời trang khi còn thay đổi chưa lưu?" body="Thông tin đã nhập sẽ bị mất nếu rời trang trước khi tạo nhân vật." confirmLabel="Bỏ thông tin và rời trang" cancelLabel="Ở lại tạo nhân vật" onCancel={navigationGuard.cancelNavigation} onConfirm={navigationGuard.confirmNavigation} />
    </AdminShell>
  );
}
