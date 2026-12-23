import DashboardScreen from "@/features/dashboard/DashboardScreen.jsx";
import DashboardStateProvider from "@/features/dashboard/DashboardStateProvider.jsx";
import "@/features/dashboard/counter-polish.css";
import "@/features/dashboard/dashboard-refresh.css";
import "@/features/dashboard/LimitedCharacterCard.css";

export default function DashboardPage() {
  return <DashboardStateProvider><DashboardScreen /></DashboardStateProvider>;
}
