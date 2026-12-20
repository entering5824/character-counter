import { translate } from "../../shared/i18n/language.js";
import "./dashboard-skeleton.css";

export default function DashboardSkeleton() {
  return (
    <div className="cc-dashboard-skeleton" role="status" aria-label={translate("Đang tải bộ đếm…")} aria-busy="true">
      <div className="cc-dashboard-skeleton__panel cc-dashboard-skeleton__summary" aria-hidden="true">
        <span className="cc-dashboard-skeleton__heading" />
        {[0, 1, 2, 3].map((item) => <div className="cc-dashboard-skeleton__row" key={item}><span /><span /></div>)}
      </div>
      {[0, 1].map((panel) => (
        <div className="cc-dashboard-skeleton__panel" aria-hidden="true" key={panel}>
          <span className="cc-dashboard-skeleton__heading" />
          <div className="cc-dashboard-skeleton__cards">
            {[0, 1, 2, 3].map((item) => <div className="cc-dashboard-skeleton__card" key={item}><span /><span /></div>)}
          </div>
        </div>
      ))}
    </div>
  );
}
