import { translate } from "../i18n/language.js";
import { useId } from "react";
import { Button as AstryxButton } from "@astryxdesign/core/Button";

export function Button({ className = "", children = undefined, label, ...props }) {
  return <AstryxButton className={`cc-ui-button ${className}`} label={label ?? children} {...props} />;
}

export function Input({ label, id = undefined, error = undefined, className = "", hideRequiredIndicator = false, ...props }) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;
  const { "aria-describedby": describedBy, ...inputProps } = props;
  const describedByIds = [describedBy, error ? errorId : null].filter(Boolean).join(" ") || undefined;
  return (
    <label className="cc-ui-field" htmlFor={inputId}>
      <span className="cc-ui-label">{label}{inputProps.required && !hideRequiredIndicator ? " *" : ""}</span>
      <input id={inputId} className={`cc-input ${className}`} aria-invalid={Boolean(error)} aria-describedby={describedByIds} {...inputProps} />
      {error ? <span id={errorId} className="cc-ui-error" role="alert">{error}</span> : null}
    </label>
  );
}

export function PasswordInput({ label = translate("Mật khẩu"), visible, onToggleVisibility, ...props }) {
  return <div className="cc-ui-password"><Input label={label} type={visible ? "text" : "password"} {...props} /><button type="button" className="cc-ui-password__toggle" onClick={onToggleVisibility} aria-label={label === translate("Mật khẩu") ? (visible ? translate("Ẩn mật khẩu") : translate("Hiện mật khẩu")) : (visible ? translate("Ẩn") : translate("Hiện")) + " " + label}>{visible ? translate("Ẩn") : translate("Hiện")}</button></div>;
}
