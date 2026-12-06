import assert from "node:assert/strict";
import test from "node:test";
import { getImageDimensions } from "../utils/image-dimensions.ts";

function writeAscii(bytes: Uint8Array, offset: number, value: string) {
  for (let index = 0; index < value.length; index += 1) {
    bytes[offset + index] = value.charCodeAt(index);
  }
}

test("reads PNG dimensions", () => {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47], 0);
  new DataView(bytes.buffer).setUint32(16, 1600);
  new DataView(bytes.buffer).setUint32(20, 900);

  assert.deepEqual(getImageDimensions(bytes), { width: 1600, height: 900 });
});

test("reads JPEG dimensions from a frame header", () => {
  const bytes = new Uint8Array([
    0xff, 0xd8,
    0xff, 0xc0, 0x00, 0x0b, 0x08,
    0x03, 0x20, 0x04, 0xb0, 0x01, 0x01, 0x11, 0x00,
  ]);

  assert.deepEqual(getImageDimensions(bytes), { width: 1200, height: 800 });
});

test("applies EXIF orientation when reading JPEG dimensions", () => {
  const bytes = new Uint8Array([
    0xff, 0xd8,
    0xff, 0xe1, 0x00, 0x22,
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00,
    0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, 0x06, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00,
    0xff, 0xc0, 0x00, 0x0b, 0x08,
    0x03, 0x20, 0x04, 0xb0, 0x01, 0x01, 0x11, 0x00,
  ]);

  assert.deepEqual(getImageDimensions(bytes), { width: 800, height: 1200 });
});

test("reads extended WebP dimensions", () => {
  const bytes = new Uint8Array(30);
  writeAscii(bytes, 0, "RIFF");
  writeAscii(bytes, 8, "WEBP");
  writeAscii(bytes, 12, "VP8X");
  bytes[24] = 0xaf;
  bytes[25] = 0x04;
  bytes[27] = 0x1f;
  bytes[28] = 0x03;

  assert.deepEqual(getImageDimensions(bytes), { width: 1200, height: 800 });
});

test("rejects malformed or unsupported image headers", () => {
  assert.equal(getImageDimensions(new Uint8Array([1, 2, 3, 4])), null);
});
