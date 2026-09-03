import { HEX_DIRECTIONS, getOppositeDir } from './HexMath.js';
import { TILE_TYPES } from './Conduits.js';

export class GraphSolver {
  /**
   * Evaluates top-to-bottom signal connectivity.
   * Traverses signal paths starting from TOP Entry Nodes down to BOTTOM Exit Consoles.
   * @param {Map<string, Tile>} tileMap
   * @param {Array<string>} entryIds
   * @param {Array<string>} exitIds
   */
  static evaluateConnectivity(tileMap, entryIds = [], exitIds = []) {
    // Handle backward compatibility parameters
    if (arguments.length === 3 && typeof arguments[2] === 'string') {
      const legacyConsole = arguments[2];
      const legacyEndpoints = arguments[1] || [];
      entryIds = [legacyConsole];
      exitIds = legacyEndpoints;
    }

    // Reset tile connection states
    tileMap.forEach(tile => {
      tile.isConnectedToConsole = false;
      tile.isConnectedToEndpoint = false;
    });

    const exitSet = new Set(exitIds);
    const queue = [];
    const visited = new Set();

    // Initialize BFS with all TOP Entry Nodes
    entryIds.forEach(id => {
      const tile = tileMap.get(id);
      if (tile) {
        tile.isConnectedToConsole = true;
        visited.add(id);
        queue.push(tile);
      }
    });

    let connectedExitsCount = 0;

    while (queue.length > 0) {
      const current = queue.shift();

      if (current.type === TILE_TYPES.EXIT_NODE || exitSet.has(current.id)) {
        current.isConnectedToEndpoint = true;
        connectedExitsCount++;
      }

      // Check all 6 direction ports
      for (let d = 0; d < 6; d++) {
        if (current.hasPort(d)) {
          const dirOffset = HEX_DIRECTIONS[d];
          const neighborQ = current.q + dirOffset.q;
          const neighborR = current.r + dirOffset.r;
          const neighborId = `${neighborQ},${neighborR}`;

          const neighborTile = tileMap.get(neighborId);
          if (neighborTile && !visited.has(neighborId)) {
            const oppDir = getOppositeDir(d);
            if (neighborTile.hasPort(oppDir)) {
              visited.add(neighborId);
              neighborTile.isConnectedToConsole = true;
              queue.push(neighborTile);
            }
          }
        }
      }
    }

    const totalExits = Math.max(1, exitIds.length);
    const completionPct = Math.min(100, Math.round((connectedExitsCount / totalExits) * 100));
    const isComplete = connectedExitsCount >= totalExits;

    return {
      connectedEndpointsCount: connectedExitsCount,
      totalEndpoints: totalExits,
      completionPct,
      isComplete,
      visitedCount: visited.size
    };
  }

  /**
   * Finds target moves for AI solver
   */
  static solvePuzzleState(tileMap, entryIds, exitIds) {
    const solutionMoves = [];

    tileMap.forEach(tile => {
      if (!tile.isLocked && tile.type === TILE_TYPES.CONDUIT) {
        if (tile.solutionRotation !== undefined && tile.rotation !== tile.solutionRotation) {
          solutionMoves.push({
            tileId: tile.id,
            q: tile.q,
            r: tile.r,
            currentRotation: tile.rotation,
            targetRotation: tile.solutionRotation,
            rotationsNeeded: ((tile.solutionRotation - tile.rotation) % 6 + 6) % 6
          });
        }
      }
    });

    return solutionMoves;
  }
}
