const finitePositive = (value, fallback) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
};

export function getRotatedFootprint(width, height, rotation = 0) {
  const safeWidth = finitePositive(width, 1);
  const safeHeight = finitePositive(height, 1);
  const radians = (Number(rotation) || 0) * (Math.PI / 180);
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  return {
    width: safeWidth * cos + safeHeight * sin,
    height: safeWidth * sin + safeHeight * cos
  };
}

export function getFlatPositionBounds({ stageWidth, stageHeight, rugWidth, rugHeight, scale = 1, rotation = 0 }) {
  const safeStageWidth = finitePositive(stageWidth, 1);
  const safeStageHeight = finitePositive(stageHeight, 1);
  const safeScale = finitePositive(scale, 1);
  const footprint = getRotatedFootprint(
    finitePositive(rugWidth, 1) * safeScale,
    finitePositive(rugHeight, 1) * safeScale,
    rotation
  );
  const horizontalTravel = Math.max(0, (safeStageWidth - footprint.width) / 2);
  const verticalTravel = Math.max(0, (safeStageHeight - footprint.height) / 2);
  return {
    minX: -(horizontalTravel / safeStageWidth) * 100,
    maxX: (horizontalTravel / safeStageWidth) * 100,
    minY: ((safeStageHeight / 2 - verticalTravel) / safeStageHeight) * 100,
    maxY: ((safeStageHeight / 2 + verticalTravel) / safeStageHeight) * 100
  };
}

export function clampFlatPosition(position, bounds) {
  return {
    x: Math.min(bounds.maxX, Math.max(bounds.minX, Number(position?.x) || 0)),
    y: Math.min(bounds.maxY, Math.max(bounds.minY, Number(position?.y) || 0))
  };
}

export function clampFloorPosition({ x = 0, z = 0, roomWidth, roomLength, rugWidth, rugLength, rotation = 0, inset = 0 }) {
  const room = {
    width: finitePositive(roomWidth, 1),
    length: finitePositive(roomLength, 1)
  };
  const footprint = getRotatedFootprint(rugWidth, rugLength, rotation);
  const safeInset = Math.max(0, Number(inset) || 0);
  const maxX = Math.max(0, room.width / 2 - footprint.width / 2 - safeInset);
  const maxZ = Math.max(0, room.length / 2 - footprint.height / 2 - safeInset);
  return {
    x: Math.min(maxX, Math.max(-maxX, Number(x) || 0)),
    z: Math.min(maxZ, Math.max(-maxZ, Number(z) || 0))
  };
}

export const ROOM_PREVIEW_ROOMS = [
  {
    id: 'living',
    label: 'غرفة المعيشة',
    image: '/images/room-living.webp',
    foregroundImage: '/rooms/living/foreground.webp',
    imageAspect: 16 / 9,
    horizonY: 0.55,
    fov: 52,
    cameraHeight: 1.55,
    // The bundled room photos are calibrated to the same compact 3 × 4 m
    // floor shown in the size UI. Keeping this close to the real room makes
    // a 1.8 × 2.7 m rug read at the right scale instead of looking tiny.
    floorSize: { width: 3.2, length: 4.2 },
    floorCorners: [{ x: 0.08, y: 0.56 }, { x: 0.92, y: 0.56 }, { x: 1.1, y: 1.02 }, { x: -0.1, y: 1.02 }],
    floorBounds: { minX: -1.45, maxX: 1.45, minZ: 0.35, maxZ: 3.95 },
    floorMask: [{ x: 0.08, y: 0.56 }, { x: 0.92, y: 0.56 }, { x: 1.1, y: 1.02 }, { x: -0.1, y: 1.02 }],
    initial: { x: 0, z: 2.45, rotation: 0 }
  },
  {
    id: 'majlis',
    label: 'المجلس العربي',
    image: '/images/room-majlis.webp',
    foregroundImage: '/rooms/majlis/foreground.webp',
    imageAspect: 16 / 9,
    horizonY: 0.55,
    fov: 50,
    cameraHeight: 1.5,
    floorSize: { width: 3.4, length: 4.1 },
    floorCorners: [{ x: 0.12, y: 0.56 }, { x: 0.88, y: 0.56 }, { x: 1.08, y: 1.02 }, { x: -0.08, y: 1.02 }],
    floorBounds: { minX: -1.5, maxX: 1.5, minZ: 0.3, maxZ: 3.85 },
    floorMask: [{ x: 0.12, y: 0.56 }, { x: 0.88, y: 0.56 }, { x: 1.08, y: 1.02 }, { x: -0.08, y: 1.02 }],
    initial: { x: 0, z: 2.35, rotation: 0 }
  },
  {
    id: 'bedroom',
    label: 'غرفة النوم',
    image: '/images/room-bedroom.webp',
    foregroundImage: '/rooms/bedroom/foreground.webp',
    imageAspect: 16 / 9,
    horizonY: 0.57,
    fov: 49,
    cameraHeight: 1.48,
    floorSize: { width: 3.3, length: 4 },
    floorCorners: [{ x: 0.1, y: 0.57 }, { x: 0.9, y: 0.57 }, { x: 1.08, y: 1.02 }, { x: -0.08, y: 1.02 }],
    floorBounds: { minX: -1.45, maxX: 1.45, minZ: 0.4, maxZ: 3.8 },
    floorMask: [{ x: 0.1, y: 0.57 }, { x: 0.9, y: 0.57 }, { x: 1.08, y: 1.02 }, { x: -0.08, y: 1.02 }],
    initial: { x: 0, z: 2.35, rotation: 0 }
  }
];

function solveLinearSystem(matrix, values) {
  const rows = matrix.map((row, index) => [...row, values[index]]);
  for (let column = 0; column < rows.length; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < rows.length; row += 1) {
      if (Math.abs(rows[row][column]) > Math.abs(rows[pivot][column])) pivot = row;
    }
    [rows[column], rows[pivot]] = [rows[pivot], rows[column]];
    const divisor = rows[column][column];
    if (Math.abs(divisor) < 1e-10) return null;
    for (let index = column; index <= rows.length; index += 1) rows[column][index] /= divisor;
    for (let row = 0; row < rows.length; row += 1) {
      if (row === column) continue;
      const factor = rows[row][column];
      for (let index = column; index <= rows.length; index += 1) rows[row][index] -= factor * rows[column][index];
    }
  }
  return rows.map((row) => row[rows.length]);
}

export function homographyFromQuads(source, target) {
  const matrix = [];
  const values = [];
  for (let index = 0; index < 4; index += 1) {
    const { x, y } = source[index];
    const { x: u, y: v } = target[index];
    matrix.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    values.push(u);
    matrix.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    values.push(v);
  }
  const solved = solveLinearSystem(matrix, values);
  return solved ? [solved[0], solved[1], solved[2], solved[3], solved[4], solved[5], solved[6], solved[7], 1] : null;
}

export function applyHomography(matrix, point) {
  if (!matrix) return null;
  const denominator = matrix[6] * point.x + matrix[7] * point.y + matrix[8];
  if (Math.abs(denominator) < 1e-10) return null;
  return {
    x: (matrix[0] * point.x + matrix[1] * point.y + matrix[2]) / denominator,
    y: (matrix[3] * point.x + matrix[4] * point.y + matrix[5]) / denominator
  };
}

export function invertHomography(matrix) {
  if (!matrix) return null;
  const [a, b, c, d, e, f, g, h, i] = matrix;
  const determinant = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (Math.abs(determinant) < 1e-10) return null;
  return [
    (e * i - f * h) / determinant, (c * h - b * i) / determinant, (b * f - c * e) / determinant,
    (f * g - d * i) / determinant, (a * i - c * g) / determinant, (c * d - a * f) / determinant,
    (d * h - e * g) / determinant, (b * g - a * h) / determinant, (a * e - b * d) / determinant
  ];
}

export function imagePointToStage(point, stageWidth, stageHeight, imageAspect = 16 / 9, fit = 'cover') {
  const width = finitePositive(stageWidth, 1);
  const height = finitePositive(stageHeight, 1);
  const aspect = finitePositive(imageAspect, 16 / 9);
  const renderedWidth = fit === 'contain' ? Math.min(width, height * aspect) : Math.max(width, height * aspect);
  const renderedHeight = renderedWidth / aspect;
  return {
    x: (width - renderedWidth) / 2 + point.x * renderedWidth,
    y: (height - renderedHeight) / 2 + point.y * renderedHeight
  };
}

export function stagePointToImage(point, stageWidth, stageHeight, imageAspect = 16 / 9, fit = 'cover') {
  const width = finitePositive(stageWidth, 1);
  const height = finitePositive(stageHeight, 1);
  const aspect = finitePositive(imageAspect, 16 / 9);
  const renderedWidth = fit === 'contain' ? Math.min(width, height * aspect) : Math.max(width, height * aspect);
  const renderedHeight = renderedWidth / aspect;
  return {
    x: (point.x - (width - renderedWidth) / 2) / renderedWidth,
    y: (point.y - (height - renderedHeight) / 2) / renderedHeight
  };
}

export function createFloorProjection(room, stageWidth, stageHeight, fit = 'cover') {
  if (!room?.floorCorners?.length) return null;
  const floor = room.floorSize || { width: 7, length: 7 };
  const source = [
    { x: -floor.width / 2, y: 0 },
    { x: floor.width / 2, y: 0 },
    { x: floor.width / 2, y: floor.length },
    { x: -floor.width / 2, y: floor.length }
  ];
  const target = room.floorCorners.map((point) => imagePointToStage(point, stageWidth, stageHeight, room.imageAspect, fit));
  const matrix = homographyFromQuads(source, target);
  return { matrix, inverse: invertHomography(matrix), target };
}

export function getRugFloorCorners(center, dimensions, rotation = 0) {
  const radians = (Number(rotation) || 0) * (Math.PI / 180);
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const halfWidth = finitePositive(dimensions?.width, 1) / 2;
  const halfLength = finitePositive(dimensions?.length, 1) / 2;
  return [
    { x: -halfWidth, y: -halfLength },
    { x: halfWidth, y: -halfLength },
    { x: halfWidth, y: halfLength },
    { x: -halfWidth, y: halfLength }
  ].map((point) => ({
    x: (Number(center?.x) || 0) + point.x * cos - point.y * sin,
    y: (Number(center?.z) || 0) + point.x * sin + point.y * cos
  }));
}

export function projectRugCorners(room, stageWidth, stageHeight, center, dimensions, rotation = 0, fit = 'cover') {
  const projection = createFloorProjection(room, stageWidth, stageHeight, fit);
  return projection ? getRugFloorCorners(center, dimensions, rotation).map((point) => applyHomography(projection.matrix, point)) : [];
}

export function unprojectFloorPoint(room, stageWidth, stageHeight, point, fit = 'cover') {
  const projection = createFloorProjection(room, stageWidth, stageHeight, fit);
  const floorPoint = projection ? applyHomography(projection.inverse, point) : null;
  return floorPoint ? { x: floorPoint.x, z: floorPoint.y } : null;
}

export function clampRugToFloor(center, dimensions, rotation, bounds) {
  const footprint = getRotatedFootprint(dimensions?.width, dimensions?.length, rotation);
  const minX = bounds.minX + footprint.width / 2;
  const maxX = bounds.maxX - footprint.width / 2;
  const minZ = bounds.minZ + footprint.height / 2;
  const maxZ = bounds.maxZ - footprint.height / 2;
  return {
    x: Math.min(Math.max(minX, maxX), Math.max(Math.min(minX, maxX), Number(center?.x) || 0)),
    z: Math.min(Math.max(minZ, maxZ), Math.max(Math.min(minZ, maxZ), Number(center?.z) || 0))
  };
}

function polygonArea(points) {
  if (!Array.isArray(points) || points.length < 3) return 0;
  let area = 0;
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    area += current.x * next.y - next.x * current.y;
  }
  return Math.abs(area) / 2;
}

function clipPolygon(points, inside, intersect) {
  const clipped = [];
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const previous = points[(index + points.length - 1) % points.length];
    const currentInside = inside(current);
    const previousInside = inside(previous);
    if (currentInside !== previousInside) clipped.push(intersect(previous, current));
    if (currentInside) clipped.push(current);
  }
  return clipped;
}

function visibleRugRatio(points, width, height) {
  const total = polygonArea(points);
  if (!total) return 0;
  let visible = points;
  const edges = [
    [(point) => point.x >= 0, (from, to) => ({ x: 0, y: from.y + ((to.y - from.y) * (0 - from.x)) / (to.x - from.x) })],
    [(point) => point.x <= width, (from, to) => ({ x: width, y: from.y + ((to.y - from.y) * (width - from.x)) / (to.x - from.x) })],
    [(point) => point.y >= 0, (from, to) => ({ x: from.x + ((to.x - from.x) * (0 - from.y)) / (to.y - from.y), y: 0 })],
    [(point) => point.y <= height, (from, to) => ({ x: from.x + ((to.x - from.x) * (height - from.y)) / (to.y - from.y), y: height })]
  ];
  edges.forEach(([inside, intersect]) => {
    if (visible.length) visible = clipPolygon(visible, inside, intersect);
  });
  return polygonArea(visible) / total;
}

// The room photo clips the rug at the walls. The position clamp is deliberately
// generous: it keeps a grab-able part on screen without trapping the rug in the
// middle of the room or preventing it from going under furniture.
export function clampRugToVisibleFloor(room, stageWidth, stageHeight, center, dimensions, rotation, minimumVisible = 0.15, fit = 'cover') {
  const floor = room?.floorBounds || { minX: -3, maxX: 3, minZ: 0.5, maxZ: 6.5 };
  const footprint = getRotatedFootprint(dimensions?.width, dimensions?.length, rotation);
  let next = {
    x: Math.min(floor.maxX + Math.max(footprint.width, 1.5), Math.max(floor.minX - Math.max(footprint.width, 1.5), Number(center?.x) || 0)),
    z: Math.min(floor.maxZ + Math.max(footprint.height, 1.5), Math.max(floor.minZ - Math.max(footprint.height, 1.5), Number(center?.z) || 0))
  };
  const width = finitePositive(stageWidth, 1);
  const height = finitePositive(stageHeight, 1);
  const visibleRatio = Math.max(0.05, Math.min(0.5, Number(minimumVisible) || 0.15));

  const requested = { ...next };
  const requestedPoints = projectRugCorners(room, width, height, requested, dimensions, rotation, fit);
  if (requestedPoints.length !== 4 || visibleRugRatio(requestedPoints, width, height) >= visibleRatio) return requested;

  // Find the closest safe point along one fixed floor-space segment. The old
  // screen-space feedback loop could alternate between near and far points at
  // the camera edge, which made a downward drag snap upward.
  const safeScreen = { x: width / 2, y: height * 0.68 };
  const safeFloor = unprojectFloorPoint(room, width, height, safeScreen, fit) || {
    x: (floor.minX + floor.maxX) / 2,
    z: (floor.minZ + floor.maxZ) / 2
  };
  const candidateAt = (progress) => ({
    x: safeFloor.x + (requested.x - safeFloor.x) * progress,
    z: safeFloor.z + (requested.z - safeFloor.z) * progress
  });
  const safePoints = projectRugCorners(room, width, height, safeFloor, dimensions, rotation, fit);
  if (safePoints.length !== 4 || visibleRugRatio(safePoints, width, height) < visibleRatio) return safeFloor;
  let low = 0;
  let high = 1;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const middle = (low + high) / 2;
    const points = projectRugCorners(room, width, height, candidateAt(middle), dimensions, rotation, fit);
    if (points.length === 4 && visibleRugRatio(points, width, height) >= visibleRatio) low = middle;
    else high = middle;
  }
  next = candidateAt(low);
  return next;
}

export function cssMatrix3dForQuad(points, sourceSize = 1000) {
  if (!Array.isArray(points) || points.length !== 4 || !points.every(Boolean)) return '';
  const matrix = homographyFromQuads(
    [{ x: 0, y: 0 }, { x: sourceSize, y: 0 }, { x: sourceSize, y: sourceSize }, { x: 0, y: sourceSize }],
    points
  );
  if (!matrix) return '';
  const [a, c, e, b, d, f, g, h] = matrix;
  return `matrix3d(${a},${b},0,${g},${c},${d},0,${h},0,0,1,0,${e},${f},0,1)`;
}
