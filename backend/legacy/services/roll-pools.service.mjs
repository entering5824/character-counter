import { isCanonicalSlug, normalizeGame } from "../utils/slug.mjs";

function fail(status, message) { throw Object.assign(new Error(message), { status }); }
function sanitize(values) { return [...new Set((Array.isArray(values) ? values : []).map((value) => String(value || "").trim()).filter(isCanonicalSlug))]; }

export function createRollPoolsService(charactersRepository) {
  async function get(value) {
    const game = normalizeGame(value);
    if (!game) fail(400, "invalid game");
    const docs = await charactersRepository.findAllByGame(game);
    const selectedDocs = docs.filter((doc) => doc.rosterSelected === true)
      .sort((a, b) => (a.rosterOrder ?? Number.MAX_SAFE_INTEGER) - (b.rosterOrder ?? Number.MAX_SAFE_INTEGER) || Number(a.order || 0) - Number(b.order || 0) || a.slug.localeCompare(b.slug));
    const selected = selectedDocs.map((doc) => doc.slug);
    const latest = docs.filter((doc) => doc.rosterUpdatedAt).sort((a, b) => new Date(b.rosterUpdatedAt).getTime() - new Date(a.rosterUpdatedAt).getTime())[0];
    return { game, selected, limited: selectedDocs.filter((doc) => doc.pool !== "standard").map((doc) => doc.slug), standard: selectedDocs.filter((doc) => doc.pool === "standard").map((doc) => doc.slug), revision: docs.reduce((sum, doc) => sum + Number(doc.revision || 0), 0), updatedBy: latest?.rosterUpdatedBy || null, updatedAt: latest?.rosterUpdatedAt || null };
  }
  async function replaceSelection(value, selected, updatedBy, expectedRevision) {
    const game = normalizeGame(value);
    if (!game || !Array.isArray(selected) || (expectedRevision !== undefined && (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0))) fail(400, "invalid roll pool");
    await charactersRepository.replaceRoster(game, sanitize(selected), String(updatedBy || "admin"), expectedRevision);
    return get(game);
  }
  return { get, replaceSelection, invalidate() {} };
}
