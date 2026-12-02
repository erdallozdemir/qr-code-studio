export const qrTypes = ["url", "text", "wifi", "email", "phone", "sms", "whatsapp", "vcard"] as const;
export type QrType = (typeof qrTypes)[number];

export interface QrInputs {
  url: { url: string };
  text: { text: string };
  wifi: { ssid: string; password: string; encryption: "WPA" | "WEP" | "nopass"; hidden: boolean };
  email: { email: string; subject: string; message: string };
  phone: { phone: string };
  sms: { phone: string; message: string };
  whatsapp: { phone: string; message: string };
  vcard: { firstName: string; lastName: string; organization: string; title: string; phone: string; email: string; website: string };
}

export type QrInput = { [K in QrType]: { type: K; values: QrInputs[K] } }[QrType];

export const initialInputs: QrInputs = {
  url: { url: "https://example.com" },
  text: { text: "" },
  wifi: { ssid: "", password: "", encryption: "WPA", hidden: false },
  email: { email: "", subject: "", message: "" },
  phone: { phone: "" },
  sms: { phone: "", message: "" },
  whatsapp: { phone: "", message: "" },
  vcard: { firstName: "", lastName: "", organization: "", title: "", phone: "", email: "", website: "" },
};
