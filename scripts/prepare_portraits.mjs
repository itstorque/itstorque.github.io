import { execFile } from 'node:child_process';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../resources/portraits');
const files = ['portrait-main.jpg', 'portrait-1.jpg', 'portrait-12.jpg', 'portrait-2.jpg', 'portrait-6.jpg', 'portrait-3.jpg'];

function jpegParts(source) {
  if (source.length < 4 || source.readUInt16BE(0) !== 0xffd8) throw new Error('Not a JPEG image');
  const parts = [{ marker: 0xd8, bytes: source.subarray(0, 2) }];
  let offset = 2;
  while (offset < source.length) {
    const start = offset;
    if (source[offset++] !== 0xff) throw new Error('Invalid JPEG marker');
    while (source[offset] === 0xff) offset++;
    const marker = source[offset++];
    if (marker === 0xda || marker === 0xd9) {
      parts.push({ marker, bytes: source.subarray(start) });
      return parts;
    }
    if (offset + 2 > source.length) throw new Error('Truncated JPEG segment');
    const length = source.readUInt16BE(offset);
    if (length < 2 || offset + length > source.length) throw new Error('Invalid JPEG segment length');
    parts.push({ marker, bytes: source.subarray(start, offset + length), payload: source.subarray(offset + 2, offset + length) });
    offset += length;
  }
  throw new Error('JPEG image has no image data');
}

function checkOrientation(parts) {
  for (const part of parts) {
    if (part.marker !== 0xe1 || part.payload.subarray(0, 6).toString('ascii') !== 'Exif\0\0') continue;
    const tiff = part.payload.subarray(6);
    const order = tiff.subarray(0, 2).toString('ascii');
    if (!['II', 'MM'].includes(order)) throw new Error('Invalid EXIF byte order');
    const uint16 = offset => order === 'II' ? tiff.readUInt16LE(offset) : tiff.readUInt16BE(offset);
    const uint32 = offset => order === 'II' ? tiff.readUInt32LE(offset) : tiff.readUInt32BE(offset);
    if (uint16(2) !== 42) throw new Error('Invalid EXIF header');
    const ifd = uint32(4);
    const count = uint16(ifd);
    for (let index = 0; index < count; index++) {
      const offset = ifd + 2 + index * 12;
      if (uint16(offset) !== 0x112) continue;
      if (uint16(offset + 2) !== 3 || uint32(offset + 4) !== 1) throw new Error('Invalid EXIF orientation');
      if (uint16(offset + 8) !== 1) {
        throw new Error('Normalize the photo orientation before generating portrait variants');
      }
    }
  }
}

export function stripPortraitMetadata(source) {
  const parts = jpegParts(source);
  checkOrientation(parts);
  // Generated portraits are converted to sRGB before removing their profiles.
  return Buffer.concat(parts.filter(part => ![0xe1, 0xe2, 0xed, 0xfe].includes(part.marker)).map(part => part.bytes));
}

export function portraitDimensions(source) {
  const frame = jpegParts(source).find(part => [0xc0, 0xc1, 0xc2].includes(part.marker));
  if (!frame || frame.payload.length < 5) throw new Error('JPEG image has no supported dimensions');
  return { width: frame.payload.readUInt16BE(3), height: frame.payload.readUInt16BE(1) };
}

async function prepare(selected) {
  if (process.platform !== 'darwin') throw new Error('Portrait generation requires macOS sips');
  await Promise.all(['previews', 'web'].map(tier => mkdir(path.join(directory, tier), { recursive: true })));
  const temporary = await mkdtemp(path.join(tmpdir(), 'itstorque-portraits-'));
  try {
    for (const file of selected) {
      if (!/^portrait-(?:main|\d+)\.jpg$/.test(file)) throw new Error(`Invalid portrait filename: ${file}`);
      const source = path.join(directory, file);
      const originalSize = (await readFile(source)).length;
      const { stdout } = await run('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', source]);
      const width = Number(stdout.match(/pixelWidth:\s+(\d+)/)?.[1]);
      const height = Number(stdout.match(/pixelHeight:\s+(\d+)/)?.[1]);
      if (!width || !height) throw new Error(`Cannot read portrait dimensions: ${file}`);
      const sizes = [];
      for (const [tier, maximum, initialQuality, budget] of [
        ['previews', 320, 40, 12 * 1024],
        ['web', 1400, 72, Math.min(250 * 1024, Math.floor(originalSize * .9))],
      ]) {
        const destination = path.join(directory, tier, file);
        let accepted = false;
        for (let quality = initialQuality; quality >= 32; quality -= 8) {
          await run('sips', ['-Z', String(Math.min(maximum, Math.max(width, height))), '-m',
            '/System/Library/ColorSync/Profiles/sRGB Profile.icc', '-s', 'format', 'jpeg',
            '-s', 'formatOptions', String(quality), source, '--out', path.join(temporary, file)]);
          const image = stripPortraitMetadata(await readFile(path.join(temporary, file)));
          if (image.length > budget) continue;
          await writeFile(destination, image);
          sizes.push(`${tier}: ${(image.length / 1024).toFixed(1)} KiB (quality ${quality})`);
          accepted = true;
          break;
        }
        if (!accepted) throw new Error(`${file} ${tier} exceeds its ${budget}-byte budget`);
      }
      console.log(`${file} (${sizes.join(', ')})`);
    }
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  prepare(process.argv.length > 2 ? process.argv.slice(2) : files).catch(error => {
    console.error(`Portrait preparation failed: ${error.message}`);
    process.exitCode = 1;
  });
}
