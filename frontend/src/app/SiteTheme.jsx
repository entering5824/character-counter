import { Theme } from "@astryxdesign/core/theme";
import { gothicTheme } from "@astryxdesign/theme-gothic/built";
import { ToastViewport } from "@astryxdesign/core/Toast";
import "../index.css";
import "../features/public/project.css";
import "@/features/dashboard/counter-polish.css";
import "@/features/dashboard/dashboard-refresh.css";
import "@/features/dashboard/LimitedCharacterCard.css";

export default function SiteTheme({ children }) {
  return <Theme theme={gothicTheme} mode="dark">
    <ToastViewport position="bottomEnd" maxVisible={3}>{children}</ToastViewport>
  </Theme>;
}
