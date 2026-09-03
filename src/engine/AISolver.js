import { GraphSolver } from './GraphSolver.js';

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
    sub: 'Graph Neural Solver',
    moveIntervalMs: 120,
    accuracyPct: 1.0,
    description: 'High-speed optimal pathfinding agent.'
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

export class AISolver {
  constructor(profileKey = 'quantum', onLogCallback = null, onMoveCallback = null) {
    this.setProfile(profileKey);
    this.onLogCallback = onLogCallback;
    this.onMoveCallback = onMoveCallback;
    this.lastMoveTime = 0;
    this.currentBoard = null;
    this.plannedMoves = [];
    this.isRunning = false;
    this.totalMovesExecuted = 0;
  }

  setProfile(profileKey) {
    this.profileKey = profileKey;
    this.profile = AI_PROFILES[profileKey] || AI_PROFILES['quantum'];
    this.log(`AI Solver profile updated: ${this.profile.name}`);
  }

  log(msg, type = 'info') {
    if (this.onLogCallback) {
      this.onLogCallback(`[${new Date().toLocaleTimeString().slice(3, 8)}] ${msg}`, type);
    }
  }

  /**
   * Initialize board state for AI and plan pathfinding solution steps
   */
  loadBoard(boardData) {
    this.currentBoard = boardData;
    this.totalMovesExecuted = 0;
    this.log(`New circuit matrix loaded (Stage ${boardData.stageIndex}). Analyzing top-to-bottom topology...`, 'info');

    // Calculate full list of solution moves needed
    const rawMoves = GraphSolver.solvePuzzleState(
      boardData.tileMap,
      boardData.entryIds || [boardData.consoleId],
      boardData.exitIds || boardData.endpointIds
    );

    // Build queued steps list
    this.plannedMoves = [];
    rawMoves.forEach(m => {
      for (let i = 0; i < m.rotationsNeeded; i++) {
        this.plannedMoves.push(m.tileId);
      }
    });

    // If Script Kiddie profile, insert random distraction rotates
    if (this.profile.accuracyPct < 1.0) {
      const distractors = [];
      const tileArray = Array.from(boardData.tileMap.values()).filter(t => !t.isLocked);
      if (tileArray.length > 0) {
        for (let i = 0; i < Math.floor(this.plannedMoves.length * 0.25); i++) {
          const randTile = tileArray[Math.floor(Math.random() * tileArray.length)];
          distractors.push(randTile.id);
        }
      }
      // Interleave distractors
      distractors.forEach(d => {
        const idx = Math.floor(Math.random() * this.plannedMoves.length);
        this.plannedMoves.splice(idx, 0, d);
      });
    }

    this.log(`Top-down topology analyzed. Strategy queued (${this.plannedMoves.length} pivots required).`, 'info');
  }

  /**
   * Update tick called in main game loop
   */
  update(nowTime) {
    if (!this.isRunning || !this.currentBoard || this.profileKey === 'human2') return;

    if (nowTime - this.lastMoveTime >= this.profile.moveIntervalMs) {
      this.lastMoveTime = nowTime;
      this.executeNextMove();
    }
  }

  executeNextMove() {
    if (this.plannedMoves.length === 0) {
      // Re-evaluate connectivity
      const status = GraphSolver.evaluateConnectivity(
        this.currentBoard.tileMap,
        this.currentBoard.entryIds || [this.currentBoard.consoleId],
        this.currentBoard.exitIds || this.currentBoard.endpointIds
      );

      if (!status.isComplete) {
        // Re-calculate remaining needed moves
        const rawMoves = GraphSolver.solvePuzzleState(
          this.currentBoard.tileMap,
          this.currentBoard.entryIds || [this.currentBoard.consoleId],
          this.currentBoard.exitIds || this.currentBoard.endpointIds
        );
        rawMoves.forEach(m => {
          for (let i = 0; i < m.rotationsNeeded; i++) {
            this.plannedMoves.push(m.tileId);
          }
        });
      }
      return;
    }

    const tileId = this.plannedMoves.shift();
    const tile = this.currentBoard.tileMap.get(tileId);

    if (tile && !tile.isLocked) {
      tile.rotateCW();
      this.totalMovesExecuted++;

      const status = GraphSolver.evaluateConnectivity(
        this.currentBoard.tileMap,
        this.currentBoard.entryIds || [this.currentBoard.consoleId],
        this.currentBoard.exitIds || this.currentBoard.endpointIds
      );

      this.log(`Pivoted Tile(${tile.q},${tile.r}) CW -> Downward Flow: ${status.completionPct}%`, status.isComplete ? 'solve' : 'active');

      if (this.onMoveCallback) {
        this.onMoveCallback(tile, status);
      }
    }
  }

  start() {
    this.isRunning = true;
    this.lastMoveTime = performance.now();
  }

  stop() {
    this.isRunning = false;
  }
}
