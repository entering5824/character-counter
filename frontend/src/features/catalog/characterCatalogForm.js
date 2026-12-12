
export function slugifyCharacterFormName(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[''`]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .toLowerCase();
}

export function validateCharacterForm(form, { availability } = {}) {
  const errors = {};
  const name = String(form?.name ?? "").trim();
  const slug = String(form?.slug ?? "").trim();
  if (!name) errors.name = "Ten nhan vat khong duoc rong.";
  else if (name.length > 100) errors.name = "Ten nhan vat toi da 100 ky tu.";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) errors.slug = "Slug phai la kebab-case chu thuong.";
  if (!Number.isFinite(Number(form?.sortOrder))) errors.sortOrder = "Thu tu phai la so.";
  if (form?.rarity !== "" && form?.rarity != null && !Number.isFinite(Number(form.rarity))) errors.rarity = "Rarity phai la so.";
  if (availability?.conflicts?.name) errors.name = `Ten da duoc dung boi ${availability.conflicts.name.name}.`;
  if (availability?.conflicts?.slug) errors.slug = `Slug da duoc dung boi ${availability.conflicts.slug.name}.`;
  if (availability?.available === false && !errors.slug) errors.slug = "Mã nhân vật hoặc tên hiển thị đã được sử dụng.";
  if (availability?.identityBlocked) errors.slug = "Không thể đổi mã hoặc game khi nhân vật còn được tham chiếu. Hãy gỡ liên kết trước.";
  return errors;
}

export function normalizeCharacterFormSnapshot(form) {
  return JSON.stringify({
    id: form?.id ?? null,
    game: form?.game ?? "",
    name: String(form?.name ?? "").trim(),
    slug: String(form?.slug ?? "").trim(),
    aliases: Array.isArray(form?.aliases) ? form.aliases.map((alias) => String(alias).trim()).filter(Boolean) : [],
    poolType: form?.poolType ?? "limited",
    element: form?.element ?? "",
    imagePath: form?.imagePath ?? "", weaponName: form?.weaponName ?? "", weaponImagePath: form?.weaponImagePath ?? "",
    equipmentId: String(form?.equipmentId ?? "").trim(),
    characterAssetPath: String(form?.characterAssetPath ?? "").trim(),
    rarity: form?.rarity === "" ? "" : Number(form?.rarity ?? 0),
    sortOrder: Number(form?.sortOrder ?? 0),
    isActive: form?.isActive !== false,
    updatedAt: form?.updatedAt ?? "",
    revision: Math.max(0, Math.trunc(Number(form?.revision ?? 0))),
  });
}

export function formFromCatalogItem(item) {
  return {
    id: item.id,
    game: item.game,
    name: item.name,
    slug: item.slug,
    aliases: Array.isArray(item.aliases) ? item.aliases : [],
    poolType: item.poolType ?? (item.pool === "standard" ? "standard" : "limited"),
    element: item.element ?? "",
    imagePath: item.imagePath || "", weaponName: item.signatureWeapon?.name || "", weaponImagePath: item.signatureWeapon?.imagePath || "",
    equipmentId: item.equipment?.slug || item.equipmentId || "",
    characterAssetPath: item.characterAsset?.storagePath || "",
    image: item.image || "",
    rarity: item.rarity ?? "",
    sortOrder: item.sortOrder ?? item.order ?? 0,
    isActive: item.isActive ?? item.active !== false,
    updatedAt: item.updatedAt || "",
    revision: Math.max(0, Math.trunc(Number(item.revision ?? 0))),
  };
}
