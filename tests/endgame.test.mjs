import test from 'node:test';
import assert from 'node:assert/strict';
import { createTowerTrial, towerSteps, towerMarks, towerLight } from '../lib/towerTrial.js';
import { createMirrorPuzzle, mirrorShards, fitsMirrorShard, stepEscapingShard, finalMirrorCombination } from '../lib/mirrorPuzzle.js';
import { initialSession, advanceSession } from '../lib/levelSession.js';
import { emptyProgress, completeProgress, checkpointProgress, collectedClues, mergeProgress } from '../lib/progressModel.js';
import { canVisitLevel, levels } from '../data/levels.js';

test('tower paths remain traversable, avoid burned stones and vary across journeys', () => {
  for (let seed = 1; seed <= 100; seed++) for (let stage = 0; stage < 3; stage++) {
    const trial = createTowerTrial(seed, stage);
    assert.equal(trial.path.length, towerSteps[stage] + 1);
    assert.equal(new Set(trial.path.map(p => `${p.x},${p.y}`)).size, trial.path.length);
    trial.path.forEach((point, index) => {
      assert.ok(point.x >= 0 && point.x < 6 && point.y >= 0 && point.y < 6);
      if (index) assert.equal(Math.abs(point.x - trial.path[index - 1].x) + Math.abs(point.y - trial.path[index - 1].y), 1);
      assert.ok(![...trial.burned, ...trial.obstacles].some(p => p.x === point.x && p.y === point.y));
    });
    assert.equal(new Set(trial.order.map(rune => rune.id)).size, 4);
    assert.deepEqual(trial, createTowerTrial(seed, stage));
    const previewEnd = 9200 + stage * 2000;
    assert.equal(towerLight(previewEnd - 1, stage).mode, 'preview');
    assert.equal(towerLight(previewEnd, stage).mode, 'walk');
    assert.equal(towerLight(previewEnd + 9000, stage).mode, 'warning');
    assert.equal(towerLight(previewEnd + 10500, stage).mode, 'fire');
  }
  assert.notDeepEqual(createTowerTrial(1, 2).order, createTowerTrial(2, 2).order);
});

test('a wrong final tower rune restores only its sector and preserves its memorized order', () => {
  const rules = { phases: 3, attempts: 3, marksByStage: towerMarks, resetOnWrong: true };
  let state = advanceSession(initialSession(2), { type: 'start', seed: 49 }, rules);
  const order = createTowerTrial(state.seed, state.stage).order;
  for (let i = 0; i < 16; i++) state = advanceSession(state, { type: 'correct' }, rules);
  state = advanceSession(state, { type: 'wrong' }, rules);
  assert.equal(state.stage, 2);
  assert.equal(state.marks, 0);
  assert.equal(state.failures, 1);
  assert.deepEqual(createTowerTrial(state.seed, state.stage).order, order);
});

test('shards start apart, require manual orientation and have bounded spring movement', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const puzzle = createMirrorPuzzle(seed);
    assert.equal(puzzle.targets.filter(p => p.real).length, 4);
    assert.equal(puzzle.targets.filter(p => !p.real).length, 4);
    for (const piece of puzzle.pieces) {
      assert.ok(!fitsMirrorShard(piece.id, piece.id, piece.turn));
      assert.ok(fitsMirrorShard(piece.id, piece.id, 0));
      assert.ok(!fitsMirrorShard(piece.id, 'false-slot', 0));
      for (const other of puzzle.pieces.filter(p => p !== piece)) {
        assert.ok(Math.hypot(piece.x - other.x, piece.y - other.y) > .5);
      }
    }
    for (const piece of puzzle.pieces) {
      for (let i = 0; i < 1000; i++) stepEscapingShard(piece, null, .016);
      assert.ok(piece.x >= .09 && piece.x <= .91 && piece.y >= .09 && piece.y <= .91);
      for (let i = 0; i < 300; i++) stepEscapingShard(piece, { x: .5, y: .5 }, .016);
      assert.ok(Math.hypot(piece.x - .5, piece.y - .5) < .001);
      const still = { ...piece };
      stepEscapingShard(piece, null, .016, true);
      assert.equal(piece.x, still.x);
      assert.equal(piece.y, still.y);
    }
    const solution = puzzle.code.map(id => mirrorShards.findIndex(p => p.id === id));
    assert.ok(finalMirrorCombination(puzzle.code, solution, 3, true, true));
    assert.ok(!finalMirrorCombination(puzzle.code, solution, 3, true, false));
    assert.ok(!finalMirrorCombination(puzzle.code, solution, 2, true, true));
    assert.ok(!finalMirrorCombination(puzzle.code, solution, 3, false, true));
    assert.ok(!finalMirrorCombination(puzzle.code, puzzle.dials, 3, true, true));
  }
});

test('tower to mirror progression and all four mirror checkpoints reset to the initial book', () => {
  let progress = emptyProgress();
  for (const id of ['luciernagas', 'pantano', 'bosque', 'guardias', 'duloc']) progress = completeProgress(progress, id);
  assert.equal(canVisitLevel('torre', progress.completedLevels), true);
  assert.equal(canVisitLevel('castillo', progress.completedLevels), false);
  progress = completeProgress(progress, 'torre');
  for (let stage = 1; stage < 4; stage++) progress = checkpointProgress(progress, 'castillo', stage);
  assert.deepEqual(progress.checkpoints, { castillo: 3 });
  progress = completeProgress(progress, 'castillo');
  assert.equal(progress.completedLevels.length, 7);
  assert.equal(collectedClues(progress).length, 3);
  assert.equal(completeProgress(progress, 'castillo'), progress);
  const reset = emptyProgress(100, true);
  assert.deepEqual(mergeProgress(progress, reset), reset);
  assert.deepEqual(collectedClues(reset), []);
  assert.deepEqual(levels.filter(l => canVisitLevel(l.id, reset.completedLevels)).map(l => l.id), ['luciernagas']);
});
