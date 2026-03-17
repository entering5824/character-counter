import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelectedCharacters, useCharacterWEngines } from "../lib/hooks.js";
import { AVAILABLE_CHARACTERS, W_ENGINES, getWEngineById } from "../lib/constants.js";
import "./Setting.css";

export default function Setting() {
  const [selected, setSelected] = useSelectedCharacters();
  const [wEngines, setWEngines] = useCharacterWEngines();
  const [draft, setDraft] = useState(new Set(selected));
  const navigate = useNavigate();

  useEffect(() => {
    setDraft(new Set(selected));
  }, [selected]);

  const toggle = (name) => {
    setDraft((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const setWEngine = (name, id) => {
    setWEngines((prev) => (id ? { ...prev, [name]: id } : (() => { const p = { ...prev }; delete p[name]; return p; })()));
  };

  const save = () => {
    setSelected(Array.from(draft));
    navigate("/");
  };

  return (
    <div className="page-setting">
      <header className="page-setting__header">
        <div className="page-setting__container">
          <button type="button" className="page-setting__btn" onClick={() => navigate("/")}>
            ← Back
          </button>
          <button type="button" className="page-setting__btn page-setting__btn-save" onClick={save}>
            Save
          </button>
        </div>
      </header>

      <main className="page-setting__main page-setting__container">
        <h1 className="page-setting__title">Chọn nhân vật hiển thị</h1>

        <div className="page-setting__grid">
          {AVAILABLE_CHARACTERS.map((c) => {
            const checked = draft.has(c.name);
            const currentW = wEngines[c.name] ?? "";
            const wEngine = getWEngineById(currentW);
            return (
              <div
                key={c.name}
                className={`page-setting__card ${checked ? "is-selected" : ""}`}
              >
                <button
                  type="button"
                  className="page-setting__card-trigger"
                  onClick={() => toggle(c.name)}
                >
                  <img src={c.image} alt="" className="page-setting__card-icon" />
                  <span className="page-setting__card-name">{c.name}</span>
                  <span className="page-setting__card-check">
                    {checked ? "☑ Selected" : "☐"}
                  </span>
                </button>
                <div className="page-setting__card-wengine" onClick={(e) => e.stopPropagation()}>
                  <label className="page-setting__card-wengine-label">W-Engine</label>
                  {wEngine?.image && (
                    <img src={wEngine.image} alt="" className="page-setting__card-wengine-img" title={wEngine.label} />
                  )}
                  <select
                    className="page-setting__card-wengine-select"
                    value={currentW}
                    onChange={(e) => setWEngine(c.name, e.target.value)}
                  >
                    {W_ENGINES.map((w) => (
                      <option key={w.id || "none"} value={w.id}>{w.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
