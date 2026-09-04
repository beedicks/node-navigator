// Square Grid 4-Directional Bitmask Utilities (East=0, South=1, West=2, North=3)

export const DIRS = {
  EAST: 0,  // Right (+1, 0)
  SOUTH: 1, // Down (0, +1)
  WEST: 2,  // Left (-1, 0)
  NORTH: 3  // Up (0, -1)
};

export const DIR_OFFSETS = [
  { row: 0, col: 1 },  // 0: East
  { row: 1, col: 0 },  // 1: South
  { row: 0, col: -1 }, // 2: West
  { row: -1, col: 0 }  // 3: North
];

export function getOppositeDir(dir) {
  return (dir + 2) % 4;
}

export function rotateMaskCW(mask, steps = 1) {
  steps = ((steps % 4) + 4) % 4;
  let result = 0;
  for (let d = 0; d < 4; d++) {
    if (mask & (1 << d)) {
      result |= (1 << ((d + steps) % 4));
    }
  }
  return result;
}

export const TILE_TYPES = {
  EMPTY: 'EMPTY',
  POWER_SOURCE: 'POWER_SOURCE',
  TARGET_OUTPUT: 'TARGET_OUTPUT',
  STRAIGHT: 'STRAIGHT',
  CORNER_90: 'CORNER_90',
  T_JUNCTION: 'T_JUNCTION',
  CROSSOVER: 'CROSSOVER',
  OBSTACLE: 'OBSTACLE',
  TRANSFORMER_STEP_UP: 'TRANSFORMER_STEP_UP',
  DIODE_GATE: 'DIODE_GATE',
  LOGIC_AND: 'LOGIC_AND',
  LOGIC_OR: 'LOGIC_OR'
};

export const TILE_CONFIGS = {
  [TILE_TYPES.STRAIGHT]: { name: 'Straight Conduit', baseMask: 0b0101 },
  [TILE_TYPES.CORNER_90]: { name: '90° Corner Bend', baseMask: 0b0011 },
  [TILE_TYPES.T_JUNCTION]: { name: 'T-Junction Splitter', baseMask: 0b0111 },
  [TILE_TYPES.CROSSOVER]: { name: 'Crossover Bridge', baseMask: 0b1111 },
  [TILE_TYPES.TRANSFORMER_STEP_UP]: { name: 'Step-Up Transformer (+12V)', baseMask: 0b0101 },
  [TILE_TYPES.DIODE_GATE]: { name: 'Diode One-Way Valve', baseMask: 0b0101 },
  [TILE_TYPES.LOGIC_AND]: { name: 'Logic AND Conduit', baseMask: 0b0111 },
  [TILE_TYPES.LOGIC_OR]: { name: 'Logic OR Conduit', baseMask: 0b0111 }
};

export class CircuitTile {
  constructor({
    id = '',
    type = TILE_TYPES.EMPTY,
    baseMask = 0,
    rotation = 0,
    isLocked = false,
    isUserPlaced = false,
    row = -1,
    col = -1,
    voltage = 5,
    requiredVoltage = 5,
    targetId = null
  }) {
    this.id = id || `tile_${Math.random().toString(36).substr(2, 6)}`;
    this.type = type;
    this.baseMask = baseMask;
    this.rotation = rotation % 4; // 0..3 (90 deg increments)
    this.isLocked = isLocked;
    this.isUserPlaced = isUserPlaced; // True if placed onto board from inventory tray
    this.row = row;
    this.col = col;
    this.voltage = voltage;
    this.requiredVoltage = requiredVoltage;
    this.targetId = targetId;

    // Smooth Canvas rendering properties
    this.renderRotation = this.rotation;
    this.targetRotation = this.rotation;
    this.isPowered = false;
    this.activePulseOffset = 0;
  }

  get mask() {
    return rotateMaskCW(this.baseMask, this.rotation);
  }

  rotateCW() {
    if (this.isLocked || this.type === TILE_TYPES.EMPTY) return false;
    this.rotation = (this.rotation + 1) % 4;
    this.targetRotation += 1;
    return true;
  }

  rotateCCW() {
    if (this.isLocked || this.type === TILE_TYPES.EMPTY) return false;
    this.rotation = (this.rotation + 3) % 4;
    this.targetRotation -= 1;
    return true;
  }

  updateAnimation(dt = 0.016) {
    const diff = this.targetRotation - this.renderRotation;
    if (Math.abs(diff) > 0.001) {
      this.renderRotation += diff * Math.min(1, dt * 18);
    } else {
      this.renderRotation = this.targetRotation;
    }

    if (this.isPowered) {
      this.activePulseOffset = (this.activePulseOffset + dt * 2.2) % 1;
    }
  }

  hasPort(dir) {
    return (this.mask & (1 << dir)) !== 0;
  }
}
