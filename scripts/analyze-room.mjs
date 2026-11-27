import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const presets = [
  {
    id: 'living',
    source: 'public/images/room-living.webp',
    floorCorners: [{ x: 0.08, y: 0.56 }, { x: 0.92, y: 0.56 }, { x: 1.1, y: 1.02 }, { x: -0.1, y: 1.02 }],
    floorSize: { width: 3.2, length: 4.2 },
    horizonY: 0.55,
    lighting: { direction: 135, exposure: 0.7 }
  },
  {
    id: 'majlis',
    source: 'public/images/room-majlis.webp',
    floorCorners: [{ x: 0.12, y: 0.56 }, { x: 0.88, y: 0.56 }, { x: 1.08, y: 1.02 }, { x: -0.08, y: 1.02 }],
    floorSize: { width: 3.4, length: 4.1 },
    horizonY: 0.55,
    lighting: { direction: 135, exposure: 0.7 }
  },
  {
    id: 'bedroom',
    source: 'public/images/room-bedroom.webp',
    floorCorners: [{ x: 0.1, y: 0.57 }, { x: 0.9, y: 0.57 }, { x: 1.08, y: 1.02 }, { x: -0.08, y: 1.02 }],
    floorSize: { width: 3.3, length: 4 },
    horizonY: 0.57,
    lighting: { direction: 135, exposure: 0.7 }
  }
];

for (const preset of presets) {
  const input = path.join(root, preset.source);
  const metadata = await sharp(input).metadata();
  const width = metadata.width || 1600;
  const height = metadata.height || Math.round(width / (16 / 9));
  const target = path.join(root, 'public/rooms', preset.id);
  await mkdir(target, { recursive: true });
  const points = preset.floorCorners.map((point) => `${Math.round(point.x * width)},${Math.round(point.y * height)}`).join(' ');
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><polygon points="${points}" fill="white"/></svg>`;
  await sharp({ create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: Buffer.from(svg), blend: 'over' }])
    .webp({ quality: 72 })
    .toFile(path.join(target, 'floor-mask.webp'));
  await writeFile(path.join(target, 'analysis.json'), `${JSON.stringify({
    version: 1,
    source: `/${preset.source.replace(/^public\//, '')}`,
    image: { width, height },
    method: 'bundled-calibration',
    floorCorners: preset.floorCorners,
    floorMask: preset.floorCorners,
    floorSize: preset.floorSize,
    horizonY: preset.horizonY,
    lighting: preset.lighting,
    note: 'Preset rooms use reviewed calibration and foreground.webp; customer photos use the browser worker.'
  }, null, 2)}\n`);
}

console.log(`Generated ${presets.length} preset room analysis descriptors.`);

