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
