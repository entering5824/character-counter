import { translate } from "../../shared/i18n/language.js";
export const SETTINGS_GROUPS = [["limited", "Limited"], ["standard", "Standard"], ["other", translate("Nhóm khác")]];
export const settingsGroup = (item) => ["limited", "standard"].includes(item?.pool) ? item.pool : "other";
export const canSelect = (item) => Number(item?.rarity) !== 4;
export const weaponSlug = (name) => String(name).normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 160);

export function groupSelection(selected, bySlug) {
  return SETTINGS_GROUPS.flatMap(([group]) => selected.filter((slug) => bySlug.has(slug) && canSelect(bySlug.get(slug)) && settingsGroup(bySlug.get(slug)) === group));
}

export function addToGroup(selected, slug, bySlug) {
  if (selected.includes(slug) || !bySlug.has(slug) || !canSelect(bySlug.get(slug))) return selected;
  return groupSelection([...selected, slug], bySlug);
}

export function reorderSettings(selected, source, target, bySlug) {
  if (!selected.includes(source) || !selected.includes(target) || settingsGroup(bySlug.get(source)) !== settingsGroup(bySlug.get(target))) return selected;
  const next = [...selected];
  const targetIndex = selected.indexOf(target);
  next.splice(next.indexOf(source), 1);
  next.splice(targetIndex, 0, source);
  return next;
}

export function equipmentChanges(saved, draft) {
  return Object.fromEntries(Object.entries(draft).filter(([slug, weapon]) => JSON.stringify(saved.get(slug)?.signatureWeapon ?? null) !== JSON.stringify(weapon)));
}
