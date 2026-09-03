import { getHexGridCoords, HEX_DIRECTIONS, getOppositeDir } from './HexMath.js';
import { Tile, TILE_TYPES, CONDUIT_SHAPES } from './Conduits.js';
import { GraphSolver } from './GraphSolver.js';

/**
 * Seeded PRNG generator (Mulberry32)
 */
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

export class PuzzleGenerator {
  /**
   * Generates a procedural, top-to-bottom verified network routing puzzle.
   */
  static generateBoard(stageIndex, seed) {
    let attempt = 0;
    while (attempt < 50) {
      attempt++;
      const boardSeed = seed * 10007 + stageIndex * 9973 + attempt * 101;
      const board = PuzzleGenerator._attemptGenerateBoard(stageIndex, boardSeed);
      
      // VERIFY TOP-TO-BOTTOM CONNECTIVITY IN SOLVED STATE BEFORE SCRAMBLE
      board.tileMap.forEach(t => {
        t.rotation = t.solutionRotation;
      });

      const verifyStatus = GraphSolver.evaluateConnectivity(
        board.tileMap,
        board.entryIds,
        board.exitIds
      );

      if (verifyStatus.isComplete) {
        // Scramble non-locked tiles away from solution
        const rng = createPRNG(boardSeed + 7);
        board.tileMap.forEach(tile => {
          if (!tile.isLocked && tile.type === TILE_TYPES.CONDUIT) {
            const scrambleSteps = 1 + Math.floor(rng() * 5);
            tile.rotation = (tile.solutionRotation + scrambleSteps) % 6;
            tile.targetRotation = tile.rotation;
            tile.renderRotation = tile.rotation;
          }
        });

        // Double check it's not accidentally solved right after scramble
        const scrambledStatus = GraphSolver.evaluateConnectivity(
          board.tileMap,
          board.entryIds,
          board.exitIds
        );

        if (scrambledStatus.isComplete) {
          // Force rotate first non-locked tile
          for (const tile of board.tileMap.values()) {
            if (!tile.isLocked) {
              tile.rotation = (tile.rotation + 2) % 6;
              tile.targetRotation = tile.rotation;
              tile.renderRotation = tile.rotation;
              break;
            }
          }
        }

        return board;
      }
    }

    throw new Error('Failed to generate a valid top-to-bottom solvable board after 50 attempts.');
  }

  static _attemptGenerateBoard(stageIndex, boardSeed) {
    const rng = createPRNG(boardSeed);
    const radius = stageIndex >= 4 ? 3 : 2;
    const numPaths = Math.min(3, 1 + Math.floor(stageIndex / 2));

    const coords = getHexGridCoords(radius);
    const tileMap = new Map();

    coords.forEach(({ q, r }) => {
      const id = `${q},${r}`;
      tileMap.set(id, new Tile({ q, r, type: TILE_TYPES.CONDUIT, isLocked: false, id }));
    });

    // 1. Identify TOP row hexes (Entry Nodes) and BOTTOM row hexes (Exit Consoles)
    // In axial flat-topped coords, y_pixel is proportional to (r + q/2)
    const sortedByY = [...coords].sort((a, b) => (a.r + a.q / 2) - (b.r + b.q / 2));
    
    // Top candidates: lowest y values
    const minY = sortedByY[0].r + sortedByY[0].q / 2;
    const topCandidates = sortedByY.filter(c => Math.abs((c.r + c.q / 2) - minY) < 0.1);

    // Bottom candidates: highest y values
    const maxY = sortedByY[sortedByY.length - 1].r + sortedByY[sortedByY.length - 1].q / 2;
    const bottomCandidates = sortedByY.filter(c => Math.abs((c.r + c.q / 2) - maxY) < 0.1);

    // Pick Entry Nodes (Top)
    const entryCoords = shuffleArray(topCandidates, rng).slice(0, numPaths);
    const entryIds = [];
    entryCoords.forEach(({ q, r }) => {
      const id = `${q},${r}`;
      const tile = tileMap.get(id);
      tile.type = TILE_TYPES.ENTRY_NODE;
      tile.isLocked = true;
      entryIds.push(id);
    });

    // Pick Exit Consoles (Bottom)
    const exitCoords = shuffleArray(bottomCandidates, rng).slice(0, numPaths);
    const exitIds = [];
    exitCoords.forEach(({ q, r }) => {
      const id = `${q},${r}`;
      const tile = tileMap.get(id);
      tile.type = TILE_TYPES.EXIT_NODE;
      tile.isLocked = true;
      exitIds.push(id);
    });

    // 2. Generate downward solution paths from each Entry to an Exit
    const solutionPorts = new Map();
    coords.forEach(({ q, r }) => solutionPorts.set(`${q},${r}`, 0));

    // For Top Entry Nodes, emit signal downwards (directions 0: Down-Right, 1: Straight Down, 2: Down-Left)
    entryCoords.forEach((entry, idx) => {
      const targetExit = exitCoords[idx % exitCoords.length];
      let curr = { q: entry.q, r: entry.r };
      const targetId = `${targetExit.q},${targetExit.r}`;

      let steps = 0;
      while (`${curr.q},${curr.r}` !== targetId && steps < 30) {
        steps++;
        const currId = `${curr.q},${curr.r}`;
        const currY = curr.r + curr.q / 2;
        const targetY = targetExit.r + targetExit.q / 2;

        // Evaluate candidate neighbor moves
        const candidates = [];
        for (let d = 0; d < 6; d++) {
          const dir = HEX_DIRECTIONS[d];
          const nq = curr.q + dir.q;
          const nr = curr.r + dir.r;
          const nid = `${nq},${nr}`;

          if (tileMap.has(nid)) {
            const nY = nr + nq / 2;
            const distToExit = (Math.abs(nq - targetExit.q) + Math.abs(nq + nr - targetExit.q - targetExit.r) + Math.abs(nr - targetExit.r)) / 2;
            
            // Prefer moves that increase Y (go downwards towards bottom exit)
            const movesDown = nY > currY;
            candidates.push({ d, nq, nr, nid, nY, distToExit, movesDown });
          }
        }

        candidates.sort((a, b) => {
          if (a.movesDown && !b.movesDown) return -1;
          if (!a.movesDown && b.movesDown) return 1;
          return (a.distToExit - b.distToExit) + (rng() - 0.5) * 0.5;
        });

        const chosen = candidates[0];
        const outDir = chosen.d;
        const inDir = getOppositeDir(outDir);

        solutionPorts.set(currId, solutionPorts.get(currId) | (1 << outDir));
        solutionPorts.set(chosen.nid, solutionPorts.get(chosen.nid) | (1 << inDir));

        curr = { q: chosen.nq, r: chosen.nr };
      }
    });

    // 3. Assign conduit shapes and baseline rotations
    const shapes = [
      CONDUIT_SHAPES.STRAIGHT,
      CONDUIT_SHAPES.CURVE_60,
      CONDUIT_SHAPES.CURVE_120,
      CONDUIT_SHAPES.T_JUNCTION,
      CONDUIT_SHAPES.CROSS_4
    ];

    tileMap.forEach((tile, id) => {
      const neededMask = solutionPorts.get(id);

      if (neededMask > 0) {
        const solution = findShapeAndRotationForMask(neededMask, shapes);
        tile.baseMask = solution.baseMask;
        tile.solutionRotation = solution.rotation;
        tile.rotation = solution.rotation;
        tile.targetRotation = solution.rotation;
        tile.renderRotation = solution.rotation;
      } else {
        const randomShape = shapes[Math.floor(rng() * shapes.length)];
        tile.baseMask = randomShape.mask;
        const initialRot = Math.floor(rng() * 6);
        tile.solutionRotation = initialRot;
        tile.rotation = initialRot;
        tile.targetRotation = initialRot;
        tile.renderRotation = initialRot;
      }
    });

    return {
      stageIndex,
      seed: boardSeed,
      radius,
      tileMap,
      entryIds,
      exitIds,
      // Backward compatibility aliases
      endpointIds: exitIds,
      consoleId: entryIds[0]
    };
  }
}

function findShapeAndRotationForMask(neededMask, shapes) {
  const matches = [];

  for (const shape of shapes) {
    for (let rot = 0; rot < 6; rot++) {
      let rotatedMask = 0;
      for (let d = 0; d < 6; d++) {
        if (shape.mask & (1 << d)) {
          rotatedMask |= (1 << ((d + rot) % 6));
        }
      }

      if ((rotatedMask & neededMask) === neededMask) {
        matches.push({ baseMask: shape.mask, rotation: rot, totalPorts: countBits(rotatedMask) });
      }
    }
  }

  matches.sort((a, b) => a.totalPorts - b.totalPorts);
  if (matches.length > 0) return matches[0];

  return { baseMask: CONDUIT_SHAPES.CROSS_4.mask, rotation: 0 };
}

function countBits(n) {
  let count = 0;
  while (n > 0) {
    count += n & 1;
    n >>= 1;
  }
  return count;
}

function shuffleArray(arr, rng) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
