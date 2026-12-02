import type { Messages } from "../i18n";
import { readImageDimensions } from "./image-dimensions";
import { loadImage } from "./render";

const maxBytes = 2 * 1024 * 1024;
const maxEdge = 4096;

export class LogoError extends Error {
  constructor(readonly code: keyof Messages["logoErrors"]) {
    super(code);
  }
}

export async function prepareLogo(file: File) {
  if (!file.size || file.size > maxBytes) throw new LogoError("size");
  const dimensions = readImageDimensions(file.type, await file.arrayBuffer());
  if (!dimensions) throw new LogoError("format");
  if (Math.max(dimensions.width, dimensions.height) > maxEdge) throw new LogoError("dimensions");
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url).catch(() => { throw new LogoError("decode"); });
    const longestEdge = Math.max(image.naturalWidth, image.naturalHeight);
    if (!image.naturalWidth || !image.naturalHeight) throw new LogoError("decode");
    if (longestEdge > maxEdge) throw new LogoError("dimensions");
    const scale = Math.min(1, 512 / longestEdge);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new LogoError("processing");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}
