import { toRenderOptions, type ImageFormat, type QrStyle } from "./style";

export async function renderQr(data: string, style: QrStyle, logo?: string) {
  const { default: QRCodeStyling } = await import("qr-code-styling");
  const rendering = new QRCodeStyling(toRenderOptions(data, style, logo)).getRawData("svg");
  let timer: number | undefined;
  let result: Blob | Buffer | null;
  try {
    // The renderer's logo loader can leave its promise pending when the image fails to load.
    result = logo ? await Promise.race([rendering, new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => reject(new Error("QR logo rendering timed out.")), 8000);
    })]) : await rendering;
  } finally {
    window.clearTimeout(timer);
  }
  if (!(result instanceof Blob)) throw new Error("Could not render this QR code.");
  if (style.dots === "square" && style.corners === "square" && style.cornerDots === "square") return result;
  const svg = (await result.text()).replace(' shape-rendering="crispEdges"', "");
  return new Blob([svg], { type: "image/svg+xml" });
}

export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This image could not be opened."));
    image.src = url;
  });
}

export function canvasBlob(canvas: HTMLCanvasElement, mime: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob?.type === mime) resolve(blob);
      else reject(new Error("This browser could not create the requested image."));
    }, mime, 0.95);
  });
}

export async function exportQr(svg: Blob, size: number, format: ImageFormat) {
  const parsed = new DOMParser().parseFromString(await svg.text(), "image/svg+xml");
  const root = parsed.documentElement;
  if (root.localName !== "svg") throw new Error("Could not export this QR code.");
  if (!root.hasAttribute("viewBox")) {
    root.setAttribute("viewBox", `0 0 ${root.getAttribute("width")} ${root.getAttribute("height")}`);
  }
  root.setAttribute("width", String(size));
  root.setAttribute("height", String(size));
  const output = new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" });
  if (format === "svg") return output;

  const canvas = document.createElement("canvas");
  const url = URL.createObjectURL(output);
  try {
    const image = await loadImage(url);
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not create an image on this browser.");
    context.drawImage(image, 0, 0, size, size);
    return await canvasBlob(canvas, `image/${format}`);
  } finally {
    canvas.width = canvas.height = 0;
    URL.revokeObjectURL(url);
  }
}

export function saveFile(blob: Blob, filename: string) {
  const anchor = document.createElement("a");
  const url = URL.createObjectURL(blob);
  anchor.href = url;
  anchor.download = filename;
  try {
    document.body.append(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
