import type { Options } from "qr-code-styling";
import type { Messages } from "../i18n";

export const dotShapes = ["square", "rounded", "dots", "extra-rounded", "classy", "classy-rounded"] as const;
export const cornerShapes = ["square", "dot", "extra-rounded", "rounded", "classy", "classy-rounded"] as const;
export const cornerDotShapes = ["square", "dot", "rounded", "extra-rounded", "classy", "classy-rounded"] as const;
export const correctionLevels = ["L", "M", "Q", "H"] as const;
export const imageFormats = ["png", "svg", "jpeg"] as const;
export type ImageFormat = (typeof imageFormats)[number];

export interface QrStyle {
  color: string;
  background: string;
  size: number;
  dots: (typeof dotShapes)[number];
  corners: (typeof cornerShapes)[number];
  cornerDots: (typeof cornerDotShapes)[number];
  correction: (typeof correctionLevels)[number];
  margin: number;
  logoSize: number;
}

export const defaultStyle: Readonly<QrStyle> = Object.freeze({
  color: "#0f172a",
  background: "#ffffff",
  size: 384,
  dots: "square",
  corners: "square",
  cornerDots: "square",
  correction: "M",
  margin: 15,
  logoSize: 20,
});

const capacity = { L: 2953, M: 2331, Q: 1663, H: 1273 };
const utf8 = new TextEncoder();

export function fitsQr(data: string, correction: QrStyle["correction"]) {
  return utf8.encode(data).length <= capacity[correction];
}

export function toRenderOptions(data: string, style: QrStyle, logo?: string): Options {
  return {
    type: "svg",
    width: style.size,
    height: style.size,
    // qr-code-styling 1.9.2 takes the low byte of each code unit in Byte mode.
    data: String.fromCharCode(...utf8.encode(data)),
    margin: Math.round(style.size * style.margin / 100),
    qrOptions: { mode: "Byte", errorCorrectionLevel: style.correction },
    dotsOptions: { color: style.color, type: style.dots, roundSize: false },
    cornersSquareOptions: { color: style.color, type: style.corners },
    cornersDotOptions: { color: style.color, type: style.cornerDots },
    backgroundOptions: { color: style.background },
    image: logo,
    imageOptions: { hideBackgroundDots: true, imageSize: style.logoSize / 100, saveAsBlob: false },
  };
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((offset) => {
    const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function scanWarnings(style: QrStyle, hasLogo: boolean) {
  const warnings: (keyof Messages["warnings"])[] = [];
  const foreground = luminance(style.color);
  const background = luminance(style.background);
  if ((background + 0.05) / (foreground + 0.05) < 4.5) {
    warnings.push("contrast");
  }
  if (style.margin < 14) warnings.push("margin");
  if (hasLogo && (style.correction !== "H" || style.logoSize > 24)) {
    warnings.push("logo");
  }
  if (style.corners === "dot" || style.cornerDots === "dot") warnings.push("finder");
  return warnings;
}
