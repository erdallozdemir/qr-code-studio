import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultLocale, messages, resolveLocale } from "../src/lib/i18n.ts";
import { buildPayload } from "../src/lib/qr/payload.ts";
import { defaultStyle, fitsQr, scanWarnings, toRenderOptions } from "../src/lib/qr/style.ts";
import { initialInputs, type QrInput } from "../src/lib/qr/types.ts";

const cases: [QrInput, string][] = [
  [{ type: "url", values: { url: "example.com/ş?q=ç" } }, "https://example.com/%C5%9F?q=%C3%A7"],
  [{ type: "text", values: { text: "  Türkçe 😀\nsecond line  " } }, "  Türkçe 😀\nsecond line  "],
  [{ type: "wifi", values: { ssid: "Guest", password: "network123", encryption: "WPA", hidden: true } },
    "WIFI:T:WPA;S:Guest;P:network123;H:true;;"],
  [{ type: "email", values: { email: "a+b@example.com", subject: "A & B?", message: "Hello 👋\nNext line" } },
    "mailto:a+b@example.com?subject=A%20%26%20B%3F&body=Hello%20%F0%9F%91%8B%0D%0ANext%20line"],
  [{ type: "phone", values: { phone: "+1 (202) 555-0146" } }, "tel:+12025550146"],
  [{ type: "sms", values: { phone: "+1 202 555 0146", message: "A+B & 100%\nş" } },
    "sms:+12025550146?body=A%2BB%20%26%20100%25%0A%C5%9F"],
  [{ type: "whatsapp", values: { phone: "+90 555 000 1234", message: "Hello 👋" } },
    "https://wa.me/905550001234?text=Hello%20%F0%9F%91%8B"],
  [{ type: "vcard", values: { ...initialInputs.vcard, firstName: "Ada", lastName: "Lovelace", organization: "Research, Ltd.; UK",
    phone: "+12025550146", email: "ada@example.com", website: "example.com" } },
    "BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Ada Lovelace\r\nN:Lovelace;Ada;;;\r\nORG:Research\\, Ltd.\\; UK\r\nTEL;VALUE=uri:tel:+12025550146\r\nEMAIL:ada@example.com\r\nURL:https://example.com/\r\nEND:VCARD\r\n"],
];

for (const [input, data] of cases) {
  test(`encodes ${input.type}`, () => assert.deepEqual(buildPayload(input), { status: "valid", data }));
}

test("escapes Wi-Fi punctuation and omits passwords for open networks", () => {
  const values = { ssid: 'A;B:C,D"E\\F', password: 'p;:"\\,💡', hidden: false, encryption: "WEP" } as const;
  assert.deepEqual(buildPayload({ type: "wifi", values }), {
    status: "valid", data: 'WIFI:T:WEP;S:A\\;B\\:C\\,D\\"E\\\\F;P:p\\;\\:\\"\\\\\\,💡;;',
  });
  assert.deepEqual(buildPayload({ type: "wifi", values: { ...values, ssid: "Guest", encryption: "nopass" } }), {
    status: "valid", data: "WIFI:T:nopass;S:Guest;;",
  });
});

test("omits empty optional URI parameters", () => {
  assert.deepEqual(buildPayload({ type: "email", values: { ...initialInputs.email, email: "a@example.com" } }),
    { status: "valid", data: "mailto:a@example.com" });
  assert.deepEqual(buildPayload({ type: "sms", values: { phone: "+12025550146", message: "" } }),
    { status: "valid", data: "sms:+12025550146" });
  assert.deepEqual(buildPayload({ type: "whatsapp", values: { phone: "+12025550146", message: "" } }),
    { status: "valid", data: "https://wa.me/12025550146" });
});

test("folds vCard lines on UTF-8 boundaries and escapes inserted properties", () => {
  const title = "ş😀".repeat(20) + "\nEND:VCARD";
  const result = buildPayload({ type: "vcard", values: { ...initialInputs.vcard, lastName: "Döe", title } });
  assert.equal(result.status, "valid");
  for (const line of result.data.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75);
  assert.ok(result.data.replace(/\r\n /g, "").includes(`TITLE:${title.replace("\n", "\\n")}\r\n`));
});

test("reports missing required fields without generating data", () => {
  const inputs: QrInput[] = [
    { type: "url", values: { url: "" } },
    { type: "text", values: { text: " " } },
    { type: "wifi", values: { ...initialInputs.wifi, ssid: "Guest" } },
    { type: "email", values: initialInputs.email },
    { type: "phone", values: initialInputs.phone },
    { type: "sms", values: initialInputs.sms },
    { type: "whatsapp", values: initialInputs.whatsapp },
    { type: "vcard", values: initialInputs.vcard },
  ];
  for (const input of inputs) assert.equal(buildPayload(input).status, "empty", input.type);
});

test("rejects invalid content for each QR type", () => {
  const inputs: QrInput[] = [
    { type: "url", values: { url: "javascript:alert(1)" } },
    { type: "url", values: { url: "https:///example.com" } },
    { type: "url", values: { url: "https://user:pass@example.com" } },
    { type: "text", values: { text: "bad\uD800" } },
    { type: "wifi", values: { ...initialInputs.wifi, ssid: "ş".repeat(17) } },
    { type: "email", values: { email: "a@example.com", subject: "a\nBcc: b@example.org", message: "" } },
    { type: "phone", values: { phone: "+12a3456" } },
    { type: "sms", values: { ...initialInputs.sms, phone: "+01999" } },
    { type: "whatsapp", values: { ...initialInputs.whatsapp, phone: "2025550146" } },
    { type: "vcard", values: { ...initialInputs.vcard, firstName: "Ada", email: "not-an-email" } },
  ];
  for (const input of inputs) assert.equal(buildPayload(input).status, "invalid", input.type);
});

test("uses the default design and maps every setting to the renderer", () => {
  assert.deepEqual(defaultStyle, { color: "#0f172a", background: "#ffffff", size: 384, dots: "square",
    corners: "square", cornerDots: "square", correction: "M", margin: 15, logoSize: 20 });
  assert.deepEqual(toRenderOptions("a", {
    color: "#113355", background: "#eeddee", size: 512, dots: "rounded", corners: "extra-rounded",
    cornerDots: "dot", correction: "H", margin: 12, logoSize: 24,
  }, "logo"), {
    type: "svg", width: 512, height: 512, data: "a", margin: 61, qrOptions: { mode: "Byte", errorCorrectionLevel: "H" },
    dotsOptions: { color: "#113355", type: "rounded", roundSize: false }, cornersSquareOptions: { color: "#113355", type: "extra-rounded" },
    cornersDotOptions: { color: "#113355", type: "dot" }, backgroundOptions: { color: "#eeddee" }, image: "logo",
    imageOptions: { hideBackgroundDots: true, imageSize: 0.24, saveAsBlob: false },
  });
});

test("flags risky palettes, margins, and logos and measures capacity in UTF-8 bytes", () => {
  assert.deepEqual(scanWarnings(defaultStyle, false), []);
  assert.equal(scanWarnings({ ...defaultStyle, color: "#eeeeee", margin: 2, logoSize: 30 }, true).length, 3);
  assert.equal(fitsQr("ç".repeat(636), "H"), true);
  assert.equal(fitsQr("ç".repeat(637), "H"), false);
});

test("passes every UTF-8 byte to the styling library's Byte mode", () => {
  const original = "Türkçe 😀";
  const { data } = toRenderOptions(original, defaultStyle);
  assert.equal(new TextDecoder().decode(Uint8Array.from(data!, (byte) => byte.charCodeAt(0))), original);
});

test("warns that circular finder patterns can reduce scanner compatibility", () => {
  assert.deepEqual(scanWarnings({ ...defaultStyle, corners: "dot" }, false), ["finder"]);
  assert.deepEqual(scanWarnings({ ...defaultStyle, cornerDots: "dot" }, false), ["finder"]);
  assert.deepEqual(scanWarnings({ ...defaultStyle, corners: "dot", cornerDots: "dot" }, false), ["finder"]);
});

test("falls back to English for missing or unsupported language preferences", () => {
  assert.equal(defaultLocale, "en");
  assert.equal(resolveLocale(null), "en");
  assert.equal(resolveLocale("invalid"), "en");
  assert.equal(resolveLocale("en"), "en");
  assert.equal(resolveLocale("tr"), "tr");
});

test("validation and scan warnings expose localizable message keys", () => {
  const result = buildPayload({ type: "url", values: { url: "invalid" } });
  assert.deepEqual(result, { status: "invalid", message: "invalidUrl" });
  assert.deepEqual(scanWarnings({ ...defaultStyle, color: "#eeeeee", margin: 2, logoSize: 30 }, true),
    ["contrast", "margin", "logo"]);
  assert.equal(messages.tr.download("PNG"), "PNG indir");
});
