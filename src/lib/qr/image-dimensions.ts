type Dimensions = { width: number; height: number };

function pngDimensions(data: DataView): Dimensions | undefined {
  if (data.byteLength < 33 || data.getUint32(0) !== 0x89504e47 || data.getUint32(4) !== 0x0d0a1a0a
    || data.getUint32(8) !== 13 || data.getUint32(12) !== 0x49484452) return;
  return { width: data.getUint32(16), height: data.getUint32(20) };
}

function jpegDimensions(data: DataView): Dimensions | undefined {
  if (data.byteLength < 4 || data.getUint16(0) !== 0xffd8) return;
  let offset = 2;
  while (offset < data.byteLength && data.getUint8(offset++) === 0xff) {
    while (offset < data.byteLength && data.getUint8(offset) === 0xff) offset++;
    if (offset >= data.byteLength) return;
    const marker = data.getUint8(offset++);
    if (marker === 0xd9 || marker === 0xda) return;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > data.byteLength) return;
    const length = data.getUint16(offset);
    if (length < 2 || offset + length > data.byteLength) return;
    // SOF markers carry dimensions. DHT, JPG and DAC are not frame headers.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      if (length < 8) return;
      return { width: data.getUint16(offset + 5), height: data.getUint16(offset + 3) };
    }
    offset += length;
  }
}

function webpDimensions(data: DataView): Dimensions | undefined {
  if (data.byteLength < 20 || data.getUint32(0) !== 0x52494646 || data.getUint32(8) !== 0x57454250) return;
  const end = data.getUint32(4, true) + 8;
  if (end > data.byteLength) return;
  const chunk = data.getUint32(12);
  const length = data.getUint32(16, true);
  if (20 + length > end) return;

  if (chunk === 0x56503858 && length === 10) { // VP8X
    const width = data.getUint16(24, true) + (data.getUint8(26) << 16) + 1;
    const height = data.getUint16(27, true) + (data.getUint8(29) << 16) + 1;
    return { width, height };
  }
  if (chunk === 0x56503820 && length >= 10 && data.getUint8(23) === 0x9d && data.getUint16(24) === 0x012a) { // VP8
    return { width: data.getUint16(26, true) & 0x3fff, height: data.getUint16(28, true) & 0x3fff };
  }
  if (chunk === 0x5650384c && length >= 5 && data.getUint8(20) === 0x2f) { // VP8L
    const packed = data.getUint32(21, true);
    return { width: (packed & 0x3fff) + 1, height: ((packed >>> 14) & 0x3fff) + 1 };
  }
}

const readers = { "image/png": pngDimensions, "image/jpeg": jpegDimensions, "image/webp": webpDimensions };
export const logoFileTypes = Object.keys(readers).join(",");

export function readImageDimensions(type: string, buffer: ArrayBuffer) {
  if (!Object.hasOwn(readers, type)) return;
  const dimensions = readers[type as keyof typeof readers](new DataView(buffer));
  if (dimensions?.width && dimensions.height) return dimensions;
}
