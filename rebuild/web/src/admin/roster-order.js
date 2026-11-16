export const isManagedCharacter = (item) => Number(item?.rarity) !== 4;
export const groupOf = (item) => item?.pool === "limited" ? "limited" : item?.pool === "standard" ? "standard" : "other";

// Reorder only the slots belonging to this group; other groups keep their positions.
export function reorderGroup(draft, bySlug, group, source, target) {
  const members = draft.filter((slug) => groupOf(bySlug.get(slug)) === group && isManagedCharacter(bySlug.get(slug)));
  const from = members.indexOf(source); const to = members.indexOf(target);
  if (from < 0 || to < 0 || from === to) return draft;
  members.splice(from, 1); members.splice(to, 0, source);
  let index = 0;
  return draft.map((slug) => groupOf(bySlug.get(slug)) === group && isManagedCharacter(bySlug.get(slug)) ? members[index++] : slug);
}

