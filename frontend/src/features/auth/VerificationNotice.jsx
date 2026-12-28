import { translate } from "../../shared/i18n/language.js";

export default function VerificationNotice({ retry = undefined }) {
  return <div className="cc-auth-alert" role="alert">
    {translate("Xác minh bảo mật không khả dụng hoặc đã hết hạn.")}{" "}
    {retry && <button type="button" className="cc-auth-link underline min-h-11" onClick={retry}>
      {translate("Thử lại")}
    </button>}
  </div>;
}
