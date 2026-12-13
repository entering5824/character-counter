import { translate } from "../../shared/i18n/language.js";
export const ASSET_USAGE = { used: translate("Đang dùng"), source: translate("Nguồn nhập"), unused: translate("Chưa dùng"), unknown: translate("Chưa đối chiếu") };

export function assetUsage(asset) {
  return asset.usage || (asset.referenceCount > 0 ? "used" : asset.manifestReferences?.length ? "source" : asset.manifestChecked ? "unused" : "unknown");
}

/** @param {object[]} assets @param {{kind?: string, scope?: string, query?: string, newPaths?: string[]}} [filters] */
export function filterLibrary(assets, { kind, scope = "used", query = "", newPaths = [] } = {}) {
  const recent = new Set(newPaths);
  const term = query.trim().toLocaleLowerCase();
  return assets.filter((asset) => (!kind || asset.kind === kind) && asset.ready &&
    (scope === "all" || (scope === "new" ? recent.has(asset.storagePath) : assetUsage(asset) === scope)) &&
    `${asset.storagePath} ${(asset.assignedTo || []).map((ref) => ref.characterName).join(" ")}`.toLocaleLowerCase().includes(term))
    .sort((a, b) => Number(recent.has(b.storagePath)) - Number(recent.has(a.storagePath)) || a.storagePath.localeCompare(b.storagePath));
}
