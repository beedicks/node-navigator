import { CircuitTile, TILE_TYPES } from './CircuitTiles.js';

export class CircuitBoard {
  constructor(rows = 5, cols = 5) {
    this.rows = rows;
    this.cols = cols;
    
    this.grid = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) =>
        new CircuitTile({ row: r, col: c, type: TILE_TYPES.EMPTY })
      )
    );

    this.inventoryTray = []; // Limited tray bank (4-6 tiles)
    this.selectedTrayIndex = -1;
    this.startPos = { row: 0, col: 0 };
    this.targetPos = { row: rows - 1, col: cols - 1 };
    this.targetPositions = [{ row: rows - 1, col: cols - 1, targetId: 'T1', requiredVoltage: 5 }];
  }

  getTile(row, col) {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return null;
    return this.grid[row][col];
  }

  setTile(row, col, tile) {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return;
    tile.row = row;
    tile.col = col;
    this.grid[row][col] = tile;
  }

  hasTargetAt(row, col) {
    return this.targetPositions.some(p => p.row === row && p.col === col);
  }

  getTargetAt(row, col) {
    return this.targetPositions.find(p => p.row === row && p.col === col);
  }

  /**
   * Place or Swap a tile from the Inventory Tray onto board at (row, col)
   */
  placeFromTray(trayIndex, row, col) {
    if (trayIndex < 0 || trayIndex >= this.inventoryTray.length) return false;
    const trayTile = this.inventoryTray[trayIndex];
    if (!trayTile || trayTile.type === TILE_TYPES.EMPTY) return false;

    const boardTile = this.getTile(row, col);
    if (!boardTile || boardTile.isLocked) return false;

    trayTile.isUserPlaced = true; // Mark as placed from inventory tray!

    if (boardTile.type === TILE_TYPES.EMPTY) {
      // Move tile from tray to board
      this.grid[row][col] = trayTile;
      trayTile.row = row;
      trayTile.col = col;
      this.inventoryTray[trayIndex] = new CircuitTile({ type: TILE_TYPES.EMPTY });
    } else {
      // SWAP: Move board tile back to tray, move tray tile to board
      const oldBoardTile = boardTile;
      this.grid[row][col] = trayTile;
      trayTile.row = row;
      trayTile.col = col;

      oldBoardTile.row = -1;
      oldBoardTile.col = -1;
      this.inventoryTray[trayIndex] = oldBoardTile;
    }

    this.selectedTrayIndex = -1;
    return true;
  }

  /**
   * Remove a user-placed tile from board at (row, col) back into Inventory Tray
   */
  removeFromBoardToTray(row, col) {
    const tile = this.getTile(row, col);
    if (!tile || tile.isLocked || tile.type === TILE_TYPES.EMPTY || !tile.isUserPlaced) return false;

    // Find first empty slot in inventory tray
    let emptyIdx = this.inventoryTray.findIndex(t => !t || t.type === TILE_TYPES.EMPTY);

    if (emptyIdx === -1) {
      // Append to tray if space allows
      emptyIdx = this.inventoryTray.length;
    }

    tile.row = -1;
    tile.col = -1;
    this.inventoryTray[emptyIdx] = tile;

    // Replace board slot with empty pad
    this.grid[row][col] = new CircuitTile({ row, col, type: TILE_TYPES.EMPTY });
    return true;
  }

  /**
   * Rotate a tile placed on the board
   */
  rotateBoardTile(row, col, isCW = true) {
    const tile = this.getTile(row, col);
    if (!tile || tile.isLocked || tile.type === TILE_TYPES.EMPTY) return false;
    return isCW ? tile.rotateCW() : tile.rotateCCW();
  }

  /**
   * Create an exact deep clone of this board (used for sync between P1 and P2)
   */
  clone() {
    const copy = new CircuitBoard(this.rows, this.cols);
    copy.startPos = { ...this.startPos };
    copy.targetPos = { ...this.targetPos };
    copy.targetPositions = this.targetPositions.map(tp => ({ ...tp }));

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const orig = this.grid[r][c];
        const tileCopy = new CircuitTile({
          id: orig.id,
          type: orig.type,
          baseMask: orig.baseMask,
          rotation: orig.rotation,
          isLocked: orig.isLocked,
          isUserPlaced: orig.isUserPlaced,
          row: r,
          col: c,
          voltage: orig.voltage,
          requiredVoltage: orig.requiredVoltage,
          targetId: orig.targetId
        });
        tileCopy.solutionRow = orig.solutionRow;
        tileCopy.solutionCol = orig.solutionCol;
        tileCopy.solutionRotation = orig.solutionRotation;
        copy.grid[r][c] = tileCopy;
      }
    }

    copy.inventoryTray = this.inventoryTray.map(orig => {
      const tileCopy = new CircuitTile({
        id: orig.id,
        type: orig.type,
        baseMask: orig.baseMask,
        rotation: orig.rotation,
        isLocked: orig.isLocked,
        isUserPlaced: orig.isUserPlaced,
        row: orig.row,
        col: orig.col,
        voltage: orig.voltage,
        requiredVoltage: orig.requiredVoltage,
        targetId: orig.targetId
      });
      tileCopy.solutionRow = orig.solutionRow;
      tileCopy.solutionCol = orig.solutionCol;
      tileCopy.solutionRotation = orig.solutionRotation;
      return tileCopy;
    });

    return copy;
  }
}
