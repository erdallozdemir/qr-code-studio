import { Contact, FileText, Link2, Mail, MessageCircle, MessageSquare, Phone, ScanLine, Wifi } from "lucide-react";
import { useId } from "react";
import type { Messages } from "../lib/i18n";
import { qrTypes, type QrInputs, type QrType } from "../lib/qr/types";
import { InputField, PanelTitle, SelectField } from "./fields";

const typeIcons = {
  url: Link2, text: FileText, wifi: Wifi, email: Mail, phone: Phone,
  sms: MessageSquare, whatsapp: MessageCircle, vcard: Contact,
};

type UpdateInput = <K extends QrType>(type: K, patch: Partial<QrInputs[K]>) => void;

const validationFields: Partial<Record<keyof Messages["validation"], string>> = {
  invalidUrl: "url",
  wifiNetworkLength: "ssid",
  invalidEmail: "email",
  emailSubjectLine: "subject",
  phoneLength: "phone",
  phoneCountryCode: "phone",
  invalidContactPhone: "phone",
  invalidContactEmail: "email",
  invalidContactWebsite: "website",
};

function ContentFields({ type, values, update, t, fieldError }: {
  type: QrType; values: QrInputs; update: UpdateInput; t: Messages; fieldError: (field: string) => string | undefined;
}) {
  switch (type) {
    case "url":
      return <InputField label={t.websiteUrl} type="url" inputMode="url" placeholder="https://example.com" errorId={fieldError("url")}
        value={values.url.url} onValueChange={(url) => update(type, { url })} maxLength={3000}
        autoComplete="off" autoCapitalize="none" spellCheck={false} />;
    case "text":
      return <InputField label={t.plainText} multiline value={values.text.text} maxLength={3000}
        onValueChange={(text) => update(type, { text })} />;
    case "wifi": {
      const { ssid, password, encryption, hidden } = values.wifi;
      return (
        <>
          <div className="field-grid">
            <InputField label={t.networkName} value={ssid} maxLength={32} errorId={fieldError("ssid")}
              autoComplete="off" spellCheck={false} onValueChange={(ssid) => update(type, { ssid })} />
            <SelectField label={t.encryption} value={encryption} onChange={(encryption) => update(type, { encryption })}
              options={[["WPA", "WPA / WPA2"], ["WEP", "WEP"], ["nopass", t.openNetwork]]} />
          </div>
          {encryption !== "nopass" && <InputField label={t.password} type="password" value={password}
            autoComplete="off" maxLength={256} onValueChange={(password) => update(type, { password })} />}
          <label className="check-field"><input type="checkbox" checked={hidden}
            onChange={(event) => update(type, { hidden: event.target.checked })} /> {t.hiddenNetwork}</label>
        </>
      );
    }
    case "email":
      return (
        <>
          <InputField label={t.recipientEmail} type="email" value={values.email.email} autoComplete="off" maxLength={254} errorId={fieldError("email")}
            onValueChange={(email) => update(type, { email })} />
          <InputField label={t.subject} value={values.email.subject} maxLength={300} errorId={fieldError("subject")}
            onValueChange={(subject) => update(type, { subject })} />
          <InputField label={t.message} multiline value={values.email.message} maxLength={3000}
            onValueChange={(message) => update(type, { message })} />
        </>
      );
    case "phone":
    case "sms":
    case "whatsapp":
      return (
        <>
          <InputField label={t.phoneNumber} type="tel" autoComplete="off" value={values[type].phone} errorId={fieldError("phone")}
            hint={t.phoneHint}
            maxLength={32} onValueChange={(phone) => update(type, { phone })} />
          {type !== "phone" && <InputField label={t.optionalMessage} multiline value={values[type].message}
            maxLength={3000} onValueChange={(message) => update(type, { message })} />}
        </>
      );
    case "vcard":
      return (
        <div className="field-grid">
          {([
            ["firstName", t.firstName, "text"],
            ["lastName", t.lastName, "text"],
            ["organization", t.organization, "text"],
            ["title", t.jobTitle, "text"],
            ["phone", t.phoneNumber, "tel"],
            ["email", t.types.email, "email"],
            ["website", t.types.url, "url"],
          ] as const).map(([key, label, fieldType]) => (
            <InputField key={key} label={label} type={fieldType} value={values.vcard[key]} maxLength={300} errorId={fieldError(key)}
              hint={key === "phone" ? t.contactPhoneHint : undefined}
              autoComplete="off" onValueChange={(value) => update(type, { [key]: value })} />
          ))}
        </div>
      );
  }
}

export function ContentPanel({ type, values, selectType, update, error, validationKey, t }: {
  type: QrType; values: QrInputs; selectType: (type: QrType) => void; update: UpdateInput;
  error?: string; validationKey?: keyof Messages["validation"]; t: Messages;
}) {
  const errorId = useId();
  const invalidField = validationKey && validationFields[validationKey];
  const groupError = error && !invalidField;
  return (
    <section className="panel" aria-label={t.content}>
      <PanelTitle icon={<ScanLine size={18} />} title={t.content} />
      <div className="panel-body content-body">
        <fieldset>
          <legend className="field-label">{t.contentType}</legend>
          <div className="type-grid">
            {qrTypes.map((key) => {
              const Icon = typeIcons[key];
              return (
                <label className={key === type ? "type-option selected" : "type-option"} key={key}>
                  <input className="sr-only" type="radio" name="qr-type" value={key} checked={key === type}
                    onChange={() => selectType(key)} />
                  <Icon size={18} aria-hidden="true" />
                  <span>{t.types[key]}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="content-fields" key={type} role={groupError ? "group" : undefined}
          aria-label={groupError ? t.types[type] : undefined} aria-describedby={groupError ? errorId : undefined}>
          <ContentFields type={type} values={values} update={update} t={t}
            fieldError={(field) => error && field === invalidField ? errorId : undefined} />
          {error && <p id={errorId} className="error-text" role="status">{error}</p>}
        </div>
      </div>
    </section>
  );
}
