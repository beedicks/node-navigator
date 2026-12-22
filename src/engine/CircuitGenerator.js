import { CircuitBoard } from './CircuitBoard.js';
import { CircuitTile, TILE_TYPES, TILE_CONFIGS, DIR_OFFSETS, getOppositeDir } from './CircuitTiles.js';
import { SignalPathFinder } from './SignalPathFinder.js';

export function createPRNG(seed) {
  let s = seed ^ 0xDEADBEEF;
  return function () {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class CircuitGenerator {
  /**
   * Generates a guaranteed-solvable circuit puzzle with:
   * 1. On-board rotateable guiding nodes
   * 2. Inventory tray drop-in nodes
   * 3. Configurable target counts & grid dimensions
   */
  static generateBoard(stageIndex, seed, matchConfig = null) {
    const retries = 100;
    for (let attempt = 1; attempt <= retries + 1; attempt++) {
      const boardSeed = attempt > retries ? seed : seed * 10007 + stageIndex * 9973 + attempt * 101;
      const board = CircuitGenerator._attemptGenerate(stageIndex, boardSeed, matchConfig);

      if (board) {
        // VERIFY SOLVABILITY: Place all tray items in solution slots with solution rotations
        const testBoard = board.clone();
        testBoard.inventoryTray.forEach(trayTile => {
          if (trayTile && trayTile.type !== TILE_TYPES.EMPTY && trayTile.solutionRow !== undefined) {
            testBoard.grid[trayTile.solutionRow][trayTile.solutionCol] = new CircuitTile({
              row: trayTile.solutionRow,
              col: trayTile.solutionCol,
              type: trayTile.type,
              baseMask: trayTile.baseMask,
              rotation: trayTile.solutionRotation,
              voltage: trayTile.voltage,
              requiredVoltage: trayTile.requiredVoltage,
              targetId: trayTile.targetId
            });
          }
        });

        // Set all board tiles to solution rotation for verification
        for (let r = 0; r < testBoard.rows; r++) {
          for (let c = 0; c < testBoard.cols; c++) {
            const tile = testBoard.grid[r][c];
            if (tile.solutionRotation !== undefined) {
              tile.rotation = tile.solutionRotation;
            }
          }
        }

        const verifyStatus = SignalPathFinder.evaluateConnectivity(testBoard);
        if (verifyStatus.isComplete) {
          return board; // 100% Guaranteed Solvable Puzzle!
        }
      }
    }
    // The final seed must pass the same checks as every other candidate.
    return null;
  }

  static _attemptGenerate(stageIndex, boardSeed, matchConfig = null) {
    const rng = createPRNG(boardSeed);

    let rows = 5;
    let cols = 5;
    let targetCount = 1;
    let isVoltageEnabled = false;

    if (matchConfig) {
      const dims = matchConfig.getGridDimensions(stageIndex);
      rows = dims.rows;
      cols = dims.cols;
      targetCount = matchConfig.getTargetCount(stageIndex);
      isVoltageEnabled = matchConfig.modifiers && matchConfig.modifiers.enabled && matchConfig.modifiers.voltageMatching;
    } else {
      rows = stageIndex >= 4 ? 6 : 5;
      cols = stageIndex >= 4 ? 6 : 5;
    }

    const board = new CircuitBoard(rows, cols);
    board.startPos = { row: 0, col: 0 };

    // Setup Target Positions
    const potentialTargets = [
      { row: rows - 1, col: cols - 1, targetId: 'T1', requiredVoltage: isVoltageEnabled ? 12 : 5 },
      { row: 0, col: cols - 1, targetId: 'T2', requiredVoltage: 5 },
      { row: rows - 1, col: 0, targetId: 'T3', requiredVoltage: isVoltageEnabled ? 12 : 5 }
    ];

    board.targetPositions = potentialTargets.slice(0, targetCount);
    board.targetPos = board.targetPositions[0];

    // Reserve the top edge for T2 and the left branch below row 2 for T3.
    let curr = { row: 0, col: 0 };
    const path = [curr];
    const visited = new Set([`0,0`]);

    let steps = 0;
    const primaryTarget = board.targetPos;

    if (targetCount > 1) {
      for (const cell of [{row:1,col:0}, {row:2,col:0}, {row:2,col:1}]) {
        curr = cell;
        path.push(cell);
        visited.add(cell.row + ',' + cell.col);
      }
    }

    while ((curr.row !== primaryTarget.row || curr.col !== primaryTarget.col) && steps < 40) {
      steps++;
      const candidates = [];
      for (let d = 0; d < 4; d++) {
        const off = DIR_OFFSETS[d];
        const nr = curr.row + off.row;
        const nc = curr.col + off.col;
        const nid = `${nr},${nc}`;

        if (targetCount > 1 && (nr < curr.row || nc < curr.col)) continue;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited.has(nid)) {
          const dist = Math.abs(nr - primaryTarget.row) + Math.abs(nc - primaryTarget.col);
          candidates.push({ d, nr, nc, nid, dist });
        }
      }

      if (candidates.length === 0) break;

      candidates.sort((a, b) => a.dist - b.dist + (rng() - 0.5) * 1.8);
      const chosen = candidates[0];

      curr = { row: chosen.nr, col: chosen.nc };
      path.push(curr);
      visited.add(chosen.nid);
    }

    if (curr.row !== primaryTarget.row || curr.col !== primaryTarget.col) {
      return null; // Failed primary path generation
    }

    // Power Source (Top Left 0,0)
    const startNextDir = getDirBetween(path[0], path[1]);
    const startTile = new CircuitTile({
      row: 0,
      col: 0,
      type: TILE_TYPES.POWER_SOURCE,
      baseMask: (1 << startNextDir) | (targetCount > 1 ? 1 : 0),
      rotation: 0,
      isLocked: true,
      voltage: 5
    });
    startTile.solutionRotation = 0;
    board.setTile(0, 0, startTile);

    // Primary Target Tile
    const targetPrevDir = getOppositeDir(getDirBetween(path[path.length - 2], path[path.length - 1]));
    const targetTile = new CircuitTile({
      row: primaryTarget.row,
      col: primaryTarget.col,
      type: TILE_TYPES.TARGET_OUTPUT,
      baseMask: 1 << targetPrevDir,
      rotation: 0,
      isLocked: true,
      requiredVoltage: primaryTarget.requiredVoltage,
      targetId: primaryTarget.targetId
    });
    targetTile.solutionRotation = 0;
    board.setTile(primaryTarget.row, primaryTarget.col, targetTile);

    // Process solution path tiles
    const pathSolutionNodes = [];

    for (let i = 1; i < path.length - 1; i++) {
      const prev = path[i - 1];
      const me = path[i];
      const next = path[i + 1];

      const inDir = getDirBetween(prev, me);
      const outDir = getDirBetween(me, next);
      let neededMask = (1 << getOppositeDir(inDir)) | (1 << outDir);

      let type = TILE_TYPES.STRAIGHT;
      let baseMask = TILE_CONFIGS[TILE_TYPES.STRAIGHT].baseMask;

      if (Math.abs(inDir - outDir) % 2 === 1) {
        type = TILE_TYPES.CORNER_90;
        baseMask = TILE_CONFIGS[TILE_TYPES.CORNER_90].baseMask;
      }

      if (targetCount === 3 && i === 2) {
        neededMask |= 1 << 1; // south to T3
        type = TILE_TYPES.T_JUNCTION;
        baseMask = TILE_CONFIGS[type].baseMask;
      }
      // Step up before the split so T1 and T3 share the transformer.
      if (isVoltageEnabled && i === (targetCount > 1 ? 1 : Math.floor(path.length / 2))) {
        type = TILE_TYPES.TRANSFORMER_STEP_UP;
        baseMask = TILE_CONFIGS[TILE_TYPES.TRANSFORMER_STEP_UP].baseMask;
      }

      let solutionRot = 0;
      for (let r = 0; r < 4; r++) {
        let mask = baseMask;
        for (let s = 0; s < r; s++) mask = ((mask << 1) | (mask >> 3)) & 0b1111;
        if ((mask & neededMask) === neededMask) {
          solutionRot = r;
          break;
        }
      }

      pathSolutionNodes.push({
        row: me.row,
        col: me.col,
        type,
        baseMask,
        solutionRotation: solutionRot
      });
    }

    for (const target of board.targetPositions.slice(1)) {
      const horizontal = target.row === 0;
      const length = horizontal ? target.col : target.row;
      for (let step = horizontal ? 1 : 3; step < length; step++) {
        const row = horizontal ? 0 : step;
        const col = horizontal ? step : 0;
        visited.add(row + ',' + col);
        pathSolutionNodes.push({
          row, col, type: TILE_TYPES.STRAIGHT,
          baseMask: TILE_CONFIGS[TILE_TYPES.STRAIGHT].baseMask,
          solutionRotation: horizontal ? 0 : 1
        });
      }
      board.setTile(target.row, target.col, new CircuitTile({
        ...target, type: TILE_TYPES.TARGET_OUTPUT, isLocked: true,
        baseMask: horizontal ? 1 << 2 : 1 << 3
      }));
    }

    const inventoryTray = [];

    pathSolutionNodes.forEach((node, idx) => {
      const isBoardGuidingNode = (idx % 2 === 0);

      if (isBoardGuidingNode) {
        const scrambledRot = (node.solutionRotation + 1 + Math.floor(rng() * 3)) % 4;
        const boardTile = new CircuitTile({
          row: node.row,
          col: node.col,
          type: node.type,
          baseMask: node.baseMask,
          rotation: scrambledRot,
          isLocked: false
        });
        boardTile.solutionRotation = node.solutionRotation;
        board.setTile(node.row, node.col, boardTile);
      } else {
        board.setTile(node.row, node.col, new CircuitTile({ row: node.row, col: node.col, type: TILE_TYPES.EMPTY }));

        const scrambledRot = (node.solutionRotation + Math.floor(rng() * 4)) % 4;
        const trayTile = new CircuitTile({
          type: node.type,
          baseMask: node.baseMask,
          rotation: scrambledRot
        });
        trayTile.solutionRow = node.row;
        trayTile.solutionCol = node.col;
        trayTile.solutionRotation = node.solutionRotation;
        inventoryTray.push(trayTile);
      }
    });

    // Fill remaining non-path grid slots
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!visited.has(`${r},${c}`) && !board.hasTargetAt(r, c)) {
          if (rng() < 0.35) {
            const decoyType = rng() < 0.5 ? TILE_TYPES.STRAIGHT : TILE_TYPES.CORNER_90;
            const decoyTile = new CircuitTile({
              row: r,
              col: c,
              type: decoyType,
              baseMask: TILE_CONFIGS[decoyType].baseMask,
              rotation: Math.floor(rng() * 4),
              isLocked: false
            });
            decoyTile.solutionRotation = decoyTile.rotation;
            board.setTile(r, c, decoyTile);
          } else if (rng() < 0.12) {
            board.setTile(r, c, new CircuitTile({ row: r, col: c, type: TILE_TYPES.OBSTACLE, isLocked: true }));
          }
        }
      }
    }

    // Add 1 decoy item to inventory tray
    const decoyTile = new CircuitTile({
      type: TILE_TYPES.CORNER_90,
      baseMask: TILE_CONFIGS[TILE_TYPES.CORNER_90].baseMask,
      rotation: Math.floor(rng() * 4)
    });
    inventoryTray.push(decoyTile);

    board.inventoryTray = shuffleArray(inventoryTray, rng);
    board.stageIndex = stageIndex;
    board.seed = boardSeed;

    return board;
  }
}

function getDirBetween(a, b) {
  if (b.col > a.col) return 0; // East
  if (b.row > a.row) return 1; // South
  if (b.col < a.col) return 2; // West
  return 3; // North
}

function shuffleArray(arr, rng) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
