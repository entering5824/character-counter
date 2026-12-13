import { translate } from "../i18n/language.js";
const STATE_COPY = {
  loading: {
    title: translate("Đang tải dữ liệu"),
    description: translate("Vui lòng chờ trong giây lát."),
    tone: "loading",
  },
  error: {
    title: translate("Không thể tải dữ liệu"),
    description: translate("Hãy thử tải lại trang hoặc kiểm tra kết nối server."),
    tone: "error",
  },
  empty: {
    title: translate("Chưa có nội dung phù hợp"),
    description: translate("Thử đổi bộ lọc, chọn thêm nhân vật hoặc kiểm tra lại cấu hình dữ liệu."),
    tone: "empty",
  },
};

function StateIcon({ type }) {
  if (type === "loading") {
    return (
      <svg viewBox="0 0 24 24" className="cc-empty-state__icon-svg is-loading" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2" opacity="0.18" />
        <path d="M20 12a8 8 0 0 0-8-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (type === "error") {
    return (
      <svg viewBox="0 0 24 24" className="cc-empty-state__icon-svg" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <path d="M12 8v5" strokeLinecap="round" />
        <path d="M12 17h.01" strokeLinecap="round" />
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" className="cc-empty-state__icon-svg" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-9Z" />
      <path d="M8 9h8M8 13h5" strokeLinecap="round" />
    </svg>
  );
}

export default function StateMessage({
  type = "empty",
  title,
  description,
  children = undefined,
  action = null,
  compact = false,
  className = "",
}) {
  const config = STATE_COPY[type] || STATE_COPY.empty;
  const resolvedTitle = title || config.title;
  const resolvedDescription = description || config.description;

  return (
    <section
      className={["cc-empty-state", `cc-empty-state--${config.tone}`, compact ? "cc-empty-state--compact" : "", className].filter(Boolean).join(" ")}
      role={type === "error" ? "alert" : "status"}
      aria-live={type === "loading" ? "polite" : undefined}
    >
      <div className="cc-empty-state__icon">
        <StateIcon type={type} />
      </div>
      <div className="cc-empty-state__body">
        <h2 className="cc-empty-state__title">{resolvedTitle}</h2>
        {resolvedDescription ? <p className="cc-empty-state__description">{resolvedDescription}</p> : null}
        {children ? <div className="cc-empty-state__content">{children}</div> : null}
        {action ? <div className="cc-empty-state__action">{action}</div> : null}
      </div>
    </section>
  );
}
