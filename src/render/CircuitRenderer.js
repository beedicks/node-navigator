import { TILE_TYPES } from '../engine/CircuitTiles.js';
import { DeviceViewportScaler } from './DeviceViewportScaler.js';

export class CircuitRenderer {
  constructor(canvas, isP1 = true) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.isP1 = isP1;
    this.scaler = new DeviceViewportScaler();

    this.theme = {
      bg: '#080c14',
      pcbPad: 'rgba(14, 20, 32, 0.95)',
      pcbPadBorder: 'rgba(0, 243, 255, 0.25)',
      pcbPadBorderP2: 'rgba(255, 0, 85, 0.25)',
      
      // Metallic PCB Copper Palette (Off States)
      copperOff: '#b87333',          // Metallic Copper
      copperOffDark: '#1c150c',      // Etched Trace Substrate
      userPlacedCopperOff: '#ffd700',// Radiant Gold
      userPlacedPad: 'rgba(42, 32, 10, 0.96)',
      userPlacedBorder: '#ffd700',

      // Signal Flow On States
      copperOn: isP1 ? '#00f3ff' : '#ff0055',
      userPlacedCopperOn: '#00ff88',

      powerSource: '#ffd700',
      targetOffline: '#ff3b30',
      targetOnline: '#00ff88',

      focusRing: isP1 ? '#00f3ff' : '#ff0055'
    };

    this.cellSize = 64;
    this.startX = 0;
    this.startY = 0;
    this.focusedCell = { row: 99, col: 99 };
    this.time = 0;
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (parent) {
      this.scaler.updateDimensions();
      const layout = this.scaler.calculateCanvasLayout(parent, 5, 5);
      this.canvas.width = layout.renderWidth;
      this.canvas.height = layout.renderHeight;
      this.canvas.style.width = `${layout.displayWidth}px`;
      this.canvas.style.height = `${layout.displayHeight}px`;
    }
  }

  setFocusedCell(cell) {
    this.focusedCell = cell;
  }

  getCellBounds(board) {
    if (!board) return { cellSize: 64, startX: 0, startY: 0, rows: 5, cols: 5 };
    return {
      cellSize: this.cellSize,
      startX: this.startX,
      startY: this.startY,
      rows: board.rows,
      cols: board.cols
    };
  }

  static renderTrayIcon(canvas, tile) {
    if (!canvas || !tile) return;
    const ctx = canvas.getContext('2d');
    const sz = canvas.width;
    ctx.clearRect(0, 0, sz, sz);

    if (tile.type === TILE_TYPES.EMPTY) return;

    ctx.save();
    ctx.translate(sz / 2, sz / 2);
    ctx.rotate(tile.rotation * (Math.PI / 2));

    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = Math.max(3, sz * 0.14);
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    ctx.shadowColor = '#ffd700';
    ctx.shadowBlur = 6;

    const limit = sz / 2 - 4;
    for (let d = 0; d < 4; d++) {
      if (tile.baseMask & (1 << d)) {
        const angle = d * (Math.PI / 2);
        const edgeX = limit * Math.cos(angle);
        const edgeY = limit * Math.sin(angle);

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(edgeX, edgeY);
        ctx.stroke();
      }
    }

    ctx.beginPath();
    ctx.fillStyle = '#ffd700';
    ctx.arc(0, 0, Math.max(3, sz * 0.12), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  render(board, particleSystem = null, dt = 0.016, isVictoryGlow = false) {
    this.time += dt;
    const parent = this.canvas.parentElement;
    if (!board || !board.grid || !parent) return;

    const layout = this.scaler.calculateCanvasLayout(parent, board.rows, board.cols);
    if (this.canvas.width !== layout.renderWidth || this.canvas.height !== layout.renderHeight) {
      this.canvas.width = layout.renderWidth;
      this.canvas.height = layout.renderHeight;
      this.canvas.style.width = `${layout.displayWidth}px`;
      this.canvas.style.height = `${layout.displayHeight}px`;
    }

    this.cellSize = layout.cellSize;
    this.startX = layout.startX;
    this.startY = layout.startY;

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(layout.dpr, layout.dpr);
    ctx.clearRect(0, 0, layout.displayWidth, layout.displayHeight);

    for (let r = 0; r < board.rows; r++) {
      for (let c = 0; c < board.cols; c++) {
        const tile = board.grid[r][c];
        tile.updateAnimation(dt);
        this.drawTileSlot(tile, r, c, isVictoryGlow, board);
      }
    }

    if (particleSystem) {
      particleSystem.update(dt);
      particleSystem.render(ctx);
    }

    if (isVictoryGlow) {
      this.drawVictoryOverlayBanner(layout.displayWidth, layout.displayHeight);
    }

    ctx.restore();
  }

  drawTileSlot(tile, r, c, isVictoryGlow = false, board = null) {
    const ctx = this.ctx;
    const sz = this.cellSize;
    const x = this.startX + c * sz;
    const y = this.startY + r * sz;

    ctx.save();
    ctx.translate(x + sz / 2, y + sz / 2);

    const isUtilized = tile.isPowered;

    // Fade unutilized tiles to grey during Victory Glow!
    if (isVictoryGlow && !isUtilized) {
      ctx.globalAlpha = 0.25;
    } else {
      ctx.globalAlpha = 1.0;
    }

    // PCB Slot Pad Base (Strict 4px margin inside cell to prevent any line overflow!)
    const padMargin = 4;
    const padSize = sz - padMargin * 2;
    ctx.beginPath();
    ctx.roundRect(-padSize / 2, -padSize / 2, padSize, padSize, 6);
    
    if (isVictoryGlow && isUtilized) {
      const victoryBorder = this.isP1 ? '#00ff88' : '#ff0055';
      ctx.fillStyle = this.isP1 ? 'rgba(0, 255, 136, 0.22)' : 'rgba(255, 0, 85, 0.22)';
      ctx.fill();
      ctx.strokeStyle = victoryBorder;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = victoryBorder;
      ctx.shadowBlur = 16 + Math.sin(this.time * 12) * 8;
      ctx.stroke();
    } else if (isVictoryGlow && !isUtilized) {
      ctx.fillStyle = 'rgba(10, 14, 22, 0.6)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(50, 60, 80, 0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (tile.isUserPlaced) {
      ctx.fillStyle = this.theme.userPlacedPad;
      ctx.fill();
      ctx.strokeStyle = this.theme.userPlacedBorder;
      ctx.lineWidth = 2;
      ctx.shadowColor = this.theme.userPlacedBorder;
      ctx.shadowBlur = 8;
      ctx.stroke();
    } else {
      ctx.fillStyle = this.theme.pcbPad;
      ctx.fill();
      ctx.strokeStyle = this.isP1 ? this.theme.pcbPadBorder : this.theme.pcbPadBorderP2;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // DRAW STYLIZED BLACK/DARK MICRO-CIRCUIT BOARD ETCHING TEXTURE (PCB Character!)
    if (tile.type !== TILE_TYPES.EMPTY) {
      this.drawMicroCircuitEtchings(tile, padSize / 2 - 2);
    }

    // Draw Solder Connection Via Pads on the 4 edge ports (Strictly bound to pad margin)
    this.drawEdgeSolderVias(tile, padSize / 2 - 2);

    // Focus Cursor Ring
    if (!isVictoryGlow && r === this.focusedCell.row && c === this.focusedCell.col) {
      ctx.save();
      ctx.strokeStyle = this.theme.focusRing;
      ctx.lineWidth = 3;
      ctx.shadowColor = this.theme.focusRing;
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.restore();
    }

    // Rotate context for Conduit Traces according to tile.renderRotation
    ctx.save();
    ctx.rotate(tile.renderRotation * (Math.PI / 2));

    this.drawConduitTraces(tile, isVictoryGlow, padSize / 2 - 2);

    ctx.restore();

    // Special Component Overlay Icons
    if (tile.type === TILE_TYPES.POWER_SOURCE) {
      this.drawPowerSourceIcon();
    } else if (tile.type === TILE_TYPES.TARGET_OUTPUT) {
      const targetObj = board ? board.getTargetAt(r, c) : null;
      const targetId = targetObj ? targetObj.targetId : (tile.targetId || 'T1');
      this.drawTargetOutputIcon(tile.isPowered || isVictoryGlow, targetId);
    } else if (tile.type === TILE_TYPES.OBSTACLE) {
      this.drawObstacleIcon(isVictoryGlow && !isUtilized);
    } else if (tile.type === TILE_TYPES.TRANSFORMER_STEP_UP) {
      this.drawTransformerIcon(tile.isPowered || isVictoryGlow);
    }

    // Drop-In Pin Badge on User-Placed Gold Tiles
    if (tile.isUserPlaced && tile.type !== TILE_TYPES.EMPTY && (!isVictoryGlow || isUtilized)) {
      ctx.save();
      ctx.fillStyle = '#ffd700';
      ctx.font = `bold ${Math.round(sz * 0.16)}px sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('★', sz / 2 - 8, -sz / 2 + 8);
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Draw Stylized Black/Dark Micro-Circuit Etchings inside PCB Tile Pads
   */
  drawMicroCircuitEtchings(tile, edgeLimit) {
    const ctx = this.ctx;
    const sz = this.cellSize;
    const isGold = tile.isUserPlaced;

    ctx.save();
    ctx.strokeStyle = isGold ? 'rgba(20, 14, 4, 0.75)' : 'rgba(4, 8, 14, 0.85)';
    ctx.fillStyle = isGold ? 'rgba(30, 20, 6, 0.6)' : 'rgba(6, 12, 20, 0.7)';
    ctx.lineWidth = Math.max(1, sz * 0.025);
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';

    // 1. Etched Corner Mounting Pads & Chip Pins
    const cornerOffset = edgeLimit - 6;
    const chipW = sz * 0.12;

    ctx.beginPath();
    ctx.strokeRect(-cornerOffset, -cornerOffset, chipW, chipW);
    ctx.strokeRect(cornerOffset - chipW, -cornerOffset, chipW, chipW);
    ctx.strokeRect(-cornerOffset, cornerOffset - chipW, chipW, chipW);
    ctx.strokeRect(cornerOffset - chipW, cornerOffset - chipW, chipW, chipW);

    // 2. Micro PCB Parallel Trace Lines (45-degree chamfered PCB traces)
    const traceOff = sz * 0.28;
    ctx.beginPath();
    // Top-left micro trace
    ctx.moveTo(-edgeLimit + 4, -traceOff);
    ctx.lineTo(-traceOff, -edgeLimit + 4);
    // Bottom-right micro trace
    ctx.moveTo(traceOff, edgeLimit - 4);
    ctx.lineTo(edgeLimit - 4, traceOff);
    // Top-right micro trace
    ctx.moveTo(traceOff, -edgeLimit + 4);
    ctx.lineTo(edgeLimit - 4, -traceOff);
    // Bottom-left micro trace
    ctx.moveTo(-edgeLimit + 4, traceOff);
    ctx.lineTo(-traceOff, edgeLimit - 4);
    ctx.stroke();

    // 3. Micro Surface-Mount Component Pads (SMD 0805 resistors/capacitors)
    const smdW = sz * 0.08;
    const smdH = sz * 0.04;
    ctx.fillRect(-sz * 0.32, -sz * 0.15, smdW, smdH);
    ctx.fillRect(sz * 0.32 - smdW, sz * 0.15, smdW, smdH);

    ctx.restore();
  }

  drawEdgeSolderVias(tile, edgeLimit) {
    if (tile.type === TILE_TYPES.EMPTY || tile.type === TILE_TYPES.OBSTACLE) return;

    const ctx = this.ctx;
    const sz = this.cellSize;
    const viaRadius = Math.max(3, sz * 0.05);

    for (let d = 0; d < 4; d++) {
      if (tile.mask & (1 << d)) {
        const angle = d * (Math.PI / 2);
        const vx = edgeLimit * Math.cos(angle);
        const vy = edgeLimit * Math.sin(angle);

        ctx.save();
        ctx.beginPath();
        ctx.fillStyle = tile.isPowered ? '#00ff88' : (tile.isUserPlaced ? '#ffd700' : '#b87333');
        ctx.arc(vx, vy, viaRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.fillStyle = '#060a12';
        ctx.arc(vx, vy, viaRadius * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  drawConduitTraces(tile, isVictoryGlow = false, edgeLimit = 26) {
    if (tile.type === TILE_TYPES.EMPTY || tile.type === TILE_TYPES.OBSTACLE) return;

    const ctx = this.ctx;
    const sz = this.cellSize;
    const isPowered = tile.isPowered;

    const channelWidth = Math.max(8, sz * 0.18);
    const traceWidth = Math.max(5, sz * 0.12);
    const coreWidth = Math.max(2.5, sz * 0.06);

    let traceColor = tile.isUserPlaced ? this.theme.userPlacedCopperOff : this.theme.copperOff;
    let channelColor = tile.isUserPlaced ? '#2a1e08' : '#141c28';

    if (isVictoryGlow) {
      if (isPowered) {
        traceColor = this.isP1 ? '#00ff88' : '#ff0055';
        channelColor = this.isP1 ? 'rgba(0, 255, 136, 0.2)' : 'rgba(255, 0, 85, 0.2)';
      } else {
        traceColor = '#2a3444';
        channelColor = '#0d121c';
      }
    } else if (isPowered) {
      traceColor = tile.isUserPlaced ? this.theme.userPlacedCopperOn : this.theme.copperOn;
      channelColor = this.isP1 ? 'rgba(0, 243, 255, 0.15)' : 'rgba(255, 0, 85, 0.15)';
    }

    ctx.save();
    ctx.lineCap = 'butt'; // Crisp flat PCB endpoints flush with tile edge!
    ctx.lineJoin = 'miter'; // Crisp PCB chamfered corners!
    ctx.miterLimit = 2;

    // Layer 1: Etched PCB Substrate Channel
    ctx.lineWidth = channelWidth;
    ctx.strokeStyle = channelColor;

    for (let d = 0; d < 4; d++) {
      if (tile.baseMask & (1 << d)) {
        const angle = d * (Math.PI / 2);
        const ex = edgeLimit * Math.cos(angle);
        const ey = edgeLimit * Math.sin(angle);

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
    }

    // Layer 2: Metallic Copper / Gold Trace Core
    ctx.lineWidth = traceWidth;
    ctx.strokeStyle = traceColor;

    if (isVictoryGlow && isPowered) {
      ctx.shadowColor = traceColor;
      ctx.shadowBlur = 18 + Math.sin(this.time * 12) * 6;
    } else if (!isVictoryGlow && (isPowered || tile.isUserPlaced)) {
      ctx.shadowColor = traceColor;
      ctx.shadowBlur = 8;
    }

    for (let d = 0; d < 4; d++) {
      if (tile.baseMask & (1 << d)) {
        const angle = d * (Math.PI / 2);
        const ex = edgeLimit * Math.cos(angle);
        const ey = edgeLimit * Math.sin(angle);

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Layer 3: Inner White Signal Core (Only when powered)
        if (isPowered) {
          ctx.save();
          ctx.beginPath();
          ctx.lineWidth = coreWidth;
          ctx.strokeStyle = '#ffffff';
          ctx.moveTo(0, 0);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.restore();

          // Layer 4: Tapered Signal Pulse Streak along trace channel
          ctx.save();
          const speedMultiplier = isVictoryGlow ? 2.5 : 1.0;
          const pulseProgress = (tile.activePulseOffset * speedMultiplier + d * 0.25) % 1;
          const px = ex * pulseProgress;
          const py = ey * pulseProgress;

          const tailX = ex * Math.max(0, pulseProgress - 0.2);
          const tailY = ey * Math.max(0, pulseProgress - 0.2);

          ctx.beginPath();
          ctx.lineWidth = Math.max(3, sz * 0.08);
          ctx.strokeStyle = '#ffffff';
          ctx.shadowColor = traceColor;
          ctx.shadowBlur = 10;
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(px, py);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Central Solder Via Pin (Junction Center)
    const centerViaRadius = Math.max(4, sz * 0.10);
    ctx.beginPath();
    ctx.fillStyle = isPowered ? (isVictoryGlow ? '#ffffff' : traceColor) : (tile.isUserPlaced ? '#ffd700' : '#b87333');
    ctx.arc(0, 0, centerViaRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.fillStyle = '#080c14';
    ctx.arc(0, 0, centerViaRadius * 0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawPowerSourceIcon() {
    const ctx = this.ctx;
    const sz = this.cellSize;
    const pulseScale = 1 + Math.sin(this.time * 5) * 0.06;

    ctx.save();
    ctx.scale(pulseScale, pulseScale);
    ctx.fillStyle = this.theme.powerSource;
    ctx.shadowColor = this.theme.powerSource;
    ctx.shadowBlur = 14;

    ctx.beginPath();
    ctx.arc(0, 0, sz * 0.26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#000';
    ctx.font = `bold ${Math.round(sz * 0.26)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚡', 0, 0);

    ctx.restore();
  }

  drawTargetOutputIcon(isPowered = false, targetId = 'T1') {
    const ctx = this.ctx;
    const sz = this.cellSize;
    const color = isPowered ? this.theme.targetOnline : this.theme.targetOffline;

    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = isPowered ? 16 : 4;

    ctx.beginPath();
    ctx.arc(0, 0, sz * 0.26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(0, 0, sz * 0.16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.font = `bold ${Math.round(sz * 0.15)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(targetId, 0, 0);

    ctx.restore();
  }

  drawTransformerIcon(isPowered = false) {
    const ctx = this.ctx;
    const sz = this.cellSize;
    const color = isPowered ? '#00f3ff' : '#ff9500';

    ctx.save();
    ctx.fillStyle = color;
    ctx.font = `bold ${Math.round(sz * 0.16)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+12V', 0, 0);
    ctx.restore();
  }

  drawObstacleIcon(isFaded = false) {
    const ctx = this.ctx;
    const sz = this.cellSize;

    ctx.save();
    ctx.fillStyle = isFaded ? '#3a4454' : '#ff2a2a';
    ctx.strokeStyle = isFaded ? '#4a5464' : '#ff5555';
    ctx.lineWidth = 1.5;

    ctx.font = `bold ${Math.round(sz * 0.20)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('IC', 0, 0);

    ctx.strokeRect(-sz * 0.23, -sz * 0.23, sz * 0.46, sz * 0.46);
    ctx.restore();
  }

  drawVictoryOverlayBanner(width, height) {
    const ctx = this.ctx;

    ctx.save();
    ctx.translate(width / 2, height / 2);

    const bannerW = Math.min(340, width - 40);
    const bannerH = 54;
    const pulseGlow = 14 + Math.sin(this.time * 10) * 8;
    const themeColor = this.isP1 ? '#00ff88' : '#ff0055';

    ctx.fillStyle = 'rgba(8, 12, 20, 0.92)';
    ctx.strokeStyle = themeColor;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = themeColor;
    ctx.shadowBlur = pulseGlow;

    ctx.beginPath();
    ctx.roundRect(-bannerW / 2, -bannerH / 2, bannerW, bannerH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 15px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = themeColor;
    ctx.shadowBlur = 12;
    ctx.fillText('⚡ CIRCUIT RESTORED // STAGE COMPLETE', 0, 0);

    ctx.restore();
  }
}
