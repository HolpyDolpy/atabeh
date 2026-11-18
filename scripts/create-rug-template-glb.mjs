import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputPath = path.join(projectRoot, 'public', 'models', 'rug-template.glb');

function align4(value) {
  return (value + 3) & ~3;
}

const binaryParts = [];
const bufferViews = [];
const accessors = [];
let byteOffset = 0;

function addTyped(array, componentType, type, target, min, max) {
  const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  const aligned = align4(byteOffset);
  if (aligned > byteOffset) binaryParts.push(Buffer.alloc(aligned - byteOffset));
  binaryParts.push(bytes);
  const bufferView = bufferViews.push({ buffer: 0, byteOffset: aligned, byteLength: bytes.byteLength, target }) - 1;
  byteOffset = aligned + bytes.byteLength;
  const componentCount = type === 'SCALAR' ? 1 : Number(type.slice(3));
  const accessor = { bufferView, componentType, count: array.length / componentCount, type };
  if (min) accessor.min = min;
  if (max) accessor.max = max;
  return accessors.push(accessor) - 1;
}

function createMesh(name, positions, normals, uvs, indices, material) {
  const positionAccessor = addTyped(new Float32Array(positions), 5126, 'VEC3', 34962,
    [-0.53, -0.03, -0.53], [0.53, 0.05, 0.53]);
  const normalAccessor = addTyped(new Float32Array(normals), 5126, 'VEC3', 34962);
  const uvAccessor = uvs?.length ? addTyped(new Float32Array(uvs), 5126, 'VEC2', 34962, [0, 0], [1, 1]) : null;
  const indexAccessor = addTyped(new Uint16Array(indices), 5123, 'SCALAR', 34963, [0], [Math.max(...indices)]);
  const attributes = { POSITION: positionAccessor, NORMAL: normalAccessor };
  if (uvAccessor !== null) attributes.TEXCOORD_0 = uvAccessor;
  return { name, primitives: [{ attributes, indices: indexAccessor, material }] };
}

const topPositions = [-0.5, 0.05, -0.5, 0.5, 0.05, -0.5, 0.5, 0.05, 0.5, -0.5, 0.05, 0.5];
const topNormals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
const topUvs = [0, 0, 1, 0, 1, 1, 0, 1];
const topIndices = [0, 2, 1, 0, 3, 2];

const edgePositions = [];
const edgeNormals = [];
const edgeIndices = [];

function addBox(cx, cy, cz, sx, sy, sz) {
  const x0 = cx - sx / 2; const x1 = cx + sx / 2;
  const y0 = cy - sy / 2; const y1 = cy + sy / 2;
  const z0 = cz - sz / 2; const z1 = cz + sz / 2;
  const faces = [
    [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]],
    [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], [0, -1, 0]],
    [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]],
    [[x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [0, 0, 1]],
    [[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [-1, 0, 0]],
    [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]]
  ];
  for (const [a, b, c, d, normal] of faces) {
    const start = edgePositions.length / 3;
    for (const point of [a, b, c, d]) {
      edgePositions.push(...point);
      edgeNormals.push(...normal);
    }
    edgeIndices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
}

// A slightly oversized base leaves a narrow raised edge around the textured top.
addBox(0, 0.01, 0, 1.045, 0.06, 1.045);

const meshes = [
  createMesh('RugTop', topPositions, topNormals, topUvs, topIndices, 0),
  createMesh('RugEdge', edgePositions, edgeNormals, [], edgeIndices, 1)
];
const binary = Buffer.concat(binaryParts);
const gltf = {
  asset: { version: '2.0', generator: 'Atabeh rug template generator' },
  scene: 0,
  scenes: [{ nodes: [0, 1] }],
  nodes: [{ name: 'RugTop', mesh: 0 }, { name: 'RugEdge', mesh: 1 }],
  meshes,
  materials: [
    {
      name: 'RugTopTexture',
      doubleSided: true,
      alphaMode: 'BLEND',
      pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.92 }
    },
    {
      name: 'RugRaisedEdge',
      pbrMetallicRoughness: { baseColorFactor: [0.19, 0.1, 0.05, 1], metallicFactor: 0, roughnessFactor: 0.96 }
    }
  ],
  buffers: [{ byteLength: binary.byteLength }],
  bufferViews,
  accessors
};

const json = Buffer.from(JSON.stringify(gltf));
const jsonPadded = Buffer.concat([json, Buffer.alloc(align4(json.byteLength) - json.byteLength, 0x20)]);
const binaryPadded = Buffer.concat([binary, Buffer.alloc(align4(binary.byteLength) - binary.byteLength)]);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + jsonPadded.byteLength + 8 + binaryPadded.byteLength, 8);
const jsonHeader = Buffer.alloc(8);
jsonHeader.writeUInt32LE(jsonPadded.byteLength, 0);
jsonHeader.writeUInt32LE(0x4e4f534a, 4);
const binaryHeader = Buffer.alloc(8);
binaryHeader.writeUInt32LE(binaryPadded.byteLength, 0);
binaryHeader.writeUInt32LE(0x004e4942, 4);

await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, Buffer.concat([header, jsonHeader, jsonPadded, binaryHeader, binaryPadded]));
console.log(`Wrote ${outputPath} (${(header.length + jsonHeader.length + jsonPadded.length + binaryHeader.length + binaryPadded.length).toLocaleString()} bytes)`);
