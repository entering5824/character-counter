import { Routes, Route } from "react-router-dom";
import Home from "./pages/Home.jsx";
import Setting from "./pages/Setting.jsx";
import Obs from "./pages/Obs.jsx";
import CharacterDetail from "./pages/CharacterDetail.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/setting" element={<Setting />} />
      <Route path="/obs" element={<Obs />} />
      <Route path="/character/:name" element={<CharacterDetail />} />
    </Routes>
  );
}
