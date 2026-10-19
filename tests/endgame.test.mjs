import test from 'node:test';
import assert from 'node:assert/strict';
import { createFirePuzzle, traceDragonFire, acceptsDragonFire, reflectFire, firstFirePreview, fireMarks, fireShieldHints, shieldPreviewSegments } from '../lib/dragonFire.js';
import { createMirrorPuzzle, fitsMirrorShard, stepEscapingShard } from '../lib/mirrorPuzzle.js';
import { initialSession, advanceSession } from '../lib/levelSession.js';
import { emptyProgress, completeProgress, checkpointProgress, collectedClues, mergeProgress, normalizeProgress } from '../lib/progressModel.js';
import { canVisitLevel, levels } from '../data/levels.js';

function aim(puzzle, target) {
  const points = [puzzle.source, ...puzzle.shields, puzzle.braziers[target]];
  return Object.fromEntries(puzzle.shields.map((shield, i) => {
    const before = points[i], after = points[i + 2];
    return [shield.id, ((Math.atan2(shield.y - before.y, shield.x - before.x) + Math.atan2(after.y - shield.y, after.x - shield.x)) * 90 / Math.PI + 180) % 180];
  }));
}

test('all three forges have a physical solution with every shield and their ordered braziers', () => {
  for (let seed = 1; seed <= 30; seed++) for (let stage = 0; stage < 3; stage++) {
    const puzzle = createFirePuzzle(seed, stage);
    assert.equal(puzzle.shields.length, [1, 3, 4][stage]);
    assert.equal(puzzle.braziers.length, stage + 1);
    for (let target = 0; target < puzzle.braziers.length; target++) {
      const result = traceDragonFire(puzzle, aim(puzzle, target));
      assert.ok(acceptsDragonFire(puzzle, result, target));
      assert.equal(result.shieldIds.length, puzzle.shields.length);
      if (target > 0) assert.ok(!acceptsDragonFire(puzzle, result, target - 1));
      const preview = firstFirePreview(result);
      assert.ok(Math.hypot(preview.to.x - preview.from.x, preview.to.y - preview.from.y) <= 90.001);
    }
  }
});

test('reflection follows the shield angle, stones block fire, and bad angles do not snap to a solution', () => {
  const north = reflectFire({ x: 1, y: 0 }, 135);
  assert.ok(Math.abs(north.x) < 1e-10 && Math.abs(north.y + 1) < 1e-10);
  const puzzle = createFirePuzzle(42, 2);
  const missed = traceDragonFire(puzzle, Object.fromEntries(puzzle.shields.map(s => [s.id, 0])));
  assert.equal(missed.stopped, 'stone');
  assert.ok(!acceptsDragonFire(puzzle, missed, 0));
  const angles = aim(puzzle, 0);
  angles['shield-3'] += 15;
  assert.ok(!acceptsDragonFire(puzzle, traceDragonFire(puzzle, angles), 0));
});

test('every shield has separate entry and exit guides while the live ray stays chained', () => {
  for (let stage = 0; stage < 3; stage++) {
    const puzzle = createFirePuzzle(31, stage);
    const angles = aim(puzzle, 0);
    const guides = shieldPreviewSegments(puzzle, angles);
    assert.deepEqual(guides.map(guide => guide.id), puzzle.shields.map(shield => shield.id));
    for (const guide of guides) for (const segment of [guide.incoming, guide.outgoing]) {
      assert.ok(Math.abs(Math.hypot(segment.to.x - segment.from.x, segment.to.y - segment.from.y) - 90) < 1e-7);
    }
    const trace = traceDragonFire(puzzle, angles);
    assert.equal(trace.segments.length, puzzle.shields.length + 1);
    assert.deepEqual(trace.segments[0].from, puzzle.source);
    assert.equal(trace.targetId, puzzle.braziers[0].id);
    if (stage > 0) {
      const changed = { ...angles, [puzzle.shields[1].id]: (angles[puzzle.shields[1].id] + 15) % 180 };
      const rotated = shieldPreviewSegments(puzzle, changed);
      assert.deepEqual(rotated[0], guides[0]);
      assert.deepEqual(rotated[1].incoming, guides[1].incoming);
      assert.notDeepEqual(rotated[1].outgoing, guides[1].outgoing);
      for (let index = 2; index < guides.length; index++) assert.deepEqual(rotated[index], guides[index]);
    }
  }
});

test('requested shield hints match each actual outgoing reflection for all braziers', () => {
  for (let stage = 0; stage < 3; stage++) {
    const puzzle = createFirePuzzle(19, stage);
    for (let target = 0; target < puzzle.braziers.length; target++) {
      const hints = fireShieldHints(puzzle, target);
      assert.equal(hints.length, puzzle.shields.length);
      const angles = Object.fromEntries(hints.map(hint => [hint.id, hint.angle]));
      const trace = traceDragonFire(puzzle, angles);
      assert.ok(acceptsDragonFire(puzzle, trace, target));
      for (let index = 0; index < hints.length; index++) {
        const segment = trace.segments[index + 1];
        const angle = Math.atan2(segment.to.y - segment.from.y, segment.to.x - segment.from.x);
        const arrows = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
        assert.equal(hints[index].arrow, arrows[(Math.round(angle * 4 / Math.PI) + 8) % 8]);
      }
    }
  }
});

test('a failed burst resets only the current forge and extinguishes its already lit braziers', () => {
  const rules = { phases: 3, attempts: 3, marksByStage: fireMarks, resetOnWrong: true };
  let state = advanceSession(initialSession(2), { type: 'start', seed: 49 }, rules);
  state = advanceSession(state, { type: 'correct' }, rules);
  state = advanceSession(state, { type: 'wrong' }, rules);
  assert.equal(state.stage, 2);
  assert.equal(state.marks, 0);
  assert.equal(state.failures, 1);
  for (let i = 0; i < 3; i++) state = advanceSession(state, { type: 'correct' }, rules);
  assert.equal(state.status, 'complete');
  assert.equal(advanceSession(state, { type: 'correct' }, rules), state);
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

  }
});

test('tower to mirror progression and three mirror phases reset to the initial book', () => {
  let progress = emptyProgress();
  for (const id of ['luciernagas', 'pantano', 'bosque', 'guardias', 'duloc']) progress = completeProgress(progress, id);
  assert.equal(canVisitLevel('torre', progress.completedLevels), true);
  assert.equal(canVisitLevel('castillo', progress.completedLevels), false);
  progress = completeProgress(progress, 'torre');
  for (let stage = 1; stage < 3; stage++) progress = checkpointProgress(progress, 'castillo', stage);
  assert.deepEqual(progress.checkpoints, { castillo: 2 });
  progress = completeProgress(progress, 'castillo');
  assert.equal(progress.completedLevels.length, 7);
  assert.equal(collectedClues(progress).length, 3);
  assert.equal(completeProgress(progress, 'castillo'), progress);
  const reset = emptyProgress(100, true);
  assert.deepEqual(mergeProgress(progress, reset), reset);
  assert.deepEqual(collectedClues(reset), []);
  assert.deepEqual(levels.filter(l => canVisitLevel(l.id, reset.completedLevels)).map(l => l.id), ['luciernagas']);
});

test('saves at the retired fourth phase resume at phase three without granting completion', () => {
  const saved = { ...emptyProgress(), completedLevels: levels.slice(0, 6).map(l => l.id), checkpoints: { castillo: 3 } };
  const normalized = normalizeProgress(saved);
  assert.deepEqual(normalized.checkpoints, { castillo: 2 });
  assert.equal(normalized.completedLevels.length, 6);
  assert.equal(levels.find(l => l.id === 'castillo').phases, 3);
});
