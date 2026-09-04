export class DeviceViewportScaler {
  constructor() {
    this.dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    this.viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
    this.viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 800;
  }

  updateDimensions() {
    if (typeof window === 'undefined') return;
    this.dpr = Math.max(1, window.devicePixelRatio || 1);
    this.viewportWidth = window.innerWidth;
    this.viewportHeight = window.innerHeight;
  }

  calculateCanvasLayout(canvasContainer, rows = 5, cols = 5) {
    this.updateDimensions();
    if (!canvasContainer) {
      return { width: 400, height: 400, cellSize: 64, startX: 0, startY: 0, dpr: this.dpr };
    }

    const rect = canvasContainer.getBoundingClientRect();
    const availableWidth = rect.width > 0 ? rect.width : 500;
    const availableHeight = rect.height > 0 ? rect.height : 500;

    // Calculate cell size dynamically without fixed ceilings (scales infinitely on 4K/8K/43"+ screens!)
    const padding = 24;
    const maxCellW = Math.floor((availableWidth - padding) / cols);
    const maxCellH = Math.floor((availableHeight - padding) / rows);
    const cellSize = Math.max(42, Math.min(maxCellW, maxCellH));

    const boardWidth = cols * cellSize;
    const boardHeight = rows * cellSize;

    const startX = Math.floor((availableWidth - boardWidth) / 2);
    const startY = Math.floor((availableHeight - boardHeight) / 2);

    return {
      displayWidth: Math.floor(availableWidth),
      displayHeight: Math.floor(availableHeight),
      renderWidth: Math.floor(availableWidth * this.dpr),
      renderHeight: Math.floor(availableHeight * this.dpr),
      cellSize,
      startX,
      startY,
      dpr: this.dpr
    };
  }
}
