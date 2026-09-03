import { pixelToHex } from '../engine/HexMath.js';

export class InputManager {
  /**
   * Creates unified input controller for canvas element
   * @param {HTMLCanvasElement} canvas 
   * @param {Object} options callbacks and configuration
   */
  constructor(canvas, { onTileRotateCW, onTileRotateCCW, onCursorMove, isP1 = true, getRadius, getCenter }) {
    this.canvas = canvas;
    this.onTileRotateCW = onTileRotateCW;
    this.onTileRotateCCW = onTileRotateCCW;
    this.onCursorMove = onCursorMove;
    this.isP1 = isP1;
    this.getRadius = getRadius;
    this.getCenter = getCenter;

    this.focusedHex = { q: 0, r: 0 };
    this.isEnabled = true;

    this.bindMouseEvents();
    this.bindTouchEvents();
    this.bindKeyboardEvents();
  }

  getHexFromEvent(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const radius = this.getRadius();
    const center = this.getCenter();
    return pixelToHex(x, y, radius, center.x, center.y);
  }

  bindMouseEvents() {
    this.canvas.addEventListener('mousemove', (e) => {
      if (!this.isEnabled) return;
      const hex = this.getHexFromEvent(e.clientX, e.clientY);
      this.focusedHex = hex;
      if (this.onCursorMove) this.onCursorMove(hex);
    });

    this.canvas.addEventListener('click', (e) => {
      if (!this.isEnabled) return;
      e.preventDefault();
      const hex = this.getHexFromEvent(e.clientX, e.clientY);
      if (this.onTileRotateCW) this.onTileRotateCW(hex);
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      if (!this.isEnabled) return;
      e.preventDefault();
      const hex = this.getHexFromEvent(e.clientX, e.clientY);
      if (this.onTileRotateCCW) this.onTileRotateCCW(hex);
    });
  }

  bindTouchEvents() {
    let lastTouchTime = 0;
    let touchStartPos = { x: 0, y: 0 };

    this.canvas.addEventListener('touchstart', (e) => {
      if (!this.isEnabled) return;
      if (e.touches.length === 1) {
        const touch = e.touches[0];
        touchStartPos = { x: touch.clientX, y: touch.clientY };
        const hex = this.getHexFromEvent(touch.clientX, touch.clientY);
        this.focusedHex = hex;
        if (this.onCursorMove) this.onCursorMove(hex);
      } else if (e.touches.length >= 2) {
        // Two finger tap -> CCW rotate
        e.preventDefault();
        const touch = e.touches[0];
        const hex = this.getHexFromEvent(touch.clientX, touch.clientY);
        if (this.onTileRotateCCW) this.onTileRotateCCW(hex);
      }
    }, { passive: false });

    this.canvas.addEventListener('touchend', (e) => {
      if (!this.isEnabled) return;
      const now = performance.now();
      if (e.changedTouches.length === 1) {
        const touch = e.changedTouches[0];
        const dist = Math.hypot(touch.clientX - touchStartPos.x, touch.clientY - touchStartPos.y);
        
        // Ensure it was a tap, not a scroll gesture
        if (dist < 15) {
          e.preventDefault();
          const hex = this.getHexFromEvent(touch.clientX, touch.clientY);
          
          if (now - lastTouchTime < 280) {
            // Double tap -> CCW rotate
            if (this.onTileRotateCCW) this.onTileRotateCCW(hex);
          } else {
            // Single tap -> CW rotate
            if (this.onTileRotateCW) this.onTileRotateCW(hex);
          }
          lastTouchTime = now;
        }
      }
    }, { passive: false });
  }

  bindKeyboardEvents() {
    window.addEventListener('keydown', (e) => {
      if (!this.isEnabled) return;

      if (this.isP1) {
        // Player 1 Keyboard mapping: WASD / Arrows
        switch (e.key) {
          case 'ArrowUp':
          case 'w':
          case 'W':
            this.focusedHex.r -= 1;
            break;
          case 'ArrowDown':
          case 's':
          case 'S':
            this.focusedHex.r += 1;
            break;
          case 'ArrowLeft':
          case 'a':
          case 'A':
            this.focusedHex.q -= 1;
            break;
          case 'ArrowRight':
          case 'd':
          case 'D':
            this.focusedHex.q += 1;
            break;
          case ' ':
          case 'Enter':
          case 'e':
          case 'E':
            e.preventDefault();
            if (e.shiftKey) {
              if (this.onTileRotateCCW) this.onTileRotateCCW(this.focusedHex);
            } else {
              if (this.onTileRotateCW) this.onTileRotateCW(this.focusedHex);
            }
            break;
          case 'q':
          case 'Q':
            e.preventDefault();
            if (this.onTileRotateCCW) this.onTileRotateCCW(this.focusedHex);
            break;
        }
      } else {
        // Player 2 Keyboard mapping: IJKL
        switch (e.key) {
          case 'i':
          case 'I':
            this.focusedHex.r -= 1;
            break;
          case 'k':
          case 'K':
            this.focusedHex.r += 1;
            break;
          case 'j':
          case 'J':
            this.focusedHex.q -= 1;
            break;
          case 'l':
          case 'L':
            this.focusedHex.q += 1;
            break;
          case 'o':
          case 'O':
            e.preventDefault();
            if (this.onTileRotateCW) this.onTileRotateCW(this.focusedHex);
            break;
          case 'p':
          case 'P':
            e.preventDefault();
            if (this.onTileRotateCCW) this.onTileRotateCCW(this.focusedHex);
            break;
        }
      }

      if (this.onCursorMove) this.onCursorMove(this.focusedHex);
    });
  }
}
