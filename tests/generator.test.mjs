import test from 'node:test';
import assert from 'node:assert/strict';
import { CircuitGenerator as G } from '../src/engine/CircuitGenerator.js';
import { TILE_TYPES } from '../src/engine/CircuitTiles.js';
import { MatchConfig } from '../src/engine/MatchConfig.js';
import { SignalPathFinder as Finder } from '../src/engine/SignalPathFinder.js';

test('exhaustion never drops settings or returns an unchecked board', t => {
  const config = new MatchConfig();
  const valid = G.generateBoard(1, 42, config);
  assert.ok(valid);
  let count = 0;
  t.mock.method(G, '_attemptGenerate', (stage, seed, options) => {
    assert.equal(options, config);
    return ++count <= 100 ? null : valid;
  });
  const check = t.mock.method(Finder, 'evaluateConnectivity', () => ({isComplete:false}));
  assert.equal(G.generateBoard(1, 42, config), null);
  assert.equal(count, 101);
  assert.equal(check.mock.callCount(), 1);
});

test('same seed gives equal layouts across game modes', () => {
  const config = new MatchConfig();
  const layout = board => JSON.stringify(board, (k,v) => k === 'id' ? undefined : v);
  for (const mode of ['single','dual','multi','progressive']) {
    config.targetMode = mode;
    for (let seed=1; seed<=30; seed++) {
      const board = G.generateBoard(4, seed, config);
      assert.ok(board);
      assert.equal(board.rows, config.getGridDimensions(4).rows);
      assert.equal(layout(board), layout(G.generateBoard(4, seed, config)));
    }
  }
});

test('all requested outputs are real tiles powered by the supplied pieces', () => {
  const config = new MatchConfig();
  config.modifiers.enabled = config.modifiers.voltageMatching = true;
  for (const mode of ['single','dual','multi','progressive']) {
    config.targetMode = mode;
    for (const stage of [1, 2, 4]) {
      for (let seed=1; seed<=20; seed++) {
        const b = G.generateBoard(stage, seed, config);
        assert.ok(b);
        assert.equal(b.targetPositions.length, config.getTargetCount(stage));
        b.inventoryTray.forEach((tile, index) => {
          if (tile.solutionRow !== undefined)
            assert.ok(b.placeFromTray(index, tile.solutionRow, tile.solutionCol));
        });
        for (const tile of b.grid.flat()) {
          if (tile.solutionRotation !== undefined) tile.rotation = tile.solutionRotation;
        }
        assert.ok(Finder.evaluateConnectivity(b).isComplete);
        for (const t of b.targetPositions) {
          const tile = b.getTile(t.row, t.col);
          assert.equal(tile.type, TILE_TYPES.TARGET_OUTPUT);
          assert.equal(tile.targetId, t.targetId);
          assert.equal(tile.voltage, t.requiredVoltage);
        }
      }
    }
  }
});
