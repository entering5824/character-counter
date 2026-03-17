import { Link, useParams } from "react-router-dom";
import { useScores, useCharacterWEngines } from "../lib/hooks.js";
import { AVAILABLE_CHARACTERS, getWEngineById } from "../lib/constants.js";
import "./CharacterDetail.css";

export default function CharacterDetail() {
  const { name } = useParams();
  const decodedName = name ? decodeURIComponent(name) : "";
  const character = AVAILABLE_CHARACTERS.find((c) => c.name === decodedName);

  const [scores, setScores] = useScores();
  const [wEngines] = useCharacterWEngines();
  const wEngine = getWEngineById(wEngines[decodedName]);
  const score = scores[decodedName] ?? 0;

  const updateScore = (delta) => {
    setScores((prev) => ({
      ...prev,
      [decodedName]: Math.max(0, (prev[decodedName] ?? 0) + delta),
    }));
  };

  if (!character) {
    return (
      <div className="page-character">
        <header className="page-character__header">
          <div className="page-character__container">
            <Link to="/" className="page-character__back">← Trang chủ</Link>
          </div>
        </header>
        <main className="page-character__main page-character__container">
          <p>Không tìm thấy nhân vật.</p>
        </main>
      </div>
    );
  }

  return (
    <div className="page-character">
      <header className="page-character__header">
        <div className="page-character__container">
          <Link to="/" className="page-character__back">← Trang chủ</Link>
        </div>
      </header>

      <main className="page-character__main page-character__container">
        <div className="page-character__card">
          <img src={character.image} alt="" className="page-character__icon" />
          <h1 className="page-character__name">{character.name}</h1>

          <div className="page-character__score-row">
            <span className="page-character__score-value">{score}</span>
            <div className="page-character__score-actions">
              <button
                type="button"
                className="page-character__btn-counter"
                onClick={() => updateScore(-1)}
              >
                −
              </button>
              <button
                type="button"
                className="page-character__btn-counter"
                onClick={() => updateScore(1)}
              >
                +
              </button>
            </div>
          </div>

          {wEngine && (
            <div className="page-character__wengine">
              {wEngine.image && <img src={wEngine.image} alt="" className="page-character__wengine-img" />}
              <span><strong>W-Engine:</strong> {wEngine.label}</span>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
