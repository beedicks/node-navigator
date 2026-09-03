import { SignalPathFinder } from './SignalPathFinder.js';
import { TILE_TYPES } from './CircuitTiles.js';

export const AI_PROFILES = {
  'script-kiddie': {
    name: 'Script Kiddie',
    sub: 'Heuristic Amateur',
    moveIntervalMs: 1400,
    accuracyPct: 0.75,
    description: 'Slow reaction time with occasional trial-and-error mistakes.'
  },
  'sysadmin': {
    name: 'SysAdmin Bot',
    sub: 'Standard Automated Daemon',
    moveIntervalMs: 500,
    accuracyPct: 0.95,
    description: 'Methodical, steady solving pace.'
  },
  'quantum': {
    name: 'Quantum Core AGI',
    sub: 'Constraint-Satisfaction Solver',
    moveIntervalMs: 120,
    accuracyPct: 1.0,
    description: 'High-speed optimal circuit solver.'
  },
  'overclocked': {
    name: 'Overclocked AGI',
    sub: 'Sub-Millisecond Neural Network',
    moveIntervalMs: 35,
    accuracyPct: 1.0,
    description: 'Maximum performance hyper-solver.'
  },
  'human2': {
    name: 'Player 2 (Human)',
    sub: 'Manual Operator 2',
    moveIntervalMs: 0,
    accuracyPct: 1.0,
    description: 'Controlled manually by Player 2.'
  }
};

export class AIPathTraceSolver {
  constructor(profileKey = 'quantum', onLogCallback = null, onMoveCallback = null) {
    this.onLogCallback = onLogCallback;
    this.onMoveCallback = onMoveCallback;
    this.lastMoveTime = 0;
    this.currentBoard = null;
    this.isRunning = false;
    this.setProfile(profileKey);
  }

  setProfile(profileKey) {
    this.profileKey = profileKey;
    this.profile = AI_PROFILES[profileKey] || AI_PROFILES['quantum'];
    this.log(`AI Solver profile set: ${this.profile.name} (${this.profile.moveIntervalMs}ms)`);
  }

  log(msg, type = 'info') {
    if (this.onLogCallback) {
      this.onLogCallback(`[${new Date().toLocaleTimeString().slice(3, 8)}] ${msg}`, type);
    }
  }

  loadBoard(boardData) {
    this.currentBoard = boardData;
    this.log(`PCB Stage ${boardData ? boardData.stageIndex : 1} loaded. Autonomous solver ready.`, 'info');
  }

  update(nowTime) {
    if (!this.isRunning || !this.currentBoard || this.profileKey === 'human2') return;

    if (nowTime - this.lastMoveTime >= this.profile.moveIntervalMs) {
      this.lastMoveTime = nowTime;
      this.executeNextMove();
    }
  }

  executeNextMove() {
    if (!this.currentBoard) return;
    const board = this.currentBoard;

    // 1. Check if board is already complete
    const currentStatus = SignalPathFinder.evaluateConnectivity(board);
    if (currentStatus.isComplete) {
      if (this.onMoveCallback) this.onMoveCallback(currentStatus);
      return;
    }

    // 2. Priority 1: Place missing tiles from Inventory Tray onto board
    if (board.inventoryTray) {
      for (let i = 0; i < board.inventoryTray.length; i++) {
        const item = board.inventoryTray[i];
        if (item && item.type !== TILE_TYPES.EMPTY && item.solutionRow !== undefined && item.solutionRow >= 0) {
          const targetRow = item.solutionRow;
          const targetCol = item.solutionCol;

          const currentTileOnBoard = board.getTile(targetRow, targetCol);
          if (!currentTileOnBoard || currentTileOnBoard.type === TILE_TYPES.EMPTY) {
            const placed = board.placeFromTray(i, targetRow, targetCol);
            if (placed) {
              const status = SignalPathFinder.evaluateConnectivity(board);
              this.log(`Placed Tray Slot #${i + 1} (${item.type}) onto Grid(${targetRow},${targetCol})`, status.isComplete ? 'solve' : 'active');
              if (this.onMoveCallback) this.onMoveCallback(status);
              return;
            }
          }
        }
      }
    }

    // 3. Priority 2: Rotate non-locked board tiles ONLY if rotation !== solutionRotation
    for (let r = 0; r < board.rows; r++) {
      for (let c = 0; c < board.cols; c++) {
        const tile = board.getTile(r, c);
        if (tile && !tile.isLocked && tile.type !== TILE_TYPES.EMPTY && tile.solutionRotation !== undefined) {
          // STRICT CONDITION: Only rotate if rotation is NOT equal to solutionRotation!
          if (tile.rotation !== tile.solutionRotation) {
            tile.rotateCW();
            const status = SignalPathFinder.evaluateConnectivity(board);
            this.log(`Pivoted Grid(${r},${c}) CW -> Flow: ${status.completionPct}%`, status.isComplete ? 'solve' : 'active');
            if (this.onMoveCallback) this.onMoveCallback(status);
            return;
          }
        }
      }
    }
  }

  start() {
    this.isRunning = true;
    this.lastMoveTime = 0; // Immediate move execution on frame 1
    this.log(`AI Solver STARTED running.`);
  }

  stop() {
    this.isRunning = false;
    this.log(`AI Solver STOPPED.`);
  }
}
