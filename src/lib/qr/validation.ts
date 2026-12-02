import type { Messages } from "../i18n";
import type { QrInput } from "./types";

const forbidden = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u;
const invalidUnicode = /[\uD800-\uDFFF]/u;
const lineBreak = /[\r\n]/u;

export function normalizeUrl(value: string) {
  const input = value.trim();
  if (!input || /\s/u.test(input) || input.includes("\\")) return null;
  const qualified = /^https?:\/\/[^/]/i.test(input);
  if (/^https?:/i.test(input) && !qualified) return null;
  const candidate = qualified ? input : `https://${input}`;
  try {
    const url = new URL(candidate);
    if (!url.hostname || url.username || url.password || (!qualified && !url.hostname.includes("."))) {
      return null;
    }
    return qualified && url.href === `${input}/` ? input : url.href;
  } catch {
    return null;
  }
}

export function normalizePhone(value: string) {
  const compact = value.trim().replace(/[(). -]/g, "");
  return /^\+?[1-9]\d{2,14}$/.test(compact) ? compact : null;
}

function isEmail(value: string) {
  const [local, domain] = value.split("@");
  return value.length <= 254 && local.length <= 64 && Boolean(domain)
    && /^[A-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$/i.test(value);
}

export type Validation = { status: "valid" } | { status: "empty" | "invalid"; message: keyof Messages["validation"] };
const valid = { status: "valid" } as const;
const empty = (message: keyof Messages["validation"]) => ({ status: "empty", message }) as const;
const invalid = (message: keyof Messages["validation"]) => ({ status: "invalid", message }) as const;

export function validateInput(input: QrInput): Validation {
  const strings = Object.values(input.values).filter((value): value is string => typeof value === "string");
  if (strings.some((value) => forbidden.test(value) || invalidUnicode.test(value))) {
    return invalid("unsupportedCharacters");
  }

  switch (input.type) {
    case "url":
      if (!input.values.url.trim()) return empty("missingUrl");
      return normalizeUrl(input.values.url) ? valid : invalid("invalidUrl");
    case "text":
      return input.values.text.trim() ? valid : empty("missingText");
    case "wifi": {
      const { ssid, password, encryption } = input.values;
      if (!ssid) return empty("missingNetwork");
      if (lineBreak.test(ssid) || (encryption !== "nopass" && lineBreak.test(password))) {
        return invalid("wifiLineBreak");
      }
      if (new TextEncoder().encode(ssid).length > 32) return invalid("wifiNetworkLength");
      if (encryption !== "nopass" && !password) return empty("missingPassword");
      return valid;
    }
    case "email":
      if (!input.values.email.trim()) return empty("missingEmail");
      if (!isEmail(input.values.email.trim())) return invalid("invalidEmail");
      return lineBreak.test(input.values.subject) ? invalid("emailSubjectLine") : valid;
    case "phone":
    case "sms":
    case "whatsapp": {
      const phone = input.values.phone.trim();
      if (!phone) return empty("missingPhone");
      if (!normalizePhone(phone)) return invalid("phoneLength");
      if (!phone.startsWith("+")) return invalid("phoneCountryCode");
      return valid;
    }
    case "vcard": {
      const { firstName, lastName, phone, email, website } = input.values;
      if (!firstName.trim() && !lastName.trim()) return empty("missingContactName");
      if (phone.trim() && (!phone.trim().startsWith("+") || !normalizePhone(phone))) return invalid("invalidContactPhone");
      if (email.trim() && !isEmail(email.trim())) return invalid("invalidContactEmail");
      if (website.trim() && !normalizeUrl(website)) return invalid("invalidContactWebsite");
      return valid;
    }
  }
}
