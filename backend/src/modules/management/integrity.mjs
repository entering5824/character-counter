export function inspectRecords({ users, characters, scores }) {
  const owners = new Map(users.map(u => [String(u._id), u.username]));
  const catalog = new Set(characters.map(c => c.game + ":" + c.slug));
  const equipment = new Set(characters.filter(c => c.signatureWeapon?.slug).map(c => c.game + ":" + c.signatureWeapon.slug));
  return scores.map(s => ({
    id: String(s._id), owner: owners.get(String(s.userId)) || null, game: s.game, counter: s.counterId || "default",
    summary: Object.fromEntries(["win","lose","x2","x3"].map(k => [k, Number(s.summary?.[k] || 0)])),
    characters: Object.keys(s.characterScores || {}).filter(k => !catalog.has(s.game + ":" + k)),
    equipment: Object.keys(s.equipmentScores || {}).filter(k => !equipment.has(s.game + ":" + k)),
  }));
}
export function warnings(records) {
  return inspectRecords(records).filter(s => !s.owner || s.characters.length || s.equipment.length);
}
