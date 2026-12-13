import { translate } from "../../shared/i18n/language.js";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import AdminShell from "@/features/shell/AdminShell.jsx";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import { GAME_IDS, getGameConfig } from "@/shared/lib/games/registry.js";
import { GAME_UI_META, getGameAccentStyle } from "@/shared/lib/games/ui.js";
import "./AppearanceSettingsScreen.css";

const DENSITIES = [
  ["compact", translate("Gọn"), translate("Nhiều thông tin hơn trên mỗi màn hình")],
  ["comfortable", translate("Cân bằng"), translate("Khoảng cách phù hợp cho sử dụng hằng ngày")],
  ["spacious", translate("Thoáng"), translate("Tăng khoảng cách giữa các thẻ và nhóm nội dung")],
];

export default function AppearanceSettingsScreen({ gameId }) {
  const { gameId: activeGame, setGameId, appearance, setAppearance } = useGame();
  const game = getGameConfig(gameId);
  useEffect(() => { if (activeGame !== gameId) setGameId(gameId); }, [activeGame, gameId, setGameId]);

  return (
    <AdminShell
      title={translate("Giao diện")}
      subtitle={translate("{} · Hệ thống màu và bố cục", game.label)}
      gameId={gameId}
      routeBase="/admin"
      routeSuffix="settings"
      routeQuery="section=appearance"
    >
      <nav className="cc-appearance-tabs" aria-label={translate("Thiết lập")}>
        <Link to={`/admin/${gameId}/settings?section=display`}>{translate("Đội hình Home & OBS")}</Link>
        <Link to={`/admin/${gameId}/settings?section=appearance`} aria-current="page">{translate("Giao diện")}</Link>
      </nav>

      <div className="cc-appearance-page">
        <section className="cc-appearance-section">
          <div className="cc-appearance-section__heading"><div><p className="cc-appearance-kicker">GAME THEMES</p><h2>{translate("Palette theo game")}</h2><p>{translate("Mỗi game có màu nhấn và sắc nền riêng. Chọn “Theo game” để tự đổi palette theo game đang mở.")}</p></div></div>
          <div className="cc-appearance-mode-grid">
            {[ ["game", translate("Theo game"), translate("Dùng màu nhận diện của từng game")], ["neutral", translate("Trung tính"), translate("Dùng màu vàng nhạt và tím cho mọi game")] ].map(([id, label, description]) => (
              <button type="button" key={id} className={`cc-appearance-choice${appearance.mode === id ? " is-selected" : ""}`} aria-pressed={appearance.mode === id} onClick={() => setAppearance((current) => ({ ...current, mode: id }))}>
                <span className="cc-appearance-choice__swatches" style={getGameAccentStyle(gameId, id)}><i /><i /></span>
                <strong>{label}</strong><small>{description}</small>
              </button>
            ))}
          </div>
          <div className="cc-appearance-game-grid" aria-label={translate("Palette của bốn game")}>
            {GAME_IDS.map((id) => {
              const meta = GAME_UI_META[id];
              return <div key={id} className={`cc-appearance-game-card${gameId === id ? " is-current" : ""}`} style={getGameAccentStyle(id)}><img src={meta.logo} alt="" /><span><strong>{meta.short}</strong><small>{meta.label}</small></span><i style={{ background: meta.accent }} /><i style={{ background: meta.accent2 }} /></div>;
            })}
          </div>
        </section>

        <section className="cc-appearance-section">
          <div className="cc-appearance-section__heading"><div><p className="cc-appearance-kicker">LAYOUT DENSITY</p><h2>{translate("Mật độ hiển thị")}</h2><p>{translate("Áp dụng cho dashboard và các trang có lưới hoặc danh sách.")}</p></div></div>
          <div className="cc-appearance-density-grid">
            {DENSITIES.map(([id, label, description]) => <button type="button" key={id} className={`cc-appearance-density${appearance.density === id ? " is-selected" : ""}`} aria-pressed={appearance.density === id} onClick={() => setAppearance((current) => ({ ...current, density: id }))}><span className={`cc-appearance-density__sample is-${id}`} aria-hidden="true"><i /><i /><i /></span><strong>{label}</strong><small>{description}</small></button>)}
          </div>
        </section>

        <div className="cc-appearance-preview" style={getGameAccentStyle(gameId, appearance.mode)}>
          <div><span className="cc-appearance-kicker">LIVE PREVIEW · {gameId.toUpperCase()}</span><h2>{game.label}</h2><p>{translate("Accent, viền tập trung và ánh nền cập nhật theo palette đang chọn.")}</p></div>
          <button type="button" className="cc-appearance-preview__button">{translate("Nút thao tác")}</button>
        </div>
      </div>
    </AdminShell>
  );
}
