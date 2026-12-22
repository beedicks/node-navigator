import { CircuitGenerator } from './engine/CircuitGenerator.js';
import { SignalPathFinder } from './engine/SignalPathFinder.js';
import { AIPathTraceSolver } from './engine/AIPathTraceSolver.js';
import { OctaviusInput } from './input/OctaviusInput.js';
import { CircuitRenderer } from './render/CircuitRenderer.js';
import { ParticleSystem } from './render/ParticleSystem.js';
import { SoundSynth } from './audio/SoundSynth.js';
import { MatchConfig, TARGET_MODES } from './engine/MatchConfig.js';

// Safe cross-environment requestAnimationFrame wrapper
const safeRequestAnimationFrame = (callback) => {
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    return window.requestAnimationFrame(callback);
  }
  return setTimeout(() => callback(performance.now()), 16);
};

class NodeNavigatorApp {
  constructor() {
    this.sessionState = 'IDLE'; // IDLE | RUNNING | GAME_OVER
    this.matchConfig = new MatchConfig();
    this.sprintDuration = 120;
    this.timeRemaining = 120;
    this.matchSeed = Math.floor(Math.random() * 900000) + 10000;

    this.lastFrameTime = 0;
    this.timerInterval = null;

    this.sound = new SoundSynth();
    this.particlesP1 = new ParticleSystem();
    this.particlesP2 = new ParticleSystem();

    this.p1 = {
      stageIndex: 1,
      board: null,
      solvedCount: 0,
      movesCount: 0,
      score: 0,
      progressPct: 0,
      isClearing: false,
      clearingTimer: 0
    };

    this.p2 = {
      stageIndex: 1,
      board: null,
      solvedCount: 0,
      movesCount: 0,
      score: 0,
      progressPct: 0,
      isClearing: false,
      clearingTimer: 0
    };

    this.initDOM();
    this.aiProfileKey = this.matchConfig.aiProfileKey;
    this.initRenderers();
    this.initInputs();
    this.initAISolver();
    this.initSetupDrawer();

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', () => this.handleResize());
    }
    this.handleResize();

    // Initial silent board render for idle view before user clicks Start
    this.loadStageForP1(1);
    this.loadStageForP2(1);

    safeRequestAnimationFrame((t) => this.renderLoop(t));
  }

  initDOM() {
    this.dom = {
      btnStart: document.getElementById('btn-start'),
      btnRestart: document.getElementById('btn-restart'),
      btnAudio: document.getElementById('btn-audio'),
      btnSetup: document.getElementById('btn-setup'),
      btnCloseDrawer: document.getElementById('btn-close-drawer'),
      btnLockSetup: document.getElementById('btn-lock-setup'),
      setupDrawer: document.getElementById('setup-drawer'),
      drawerBackdrop: document.getElementById('drawer-backdrop'),

      audioIcon: document.getElementById('audio-icon'),
      timerDisplay: document.getElementById('timer-display'),
      timerRing: document.getElementById('timer-ring'),
      aiSpeedSelect: document.getElementById('ai-speed-select'),
      seedBadge: document.getElementById('seed-badge'),

      // Drawer Pill & Toggle Elements
      sprintPills: document.querySelectorAll('#sprint-time-pills .segmented-btn'),
      targetPills: document.querySelectorAll('#target-mode-pills .segmented-btn'),
      toggleModMaster: document.getElementById('toggle-mod-master'),
      toggleModVoltage: document.getElementById('toggle-mod-voltage'),
      toggleModDiode: document.getElementById('toggle-mod-diode'),
      toggleModLogic: document.getElementById('toggle-mod-logic'),

      // P1 UI Elements
      p1Solved: document.getElementById('p1-solved'),
      p1Score: document.getElementById('p1-score'),
      p1Moves: document.getElementById('p1-moves'),
      p1LevelTag: document.getElementById('p1-level-tag'),
      p1ProgressFill: document.getElementById('p1-progress-fill'),
      p1ProgressPct: document.getElementById('p1-progress-pct'),
      p1TrayContainer: document.getElementById('p1-inventory-tray'),

      // P2 UI Elements
      p2Title: document.getElementById('p2-title'),
      p2Sub: document.getElementById('p2-sub'),
      p2Solved: document.getElementById('p2-solved'),
      p2Score: document.getElementById('p2-score'),
      p2Moves: document.getElementById('p2-moves'),
      p2Speed: document.getElementById('p2-speed'),
      p2LevelTag: document.getElementById('p2-level-tag'),
      p2ProgressFill: document.getElementById('p2-progress-fill'),
      p2ProgressPct: document.getElementById('p2-progress-pct'),
      p2TrayContainer: document.getElementById('p2-inventory-tray'),
      aiLogContent: document.getElementById('ai-log-content'),

      // Modal Elements
      resultsModal: document.getElementById('results-modal'),
      winnerBanner: document.getElementById('winner-banner'),
      winnerSub: document.getElementById('winner-sub'),
      resP1Solved: document.getElementById('res-p1-solved'),
      resP1Score: document.getElementById('res-p1-score'),
      resP1Moves: document.getElementById('res-p1-moves'),
      resP1Avg: document.getElementById('res-p1-avg'),

      resP2Name: document.getElementById('res-p2-name'),
      resP2Solved: document.getElementById('res-p2-solved'),
      resP2Score: document.getElementById('res-p2-score'),
      resP2Moves: document.getElementById('res-p2-moves'),
      resP2Speed: document.getElementById('res-p2-speed'),
      resP2Avg: document.getElementById('res-p2-avg'),
      deltaText: document.getElementById('delta-analysis-text')
    };

    // Events
    if (this.dom.btnStart) {
      this.dom.btnStart.addEventListener('click', () => {
        try { this.sound.playButton(); } catch (e) {}
        this.startMatch();
      });
    }

    if (this.dom.btnRestart) {
      this.dom.btnRestart.addEventListener('click', () => {
        try { this.sound.playButton(); } catch (e) {}
        if (this.dom.resultsModal) this.dom.resultsModal.style.display = 'none';
        this.startMatch();
      });
    }

    if (this.dom.btnAudio) {
      this.dom.btnAudio.addEventListener('click', () => {
        const isMuted = this.sound.toggleMute();
        if (this.dom.audioIcon) this.dom.audioIcon.textContent = isMuted ? '🔇' : '🔊';
      });
    }
  }

  initSetupDrawer() {
    const { btnSetup, btnCloseDrawer, btnLockSetup, setupDrawer, drawerBackdrop, aiSpeedSelect, sprintPills, targetPills } = this.dom;

    const openDrawer = () => {
      if (setupDrawer) setupDrawer.classList.add('open');
      if (drawerBackdrop) drawerBackdrop.classList.add('open');
    };

    const closeDrawer = () => {
      if (setupDrawer) setupDrawer.classList.remove('open');
      if (drawerBackdrop) drawerBackdrop.classList.remove('open');
    };

    if (btnSetup) btnSetup.addEventListener('click', openDrawer);
    if (btnCloseDrawer) btnCloseDrawer.addEventListener('click', closeDrawer);
    if (drawerBackdrop) drawerBackdrop.addEventListener('click', closeDrawer);

    if (aiSpeedSelect) {
      aiSpeedSelect.addEventListener('change', (e) => {
        this.matchConfig.aiProfileKey = e.target.value;
        this.aiProfileKey = e.target.value;
        if (this.aiSolver) {
          this.aiSolver.setProfile(this.aiProfileKey);
          this.updateP2HeaderTitles();
        }
      });
    }

    if (sprintPills) {
      sprintPills.forEach(btn => {
        btn.addEventListener('click', () => {
          sprintPills.forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          const dur = parseInt(btn.dataset.value, 10);
          this.matchConfig.sprintDuration = dur;
          this.sprintDuration = dur;
          this.timeRemaining = dur;
          this.updateTimerUI();
        });
      });
    }

    if (targetPills) {
      targetPills.forEach(btn => {
        btn.addEventListener('click', () => {
          targetPills.forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.matchConfig.targetMode = btn.dataset.value;
        });
      });
    }

    // Toggle Checkboxes
    const { toggleModMaster, toggleModVoltage, toggleModDiode, toggleModLogic } = this.dom;
    if (toggleModMaster) {
      toggleModMaster.addEventListener('change', (e) => {
        this.matchConfig.modifiers.enabled = e.target.checked;
      });
    }
    if (toggleModVoltage) {
      toggleModVoltage.addEventListener('change', (e) => {
        this.matchConfig.modifiers.voltageMatching = e.target.checked;
      });
    }
    if (toggleModDiode) {
      toggleModDiode.addEventListener('change', (e) => {
        this.matchConfig.modifiers.diodeGates = e.target.checked;
      });
    }
    if (toggleModLogic) {
      toggleModLogic.addEventListener('change', (e) => {
        this.matchConfig.modifiers.logicConduits = e.target.checked;
      });
    }

    if (btnLockSetup) {
      btnLockSetup.addEventListener('click', () => {
        try { this.sound.playButton(); } catch(e) {}
        closeDrawer();
        this.startMatch();
      });
    }
  }

  initRenderers() {
    this.canvasP1 = document.getElementById('p1-canvas');
    this.canvasP2 = document.getElementById('p2-canvas');

    this.rendererP1 = new CircuitRenderer(this.canvasP1, true);
    this.rendererP2 = new CircuitRenderer(this.canvasP2, false);
  }

  initInputs() {
    this.inputP1 = new OctaviusInput(this.canvasP1, this.dom.p1TrayContainer, {
      isP1: true,
      getCellBounds: () => this.rendererP1.getCellBounds(this.p1.board),
      onPlaceTile: (trayIdx, r, c) => this.handleP1PlaceTile(trayIdx, r, c),
      onRotateTile: (r, c, isCW) => this.handleP1RotateTile(r, c, isCW),
      onRemoveTile: (r, c) => this.handleP1RemoveTile(r, c),
      onSelectTrayItem: (idx) => { try { this.sound.playButton(); } catch(e) {} }
    });

    this.inputP2 = new OctaviusInput(this.canvasP2, this.dom.p2TrayContainer, {
      isP1: false,
      getCellBounds: () => this.rendererP2.getCellBounds(this.p2.board),
      onPlaceTile: (trayIdx, r, c) => this.handleP2PlaceTile(trayIdx, r, c),
      onRotateTile: (r, c, isCW) => this.handleP2RotateTile(r, c, isCW),
      onRemoveTile: (r, c) => this.handleP2RemoveTile(r, c),
      onSelectTrayItem: (idx) => { try { this.sound.playButton(); } catch(e) {} }
    });

    this.inputP1.isEnabled = false; // Locked until Match starts!
    this.inputP2.isEnabled = false;
  }

  initAISolver() {
    this.aiSolver = new AIPathTraceSolver(
      this.aiProfileKey,
      (msg, type) => this.appendAILog(msg, type),
      (status) => this.onAIMoveExecuted(status)
    );
    this.updateP2HeaderTitles();
  }

  updateP2HeaderTitles() {
    if (!this.aiSolver || !this.aiSolver.profile) return;
    const prof = this.aiSolver.profile;
    if (this.dom.p2Title) this.dom.p2Title.textContent = prof.name.toUpperCase();
    if (this.dom.p2Sub) this.dom.p2Sub.textContent = prof.sub;
    if (this.dom.resP2Name) this.dom.resP2Name.textContent = prof.name.toUpperCase();
    this.inputP2.isEnabled = (this.sessionState === 'RUNNING' && this.aiProfileKey === 'human2');
  }

  handleResize() {
    this.rendererP1.resize();
    this.rendererP2.resize();
  }

  startMatch() {
    this.matchSeed = Math.floor(Math.random() * 900000) + 10000;
    if (this.dom.seedBadge) this.dom.seedBadge.textContent = `SEED: #${this.matchSeed}`;

    this.sessionState = 'RUNNING';
    this.inputP1.isEnabled = true; // Unlock Player 1 input!

    this.timeRemaining = this.matchConfig.sprintDuration > 0 ? this.matchConfig.sprintDuration : 999;

    this.p1 = { stageIndex: 1, board: null, solvedCount: 0, movesCount: 0, score: 0, progressPct: 0, isClearing: false, clearingTimer: 0 };
    this.p2 = { stageIndex: 1, board: null, solvedCount: 0, movesCount: 0, score: 0, progressPct: 0, isClearing: false, clearingTimer: 0 };

    this.aiProfileKey = this.matchConfig.aiProfileKey;
    this.aiSolver.setProfile(this.aiProfileKey);
    this.updateP2HeaderTitles();

    this.updateP1UI();
    this.updateP2UI();

    this.loadStageForP1(1);
    this.loadStageForP2(1);
    if (this.sessionState !== 'RUNNING') return;

    if (this.timerInterval) clearInterval(this.timerInterval);
    if (this.matchConfig.sprintDuration > 0) {
      this.timerInterval = setInterval(() => this.tickTimer(), 1000);
    }
    this.updateTimerUI();

    if (this.dom.btnStart) this.dom.btnStart.textContent = '🔄 RESTART MATCH';

    this.aiSolver.start();
  }

  tickTimer() {
    if (this.sessionState !== 'RUNNING' || this.matchConfig.sprintDuration <= 0) return;

    this.timeRemaining--;
    this.updateTimerUI();

    if (this.timeRemaining <= 10 && this.timeRemaining > 0) {
      try { this.sound.playTimerTick(); } catch(e) {}
    }

    if (this.timeRemaining <= 0) {
      this.endMatch();
    }
  }

  updateTimerUI() {
    if (this.matchConfig.sprintDuration <= 0) {
      if (this.dom.timerDisplay) this.dom.timerDisplay.textContent = '∞';
      return;
    }

    if (this.dom.timerDisplay) this.dom.timerDisplay.textContent = this.timeRemaining;
    const progressPct = this.timeRemaining / this.sprintDuration;
    const dashoffset = 276.46 * (1 - progressPct);
    if (this.dom.timerRing) {
      this.dom.timerRing.style.strokeDashoffset = dashoffset;
      let className = 'timer-progress';
      if (this.timeRemaining <= 10) {
        className = 'timer-progress critical';
      } else if (this.timeRemaining <= 30) {
        className = 'timer-progress warning';
      }
      this.dom.timerRing.setAttribute('class', className);
    }
  }

  retryBoard() {
    this.sessionState = 'IDLE';
    this.inputP1.isEnabled = this.inputP2.isEnabled = false;
    clearInterval(this.timerInterval);
    this.aiSolver.stop();
    if (this.dom.btnStart) this.dom.btnStart.textContent = 'BOARD UNAVAILABLE • RETRY MATCH';
  }

  loadStageForP1(stageIndex) {
    this.p1.stageIndex = stageIndex;
    this.p1.board = CircuitGenerator.generateBoard(stageIndex, this.matchSeed, this.matchConfig);
    if (!this.p1.board) return this.retryBoard();

    const status = SignalPathFinder.evaluateConnectivity(this.p1.board);
    this.p1.progressPct = status.completionPct;

    if (this.dom.p1LevelTag) this.dom.p1LevelTag.textContent = `STAGE ${stageIndex.toString().padStart(2, '0')} // PCB #${this.matchSeed + stageIndex}`;
    this.renderInventoryTrayUI(this.dom.p1TrayContainer, this.p1.board, true);
    this.updateP1UI();
  }

  loadStageForP2(stageIndex) {
    this.p2.stageIndex = stageIndex;
    this.p2.board = CircuitGenerator.generateBoard(stageIndex, this.matchSeed, this.matchConfig);
    if (!this.p2.board) return this.retryBoard();

    const status = SignalPathFinder.evaluateConnectivity(this.p2.board);
    this.p2.progressPct = status.completionPct;

    if (this.dom.p2LevelTag) this.dom.p2LevelTag.textContent = `STAGE ${stageIndex.toString().padStart(2, '0')} // PCB #${this.matchSeed + stageIndex}`;
    this.renderInventoryTrayUI(this.dom.p2TrayContainer, this.p2.board, false);
    this.aiSolver.loadBoard(this.p2.board);
    this.updateP2UI();
  }

  renderInventoryTrayUI(container, board, isP1 = true) {
    if (!container || !board) return;
    container.innerHTML = '';

    board.inventoryTray.forEach((tile, idx) => {
      const slot = document.createElement('div');
      slot.className = `tray-slot ${tile.type === 'EMPTY' ? 'empty' : ''}`;
      slot.dataset.index = idx;

      const numBadge = document.createElement('span');
      numBadge.className = 'tray-slot-num';
      numBadge.textContent = idx + 1;
      slot.appendChild(numBadge);

      const canvas = document.createElement('canvas');
      canvas.width = 40;
      canvas.height = 40;
      canvas.className = 'tray-slot-icon';
      slot.appendChild(canvas);

      CircuitRenderer.renderTrayIcon(canvas, tile);

      if (isP1) {
        slot.addEventListener('click', () => {
          if (this.sessionState !== 'RUNNING' || this.p1.isClearing) return;
          if (tile.type !== 'EMPTY') {
            this.inputP1.setSelectedTrayIndex(idx);
            try { this.sound.playButton(); } catch(e) {}
          }
        });
      }

      container.appendChild(slot);
    });
  }

  handleP1PlaceTile(trayIndex, row, col) {
    if (this.sessionState !== 'RUNNING' || this.p1.isClearing || !this.p1.board) return;

    const placed = this.p1.board.placeFromTray(trayIndex, row, col);
    if (placed) {
      try { this.sound.playConnect(); } catch(e) {}
      this.p1.movesCount++;
      this.inputP1.setSelectedTrayIndex(-1);

      this.renderInventoryTrayUI(this.dom.p1TrayContainer, this.p1.board, true);

      const status = SignalPathFinder.evaluateConnectivity(this.p1.board);
      this.p1.progressPct = status.completionPct;

      if (status.isComplete) {
        this.onP1StageCleared();
      }
      this.updateP1UI();
    }
  }

  handleP1RotateTile(row, col, isCW = true) {
    if (this.sessionState !== 'RUNNING' || this.p1.isClearing || !this.p1.board) return;

    const rotated = this.p1.board.rotateBoardTile(row, col, isCW);
    if (rotated) {
      try { this.sound.playRotate(); } catch(e) {}
      this.p1.movesCount++;

      const status = SignalPathFinder.evaluateConnectivity(this.p1.board);
      this.p1.progressPct = status.completionPct;

      if (status.isComplete) {
        this.onP1StageCleared();
      }
      this.updateP1UI();
    }
  }

  handleP1RemoveTile(row, col) {
    if (this.sessionState !== 'RUNNING' || this.p1.isClearing || !this.p1.board) return;

    const removed = this.p1.board.removeFromBoardToTray(row, col);
    if (removed) {
      try { this.sound.playButton(); } catch(e) {}
      this.p1.movesCount++;
      this.renderInventoryTrayUI(this.dom.p1TrayContainer, this.p1.board, true);

      const status = SignalPathFinder.evaluateConnectivity(this.p1.board);
      this.p1.progressPct = status.completionPct;
      this.updateP1UI();
    }
  }

  handleP2PlaceTile(trayIndex, row, col) {
    if (this.sessionState !== 'RUNNING' || this.p2.isClearing || !this.p2.board || this.aiProfileKey !== 'human2') return;

    const placed = this.p2.board.placeFromTray(trayIndex, row, col);
    if (placed) {
      try { this.sound.playConnect(); } catch(e) {}
      this.p2.movesCount++;
      this.renderInventoryTrayUI(this.dom.p2TrayContainer, this.p2.board, false);

      const status = SignalPathFinder.evaluateConnectivity(this.p2.board);
      this.p2.progressPct = status.completionPct;

      if (status.isComplete) this.onP2StageCleared();
      this.updateP2UI();
    }
  }

  handleP2RotateTile(row, col, isCW = true) {
    if (this.sessionState !== 'RUNNING' || this.p2.isClearing || !this.p2.board || this.aiProfileKey !== 'human2') return;

    const rotated = this.p2.board.rotateBoardTile(row, col, isCW);
    if (rotated) {
      try { this.sound.playRotate(); } catch(e) {}
      this.p2.movesCount++;

      const status = SignalPathFinder.evaluateConnectivity(this.p2.board);
      this.p2.progressPct = status.completionPct;

      if (status.isComplete) this.onP2StageCleared();
      this.updateP2UI();
    }
  }

  handleP2RemoveTile(row, col) {
    if (this.sessionState !== 'RUNNING' || this.p2.isClearing || !this.p2.board || this.aiProfileKey !== 'human2') return;

    const removed = this.p2.board.removeFromBoardToTray(row, col);
    if (removed) {
      try { this.sound.playButton(); } catch(e) {}
      this.p2.movesCount++;
      this.renderInventoryTrayUI(this.dom.p2TrayContainer, this.p2.board, false);

      const status = SignalPathFinder.evaluateConnectivity(this.p2.board);
      this.p2.progressPct = status.completionPct;
      this.updateP2UI();
    }
  }

  onAIMoveExecuted(status) {
    this.p2.movesCount++;
    this.p2.progressPct = status.completionPct;

    this.renderInventoryTrayUI(this.dom.p2TrayContainer, this.p2.board, false);

    if (status.isComplete) {
      this.onP2StageCleared();
    }
    this.updateP2UI();
  }

  onP1StageCleared() {
    if (this.p1.isClearing) return;
    try { this.sound.playStageClear(); } catch(e) {}
    this.p1.isClearing = true;
    this.p1.clearingTimer = 2.5; // 2.5 second victory pause

    this.p1.solvedCount++;
    this.p1.score += 1000 + Math.max(0, 500 - this.p1.movesCount * 25);
    this.updateP1UI();
  }

  onP2StageCleared() {
    if (this.p2.isClearing) return;
    try { this.sound.playStageClear(); } catch(e) {}
    this.p2.isClearing = true;
    this.p2.clearingTimer = 2.5; // 2.5 second victory pause

    this.p2.solvedCount++;
    this.p2.score += 1000 + Math.max(0, 500 - this.p2.movesCount * 25);
    this.updateP2UI();
  }

  updateP1UI() {
    if (this.dom.p1Solved) this.dom.p1Solved.textContent = this.p1.solvedCount;
    if (this.dom.p1Score) this.dom.p1Score.textContent = this.p1.score.toString().padStart(4, '0');
    if (this.dom.p1Moves) this.dom.p1Moves.textContent = this.p1.movesCount;
    if (this.dom.p1ProgressFill) this.dom.p1ProgressFill.style.width = `${this.p1.progressPct}%`;
    if (this.dom.p1ProgressPct) this.dom.p1ProgressPct.textContent = `${this.p1.progressPct}%`;
  }

  updateP2UI() {
    if (this.dom.p2Solved) this.dom.p2Solved.textContent = this.p2.solvedCount;
    if (this.dom.p2Score) this.dom.p2Score.textContent = this.p2.score.toString().padStart(4, '0');
    if (this.dom.p2Moves) this.dom.p2Moves.textContent = this.p2.movesCount;

    if (this.aiSolver && this.aiSolver.profile) {
      const prof = this.aiSolver.profile;
      if (this.dom.p2Speed) this.dom.p2Speed.textContent = prof.moveIntervalMs > 0 ? `${prof.moveIntervalMs} ms` : 'MANUAL';
    }

    if (this.dom.p2ProgressFill) this.dom.p2ProgressFill.style.width = `${this.p2.progressPct}%`;
    if (this.dom.p2ProgressPct) this.dom.p2ProgressPct.textContent = `${this.p2.progressPct}%`;
  }

  appendAILog(msg, type = 'info') {
    if (!this.dom.aiLogContent) return;
    const div = document.createElement('div');
    div.textContent = msg;
    if (type === 'active') div.className = 'log-active';
    if (type === 'solve') div.className = 'log-solve';

    this.dom.aiLogContent.insertBefore(div, this.dom.aiLogContent.firstChild);
    if (this.dom.aiLogContent.children.length > 7) {
      this.dom.aiLogContent.removeChild(this.dom.aiLogContent.lastChild);
    }
  }

  endMatch() {
    this.sessionState = 'GAME_OVER';
    this.inputP1.isEnabled = false; // Lock P1 input
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.aiSolver.stop();

    if (this.dom.btnStart) this.dom.btnStart.textContent = '▶ START MATCH';

    if (this.dom.resP1Solved) this.dom.resP1Solved.textContent = this.p1.solvedCount;
    if (this.dom.resP1Score) this.dom.resP1Score.textContent = this.p1.score;
    if (this.dom.resP1Moves) this.dom.resP1Moves.textContent = this.p1.movesCount;
    if (this.dom.resP1Avg) this.dom.resP1Avg.textContent = this.p1.solvedCount > 0 ? `${(this.sprintDuration / this.p1.solvedCount).toFixed(1)}s` : 'N/A';

    if (this.dom.resP2Solved) this.dom.resP2Solved.textContent = this.p2.solvedCount;
    if (this.dom.resP2Score) this.dom.resP2Score.textContent = this.p2.score;
    if (this.dom.resP2Moves) this.dom.resP2Moves.textContent = this.p2.movesCount;
    if (this.aiSolver && this.aiSolver.profile && this.dom.resP2Speed) {
      this.dom.resP2Speed.textContent = `${this.aiSolver.profile.moveIntervalMs} ms`;
    }
    if (this.dom.resP2Avg) this.dom.resP2Avg.textContent = this.p2.solvedCount > 0 ? `${(this.sprintDuration / this.p2.solvedCount).toFixed(1)}s` : 'N/A';

    if (this.dom.winnerBanner && this.dom.deltaText) {
      if (this.p1.solvedCount > this.p2.solvedCount || (this.p1.solvedCount === this.p2.solvedCount && this.p1.score >= this.p2.score)) {
        this.dom.winnerBanner.textContent = 'HUMAN OPERATOR VICTORIOUS';
        this.dom.winnerBanner.style.color = '#00f3ff';
        this.dom.deltaText.textContent = `Human Operator outperformed ${this.aiSolver.profile.name} by restoring ${this.p1.solvedCount - this.p2.solvedCount} more circuit boards!`;
      } else {
        this.dom.winnerBanner.textContent = `${this.aiSolver.profile.name.toUpperCase()} VICTORIOUS`;
        this.dom.winnerBanner.style.color = '#ff0055';
        const speedRatio = this.p1.solvedCount > 0 ? (this.p2.solvedCount / this.p1.solvedCount).toFixed(1) : '∞';
        this.dom.deltaText.textContent = `${this.aiSolver.profile.name} completed PCB repairs ${speedRatio}x faster with ${this.p2.solvedCount} circuit boards restored.`;
      }
    }

    if (this.dom.resultsModal) this.dom.resultsModal.style.display = 'flex';
  }

  renderLoop(timestamp) {
    const dt = this.lastFrameTime ? Math.min(0.05, (timestamp - this.lastFrameTime) / 1000) : 0.016;
    this.lastFrameTime = timestamp;

    if (this.sessionState === 'RUNNING') {
      // 1. P1 Victory Pause Timer
      if (this.p1.isClearing) {
        this.p1.clearingTimer -= dt;
        const { startX, startY, cellSize } = this.rendererP1.getCellBounds(this.p1.board);
        this.particlesP1.spawnBurst(startX + 2 * cellSize, startY + 2 * cellSize, 2, '#00ff88');

        if (this.p1.clearingTimer <= 0) {
          this.p1.isClearing = false;
          this.p1.clearingTimer = 0;
          this.loadStageForP1(this.p1.stageIndex + 1);
        }
      }

      // 2. P2 Victory Pause Timer & AI Solver Pause
      if (this.p2.isClearing) {
        this.p2.clearingTimer -= dt;
        const { startX, startY, cellSize } = this.rendererP2.getCellBounds(this.p2.board);
        this.particlesP2.spawnBurst(startX + 2 * cellSize, startY + 2 * cellSize, 2, '#ff0055');

        if (this.p2.clearingTimer <= 0) {
          this.p2.isClearing = false;
          this.p2.clearingTimer = 0;
          this.loadStageForP2(this.p2.stageIndex + 1);
        }
      } else {
        // AI Solver updates ONLY when P2 is not in victory pause!
        this.aiSolver.update(timestamp);
      }
    }

    this.rendererP1.render(this.p1.board, this.particlesP1, dt, this.p1.isClearing);
    this.rendererP2.render(this.p2.board, this.particlesP2, dt, this.p2.isClearing);

    safeRequestAnimationFrame((t) => this.renderLoop(t));
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    window.app = new NodeNavigatorApp();
  });
}
