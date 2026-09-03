import { hexToPixel, getDirectionAngle } from '../engine/HexMath.js';
import { TILE_TYPES } from '../engine/Conduits.js';

export class BoardRenderer {
  constructor(canvas, isP1 = true) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.isP1 = isP1;

    // Theme color palette
    this.theme = {
      bg: '#07090e',
      tileBase: 'rgba(14, 20, 32, 0.85)',
      tileBorder: 'rgba(0, 243, 255, 0.15)',
      tileBorderP2: 'rgba(255, 0, 85, 0.15)',
      
      pipeOff: '#ff9500',
      pipeOffOutline: '#441800',
      
      pipeOn: isP1 ? '#00f3ff' : '#ff0055',
      pipeOnGlow: isP1 ? '#00ff88' : '#ff9500',
      
      entryNode: '#00f3ff',
      exitNodeOffline: '#ff3b30',
      exitNodeOnline: '#00ff88',

      focusRing: isP1 ? '#00f3ff' : '#ff0055'
    };

    this.radius = 42;
    this.centerX = canvas.width / 2;
    this.centerY = canvas.height / 2;

    this.focusedHex = { q: 99, r: 99 };
    this.time = 0;
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (parent) {
      this.canvas.width = parent.clientWidth;
      this.canvas.height = parent.clientHeight;
      this.centerX = this.canvas.width / 2;
      this.centerY = this.canvas.height / 2;
    }
  }

  setFocusedHex(hex) {
    this.focusedHex = hex;
  }

  render(board, particleSystem = null, dt = 0.016) {
    this.time += dt;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    if (!board || !board.tileMap) return;

    // Adaptive radius calculation based on board size
    const boardRadius = board.radius || 2;
    const minDim = Math.min(this.canvas.width, this.canvas.height);
    this.radius = Math.max(26, Math.min(52, minDim / (boardRadius * 4.4)));

    // 1. Draw top-to-bottom flow direction background guide
    this.drawFlowDirectionGuide();

    // 2. Render all Hex Tiles
    board.tileMap.forEach(tile => {
      tile.updateAnimation(dt);
      this.drawHexTile(tile);
    });

    // 3. Render Particles
    if (particleSystem) {
      particleSystem.update(dt);
      particleSystem.render(this.ctx);
    }
  }

  drawFlowDirectionGuide() {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = '700 9px "Fira Code", monospace';
    ctx.fillStyle = 'rgba(0, 243, 255, 0.2)';
    ctx.textAlign = 'center';

    // Top indicator
    ctx.fillText('▼ SIGNAL INPUT (TOP) ▼', this.centerX, 20);

    // Bottom indicator
    ctx.fillStyle = 'rgba(0, 255, 136, 0.2)';
    ctx.fillText('▼ TERMINAL OUTPUT (BOTTOM) ▼', this.centerX, this.canvas.height - 12);
    ctx.restore();
  }

  drawHexTile(tile) {
    const { x, y } = hexToPixel(tile.q, tile.r, this.radius, this.centerX, this.centerY);
    const ctx = this.ctx;
    const r = this.radius;

    ctx.save();
    ctx.translate(x, y);

    // Flat-topped Hexagon Base Polygon
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (i * 60) * (Math.PI / 180);
      const px = r * Math.cos(angle);
      const py = r * Math.sin(angle);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    ctx.fillStyle = this.theme.tileBase;
    ctx.fill();
    ctx.strokeStyle = this.isP1 ? this.theme.tileBorder : this.theme.tileBorderP2;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Focus Cursor Highlight
    if (tile.q === this.focusedHex.q && tile.r === this.focusedHex.r) {
      ctx.save();
      ctx.strokeStyle = this.theme.focusRing;
      ctx.lineWidth = 3;
      ctx.shadowColor = this.theme.focusRing;
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.restore();
    }

    // Draw Conduits aligned with exact hex face angles
    this.drawTileConduits(tile);

    // Draw Icons (TOP Entry Node / BOTTOM Exit Console)
    if (tile.type === TILE_TYPES.ENTRY_NODE) {
      this.drawEntryNodeIcon(tile);
    } else if (tile.type === TILE_TYPES.EXIT_NODE) {
      this.drawExitNodeIcon(tile);
    }

    ctx.restore();
  }

  drawTileConduits(tile) {
    const ctx = this.ctx;
    const r = this.radius;

    const isConnected = tile.isConnectedToConsole;
    const strokeColor = isConnected ? this.theme.pipeOn : this.theme.pipeOff;

    ctx.save();
    ctx.lineWidth = Math.max(5, r * 0.18);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (isConnected) {
      ctx.shadowColor = strokeColor;
      ctx.shadowBlur = 10;
    }

    // Iterate through all 6 base ports, applying smooth renderRotation angle shift
    const rotAngle = tile.renderRotation * (Math.PI / 3);

    for (let d = 0; d < 6; d++) {
      if (tile.baseMask & (1 << d)) {
        // Exact angle for direction d + rotation
        const baseAngle = getDirectionAngle(d);
        const angle = baseAngle + rotAngle;

        const edgeX = r * Math.cos(angle);
        const edgeY = r * Math.sin(angle);

        // Draw Pipe Segment from Center (0,0) to Hex Face Edge
        ctx.beginPath();
        ctx.strokeStyle = strokeColor;
        ctx.moveTo(0, 0);
        ctx.lineTo(edgeX, edgeY);
        ctx.stroke();

        // Energy pulse stream traveling along connected pipe
        if (isConnected) {
          ctx.save();
          const pulseProgress = (tile.activePulseOffset + d * 0.15) % 1;
          const px = edgeX * pulseProgress;
          const py = edgeY * pulseProgress;
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = '#ffffff';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(3, r * 0.08), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // Center Connection Hub
    ctx.beginPath();
    ctx.fillStyle = strokeColor;
    ctx.arc(0, 0, Math.max(4, r * 0.12), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawEntryNodeIcon(tile) {
    const ctx = this.ctx;
    const r = this.radius;
    const pulseScale = 1 + Math.sin(this.time * 4) * 0.08;

    ctx.save();
    ctx.scale(pulseScale, pulseScale);
    ctx.fillStyle = this.theme.entryNode;
    ctx.shadowColor = this.theme.entryNode;
    ctx.shadowBlur = 16;

    // Glowing Entry Ring
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
    ctx.fill();

    // Signal IN Arrow Symbol
    ctx.fillStyle = '#000';
    ctx.font = `bold ${Math.round(r * 0.32)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('▼', 0, 1);

    ctx.restore();
  }

  drawExitNodeIcon(tile) {
    const ctx = this.ctx;
    const r = this.radius;
    const isConnected = tile.isConnectedToConsole;
    const color = isConnected ? this.theme.exitNodeOnline : this.theme.exitNodeOffline;

    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = isConnected ? 16 : 8;

    // Exit Console Ring
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
    ctx.fill();

    // Terminal OUT Symbol
    ctx.fillStyle = '#000';
    ctx.font = `bold ${Math.round(r * 0.32)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isConnected ? '✓' : '⬢', 0, 1);

    ctx.restore();
  }
}
