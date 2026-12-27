import { getDefaultEquipmentForCharacter } from "@/shared/lib/games/catalog.js";
import { getCharacterImagePath, getEquipmentImagePath } from "@/shared/lib/assets.js";
import {characterKey} from "./obsPresentation.js";
const wwWeapons = {
  "moongazer-s-sigil": "moongazers-sigil",
  "daybreaker-s-spine": "daybreakers-spine",
  "firstlight-s-herald": "firstlights-herald",
};

export function withWwImages(catalog) {
  const root = catalog.availableCharacters
    .flatMap(c => [c.image, c.equipment?.image])
    .find(url => url?.includes("/assets/games/wuthering-waves/"))
    ?.split("/assets/games/")[0];
  if (!root) return catalog;
  const availableCharacters = catalog.availableCharacters.map(c => {
    const gear = c.equipment;
    const slug = gear?.slug;
    const portrait = c.slug && root + "/" + getCharacterImagePath("ww", c.slug);
    const weapon = slug && root + "/" + getEquipmentImagePath("ww", wwWeapons[slug] ?? slug);
    return {
      ...c, image: c.image || c.characterImageUrl || portrait, alternate: portrait,
      equipment: gear && { ...gear, image: gear.image || gear.equipmentImageUrl || weapon, alternate: weapon },
    };
  });
  return { ...catalog, availableCharacters };
}

export function equipmentFor(gameId,character){
    if (character.equipment?.slug) {
      return {
        id: character.equipment.slug,
        slug: character.equipment.slug,
        names: character.equipment.names,
        translations: character.equipment.translations,
        label: character.equipment.name || character.equipment.slug,
        image: character.equipment.image || character.equipment.equipmentImageUrl,
        alternate: character.equipment.alternate,
      };
    }
    return getDefaultEquipmentForCharacter(gameId, characterKey(character));
}
