export const TARGET_MODES = {
  SINGLE: 'single',
  DUAL: 'dual',
  MULTI: 'multi',
  PROGRESSIVE: 'progressive'
};

export class MatchConfig {
  constructor() {
    this.aiProfileKey = 'quantum';
    this.sprintDuration = 120; // 60, 120, 180, 300, 0 (Endless)
    this.targetMode = TARGET_MODES.SINGLE;
    this.modifiers = {
      enabled: false,
      voltageMatching: false,
      diodeGates: false,
      logicConduits: false
    };
  }

  getGridDimensions(stageIndex = 1) {
    let mode = this.targetMode;
    if (mode === TARGET_MODES.PROGRESSIVE) {
      if (stageIndex <= 1) mode = TARGET_MODES.SINGLE;
      else if (stageIndex <= 3) mode = TARGET_MODES.DUAL;
      else mode = TARGET_MODES.MULTI;
    }

    if (mode === TARGET_MODES.MULTI || this.modifiers.enabled) {
      return { rows: 7, cols: 7 };
    } else if (mode === TARGET_MODES.DUAL) {
      return { rows: 6, cols: 6 };
    }
    return { rows: 5, cols: 5 };
  }

  getTargetCount(stageIndex = 1) {
    let mode = this.targetMode;
    if (mode === TARGET_MODES.PROGRESSIVE) {
      if (stageIndex <= 1) return 1;
      if (stageIndex <= 3) return 2;
      return 3;
    }

    switch (mode) {
      case TARGET_MODES.DUAL: return 2;
      case TARGET_MODES.MULTI: return 3;
      case TARGET_MODES.SINGLE:
      default: return 1;
    }
  }
}
