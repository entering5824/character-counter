import { rosters } from "../../frontend/src/features/obs/core/sample.js";

export function landingCatalog(game) {
  const image = slug => "/obs-art/" + game + "/" + slug + ".png";
  return {
    limited: rosters[game].pairs.map(([slug, weapon]) => ({
      slug, image: image(slug),
      equipment: { slug: weapon, image: image(weapon) },
    })),
    standard: rosters[game].standard.map(slug => ({ slug, image: image(slug) })),
  };
}
