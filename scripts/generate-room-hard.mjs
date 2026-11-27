import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const output = path.join(root, 'tests', 'room-hard');
const cases = [
  ['shoes', 'أحذية على الأرض'], ['bags', 'حقائب'], ['toys', 'ألعاب صغيرة'], ['cables', 'أسلاك رفيعة'],
  ['chair-legs', 'أرجل كرسي'], ['table-legs', 'أرجل طاولة رفيعة'], ['glass-table', 'طاولة زجاجية'], ['sofa-legs', 'أريكة بأرجل'],
  ['pet', 'حيوان أليف'], ['person', 'شخص واقف'], ['plant', 'نبتة وأصيص'], ['stool', 'مقعد'],
  ['curtain', 'ستارة ملامسة للأرض'], ['existing-rug', 'سجادة موجودة'], ['tile-reflection', 'بلاط عاكس'], ['sun-patch', 'بقعة شمس وظل'],
  ['dark-floor', 'أرضية داكنة'], ['clutter', 'أرضية مزدحمة'], ['stairs', 'درج وحافة'], ['floor-edge', 'حافة أرضية']
];

function objectSvg(kind) {
  const common = '<g stroke="#2a211d" stroke-width="3" stroke-linejoin="round">';
  if (kind === 'shoes') return `${common}<path fill="#24201f" d="M110 268c18-14 47-5 66 8l28 21-7 13-93-8c-11-8-8-23 6-34z"/><path fill="#b88c67" d="M492 269c19-16 42-5 62 6l29 20-8 13-92-8c-11-9-7-22 9-31z"/></g>`;
  if (kind === 'bags') return `${common}<path fill="#8f4d2f" d="M100 213h106l11 82H88l12-82z"/><path fill="none" d="M123 213c0-42 62-42 62 0"/><path fill="#2e5661" d="M470 224h112v74H470z"/><path fill="none" d="M493 224c0-36 65-36 65 0"/></g>`;
  if (kind === 'toys') return `${common}<circle fill="#cb4538" cx="150" cy="281" r="25"/><circle fill="#e2b749" cx="225" cy="272" r="18"/><path fill="#437c91" d="M500 255l25-26 25 26-25 26z"/></g>`;
  if (kind === 'cables') return `${common}<path fill="none" d="M70 282c82-60 113 56 188-7s90-47 154 7 104-35 158 0"/><path fill="none" d="M255 265c30-24 48-28 73-22"/></g>`;
  if (kind === 'chair-legs') return `${common}<path fill="#876143" d="M110 145h145l-10 21H120z"/><path fill="none" d="M130 165l-26 135M236 165l28 135M150 165l24 135M216 165l-22 135"/></g>`;
  if (kind === 'table-legs') return `${common}<ellipse fill="#b57a4c" cx="470" cy="154" rx="125" ry="25"/><path fill="#7d4b31" d="M370 160h18l-38 142h-18zM550 160h18l38 142h-18zM462 160h18l-4 142h-18z"/></g>`;
  if (kind === 'glass-table') return `${common}<ellipse fill="rgba(205,235,238,.34)" stroke="#a9d3d4" cx="470" cy="157" rx="137" ry="27"/><path fill="none" stroke="#a9d3d4" d="M365 160l-22 140M575 160l22 140"/></g>`;
  if (kind === 'sofa-legs') return `${common}<path fill="#8b6858" d="M90 142h310v96H90z"/><path fill="#9d7765" d="M75 200h340v74H75z"/><path fill="#4e3426" d="M105 270h24v32h-24zM360 270h24v32h-24z"/></g>`;
  if (kind === 'pet') return `${common}<ellipse fill="#c08b5c" cx="500" cy="267" rx="74" ry="38"/><circle fill="#c08b5c" cx="445" cy="239" r="31"/><path fill="#c08b5c" d="M426 212l-21-26 31 11zM458 208l22-25-4 37z"/><path fill="none" d="M553 263c38-30 42 16 11 23"/></g>`;
  if (kind === 'person') return `${common}<circle fill="#d5a886" cx="470" cy="104" r="28"/><path fill="#48677b" d="M430 136h82l23 126H407z"/><path fill="#25252a" d="M424 258h32l-8 44h-32zM492 258h32l14 44h-32z"/></g>`;
  if (kind === 'plant') return `${common}<path fill="#9d6d43" d="M460 228h80l-12 74h-56z"/><path fill="#4c7654" d="M500 232c-10-55-62-41-34-91 23 17 36 37 34 91zm0-4c17-70 85-48 65-91-43 7-62 43-65 91zm-7-3c-47-64-91-18-91-63 52-17 76 22 91 63z"/></g>`;
  if (kind === 'stool') return `${common}<ellipse fill="#ad7548" cx="180" cy="164" rx="70" ry="18"/><path fill="#754a30" d="M130 172h18l-16 130h-18zM210 172h18l16 130h-18z"/></g>`;
  if (kind === 'curtain') return `${common}<path fill="#a58a76" d="M70 40h86v263H70zM545 40h55v263h-55z"/><path fill="none" stroke="#d1b8a0" d="M110 40v263M575 40v263"/></g>`;
  if (kind === 'existing-rug') return `${common}<path fill="#6e7e82" d="M230 203l210-22 94 78-216 25z"/><path fill="none" stroke="#d7cba7" d="M256 205l178-18 66 56-180 22z"/></g>`;
  if (kind === 'tile-reflection') return '<path fill="rgba(255,255,255,.24)" d="M390 198l95-30 70 70-105 30z"/>';
  if (kind === 'sun-patch') return '<path fill="rgba(255,231,155,.42)" d="M260 165h310v137H300z"/><path fill="rgba(30,25,21,.22)" d="M90 150h70v152H90z"/>';
  if (kind === 'dark-floor') return '<rect y="158" width="640" height="144" fill="#463c3c"/><path stroke="#695555" stroke-width="3" d="M0 205h640M0 252h640"/>';
  if (kind === 'clutter') return `${common}<path fill="#905945" d="M92 244h75v58H92z"/><circle fill="#cfaa41" cx="225" cy="277" r="26"/><path fill="#507188" d="M355 260h74v42h-74z"/><path fill="#793d38" d="M492 232l60 20-24 50-60-20z"/></g>`;
  if (kind === 'stairs') return `${common}<path fill="#9b7256" d="M390 158h250v25H390zM450 183h190v25H450zM510 208h130v25H510zM570 233h70v69h-70z"/></g>`;
  return `${common}<path fill="#8f735d" d="M0 245h640v57H0z"/><path fill="none" d="M70 245v57M210 245v57M350 245v57M490 245v57"/></g>`;
}

function svgFor(kind, index) {
  const dark = kind === 'dark-floor';
  const floor = dark ? '' : '<rect y="158" width="640" height="144" fill="url(#floor)"/>';
  return `<svg width="640" height="360" viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="wall" x2="0" y2="1"><stop stop-color="#e7d7c6"/><stop offset="1" stop-color="#cdb6a0"/></linearGradient><linearGradient id="floor" x2="0" y2="1"><stop stop-color="#b99676"/><stop offset="1" stop-color="#6d4f3d"/></linearGradient><pattern id="tiles" width="70" height="45" patternUnits="userSpaceOnUse"><rect width="70" height="45" fill="#b8a9a3"/><path d="M0 0h70M0 0v45" stroke="#e1d7d0" stroke-width="2"/></pattern></defs>
    <rect width="640" height="158" fill="url(#wall)"/><rect y="150" width="640" height="12" fill="#695040"/>${kind === 'tile-reflection' ? '<rect y="158" width="640" height="144" fill="url(#tiles)"/>' : floor}${objectSvg(kind)}
    <text x="16" y="28" font-family="sans-serif" font-size="14" fill="${dark ? '#f5e4d0' : '#47372d'}">hard-${String(index + 1).padStart(2, '0')} · ${kind}</text>
  </svg>`;
}

await mkdir(output, { recursive: true });
const manifest = [];
for (const [index, [id, label]] of cases.entries()) {
  const file = `${String(index + 1).padStart(2, '0')}-${id}.webp`;
  await sharp(Buffer.from(svgFor(id, index))).webp({ quality: 82 }).toFile(path.join(output, file));
  manifest.push({ id, label, file, source: 'synthetic composite', positions: ['front', 'middle', 'under-furniture'] });
}
await writeFile(path.join(output, 'manifest.json'), `${JSON.stringify({ generatedAt: new Date().toISOString(), note: 'Synthetic composites generated locally because no royalty-free photo pack was supplied.', cases: manifest }, null, 2)}\n`);
console.log(`Generated ${manifest.length} synthetic room hard cases in tests/room-hard.`);
