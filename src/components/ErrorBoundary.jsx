import { Component } from "react";
import { captureClientException } from "../lib/sentry.js";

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
          <div className="mx-auto max-w-2xl rounded-3xl border border-rose-400/25 bg-rose-950/20 p-6 shadow-2xl">
            <div className="mb-2 text-xl font-black">Ứng dụng gặp lỗi hiển thị</div>
            <p className="text-sm text-white/70">Hãy tải lại trang. Nếu lỗi lặp lại, kiểm tra console hoặc gửi log cho dev.</p>
            <pre className="mt-4 max-h-52 overflow-auto rounded-2xl bg-black/40 p-4 text-xs text-rose-100">
              {String(this.state.error?.message || this.state.error)}
            </pre>
            <button
              type="button"
              className="mt-4 rounded-xl bg-rose-500 px-4 py-2 text-sm font-black text-white"
              onClick={() => window.location.reload()}
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
