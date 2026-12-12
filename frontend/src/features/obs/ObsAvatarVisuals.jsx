import { ZZZ_GEOMETRY, GI_GEOMETRY, GI_OUTER_PATH } from "./obsGeometry.js";
import { memo, useState } from "react";
import { CharacterImage, EquipmentImage } from "@/shared/components/AssetImage.jsx";
import { Settings } from "lucide-react";

function OverlayImage({ equipment, alternate, src, ...props }) {
  const Image = equipment ? EquipmentImage : CharacterImage;
  const [failed, setFailed] = useState(null);
  const url = failed === src && alternate ? alternate : src;
  return <Image key={url} src={url} {...props} onError={() => setFailed(src)} />;
}

function CountBadge({ value, zzz = false, equipment = false }) {
  return (
    <span key={value} data-active={Number(value) > 0 ? "true" : "false"} className={`obs-count-badge pop${zzz ? " obs-count-badge--zzz" : ""}`}>
      {zzz ? <><ZzzOutline kind="counter" />{equipment ? <Settings aria-hidden="true" /> : <svg className="zzz-agent-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C7 2 4 5 4 10v3l-2 2 3 2h2c0 3 2 5 5 5s5-2 5-5h2l3-2-2-2v-3c0-5-3-8-8-8Zm-3 9a1.2 1.2 0 1 1 0-2.4A1.2 1.2 0 0 1 9 11Zm6 0a1.2 1.2 0 1 1 0-2.4A1.2 1.2 0 0 1 15 11Z" fill="currentColor" fillRule="evenodd" /></svg>}<span>{value}</span></> : <>×{value}</>}
    </span>
  );
}

export const GiOutline = memo(function GiOutline({ kind }) {
  return <svg className={`gi-outline gi-outline--${kind}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <polygon className="gi-outline__main" points={GI_GEOMETRY[kind]} vectorEffect="non-scaling-stroke" />
    {kind === "featured" ? <><path className="gi-outline__inlay" d="M5 4H95 M3 13V87 M5 96H95 M97 13V87" vectorEffect="non-scaling-stroke" /><path className="gi-outline__light" d="M1 27V11L5 1H23 M79 99H95L99 89V72" vectorEffect="non-scaling-stroke" /></> : null}
    {kind === "stat" ? <><path className="gi-outline__inlay" d="M7 8H91 M7 92H91" vectorEffect="non-scaling-stroke" /><path className="gi-outline__light" d="M5 2H22 M78 98H94" vectorEffect="non-scaling-stroke" /></> : null}
  </svg>;
});

export const GiOuterFrame = memo(function GiOuterFrame({ animate }) {
  return <svg className="gi-outer-frame" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true">
    <path className="gi-outer-frame__body" d={GI_OUTER_PATH} vectorEffect="non-scaling-stroke" />
    <path className="gi-outer-frame__bevel" d="M30 8H468L483 16H517L532 8H969L992 31V369L969 392H532L517 384H483L468 392H30L8 369V31Z" vectorEffect="non-scaling-stroke" />
    <path className="gi-outer-frame__inner" d="M31 14H466L481 22H519L534 14H967L986 33V367L967 386H534L519 378H481L466 386H31L14 367V33Z" vectorEffect="non-scaling-stroke" />
    <path className="gi-outer-frame__corner" d="M6 60V30L30 6H73 M927 6H970L994 30V60 M6 340V370L30 394H73 M927 394H970L994 370V340" vectorEffect="non-scaling-stroke" />
    <path className="gi-outer-frame__filigree" d="M19 54V34L34 19H70 M81 19H91 M930 19H966L981 34V54 M909 19H919 M19 346V366L34 381H70 M81 381H91 M930 381H966L981 366V346 M909 381H919 M455 11H480 M520 11H545 M455 389H480 M520 389H545" vectorEffect="non-scaling-stroke" />
    <path className="gi-outer-frame__stars" d="M500 2Q503 9 510 11Q503 13 500 20Q497 13 490 11Q497 9 500 2Z M500 380Q503 387 510 389Q503 391 500 398Q497 391 490 389Q497 387 500 380Z" vectorEffect="non-scaling-stroke" />
    {animate ? <path className="gi-outer-frame__sweep" d="M30 8H468L483 16H517L532 8H969L992 31V369L969 392H532L517 384H483L468 392H30L8 369V31Z" vectorEffect="non-scaling-stroke" /> : null}
  </svg>;
});

const GiSeparator = memo(function GiSeparator() {
  return <svg className="gi-separator" viewBox="0 0 16 100" preserveAspectRatio="none" aria-hidden="true"><path d="M8 3V39 M8 61V97" /><path className="gi-separator__gem" d="M8 42L13 50L8 58L3 50Z" /></svg>;
});

export const ZzzOutline = memo(function ZzzOutline({ outer = false, kind = "limited" }) {
  if (outer) return <svg className="zzz-outline zzz-outline--shell" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true">
    <path className="zzz-shell-structure" d="M20 5H210L220 13H272L281 5H920L930 17H966L993 45V370L973 394H119L111 388H21L5 370V49L12 43V17Z" vectorEffect="non-scaling-stroke" />
    <path className="zzz-shell-bevel" d="M23 10H207L218 18H274L283 10H917L927 22H964L988 48V367L970 389H121L113 383H24L10 367V51L16 45V21Z" vectorEffect="non-scaling-stroke" />
    <path className="zzz-shell-inner" d="M26 14H205L216 22H276L285 14H915L925 26H962L984 50V364L967 385H123L115 379H27L14 364V54L20 47V24Z" vectorEffect="non-scaling-stroke" />
    <path className="zzz-shell-accent" d="M13 43V19L22 10H105 M7 370L22 389H106 M927 22H964L988 48 M925 389H968L989 370" vectorEffect="non-scaling-stroke" />
  </svg>;
  return <svg className={`zzz-outline zzz-outline--${kind}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points={ZZZ_GEOMETRY[kind]} vectorEffect="non-scaling-stroke" />{kind === "limited" && <path className="zzz-limited-highlight" d="M1 24V17L4 1H18 M5 98H27" vectorEffect="non-scaling-stroke" />}</svg>;
});

// Tune a portrait without changing the source asset. Values are CSS object
// position, scale and offsets; unlisted characters use the neutral defaults.
const ZZZ_PORTRAIT_FOCAL = {
  sunbringer: { position: "50% 42%", scale: 1, x: "0%", y: "0%" },
  robin: { position: "50% 42%", scale: 1, x: "0%", y: "0%" },
};

const ObsLimitPair = memo(function ObsLimitPair({
  character,
  equipment,
  score,
  equipmentScore,
  charBorder,
  engineBorder,
  rankClass,
}) {
  return (
    <div className="avatar-row avatar-row--limited-pair">
      <div className={`limited-pair ${rankClass}`}>
        <div className={`limited-pair__slot limited-pair__character-slot ${Number(score) > 0 ? "" : "is-zero"}`}>
          <div
            className={`avatar-shape avatar-shape--limited portrait-frame portrait-frame--character ${rankClass}`}
            style={{ "--frame-color": charBorder }}
          >
            <div className="portrait-frame__rail">
              <div className="portrait-frame__inner">
                <OverlayImage alternate={character.alternate} src={character.image} game={character.game} slug={character.slug} alt={character.name} loading="eager" />
              </div>
            </div>
          </div>
          <div className="limited-pair__count-slot limited-pair__count-slot--char">
            <CountBadge value={score} />
          </div>
        </div>

        <div className={`limited-pair__slot limited-pair__engine-slot ${Number(equipmentScore) > 0 ? "" : "is-zero"}`}>
          <div
            className={`wengine-shape wengine-shape--overlay equipment-separator ${rankClass}`}
            style={{ "--frame-color": engineBorder }}
          >
            <div className="portrait-frame portrait-frame--equipment">
              <div className="portrait-frame__rail">
                <div className="portrait-frame__inner">
                  <OverlayImage equipment alternate={equipment.alternate} src={equipment.image} game={character.game} slug={equipment.slug} alt={equipment.label} className="wengine-inline" loading="eager" />
                </div>
              </div>
            </div>
          </div>
          <div className="limited-pair__count-slot limited-pair__count-slot--engine">
            <CountBadge value={equipmentScore} />
          </div>
        </div>
      </div>
    </div>
  );
});

function sameAvatarRow(previous, next) {
  if (Object.keys(previous).length !== Object.keys(next).length) return false;
  return Object.keys(next).every((key) => {
    if (key !== "equipment") return Object.is(previous[key], next[key]);
    const a = previous.equipment;
    const b = next.equipment;
    if (Object.is(a, b)) return true;
    return Boolean(a && b && ["id", "slug", "image", "label"].every((field) => Object.is(a[field], b[field])));
  });
}

export const ObsAvatarRow = memo(function ObsAvatarRow({
  gameId,
  character,
  equipment,
  isLimited,
  rank,
  score,
  equipmentScore,
  accent,
  engineAccent,
  showEngines,
  animateEffects,
}) {
  const charBorder = accent;
  const showEngine = showEngines && Boolean(equipment?.id) && isLimited;
  const engineBorder = isLimited && engineAccent ? engineAccent : charBorder;
  const rankClass = rank ? `obs-rank-${rank.toLowerCase()}` : "";

  if (gameId === "gi" && isLimited) {
    return (
      <div className="avatar-row avatar-row--gi-featured">
        <div className="gi-featured" style={{ "--gi-character-accent": charBorder || "#89b8ac" }}>
          <GiOutline kind="featured" />
          {animateEffects ? <span key={score} className="gi-featured__pulse" aria-hidden="true" /> : null}
          <div className="gi-featured__portrait"><OverlayImage alternate={character.alternate} src={character.image} game={character.game} slug={character.slug} alt={character.name} loading="eager" /></div>
          <div className="gi-featured__character"><span className="gi-featured__label" title={character.name}>{character.name}</span><CountBadge value={score} /></div>
          {showEngine ? <div className="gi-featured__weapon"><GiSeparator /><div className="gi-featured__weapon-image"><OverlayImage equipment alternate={equipment.alternate} src={equipment.image} game={character.game} slug={equipment.slug} alt={equipment.label} loading="eager" /></div><div className="gi-featured__weapon-info"><span className="gi-featured__label" title={equipment.label}>WEAPON</span><CountBadge value={equipmentScore} /></div></div> : null}
        </div>
      </div>
    );
  }

  if (gameId === "zzz" && isLimited) {
    const focal = ZZZ_PORTRAIT_FOCAL[character.slug] ?? {};
    return (
      <div className="avatar-row avatar-row--zzz-featured">
        <div className="zzz-featured">
          <ZzzOutline />
          <div className="zzz-featured__portrait" style={{ "--portrait-position": focal.position, "--portrait-scale": focal.scale, "--portrait-x": focal.x, "--portrait-y": focal.y }}>
            <OverlayImage alternate={character.alternate} src={character.image} game={character.game} slug={character.slug} alt={character.name} loading="eager" />
          </div>
          <div className="zzz-featured__info">
            <div className="zzz-featured__name" title={character.name}>
              <span className="zzz-featured__star" aria-hidden="true">✦</span>
              <span className="zzz-featured__label">{character.name}</span>
              <span className="zzz-featured__stripes" aria-hidden="true">///</span>
            </div>
            <div className="zzz-featured__counts">
              <CountBadge value={score} zzz />
              {showEngine ? <div className="zzz-featured__equipment">
                <div className="zzz-featured__equipment-image"><ZzzOutline kind="equipment" /><OverlayImage equipment alternate={equipment.alternate} src={equipment.image} game={character.game} slug={equipment.slug} alt={equipment.label} loading="eager" /></div>
                <CountBadge value={equipmentScore} zzz equipment />
              </div> : null}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isLimited && showEngine) {
    return (
      <ObsLimitPair
        character={character}
        equipment={equipment}
        score={score}
        equipmentScore={equipmentScore}
        charBorder={charBorder}
        engineBorder={engineBorder}
        rankClass={rankClass}
      />
    );
  }

  return (
    <div className="avatar-row">
      <div className={`avatar-stack ${isLimited ? rankClass : ""} ${Number(score) > 0 ? "" : "is-zero"}`}>
        {gameId === "zzz" ? <ZzzOutline kind="standard" /> : null}
        <div
          className={`avatar-shape portrait-frame portrait-frame--character ${isLimited ? `avatar-shape--limited ${rankClass}` : "avatar-shape--standard"}`}
          style={{ "--frame-color": charBorder }}
        >
          <div className="portrait-frame__rail">
            <div className="portrait-frame__inner">
              <OverlayImage alternate={character.alternate} src={character.image} game={character.game} slug={character.slug} alt={character.name} loading="eager" />
            </div>
          </div>
        </div>
        <CountBadge value={score} zzz={gameId === "zzz"} />
      </div>
    </div>
  );
}, sameAvatarRow);
