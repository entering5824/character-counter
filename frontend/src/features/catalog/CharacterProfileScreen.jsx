import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useToast } from "@astryxdesign/core/Toast";
import { checkSettingsCharacterAvailability, deleteSettingsCharacter, fetchAllSettingsCharacters, updateSettingsCharacter, updateSettingsCharacterStatus } from "@/shared/api/catalogApi.js";
import ConfirmDialog from "@/shared/components/ConfirmDialog.jsx";
import StateMessage from "@/shared/components/StateMessage.jsx";
import { CharacterImage } from "@/shared/components/AssetImage.jsx";
import { createGameCatalog } from "@/shared/lib/games/catalog.js";
import { GAME_IDS, getGameConfig } from "@/shared/lib/games/registry.js";
import { getGameUiMeta } from "@/shared/lib/games/ui.js";
import { notifyCharacterCatalogChanged } from "./useCharacterCatalog.js";
import { formFromCatalogItem, normalizeCharacterFormSnapshot, validateCharacterForm } from "./characterCatalogForm.js";
import { useUnsavedChangesGuard } from "@/features/settings/useUnsavedChangesGuard.js";
import AdminShell from "@/features/shell/AdminShell.jsx";
import "./CharacterProfileScreen.css";

const POOLS = ["limited", "standard", "event", "unknown"];
const profileForm = (item) => ({ ...formFromCatalogItem(item), poolType: item.pool ?? item.poolType ?? "limited" });

export default function CharacterProfileScreen() {
  const { game, characterSlug } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [character, setCharacter] = useState(null);
  const [form, setForm] = useState(null);
  const [baseline, setBaseline] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [availability, setAvailability] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const equipment = useMemo(() => createGameCatalog(form?.game || game).equipment.filter((item) => item.id), [form?.game, game]);
  const dirty = useMemo(() => Boolean(form && normalizeCharacterFormSnapshot(form) !== baseline), [baseline, form]);
  const navigationGuard = useUnsavedChangesGuard(dirty, { message: "Bạn còn thay đổi hồ sơ nhân vật chưa lưu. Bỏ thay đổi và rời trang?" });
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchAllSettingsCharacters({ game });
      const item = result.items.find((entry) => entry.slug === characterSlug);
      if (!item) throw new Error("Không tìm thấy nhân vật trong game này.");
      const next = profileForm(item);
      setCharacter(item);
      setForm(next);
      setBaseline(normalizeCharacterFormSnapshot(next));
      setFieldErrors({});
    } catch (nextError) {
      setError(nextError);
    } finally {
      setLoading(false);
    }
  }, [characterSlug, game]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!form?.name && !form?.slug) { setAvailability(null); setCheckingAvailability(false); return undefined; }
    const controller = new AbortController();
    setAvailability(null);
    setCheckingAvailability(true);
    const timer = window.setTimeout(async () => {
      try {
        setAvailability(await checkSettingsCharacterAvailability({ game: form.game, name: form.name, slug: form.slug, id: form.id }, { signal: controller.signal }));
      } catch (nextError) {
        if (nextError.name !== "AbortError") setAvailability(null);
      } finally {
        if (!controller.signal.aborted) setCheckingAvailability(false);
      }
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); setCheckingAvailability(false); };
  }, [form?.game, form?.id, form?.name, form?.slug, game]);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
  };
  const save = async (event) => {
    event.preventDefault();
    if (saving || checkingAvailability) return;
    const errors = validateCharacterForm(form, { availability });
    setFieldErrors(errors);
    if (form.equipmentId && !form.weaponName.trim()) errors.weaponName = "Nhập tên trang bị.";
    if (Object.keys(errors).length) { setFieldErrors(errors); return; }
    setSaving(true);
    try {
      const result = await updateSettingsCharacter(form.id, {
        game: form.game, name: form.name, slug: form.slug, aliases: form.aliases, pool: form.poolType, element: form.element || null,
        imagePath: form.imagePath.trim() || null,
        ...((form.equipmentId !== (character.signatureWeapon?.slug || "") || form.weaponName !== (character.signatureWeapon?.name || "") || form.weaponImagePath !== (character.signatureWeapon?.imagePath || "")) ? { signatureWeapon: form.equipmentId ? { slug: form.equipmentId, name: form.weaponName.trim(), imagePath: form.weaponImagePath.trim() || null } : null } : {}),
        rarity: form.rarity === "" ? null : Number(form.rarity), sortOrder: Number(form.sortOrder), isActive: form.isActive,
        expectedRevision: form.revision,
      });
      const savedCharacter = { ...(result.item || result), image: (result.item || result).image || character.image, issues: character.issues };
      const next = profileForm(savedCharacter);
      setCharacter(savedCharacter);
      setForm(next);
      setBaseline(normalizeCharacterFormSnapshot(next));
      setFieldErrors({});
      notifyCharacterCatalogChanged(game);
      if (next.game !== game) notifyCharacterCatalogChanged(next.game);
      navigate(`/admin/${next.game}/characters/${encodeURIComponent(next.slug)}`, { replace: true });
      toast({ body: "Đã lưu hồ sơ nhân vật.", uniqueID: "character-profile-save" });
    } catch (nextError) {
      const latest = nextError.payload?.details?.item;
      if (latest) setFieldErrors({ form: "Hồ sơ đã được chỉnh sửa ở nơi khác. Tải lại để xem bản mới nhất." });
      else setFieldErrors({ form: nextError.message || "Không thể lưu hồ sơ." });
    } finally {
      setSaving(false);
    }
  };
  const toggleActive = async () => {
    setSaving(true);
    try {
      const result = await updateSettingsCharacterStatus(character.id, { isActive: !character.isActive, expectedRevision: character.revision });
      const next = result.item;
      const nextForm = profileForm(next);
      setCharacter(next);
      setForm(nextForm);
      setBaseline(normalizeCharacterFormSnapshot(nextForm));
      notifyCharacterCatalogChanged(game);
      toast({ body: next.isActive ? "Đã hiện nhân vật." : "Đã ẩn nhân vật.", uniqueID: "character-profile-status" });
    } catch (nextError) {
      setFieldErrors((current) => ({ ...current, form: nextError.message || "Không thể đổi trạng thái." }));
    } finally { setSaving(false); }
  };
  const remove = async () => {
    setSaving(true);
    try {
      await deleteSettingsCharacter(character.id);
      notifyCharacterCatalogChanged(game);
      navigate(`/admin/${game}/characters`, { replace: true });
    } catch (nextError) {
      const refs = nextError.payload?.details?.references;
      const reasons = [refs?.scoreCounters ? `${refs.scoreCounters} bộ đếm` : "", refs?.roster ? "roster Home/OBS" : "", refs?.equipmentMapping ? "liên kết trang bị" : ""].filter(Boolean);
      setFieldErrors((current) => ({ ...current, form: reasons.length ? `Không thể xóa: nhân vật còn được dùng trong ${reasons.join(", ")}.` : nextError.message || "Không thể xóa nhân vật." }));
    } finally { setSaving(false); setDeleteOpen(false); }
  };
  const leaveToCatalog = () => navigationGuard.requestNavigation(() => navigate(`/admin/${game}/characters`));
  const config = getGameConfig(form?.game || game);
  const equipmentLabel = config.equipmentLabel;

  return (
    <AdminShell title="Hồ sơ nhân vật" subtitle={`${character?.name || characterSlug} · ${config.label}`} gameId={game} routeBase="/admin" routeSuffix="characters" requestNavigation={navigationGuard.requestNavigation}>
      <div className="cc-profile-breadcrumb"><button className="cc-setting-action" type="button" onClick={leaveToCatalog}>← Danh sách nhân vật</button><span>{character?.slug || characterSlug}</span></div>
      {loading ? <StateMessage type="loading" title="Đang tải hồ sơ nhân vật" compact /> : null}
      {!loading && error ? <StateMessage type="error" title="Không tải được hồ sơ" description={error.message} action={<button className="cc-setting-action" type="button" onClick={load}>Thử lại</button>} /> : null}
      {!loading && form && character ? (
        <form className={`cc-profile${saving ? " is-saving" : ""}`} onSubmit={save} aria-busy={saving}>
          <section className="cc-profile-hero">
            <div className="cc-profile-portrait"><CharacterImage key={`${character.id}:${character.image || ""}`} game={form.game} slug={form.slug} src={character.image} alt={form.name} loading="eager" /></div>
            <div className="cc-profile-identity">
              <div className="cc-profile-eyebrow">{config.label} <span>·</span> Hồ sơ quản trị</div>
              <h2>{form.name || "Nhân vật mới"}</h2>
              <p>{form.slug} <span>·</span> {({ standard: "Standard", limited: "Limited", event: "Sự kiện", unknown: "Chưa xác định" })[form.poolType]} <span>·</span> #{form.sortOrder}</p>
              <div className="cc-profile-badges"><span className={character.isActive ? "is-active" : ""}>{character.isActive ? "Đang hoạt động" : "Đang ẩn"}</span><span>{form.rarity ? `${form.rarity}★` : "Chưa đặt độ hiếm"}</span><span>Revision {character.revision}</span></div>
              <div className="cc-profile-hero-actions"><button className="cc-setting-action" type="button" disabled={saving || dirty} title={dirty ? "Lưu hoặc hoàn tác thay đổi trước" : undefined} onClick={toggleActive}>{character.isActive ? "Ẩn nhân vật" : "Hiện nhân vật"}</button><Link className="cc-setting-action" to={`/admin/${form.game}/roster?q=${encodeURIComponent(form.name)}`}>Mở công cụ ảnh &amp; roster</Link></div>
            </div>
          </section>
          <div className="cc-profile-layout">
            <div className="cc-profile-main">
              <section className="cc-profile-panel">
                <div className="cc-profile-panel__heading"><div><span>01 / ĐỊNH DANH</span><h3>Thông tin cơ bản</h3></div><small>Mã nhân vật dùng cho asset và API.</small></div>
                <div className="cc-profile-fields">
                  <label className="cc-profile-field cc-profile-field--wide">Tên hiển thị<input disabled={saving} value={form.name} onChange={(event) => update("name", event.target.value)} aria-invalid={Boolean(fieldErrors.name)} />{fieldErrors.name ? <small className="cc-field-error">{fieldErrors.name}</small> : null}</label>
                  <label className="cc-profile-field">Mã nhân vật<input disabled={saving} value={form.slug} onChange={(event) => update("slug", event.target.value)} aria-invalid={Boolean(fieldErrors.slug)} />{fieldErrors.slug || (availability && !availability.available) ? <small className="cc-field-error">{fieldErrors.slug || "Mã hoặc tên đã được sử dụng."}</small> : null}</label>
                  <label className="cc-profile-field">Game<select disabled={saving} value={form.game} onChange={(event) => { update("game", event.target.value); update("equipmentId", ""); }}>{GAME_IDS.map((id) => <option key={id} value={id}>{getGameConfig(id).label}</option>)}</select></label>
                  <label className="cc-profile-field">Tên gọi khác<textarea disabled={saving} rows={4} value={(form.aliases || []).join("\n")} onChange={(event) => update("aliases", event.target.value.split(/\n|,/).map((alias) => alias.trim()).filter(Boolean))} placeholder="Mỗi tên một dòng" /><small>Dùng tìm kiếm theo tên gọi, tên phiên âm hoặc tên cũ.</small></label>
                </div>
              </section>
              <section className="cc-profile-panel">
                <div className="cc-profile-panel__heading"><div><span>02 / PHÂN LOẠI</span><h3>Thông tin game</h3></div><small>Điều chỉnh vị trí và nhóm gacha.</small></div>
                <div className="cc-profile-fields">
                  <label className="cc-profile-field">Nhóm nhân vật<select disabled={saving} value={form.poolType} onChange={(event) => update("poolType", event.target.value)}>{POOLS.map((pool) => <option key={pool} value={pool}>{({ standard: "Standard", limited: "Limited", event: "Sự kiện", unknown: "Chưa xác định" })[pool]}</option>)}</select></label>
                  <label className="cc-profile-field">Độ hiếm<input disabled={saving} type="number" min="1" max="10" value={form.rarity} onChange={(event) => update("rarity", event.target.value)} /></label>
                  <label className="cc-profile-field">Thuộc tính<select disabled={saving} value={form.element || ""} onChange={(event) => update("element", event.target.value)}><option value="">Chưa chọn</option>{Object.keys(getGameUiMeta(form.game).elements).map((element) => <option key={element} value={element}>{element}</option>)}</select></label>
                  <label className="cc-profile-field">Thứ tự hiển thị<input disabled={saving} type="number" step="1" value={form.sortOrder} onChange={(event) => update("sortOrder", event.target.value)} />{fieldErrors.sortOrder ? <small className="cc-field-error">{fieldErrors.sortOrder}</small> : null}</label>
                  <label className="cc-profile-field">Mã {equipmentLabel}<input disabled={saving} list="profile-equipment" value={form.equipmentId} onChange={(event) => update("equipmentId", event.target.value)} /><datalist id="profile-equipment">{equipment.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</datalist></label>
                  <label className="cc-profile-field">Tên trang bị<input disabled={saving} value={form.weaponName} onChange={(event) => update("weaponName", event.target.value)} />{fieldErrors.weaponName ? <small className="cc-field-error">{fieldErrors.weaponName}</small> : null}</label>
                  <label className="cc-profile-field">Đường dẫn ảnh trang bị<input disabled={saving} value={form.weaponImagePath} onChange={(event) => update("weaponImagePath", event.target.value)} /></label>
                  <label className="cc-profile-field">Đường dẫn ảnh nhân vật<input disabled={saving} value={form.imagePath} onChange={(event) => update("imagePath", event.target.value)} /></label>
                  <label className="cc-profile-active"><input disabled={saving} type="checkbox" checked={form.isActive} onChange={(event) => update("isActive", event.target.checked)} /> Đưa vào danh sách đang hoạt động</label>
                </div>
              </section>
              <section className="cc-profile-panel cc-profile-panel--system">
                <div className="cc-profile-panel__heading"><div><span>03 / HỆ THỐNG</span><h3>Asset và lịch sử</h3></div></div>
                <dl className="cc-profile-metadata"><div><dt>Game</dt><dd>{game}</dd></div><div><dt>Slug hiện tại</dt><dd>{character.slug}</dd></div><div><dt>ID MongoDB</dt><dd>{character.id}</dd></div><div><dt>Trong roster</dt><dd>{character.rosterSelected ? "Có" : "Không"}</dd></div><div><dt>Thứ tự roster</dt><dd>{character.rosterOrder ?? "—"}</dd></div><div><dt>Roster cập nhật bởi</dt><dd>{character.rosterUpdatedBy || "—"}</dd></div><div><dt>Roster cập nhật lúc</dt><dd>{character.rosterUpdatedAt ? new Date(character.rosterUpdatedAt).toLocaleString("vi-VN") : "—"}</dd></div><div><dt>Ngày tạo</dt><dd>{character.createdAt ? new Date(character.createdAt).toLocaleString("vi-VN") : "—"}</dd></div><div><dt>Revision</dt><dd>{character.revision}</dd></div><div><dt>Cập nhật gần nhất</dt><dd>{character.updatedAt ? new Date(character.updatedAt).toLocaleString("vi-VN") : "—"}</dd></div></dl>
                <p className="cc-profile-note">Ảnh nhân vật được nạp từ hệ thống asset theo game và mã nhân vật. Công cụ roster &amp; hình ảnh hỗ trợ kiểm tra asset lỗi, ảnh thay thế và trạng thái xuất bản.</p>
              </section>
              {fieldErrors.form ? <div className="cc-form-errors" role="alert">{fieldErrors.form}</div> : null}
            </div>
              <aside className="cc-profile-side">
              <section className="cc-profile-panel cc-profile-preview"><span>ẢNH ĐANG DÙNG</span><CharacterImage key={`preview:${form.slug}`} game={form.game} slug={form.slug} src={character.image} alt={form.name} /><strong>{form.name}</strong><small>{form.slug}</small><Link to={`/admin/${form.game}/roster?q=${encodeURIComponent(form.name)}`}>Kiểm tra asset →</Link></section>
              <section className="cc-profile-panel cc-profile-danger"><span>KHU VỰC NGUY HIỂM</span><h3>Xóa hồ sơ</h3><p>Xóa vĩnh viễn nhân vật. Máy chủ sẽ chặn nếu còn bộ đếm, roster hoặc liên kết trang bị tham chiếu.</p><button className="cc-setting-action cc-setting-action--destructive" type="button" disabled={saving || dirty} onClick={() => setDeleteOpen(true)}>Xóa nhân vật</button></section>
            </aside>
          </div>
          <div className="cc-profile-savebar"><span>{dirty ? "Có thay đổi chưa lưu" : "Đã đồng bộ"}{character.updatedAt ? ` · cập nhật ${new Date(character.updatedAt).toLocaleDateString("vi-VN")}` : ""}</span><div><button className="cc-setting-action" type="button" disabled={saving} onClick={leaveToCatalog}>Hủy</button><button className="cc-setting-action" type="button" disabled={!dirty || saving} onClick={() => { const next = profileForm(character); setForm(next); setBaseline(normalizeCharacterFormSnapshot(next)); setFieldErrors({}); }}>Hoàn tác</button><button className="cc-setting-action cc-setting-action--primary" type="submit" disabled={!dirty || saving || checkingAvailability || availability?.available === false}>{saving ? "Đang lưu…" : checkingAvailability ? "Đang kiểm tra…" : "Lưu hồ sơ"}</button></div></div>
        </form>
      ) : null}
      <ConfirmDialog open={deleteOpen} title={`Xóa vĩnh viễn “${character?.name || ""}”?`} body="Máy chủ sẽ kiểm tra lại các tham chiếu trước khi xóa. Nếu hồ sơ còn được dùng trong bộ đếm, roster hoặc liên kết trang bị, yêu cầu sẽ bị chặn." confirmLabel="Xóa vĩnh viễn" cancelLabel="Giữ lại" onCancel={() => setDeleteOpen(false)} onConfirm={remove} />
      <ConfirmDialog open={navigationGuard.blocked} title="Rời trang khi còn thay đổi chưa lưu?" body="Các thay đổi trong hồ sơ sẽ bị mất nếu rời trang trước khi lưu." confirmLabel="Bỏ thay đổi và rời trang" cancelLabel="Ở lại chỉnh sửa" onCancel={navigationGuard.cancelNavigation} onConfirm={navigationGuard.confirmNavigation} />
    </AdminShell>
  );
}
