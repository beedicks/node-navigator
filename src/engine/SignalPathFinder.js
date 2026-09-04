import { DIR_OFFSETS, getOppositeDir, TILE_TYPES } from './CircuitTiles.js';

export class SignalPathFinder {
  /**
   * Evaluate electrical signal flow across the circuit board
   * @param {CircuitBoard} board 
   */
  static evaluateConnectivity(board) {
    if (!board || !board.grid) {
      return { isComplete: false, completionPct: 0, poweredCount: 0, poweredTargetsCount: 0, totalTargetsCount: 1 };
    }

    // Reset powered states
    for (let r = 0; r < board.rows; r++) {
      for (let c = 0; c < board.cols; c++) {
        board.grid[r][c].isPowered = false;
      }
    }

    const startTile = board.getTile(board.startPos.row, board.startPos.col);
    if (!startTile) {
      return { isComplete: false, completionPct: 0, poweredCount: 0, poweredTargetsCount: 0, totalTargetsCount: board.targetPositions ? board.targetPositions.length : 1 };
    }

    startTile.isPowered = true;
    startTile.voltage = 5;

    const queue = [startTile];
    const visited = new Set([`${startTile.row},${startTile.col}`]);

    let poweredCount = 1;
    const targetPositions = board.targetPositions || [{ row: board.targetPos.row, col: board.targetPos.col }];
    const targetSet = new Set(targetPositions.map(t => `${t.row},${t.col}`));
    const poweredTargetsSet = new Set();

    while (queue.length > 0) {
      const current = queue.shift();
      const currentPosKey = `${current.row},${current.col}`;

      if (targetSet.has(currentPosKey)) {
        poweredTargetsSet.add(currentPosKey);
      }

      // Check all 4 direction ports (0: East, 1: South, 2: West, 3: North)
      for (let d = 0; d < 4; d++) {
        if (current.hasPort(d)) {
          const offset = DIR_OFFSETS[d];
          const nr = current.row + offset.row;
          const nc = current.col + offset.col;
          const neighbor = board.getTile(nr, nc);

          if (neighbor && !visited.has(`${nr},${nc}`)) {
            const oppDir = getOppositeDir(d);
            if (neighbor.hasPort(oppDir)) {
              visited.add(`${nr},${nc}`);
              neighbor.isPowered = true;

              // Step-Up Transformer doubles voltage
              if (neighbor.type === TILE_TYPES.TRANSFORMER_STEP_UP) {
                neighbor.voltage = 12;
              } else {
                neighbor.voltage = current.voltage;
              }

              poweredCount++;
              queue.push(neighbor);
            }
          }
        }
      }
    }

    const totalTargetsCount = targetPositions.length;
    const poweredTargetsCount = poweredTargetsSet.size;
    const isComplete = (poweredTargetsCount === totalTargetsCount);

    // Calculate overall completion percentage
    let completionPct = 0;
    if (isComplete) {
      completionPct = 100;
    } else {
      const targetPct = Math.round((poweredTargetsCount / totalTargetsCount) * 80);
      const flowPct = Math.min(20, Math.round((poweredCount / (board.rows * board.cols)) * 20));
      completionPct = Math.min(98, targetPct + flowPct);
    }

    return {
      isComplete,
      completionPct,
      poweredCount,
      poweredTargetsCount,
      totalTargetsCount
    };
  }
}
