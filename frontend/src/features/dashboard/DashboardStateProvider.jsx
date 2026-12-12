import { useMemo } from "react";
import { useSelectedCharactersState } from "./useDashboardState.js";
import { DashboardStateContext } from "./DashboardStateContext.js";

export default function DashboardStateProvider({ children }) {
  const [selectedCharacters, setSelectedCharacters] = useSelectedCharactersState();
  const value = useMemo(() => ({ selectedCharacters, setSelectedCharacters }), [selectedCharacters, setSelectedCharacters]);

  return <DashboardStateContext.Provider value={value}>{children}</DashboardStateContext.Provider>;
}
