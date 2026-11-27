import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import sharp from 'sharp';
import { estimateRoomGeometry } from '../lib/roomAnalysis.js';

const root = process.cwd();
const fixtureDir = path.join(root, 'tests', 'room-hard');
const manifest = JSON.parse(await (await import('node:fs/promises')).readFile(path.join(fixtureDir, 'manifest.json'), 'utf8'));
const rows = [];
for (const item of manifest.cases) {
  const image = await sharp(path.join(fixtureDir, item.file)).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
  const started = performance.now();
  const result = estimateRoomGeometry({ data: new Uint8ClampedArray(image.data), width: image.info.width, height: image.info.height });
  rows.push({ id: item.id, confidence: result.confidence, floorFraction: result.stats.floorFraction, foregroundFraction: result.stats.foregroundFraction, analysisMs: Number((performance.now() - started).toFixed(2)), width: image.info.width, height: image.info.height });
}
const summary = {
  source: '20 synthetic composites',
  note: 'This is a smoke/evaluation set, not hand-labelled photographic ground truth.',
  count: rows.length,
  analysisMs: {
    min: Math.min(...rows.map((row) => row.analysisMs)),
    max: Math.max(...rows.map((row) => row.analysisMs)),
    average: Number((rows.reduce((sum, row) => sum + row.analysisMs, 0) / rows.length).toFixed(2))
  },
  rows
};
await writeFile(path.join(root, 'docs', 'room-hard-metrics.json'), `${JSON.stringify(summary, null, 2)}\n`);
console.log(JSON.stringify(summary.analysisMs));
