import { Link } from "react-router-dom";
import { useSelectedCharacters, useScores, useCharacterWEngines } from "../lib/hooks.js";
import { SPECIAL_ITEMS, AVAILABLE_CHARACTERS, getWEngineById } from "../lib/constants.js";
import "./Home.css";

export default function Home() {
  const [selected] = useSelectedCharacters();
  const [scores, setScores] = useScores();
  const [wEngines] = useCharacterWEngines();
  const selectedChars = AVAILABLE_CHARACTERS.filter((c) => selected.includes(c.name));

  const updateSpecial = (key, delta) => {
    setScores((prev) => ({
      ...prev,
      [key]: Math.max(0, (prev[key] ?? 0) + delta),
    }));
  };

  const updateCharacter = (name, delta) => {
    setScores((prev) => ({
      ...prev,
      [name]: Math.max(0, (prev[name] ?? 0) + delta),
    }));
  };

  const weKey = (id) => `we:${id}`;
  const updateWEngine = (id, delta) => {
    setScores((prev) => ({
      ...prev,
      [weKey(id)]: Math.max(0, (prev[weKey(id)] ?? 0) + delta),
    }));
  };

  return (
    <div className="page-home">
      <header className="page-home__header">
        <div className="page-home__container">
          <span className="page-home__title">Character Counter</span>
          <Link to="/setting" className="page-home__nav-link">Setting</Link>
          <Link to="/obs" className="page-home__nav-link">OBS</Link>
        </div>
      </header>

      <main className="page-home__main page-home__container">
        <aside className="page-home__global-section" aria-label="Thống kê trận">
          <h2 className="page-home__section-title">Thống kê trận</h2>
          <div className="page-home__global">
            {SPECIAL_ITEMS.map((item) => (
              <div key={item.key} className="page-home__card page-home__card--global">
                <div className="page-home__card-label">{item.label}</div>
                <div
                  className="page-home__card-value page-home__value--clickable"
                  title="Click +1"
                  role="button"
                  tabIndex={0}
                  onClick={() => updateSpecial(item.key, 1)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); updateSpecial(item.key, 1); } }}
                >
                  {scores[item.key] ?? 0}
                </div>
                <div className="page-home__card-actions">
                  <button type="button" className="page-home__btn-counter" onClick={() => updateSpecial(item.key, -1)} aria-label="Giảm 1">−</button>
                  <button type="button" className="page-home__btn-counter" onClick={() => updateSpecial(item.key, 1)} aria-label="Tăng 1">+</button>
                </div>
              </div>
            ))}
          </div>
        </aside>

        <section className="page-home__content-section" aria-labelledby="page-home__chars-heading">
          <h2 id="page-home__chars-heading" className="page-home__section-title">Nhân vật & W-Engine</h2>
          <div className="page-home__grid">
          {selectedChars.map((c) => {
            const wEngine = getWEngineById(wEngines[c.name]);
            return (
              <div key={c.name} className="page-home__char-group">
                <div className="page-home__card page-home__char-card">
                  <img src={c.image} alt="" className="page-home__char-icon" />
                  <div className="page-home__char-name">
                    <Link to={`/character/${encodeURIComponent(c.name)}`} className="page-home__char-link">
                      {c.name}
                    </Link>
                  </div>
                  <div
                    className="page-home__char-value page-home__value--clickable"
                    title="Click +1"
                    role="button"
                    tabIndex={0}
                    onClick={() => updateCharacter(c.name, 1)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); updateCharacter(c.name, 1); } }}
                  >
                    {scores[c.name] ?? 0}
                  </div>
                  <div className="page-home__card-actions">
                    <button
                      type="button"
                      className="page-home__btn-counter"
                      onClick={() => updateCharacter(c.name, -1)}
                      aria-label="Giảm 1"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      className="page-home__btn-counter"
                      onClick={() => updateCharacter(c.name, 1)}
                      aria-label="Tăng 1"
                    >
                      +
                    </button>
                  </div>
                </div>
                {wEngine && (
                  <div className="page-home__card page-home__wengine-card">
                    <img src={wEngine.image} alt="" className="page-home__wengine-icon" />
                    <div className="page-home__wengine-name" title={wEngine.label}>{wEngine.label}</div>
                    <div
                      className="page-home__char-value page-home__value--clickable"
                      title="Click +1"
                      role="button"
                      tabIndex={0}
                      onClick={() => updateWEngine(wEngine.id, 1)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); updateWEngine(wEngine.id, 1); } }}
                    >
                      {scores[weKey(wEngine.id)] ?? 0}
                    </div>
                    <div className="page-home__card-actions">
                      <button
                        type="button"
                        className="page-home__btn-counter"
                        onClick={() => updateWEngine(wEngine.id, -1)}
                        aria-label="Giảm 1"
                      >
                        −
                      </button>
                      <button
                        type="button"
                        className="page-home__btn-counter"
                        onClick={() => updateWEngine(wEngine.id, 1)}
                        aria-label="Tăng 1"
                      >
                        +
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          </div>
        </section>
      </main>
    </div>
  );
}
