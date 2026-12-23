import { Theme } from "@astryxdesign/core/theme";
import { gothicTheme } from "@astryxdesign/theme-gothic/built";
import "../index.css";
import "../features/public/project.css";

export default function SiteTheme({ children }) {
  return <Theme theme={gothicTheme} mode="dark">
    {children}
  </Theme>;
}
