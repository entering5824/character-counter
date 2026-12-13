import { useMemo } from "react";
import { useSelectedCharactersState } from "./useDashboardState.js";
import { DashboardStateContext } from "./DashboardStateContext.js";

export default function DashboardStateProvider({ children }) {
  const [selectedCharacters, setSelectedCharacters, hydrateSelection] = useSelectedCharactersState();
  const value = useMemo(() => ({ selectedCharacters, setSelectedCharacters, hydrateSelection }), [selectedCharacters, setSelectedCharacters, hydrateSelection]);

  return <DashboardStateContext.Provider value={value}>{children}</DashboardStateContext.Provider>;
}
