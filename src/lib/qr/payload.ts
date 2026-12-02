import type { QrInput, QrInputs } from "./types.ts";
import { normalizePhone, normalizeUrl, validateInput, type Validation } from "./validation.ts";

const encoder = new TextEncoder();

function query(entries: [string, string][]) {
  const parts = entries.filter(([, value]) => value !== "")
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`);
  return parts.length ? `?${parts.join("&")}` : "";
}

function escapeWifi(value: string) {
  return value.replace(/[\\;,:"]/g, "\\$&");
}

function escapeVCard(value: string) {
  return value.trim().replace(/[\\,;]/g, "\\$&").replace(/\r\n|\r|\n/g, "\\n");
}

function foldVCard(line: string) {
  let result = "";
  let length = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (length + bytes > 75) {
      result += "\r\n ";
      length = 1;
    }
    result += character;
    length += bytes;
  }
  return result;
}

function vcard(values: QrInputs["vcard"]) {
  const { firstName, lastName, organization, title, phone, email, website } = values;
  const name = [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");
  const lines = [
    "BEGIN:VCARD",
    "VERSION:4.0",
    `FN:${escapeVCard(name)}`,
    `N:${escapeVCard(lastName)};${escapeVCard(firstName)};;;`,
    organization.trim() && `ORG:${escapeVCard(organization)}`,
    title.trim() && `TITLE:${escapeVCard(title)}`,
    phone.trim() && `TEL;VALUE=uri:tel:${normalizePhone(phone)}`,
    email.trim() && `EMAIL:${escapeVCard(email)}`,
    website.trim() && `URL:${normalizeUrl(website)}`,
    "END:VCARD",
  ];
  return lines.filter(Boolean).map(foldVCard).join("\r\n") + "\r\n";
}

type PayloadResult = Exclude<Validation, { status: "valid" }> | { status: "valid"; data: string };

export function buildPayload(input: QrInput): PayloadResult {
  const validation = validateInput(input);
  if (validation.status !== "valid") return validation;
  let data: string;

  switch (input.type) {
    case "url":
      data = normalizeUrl(input.values.url)!;
      break;
    case "text":
      data = input.values.text;
      break;
    case "wifi": {
      const { ssid, password, encryption, hidden } = input.values;
      const key = encryption === "nopass" ? "" : `P:${escapeWifi(password)};`;
      data = `WIFI:T:${encryption};S:${escapeWifi(ssid)};${key}${hidden ? "H:true;" : ""};`;
      break;
    }
    case "email": {
      const { subject, message, email } = input.values;
      const [local, domain] = email.trim().split("@");
      data = `mailto:${encodeURIComponent(local).replace(/%2B/gi, "+")}@${domain}${query([
        ["subject", subject],
        ["body", message.replace(/\r\n|\r|\n/g, "\r\n")],
      ])}`;
      break;
    }
    case "phone":
      data = `tel:${normalizePhone(input.values.phone)}`;
      break;
    case "sms":
      data = `sms:${normalizePhone(input.values.phone)}${query([["body", input.values.message]])}`;
      break;
    case "whatsapp":
      data = `https://wa.me/${normalizePhone(input.values.phone)?.slice(1)}${query([["text", input.values.message]])}`;
      break;
    case "vcard":
      data = vcard(input.values);
      break;
  }

  return { status: "valid", data };
}
