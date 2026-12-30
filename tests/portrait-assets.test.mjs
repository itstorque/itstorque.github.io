import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { stripPortraitMetadata, portraitDimensions } from '../scripts/prepare_portraits.mjs';

const directory = fileURLToPath(new URL('../resources/portraits/', import.meta.url));
const files = ['portrait-main.jpg', 'portrait-1.jpg', 'portrait-12.jpg', 'portrait-2.jpg', 'portrait-6.jpg', 'portrait-3.jpg'];
const segment = (marker, payload) => {
  const header = Buffer.from([0xff, marker, 0, 0]);
  header.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([header, payload]);
};
const soi = Buffer.from([0xff, 0xd8]);
const scan = Buffer.from([0xff, 0xda, 0, 2, 0xff, 0xd9]);

test('JPEG metadata is removed without changing encoded image data', () => {
  const frame = segment(0xc0, Buffer.from([8, 0, 200, 1, 44, 1]));
  const input = Buffer.concat([
    soi, segment(0xe1, Buffer.from('private EXIF/XMP')), segment(0xe2, Buffer.from('ICC')),
    segment(0xed, Buffer.from('IPTC')), segment(0xfe, Buffer.from('comment')), frame, scan,
  ]);
  assert.deepEqual(stripPortraitMetadata(input), Buffer.concat([soi, frame, scan]));
  assert.deepEqual(portraitDimensions(input), { width: 300, height: 200 });
  for (const invalid of [Buffer.from('not JPEG'), Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 10])]) {
    assert.throws(() => stripPortraitMetadata(invalid));
  }
});

test('rotated EXIF is never silently removed', () => {
  const tiff = Buffer.alloc(26);
  tiff.write('II');
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(1, 8);
  tiff.writeUInt16LE(0x112, 10);
  tiff.writeUInt16LE(3, 12);
  tiff.writeUInt32LE(1, 14);
  tiff.writeUInt16LE(6, 18);
  const input = Buffer.concat([soi, segment(0xe1, Buffer.concat([Buffer.from('Exif\0\0'), tiff])), scan]);
  assert.throws(() => stripPortraitMetadata(input), /Normalize the photo orientation/);
  tiff.writeUInt16LE(4, 12);
  const malformed = Buffer.concat([soi, segment(0xe1, Buffer.concat([Buffer.from('Exif\0\0'), tiff])), scan]);
  assert.throws(() => stripPortraitMetadata(malformed), /Invalid EXIF orientation/);
});

test('all committed variants fit byte and dimension budgets and preserve source aspect ratios', () => {
  let originalTotal = 0;
  let webTotal = 0;
  let previewTotal = 0;
  for (const file of files) {
    const original = readFileSync(`${directory}/${file}`);
    const dimensions = portraitDimensions(original);
    originalTotal += original.length;
    for (const [tier, maximum, budget] of [['previews', 320, 12 * 1024], ['web', 1400, 250 * 1024]]) {
      const image = readFileSync(`${directory}/${tier}/${file}`);
      const resized = portraitDimensions(image);
      assert.ok(image.length <= budget, `${file} ${tier} is over budget`);
      if (tier === 'web') assert.ok(image.length <= original.length * .9);
      assert.ok(Math.max(resized.width, resized.height) <= maximum);
      assert.ok(resized.width <= dimensions.width && resized.height <= dimensions.height);
      assert.ok(Math.abs((resized.width / resized.height) / (dimensions.width / dimensions.height) - 1) < .005);
      assert.deepEqual(stripPortraitMetadata(image), image);
      if (tier === 'web') webTotal += image.length;
      else previewTotal += image.length;
    }
  }
  assert.ok(originalTotal > 4 * (webTotal + previewTotal));
  assert.ok(previewTotal < 72 * 1024);
});
