// Flat-topped hexagonal grid math utilities

export const HEX_DIRECTIONS = [
  { q: 1, r: 0 },   // 0: Down-Right (30°)
  { q: 0, r: 1 },   // 1: Straight Down (90°)
  { q: -1, r: 1 },  // 2: Down-Left (150°)
  { q: -1, r: 0 },  // 3: Up-Left (210°)
  { q: 0, r: -1 },  // 4: Straight Up (270°)
  { q: 1, r: -1 }   // 5: Up-Right (330°)
];

/**
 * Get visual pixel angle in radians for direction index dir (0..5)
 */
export function getDirectionAngle(dir) {
  return (Math.PI / 6) + (dir * Math.PI / 3);
}

/**
 * Gets the opposite direction index (0->3, 1->4, 2->5, 3->0, 4->1, 5->2)
 */
export function getOppositeDir(dir) {
  return (dir + 3) % 6;
}

/**
 * Rotate a 6-bit direction mask clockwise by 60 degrees (1 step)
 */
export function rotateMaskCW(mask, steps = 1) {
  steps = ((steps % 6) + 6) % 6;
  let result = 0;
  for (let d = 0; d < 6; d++) {
    if (mask & (1 << d)) {
      const newD = (d + steps) % 6;
      result |= (1 << newD);
    }
  }
  return result;
}

/**
 * Rotate a 6-bit direction mask counter-clockwise by 60 degrees (1 step)
 */
export function rotateMaskCCW(mask, steps = 1) {
  return rotateMaskCW(mask, 6 - (steps % 6));
}

/**
 * Convert axial coordinates (q, r) to pixel coordinates (x, y) for flat-topped hexes
 */
export function hexToPixel(q, r, radius, centerX = 0, centerY = 0) {
  const x = centerX + radius * (1.5 * q);
  const y = centerY + radius * (Math.sqrt(3) * (r + q / 2));
  return { x, y };
}

/**
 * Convert pixel coordinates (x, y) back to axial coordinates (q, r)
 */
export function pixelToHex(x, y, radius, centerX = 0, centerY = 0) {
  const relX = x - centerX;
  const relY = y - centerY;
  
  const q = (2 / 3 * relX) / radius;
  const r = (-1 / 3 * relX + Math.sqrt(3) / 3 * relY) / radius;
  
  return hexRound(q, r);
}

/**
 * Round fractional axial coordinates to nearest hex
 */
export function hexRound(q, r) {
  const s = -q - r;
  let rx = Math.round(q);
  let ry = Math.round(r);
  let rz = Math.round(s);

  const xDiff = Math.abs(rx - q);
  const yDiff = Math.abs(ry - r);
  const zDiff = Math.abs(rz - s);

  if (xDiff > yDiff && xDiff > zDiff) {
    rx = -ry - rz;
  } else if (yDiff > zDiff) {
    ry = -rx - rz;
  } else {
    rz = -rx - ry;
  }

  return { q: rx, r: ry };
}

/**
 * Calculate axial distance between two hexes
 */
export function hexDistance(q1, r1, q2, r2) {
  return (Math.abs(q1 - q2) + Math.abs(q1 + r1 - q2 - r2) + Math.abs(r1 - r2)) / 2;
}

/**
 * Generate all axial coordinates within radius R of (0,0)
 */
export function getHexGridCoords(radius) {
  const coords = [];
  for (let q = -radius; q <= radius; q++) {
    const r1 = Math.max(-radius, -q - radius);
    const r2 = Math.min(radius, -q + radius);
    for (let r = r1; r <= r2; r++) {
      coords.push({ q, r });
    }
  }
  return coords;
}
