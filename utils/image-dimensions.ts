export interface ImageDimensions {
  width: number;
  height: number;
}

const JPEG_START_OF_FRAME_MARKERS = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);

function readAscii(bytes: Uint8Array, start: number, length: number) {
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

function validDimensions(width: number, height: number): ImageDimensions | null {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height)) return null;
  if (width <= 0 || height <= 0 || width > 50_000 || height > 50_000) return null;
  return { width, height };
}

function readExifOrientation(bytes: Uint8Array, start: number, length: number) {
  if (length < 14 || readAscii(bytes, start, 6) !== 'Exif\0\0') return 1;

  const tiffStart = start + 6;
  const byteOrder = readAscii(bytes, tiffStart, 2);
  if (byteOrder !== 'II' && byteOrder !== 'MM') return 1;

  const littleEndian = byteOrder === 'II';
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  try {
    if (view.getUint16(tiffStart + 2, littleEndian) !== 42) return 1;
    const directoryStart = tiffStart + view.getUint32(tiffStart + 4, littleEndian);
    if (directoryStart + 2 > start + length) return 1;

    const entryCount = view.getUint16(directoryStart, littleEndian);
    for (let index = 0; index < entryCount; index += 1) {
      const entry = directoryStart + 2 + index * 12;
      if (entry + 12 > start + length) break;
      if (
        view.getUint16(entry, littleEndian) === 0x0112
        && view.getUint16(entry + 2, littleEndian) === 3
        && view.getUint32(entry + 4, littleEndian) >= 1
      ) {
        return view.getUint16(entry + 8, littleEndian);
      }
    }
  } catch {
    return 1;
  }

  return 1;
}

/** Reads dimensions from common image headers without decoding or recompressing the image. */
export function getImageDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (bytes.length >= 24 && readAscii(bytes, 1, 3) === 'PNG') {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return validDimensions(view.getUint32(16), view.getUint32(20));
  }

  if (bytes.length >= 30 && readAscii(bytes, 0, 4) === 'RIFF' && readAscii(bytes, 8, 4) === 'WEBP') {
    const chunk = readAscii(bytes, 12, 4);

    if (chunk === 'VP8X' && bytes.length >= 30) {
      const width = 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16);
      const height = 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16);
      return validDimensions(width, height);
    }

    if (chunk === 'VP8L' && bytes.length >= 25 && bytes[20] === 0x2f) {
      const width = 1 + bytes[21] + ((bytes[22] & 0x3f) << 8);
      const height = 1 + ((bytes[22] >> 6) & 0x03) + (bytes[23] << 2) + ((bytes[24] & 0x0f) << 10);
      return validDimensions(width, height);
    }

    if (chunk === 'VP8 ' && bytes.length >= 30 && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      const width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
      const height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
      return validDimensions(width, height);
    }
  }

  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    let orientation = 1;

    while (offset + 8 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset += 1;
        continue;
      }

      const marker = bytes[offset + 1];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }

      const segmentLength = (bytes[offset + 2] << 8) | bytes[offset + 3];
      if (segmentLength < 2 || offset + 2 + segmentLength > bytes.length) break;

      if (marker === 0xe1) {
        orientation = readExifOrientation(bytes, offset + 4, segmentLength - 2);
      }

      if (JPEG_START_OF_FRAME_MARKERS.has(marker)) {
        const height = (bytes[offset + 5] << 8) | bytes[offset + 6];
        const width = (bytes[offset + 7] << 8) | bytes[offset + 8];
        return validDimensions(orientation >= 5 && orientation <= 8 ? height : width, orientation >= 5 && orientation <= 8 ? width : height);
      }

      offset += 2 + segmentLength;
    }
  }

  return null;
}
