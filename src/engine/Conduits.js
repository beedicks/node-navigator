import { rotateMaskCW, rotateMaskCCW } from './HexMath.js';

export const TILE_TYPES = {
  ENTRY_NODE: 'ENTRY_NODE', // Top signal source
  EXIT_NODE: 'EXIT_NODE',   // Bottom signal console/exit
  CONDUIT: 'CONDUIT',       // Rotateable middle pipe
  OBSTACLE: 'OBSTACLE',     // Locked obstacle
  
  // Aliases
  ADMIN_CONSOLE: 'EXIT_NODE',
  ENDPOINT: 'ENTRY_NODE'
};

export const CONDUIT_SHAPES = {
  CAP: { name: 'Cap', mask: 0b000001 },           // 1 direction (0)
  STRAIGHT: { name: 'Straight', mask: 0b001001 },  // Directions 0 and 3 (opposite)
  CURVE_60: { name: 'Curve 60°', mask: 0b000011 },  // Directions 0 and 1 (60 deg)
  CURVE_120: { name: 'Curve 120°', mask: 0b000101 },// Directions 0 and 2 (120 deg)
  T_JUNCTION: { name: 'T-Junction', mask: 0b010101 },// Directions 0, 2, 4
  CROSS_4: { name: '4-Way Cross', mask: 0b011011 },  // Directions 0, 1, 3, 4
  HUB_5: { name: '5-Way Hub', mask: 0b011111 },     // Directions 0, 1, 2, 3, 4
};

export class Tile {
  constructor({ q, r, type = TILE_TYPES.CONDUIT, baseMask = CONDUIT_SHAPES.STRAIGHT.mask, rotation = 0, isLocked = false, id = '' }) {
    this.q = q;
    this.r = r;
    this.id = id || `${q},${r}`;
    this.type = type;
    this.baseMask = baseMask; // Original unrotated mask
    this.rotation = rotation % 6; // Current rotation in 60 deg increments (0..5)
    this.isLocked = isLocked;
    
    // Animated rotation properties for smooth Canvas rendering
    this.renderRotation = this.rotation;
    this.targetRotation = this.rotation;

    // Power / Connection telemetry
    this.isConnectedToConsole = false; // Is this tile connected back to Top Entry Node?
    this.isConnectedToEndpoint = false; // Is connected to a valid Bottom Exit Console?
    this.activePulseOffset = 0; // Animated particle pulse along conduit
  }

  /**
   * Get the current 6-bit direction mask based on rotation
   */
  get mask() {
    return rotateMaskCW(this.baseMask, this.rotation);
  }

  /**
   * Rotate tile Clockwise (+60 deg)
   */
  rotateCW() {
    if (this.isLocked) return false;
    this.rotation = (this.rotation + 1) % 6;
    this.targetRotation += 1;
    return true;
  }

  /**
   * Rotate tile Counter-Clockwise (-60 deg)
   */
  rotateCCW() {
    if (this.isLocked) return false;
    this.rotation = (this.rotation + 5) % 6;
    this.targetRotation -= 1;
    return true;
  }

  /**
   * Smoothly interpolate render rotation towards target rotation
   */
  updateAnimation(dt = 0.016) {
    const diff = this.targetRotation - this.renderRotation;
    if (Math.abs(diff) > 0.001) {
      this.renderRotation += diff * Math.min(1, dt * 18);
    } else {
      this.renderRotation = this.targetRotation;
    }

    if (this.isConnectedToConsole) {
      this.activePulseOffset = (this.activePulseOffset + dt * 2.5) % 1;
    }
  }

  /**
   * Checks if this tile has an open conduit port in direction `dir` (0..5)
   */
  hasPort(dir) {
    return (this.mask & (1 << dir)) !== 0;
  }
}
