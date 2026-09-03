export class OctaviusInput {
  constructor(canvas, trayContainer, { onPlaceTile, onRotateTile, onRemoveTile, onSelectTrayItem, isP1 = true, getCellBounds }) {
    this.canvas = canvas;
    this.trayContainer = trayContainer;
    this.onPlaceTile = onPlaceTile;
    this.onRotateTile = onRotateTile;
    this.onRemoveTile = onRemoveTile;
    this.onSelectTrayItem = onSelectTrayItem;
    this.isP1 = isP1;
    this.getCellBounds = getCellBounds;

    this.selectedTrayIndex = -1;
    this.focusedCell = { row: 0, col: 0 };
    this.isEnabled = true;

    this.bindCanvasMouseEvents();
    this.bindCanvasTouchEvents();
    this.bindKeyboardEvents();
  }

  setSelectedTrayIndex(idx) {
    this.selectedTrayIndex = idx;
    this.updateTrayUISelection();
  }

  updateTrayUISelection() {
    if (!this.trayContainer) return;
    const slots = this.trayContainer.querySelectorAll('.tray-slot');
    slots.forEach((slot, i) => {
      if (i === this.selectedTrayIndex) {
        slot.classList.add('selected');
      } else {
        slot.classList.remove('selected');
      }
    });
  }

  getCellFromEvent(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    const bounds = this.getCellBounds();
    if (!bounds || !bounds.cellSize) return null;

    const col = Math.floor((x - bounds.startX) / bounds.cellSize);
    const row = Math.floor((y - bounds.startY) / bounds.cellSize);

    if (row >= 0 && row < bounds.rows && col >= 0 && col < bounds.cols) {
      return { row, col };
    }
    return null;
  }

  bindCanvasMouseEvents() {
    this.canvas.addEventListener('click', (e) => {
      if (!this.isEnabled) return;
      e.preventDefault();
      const cell = this.getCellFromEvent(e.clientX, e.clientY);
      if (!cell) return;

      if (this.selectedTrayIndex >= 0) {
        // Place or swap tile from tray
        if (this.onPlaceTile) this.onPlaceTile(this.selectedTrayIndex, cell.row, cell.col);
      } else {
        // Spin tile CW on board
        if (this.onRotateTile) this.onRotateTile(cell.row, cell.col, true);
      }
    });

    // Right-Click REMOVES user-placed tile back to inventory tray!
    this.canvas.addEventListener('contextmenu', (e) => {
      if (!this.isEnabled) return;
      e.preventDefault();
      const cell = this.getCellFromEvent(e.clientX, e.clientY);
      if (cell && this.onRemoveTile) {
        this.onRemoveTile(cell.row, cell.col);
      }
    });
  }

  bindCanvasTouchEvents() {
    let touchStartTime = 0;

    this.canvas.addEventListener('touchstart', (e) => {
      if (!this.isEnabled) return;
      touchStartTime = performance.now();
    }, { passive: true });

    this.canvas.addEventListener('touchend', (e) => {
      if (!this.isEnabled) return;
      const touchDuration = performance.now() - touchStartTime;

      if (e.changedTouches.length === 1) {
        const touch = e.changedTouches[0];
        const cell = this.getCellFromEvent(touch.clientX, touch.clientY);
        if (cell) {
          e.preventDefault();
          if (touchDuration > 450) {
            // Long Press -> Remove user-placed tile back to tray
            if (this.onRemoveTile) this.onRemoveTile(cell.row, cell.col);
          } else {
            // Tap -> Place if tray selected, else spin CW
            if (this.selectedTrayIndex >= 0) {
              if (this.onPlaceTile) this.onPlaceTile(this.selectedTrayIndex, cell.row, cell.col);
            } else {
              if (this.onRotateTile) this.onRotateTile(cell.row, cell.col, true);
            }
          }
        }
      }
    }, { passive: false });
  }

  bindKeyboardEvents() {
    window.addEventListener('keydown', (e) => {
      if (!this.isEnabled || !this.isP1) return;

      // Number keys 1-6 select tray slot
      if (e.key >= '1' && e.key <= '6') {
        const idx = parseInt(e.key, 10) - 1;
        this.setSelectedTrayIndex(idx);
        if (this.onSelectTrayItem) this.onSelectTrayItem(idx);
        return;
      }

      switch (e.key) {
        case 'ArrowUp': case 'w': case 'W':
          this.focusedCell.row = Math.max(0, this.focusedCell.row - 1);
          break;
        case 'ArrowDown': case 's': case 'S':
          this.focusedCell.row += 1;
          break;
        case 'ArrowLeft': case 'a': case 'A':
          this.focusedCell.col = Math.max(0, this.focusedCell.col - 1);
          break;
        case 'ArrowRight': case 'd': case 'D':
          this.focusedCell.col += 1;
          break;
        case ' ': case 'Enter':
          e.preventDefault();
          if (this.selectedTrayIndex >= 0) {
            if (this.onPlaceTile) this.onPlaceTile(this.selectedTrayIndex, this.focusedCell.row, this.focusedCell.col);
          } else {
            if (this.onRotateTile) this.onRotateTile(this.focusedCell.row, this.focusedCell.col, true);
          }
          break;
        case 'Backspace': case 'Delete': case 'r': case 'R':
          e.preventDefault();
          if (this.onRemoveTile) this.onRemoveTile(this.focusedCell.row, this.focusedCell.col);
          break;
      }
    });
  }
}
