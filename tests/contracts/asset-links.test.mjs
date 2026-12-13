import assert from "node:assert/strict";
import test from "node:test";
import { getCharacterImagePath, getEquipmentImagePath, toCharacterViewModel } from "../../frontend/src/shared/lib/assets.js";
import { serializeCharacter } from "../../backend/legacy/services/characters.service.mjs";

test("asset paths follow the Supabase game folders", () => {
  assert.equal(getCharacterImagePath("gi", "ayaka"), "assets/games/genshin-impact/characters/kamisato-ayaka.webp");
  assert.equal(getEquipmentImagePath("gi", "mistsplitter-reforged"), "assets/games/genshin-impact/weapons/mistsplitter-reforged.webp");
  assert.equal(getCharacterImagePath("hsr", "acheron"), "assets/games/honkai-star-rail/characters/acheron.webp");
  assert.equal(getEquipmentImagePath("hsr", "along-the-passing-shore"), "assets/games/honkai-star-rail/light-cones/along-the-passing-shore.webp");
  assert.equal(getCharacterImagePath("ww", "shorekeeper"), "assets/games/wuthering-waves/characters/the-shorekeeper.webp");
  assert.equal(getEquipmentImagePath("ww", "ages-of-harvest"), "assets/games/wuthering-waves/weapons/ages-of-harvest.webp");
  assert.equal(getCharacterImagePath("zzz", "astra"), "assets/games/zenless-zone-zero/characters/astra-yao.webp");
  assert.equal(getEquipmentImagePath("zzz", "roaring-fur-nace"), "assets/games/zenless-zone-zero/w-engines/roaring-furnace.webp");
});

test("MongoDB image links reach the frontend view model", () => {
  const image = "https://example.test/storage/v1/object/public/GachaCounter/assets/games/zenless-zone-zero/characters/astra-yao.webp";
  const equipmentImage = "https://example.test/storage/v1/object/public/GachaCounter/assets/games/zenless-zone-zero/w-engines/elegant-vanity.webp";
  const oldBase = process.env.VITE_ASSET_BASE_URL;
  process.env.VITE_ASSET_BASE_URL = "https://example.test/storage/v1/object/public/GachaCounter";
  const serialized = serializeCharacter({
    _id: "character-id", game: "zzz", slug: "astra", name: "Astra Yao", imagePath: "assets/games/zenless-zone-zero/characters/astra-yao.webp",
    signatureWeapon: { slug: "elegant-vanity", name: "Elegant Vanity", imagePath: "assets/games/zenless-zone-zero/w-engines/elegant-vanity.webp" },
  });
  if (oldBase === undefined) delete process.env.VITE_ASSET_BASE_URL; else process.env.VITE_ASSET_BASE_URL = oldBase;
  const view = toCharacterViewModel(serialized);
  assert.equal(view.image, image);
  assert.equal(view.characterImageUrl, image);
  assert.equal(view.equipment.image, equipmentImage);
  assert.equal(view.equipment.equipmentImageUrl, equipmentImage);
});
