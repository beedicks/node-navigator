# Node Navigator // Comprehensive Game Codex & Architectural Blueprint

> **System Overview**: Node Navigator is a high-speed, head-to-head circuit board repair application (Human Operator vs AGI Engine), directly inspired by Otto Octavius' circuit board repair minigame in *Spider-Man (2018)*. It features an infinite resolution vector scaling engine (compatible with mobile phones up to 100"+ 8K LED video walls), a slide-out match configuration suite, multi-target circuit routing, and authentic stylized PCB micro-circuit graphics.

---

## 📑 Table of Contents
1. [Game Vision & Architecture Overview](#1-game-vision--architecture-overview)
2. [Codebase Directory Structure](#2-codebase-directory-structure)
3. [Match Configuration Suite & State Retention (`MatchConfig`)](#3-match-configuration-suite--state-retention-matchconfig)
4. [Infinite Resolution & Viewport Engine (`DeviceViewportScaler`)](#4-infinite-resolution--viewport-engine-deviceviewportscaler)
5. [Board Generation & Solvability Protocol (`CircuitGenerator`)](#5-board-generation--solvability-protocol-circuitgenerator)
6. [Control Scheme & Input State Scoping (`OctaviusInput`)](#6-control-scheme--input-state-scoping-octaviusinput)
7. [Stylized Electrical PCB Rendering Engine (`CircuitRenderer`)](#7-stylized-electrical-pcb-rendering-engine-circuitrenderer)
8. [Signal Flow & Multi-Target Evaluator (`SignalPathFinder`)](#8-signal-flow--multi-target-evaluator-signalpathfinder)
9. [Autonomous AI Pathfinder Engine (`AIPathTraceSolver`)](#9-autonomous-ai-pathfinder-engine-aipathtracesolver)
10. [Victory Pause & Selective Circuit Glow System](#10-victory-pause--selective-circuit-glow-system)
11. [Header HUD Integration & Audio Hardening](#11-header-hud-integration--audio-hardening)
12. [Porting & Reconstruction Blueprint](#12-porting--reconstruction-blueprint)

---

## 1. Game Vision & Architecture Overview

Node Navigator models high-voltage printed circuit board (PCB) trace repair under competitive sprint conditions. Two players (Left: Human Operator, Right: AGI Engine) race to solve identical procedural PCB puzzles generated from deterministic match seeds.

```mermaid
graph TD
    App[NodeNavigatorApp] --> Config[MatchConfig]
    App --> Scaler[DeviceViewportScaler]
    App --> Gen[CircuitGenerator]
    App --> InputP1[OctaviusInput P1]
    App --> InputP2[OctaviusInput P2]
    App --> RenderP1[CircuitRenderer P1]
    App --> RenderP2[CircuitRenderer P2]
    App --> AI[AIPathTraceSolver]
    App --> Flow[SignalPathFinder]
    
    Gen --> Board[CircuitBoard]
    Board --> Tile[CircuitTile]
    AI --> Flow
    AI --> Board
    InputP1 --> Board
    InputP2 --> Board
```

### Key Pillars
- **Hybrid Guiding Circuit Nodes**: Pre-placed on-board rotateable conduit nodes that guide the player toward target outputs, combined with missing link tiles dropped from side inventory trays into empty grid slots.
- **Infinite Resolution Scaling**: Full high-DPI vector rendering (`window.devicePixelRatio`) with uncapped cell math, expanding canvas and side inventory trays proportionally to eliminate dead space on 43" desktop monitors or 100"+ LED video walls.
- **Multi-Target Parallel Routing**: Puzzles scale dynamically from 1 Target Output (`5x5` grid) to 2 Targets (`6x6` grid) or 3 Targets (`7x7` grid).
- **100% Pre-Load Solvability Guarantee**: Every generated board seed undergoes a Breadth-First Search (BFS) connectivity test before instantiation.

---

## 2. Codebase Directory Structure

```text
Node_Navigator/
├── CODEX.md                       # Comprehensive Game Codex & Architectural Blueprint
├── index.html                     # Split-viewport HTML structure, header HUD & setup drawer
├── package.json                   # Vite build scripts & devDependencies (jsdom)
├── src/
│   ├── main.js                    # Core application lifecycle, state loop & timer tick
│   ├── engine/
│   │   ├── MatchConfig.js         # Match setup parameters & state retention container
│   │   ├── CircuitTiles.js        # Tile definitions, 4-bit bitmasks & modifier types
│   │   ├── CircuitBoard.js        # Board grid model, inventory tray & multi-target positions
│   │   ├── CircuitGenerator.js    # Seeded PRNG board generator & BFS solvability checker
│   │   ├── SignalPathFinder.js    # BFS signal flow tracer & multi-target completion evaluator
│   │   └── AIPathTraceSolver.js   # Dual-strategy autonomous AI pathfinder engine
│   ├── input/
│   │   └── OctaviusInput.js       # Mouse, Touch, & Keyboard input handler
│   ├── render/
│   │   ├── DeviceViewportScaler.js# High-DPI canvas & uncapped responsive resolution scaler
│   │   ├── CircuitRenderer.js     # HTML5 Canvas 2D renderer & PCB micro-circuit graphics
│   │   └── ParticleSystem.js      # Particle explosion burst engine
│   └── audio/
│       └── SoundSynth.js          # Web Audio API synthesizer for tactile sfx
```

---

## 3. Match Configuration Suite & State Retention (`MatchConfig`)

The match configuration system isolates all match parameters inside a dedicated `MatchConfig` state model. Settings configured in the slide-out setup drawer (`#setup-drawer`) are **automatically retained across match replays and restarts** without forcing re-configuration.

```javascript
export class MatchConfig {
  constructor() {
    this.aiProfileKey = 'quantum';    // 'script-kiddie' | 'sysadmin' | 'quantum' | 'overclocked' | 'human2'
    this.sprintDuration = 120;        // 60, 120, 180, 300, or 0 (Endless)
    this.targetMode = 'single';       // 'single' | 'dual' | 'multi' | 'progressive'
    this.modifiers = {
      enabled: false,
      voltageMatching: false,        // Step-Up Transformer (+5V / +12V)
      diodeGates: false,             // One-way directional gates
      logicConduits: false           // Multi-port logic convergence
    };
  }

  getGridDimensions(stageIndex = 1) {
    if (this.targetMode === 'multi' || this.modifiers.enabled) return { rows: 7, cols: 7 };
    if (this.targetMode === 'dual') return { rows: 6, cols: 6 };
    return { rows: 5, cols: 5 };
  }

  getTargetCount(stageIndex = 1) {
    switch (this.targetMode) {
      case 'dual': return 2;
      case 'multi': return 3;
      case 'single': default: return 1;
    }
  }
}
```

---

## 4. Infinite Resolution & Viewport Engine (`DeviceViewportScaler`)

`DeviceViewportScaler.js` queries `window.devicePixelRatio`, `window.innerWidth`, `window.innerHeight`, and container bounds to compute high-DPI crisp vector rendering:

```javascript
export class DeviceViewportScaler {
  calculateCanvasLayout(canvasContainer, rows = 5, cols = 5) {
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const rect = canvasContainer.getBoundingClientRect();
    
    // Uncapped cell size math (scales infinitely on 4K/8K/43"+ screens!)
    const padding = 24;
    const maxCellW = Math.floor((rect.width - padding) / cols);
    const maxCellH = Math.floor((rect.height - padding) / rows);
    const cellSize = Math.max(42, Math.min(maxCellW, maxCellH));

    return {
      displayWidth: Math.floor(rect.width),
      displayHeight: Math.floor(rect.height),
      renderWidth: Math.floor(rect.width * dpr),
      renderHeight: Math.floor(rect.height * dpr),
      cellSize,
      startX: Math.floor((rect.width - cols * cellSize) / 2),
      startY: Math.floor((rect.height - rows * cellSize) / 2),
      dpr
    };
  }
}
```

### Layout Adaptation
- **Desktop / Ultra-Wide (16:9, 21:9, 32:9, 43"+ Monitors, 100"+ Video Walls)**: Side-by-side viewports with docked vertical inventory trays.
- **Mobile / Portrait (9:16)**: Vertical stacked viewports with slide drawers.

---

## 5. Board Generation & Solvability Protocol (`CircuitGenerator`)

### Port Bitmasks & Bitwise 90° Rotations (`CircuitTiles.js`)
Directional ports are encoded as a 4-bit bitmask:
- Bit 0 (`1`): **East** (+Col)
- Bit 1 (`2`): **South** (+Row)
- Bit 2 (`4`): **West** (-Col)
- Bit 3 (`8`): **North** (-Row)

$$\text{newMask} = ((\text{mask} \ll 1) \mid (\text{mask} \gg 3)) \ \& \ 0\text{xF}$$

### Tile Types
| Tile Type | Base Bitmask | Description |
| :--- | :--- | :--- |
| `EMPTY` | `0b0000` | Unoccupied board slot |
| `STRAIGHT` | `0b0101` | Straight conduit (East-West) |
| `CORNER_90` | `0b0011` | 90° Elbow conduit (East-South) |
| `T_JUNCTION` | `0b0111` | T-Junction conduit (East-South-West) |
| `CROSSOVER` | `0b1111` | 4-Way Crossover conduit |
| `TRANSFORMER_STEP_UP`| `0b0101` | Step-Up Transformer (+5V to +12V) |
| `OBSTACLE` | `0b0000` | Non-passable IC component |
| `POWER_SOURCE` | `0b0001` | Fixed electrical power source node (⚡) |
| `TARGET_OUTPUT` | `0b0100` | Fixed electrical target receiver node (`T1`, `T2`, `T3`) |

### BFS Pre-Load Validation (`CircuitGenerator.js`)
1. Reads `MatchConfig` to determine grid dimensions (`5x5`, `6x6`, `7x7`) and target positions (`T1`, `T2`, `T3`).
2. Generates random walk paths from `startPos` `(0,0)` to all target output locations.
3. Distributes path nodes into **On-Board Guiding Nodes** (~50%) and **Side Inventory Drop-In Tiles** (~50%).
4. Clones the board and places tray items into their solution slots.
5. Invokes `SignalPathFinder.evaluateConnectivity(testBoard)`. If `isComplete === true`, returns the board; otherwise retries with a new PRNG seed.

---

## 6. Control Scheme & Input State Scoping (`OctaviusInput`)

### Interaction Matrix
| Action | Gesture / Key | Logic |
| :--- | :--- | :--- |
| **Select Tray Piece** | Left-Click Tray Slot / Keys `1-6` | Sets `selectedTrayIndex` |
| **Place / Swap Piece** | Left-Click Board Slot / `Space` | Places selected tray piece into empty/occupied board slot |
| **Rotate Piece CW (90°)**| Left-Click Placed Tile / `Tap` | Rotates non-locked board tile 90° CW |
| **Remove Piece to Tray**| Right-Click Board Tile / `Long-Press` | Returns user-placed drop-in tile (`isUserPlaced === true`) back to side inventory tray |
| **Move Cursor** | WASD / Arrow Keys | Moves highlight ring on P1 board |

### Input Locking State
`inputP1.isEnabled` is locked (`false`) during `IDLE` state or during Victory Glow Pauses (`p1.isClearing === true`), preventing pre-match clicks or stage-transition inputs.

---

## 7. Stylized Electrical PCB Rendering Engine (`CircuitRenderer`)

### Visual Palette Reference
- **PCB Background Pad**: Dark Substrate (`rgba(14, 20, 32, 0.95)`)
- **P1 Default Traces**: Neon Cyber Cyan (`#00f3ff`)
- **P2 Default Traces**: Cyber Magenta (`#ff0055`)
- **User-Placed Drop-In Tiles**:
  - Pad Substrate: Radiant Amber Gold (`rgba(42, 32, 10, 0.96)`)
  - Border & Copper Traces: Radiant Gold (`#ffd700`)
  - Pin Badge: Gold Star (`★`)
- **Victory Glow (P1)**: Neon Green (`#00ff88`) with white core (`#ffffff`)
- **Victory Glow (P2)**: Hot Magenta (`#ff0055`) with white core (`#ffffff`)
- **Unutilized Faded Tiles**: Desaturated Charcoal Grey (`rgba(10, 14, 22, 0.6)` pad, `#2a3444` traces, `opacity: 0.25`)

### Stylized Micro-Circuit Etchings & Trace Geometry
1. **PCB Micro-Circuit Etchings (`drawMicroCircuitEtchings`)**:
   - Dark background micro-traces (`rgba(4, 8, 14, 0.85)` for pre-placed, `rgba(20, 14, 4, 0.75)` for drop-in gold tiles).
   - Corner mounting pads and surface-mount chip pads (SMD 0805 component pads).
2. **Metallic Copper Trace Channels (`drawConduitTraces`)**:
   - Multi-layer metallic copper traces with flat cap geometry (`lineCap = 'butt'`) and 45° chamfered mitered corners.
   - Clamped strictly to `padSize / 2 - 2px` inner edge limit to eliminate any line overflow outside tile pads!
3. **High-Voltage Signal Streaks**:
   - Tapered electrical pulse streaks flowing inside trace channels when powered.
4. **Solder Joint Vias (`drawEdgeSolderVias`)**:
   - Gilded via rings with dark center drill holes on edge ports and central junctions.

---

## 8. Signal Flow & Multi-Target Evaluator (`SignalPathFinder`)

`SignalPathFinder.evaluateConnectivity(board)` executes a BFS starting at `POWER_SOURCE` `(0,0)` across all target output nodes:

```javascript
const targetPositions = board.targetPositions || [{ row: board.targetPos.row, col: board.targetPos.col }];
const targetSet = new Set(targetPositions.map(t => `${t.row},${t.col}`));
const poweredTargetsSet = new Set();

while (queue.length > 0) {
  const current = queue.shift();
  if (targetSet.has(`${current.row},${current.col}`)) {
    poweredTargetsSet.add(`${current.row},${current.col}`);
  }

  for (let d = 0; d < 4; d++) {
    if (current.hasPort(d)) {
      const neighbor = board.getNeighbor(current, d);
      if (neighbor && neighbor.hasPort(getOppositeDir(d)) && !visited.has(neighbor.id)) {
        visited.add(neighbor.id);
        neighbor.isPowered = true;
        
        // Voltage Transformer modifier tracking (+5V -> +12V)
        if (neighbor.type === 'TRANSFORMER_STEP_UP') neighbor.voltage = 12;
        else neighbor.voltage = current.voltage;
        
        queue.push(neighbor);
      }
    }
  }
}

const isComplete = (poweredTargetsSet.size === targetPositions.length);
```

---

## 9. Autonomous AI Pathfinder Engine (`AIPathTraceSolver`)

The AI solver evaluates live board state on every frame tick without relying on hardcoded move lists:

```mermaid
flowchart TD
    Update[update nowTime] --> CheckRunning{isRunning && sessionState == RUNNING?}
    CheckRunning -- No --> Skip
    CheckRunning -- Yes --> CheckInterval{nowTime - lastMoveTime >= interval?}
    CheckInterval -- No --> Skip
    CheckInterval -- Yes --> Execute[executeNextMove]
    
    Execute --> Complete{All Targets 100% Powered?}
    Complete -- Yes --> TriggerClear[onMoveCallback - Stage Cleared]
    Complete -- No --> CheckTray{Unplaced Tray Tile with solutionRow?}
    
    CheckTray -- Yes --> Place[Place Tray Tile on Target Grid Slot]
    CheckTray -- No --> CheckRot{Board Tile rotation != solutionRotation?}
    
    CheckRot -- Yes --> Rotate[Rotate Board Tile CW 90°]
    CheckRot -- No --> Skip
    
    Place --> Log[Log Telemetry & Trigger onMoveCallback]
    Rotate --> Log
```

### AI Speed Profiles
| Profile Key | Name | Velocity (`moveIntervalMs`) |
| :--- | :--- | :--- |
| `overclocked` | Overclocked AGI | **35 ms / move** (Ludicrous) |
| `quantum` | Quantum Core AGI | **120 ms / move** (Fast) |
| `sysadmin` | SysAdmin Daemon | **500 ms / move** (Medium) |
| `script-kiddie` | Script Kiddie | **1400 ms / move** (Slow) |
| `human2` | Player 2 (Human) | **Manual Input** |

---

## 10. Victory Pause & Selective Circuit Glow System

### Stage Completion Lifecycle
1. **Trigger**: `SignalPathFinder.evaluateConnectivity` returns `isComplete === true` (all targets powered).
2. **Victory Pause Initiated**: Sets `p1.isClearing = true`, `p1.clearingTimer = 2.5` seconds.
3. **Selective Solution Path Highlight**:
   - `tile.isPowered === true`: Rendered at 100% opacity with pulsing neon glow, white core conduits, and fast pulse streaks.
   - `tile.isPowered === false`: Faded down to **25% opacity (`globalAlpha = 0.25`)** with dark charcoal pads and desaturated grey traces (`#2a3444`).
   - Center HUD Overlay: Displays `⚡ CIRCUIT RESTORED // STAGE COMPLETE` glassmorphic banner.
4. **Transition**: When `clearingTimer <= 0`, advances `stageIndex` and loads the next board layout.

---

## 11. Header HUD Integration & Audio Hardening

- **Integrated Header Bar**: Stage Badge (`STAGE 01 // PCB #84920`) and Circuit Integrity Progress Bar are integrated directly into `.panel-header`, preventing canvas overlay collisions.
- **SVG `setAttribute` Safety**: SVG element properties (such as `<circle id="timer-ring">`) treat `className` as read-only `SVGAnimatedString`. `updateTimerUI()` uses `timerRing.setAttribute('class', ...)` to prevent runtime `TypeError`.
- **Web Audio Safe Wrappers**: All sound effects (`playButton`, `playConnect`, `playRotate`, `playStageClear`) are wrapped in `try { ... } catch (e) {}` blocks, ensuring browser AudioContext autoplay policies never crash game initialization.

---

## 12. Porting & Reconstruction Blueprint

To rebuild or migrate Node Navigator to another environment (e.g. React, PixiJS, Unity, C++):

1. **Model Layer**: Re-implement `CircuitTile`, `CircuitBoard`, `MatchConfig`, and `CircuitGenerator`. Ensure directional ports use 4-bit bitmasks (`1, 2, 4, 8`) and bitwise rotation (`(mask << 1 | mask >> 3) & 0xF`).
2. **Viewport Scaler**: Port `DeviceViewportScaler` to calculate uncapped `cellSize` and high-DPI buffer scaling based on container dimensions.
3. **Connectivity Engine**: Port `SignalPathFinder` BFS logic to evaluate multiple target positions (`T1`, `T2`, `T3`).
4. **AI Solver**: Implement `AIPathTraceSolver` using the state-based `executeNextMove` loop.
5. **Rendering Engine**:
   - Render dark micro-circuit etching lines (`drawMicroCircuitEtchings`) inside PCB pads.
   - Translate context by `(x + sz/2, y + sz/2)` and rotate by `rotation * Math.PI / 2`.
   - Render Radiant Gold (`#ffd700`) for tiles where `isUserPlaced === true`.
   - Apply `globalAlpha = 0.25` for non-powered tiles during victory glow.
