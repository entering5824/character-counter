import { translate } from "../i18n/language.js";
import { Component } from "react";
import { captureClientException } from "@/shared/lib/sentry.js";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("[error-boundary]", error, info);
    captureClientException(error, { componentStack: info?.componentStack || "" });
  }

  render() {
    if (this.state.error) {
      return (
        <div className="app-canvas min-h-screen p-6 text-white">
          <div className="cc-error-panel mx-auto max-w-2xl rounded-3xl border p-6 shadow-2xl">
            <div className="mb-2 text-xl font-black">{translate("Ứng dụng gặp lỗi hiển thị")}</div>
            <p className="text-sm text-white/70">{translate("Hãy tải lại trang. Nếu lỗi lặp lại, kiểm tra console hoặc gửi log cho dev.")}</p>
            <pre className="cc-error-log mt-4 max-h-52 overflow-auto rounded-2xl bg-black/40 p-4 text-xs">
              {String(this.state.error?.message || this.state.error)}
            </pre>
            <button
              type="button"
              className="cc-error-reload mt-4 rounded-xl px-4 py-2 text-sm font-black text-white"
              onClick={() => window.location.reload()}
            >
              {translate("Tải lại trang")}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
