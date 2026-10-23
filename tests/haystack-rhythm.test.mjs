import test from 'node:test';
import assert from 'node:assert/strict';
import { createHaystack, brushHay, canInspectHay, hayTargets, stitchFor, stitchProgress } from '../lib/haystackPuzzle.js';
import { createRhythmChart, ForestRhythm } from '../lib/forestRhythm.js';
import { initialSession, advanceSession } from '../lib/levelSession.js';

test('hay has one needle with stable fair clues; taps alone cannot uncover it', () => {
  const positions = new Set();
  for (let seed = 1; seed < 30; seed++) {
    const hay = createHaystack(seed); assert.equal(hay.length, 12);
    assert.equal(hay.filter(o => o.kind === 'needle').length, 1);
    positions.add(hay.findIndex(o => o.kind === 'needle'));
  }
  assert.ok(positions.size > 3);
  let exposure = Array(12).fill(0);
  for (let i = 0; i < 100; i++) exposure = brushHay(exposure, -1, .016);
  assert.equal(canInspectHay(exposure, 3), false);
  for (let i = 0; i < 100; i++) exposure = brushHay(exposure, 3, .016);
  assert.equal(canInspectHay(exposure, 3), true);
  assert.equal(canInspectHay(exposure, 2), false);
  const before = exposure[3]; exposure = brushHay(exposure, -1, .2);
  assert.ok(exposure[3] < before && canInspectHay(exposure, 3));
});

test('stitches require tracing their actual corridor, and the needle plus two seams award only at the end', () => {
  const rules = { phases: 3, attempts: 3, marksByStage: hayTargets };
  let session = advanceSession(initialSession(), { type: 'start', seed: 3 }, rules);
  session = advanceSession(session, { type: 'correct' }, rules);
  assert.equal(session.stage, 1); assert.equal(session.status, 'checkpoint');
  session = advanceSession(session, { type: 'continue' }, rules);
  for (let stage = 1; stage <= 2; stage++) {
    for (let index = 0; index < hayTargets[stage]; index++) {
      const stitch = stitchFor(stage, index);
      assert.equal(stitchProgress(stitch, { x: stitch.endX, y: stitch.endY }).progress, 1);
      assert.equal(stitchProgress(stitch, { x: 0, y: 0 }).inside, false);
      session = advanceSession(session, { type: 'correct' }, rules);
    }
    if (stage === 1) session = advanceSession(session, { type: 'continue' }, rules);
  }
  assert.equal(session.status, 'complete');
  assert.equal(advanceSession(session, { type: 'correct' }, rules), session);
});

test('three seam errors retain the needle and preceding saved stages', () => {
  const rules = { phases: 3, attempts: 3, marksByStage: hayTargets };
  let state = advanceSession(initialSession(2), { type: 'start', seed: 5 }, rules);
  state = advanceSession(state, { type: 'correct' }, rules);
  for (let i = 0; i < 3; i++) state = advanceSession(state, { type: 'wrong' }, rules);
  assert.equal(state.stage, 2); assert.equal(state.marks, 0); assert.equal(state.status, 'playing');
});

function playChart(stage, frameStep) {
  const chart = createRhythmChart(34, stage), game = new ForestRhythm(chart);
  let frame = 0;
  const timeline = chart.notes.flatMap(n => [{ at: n.at + 25, down: true, lane: n.lane }, { at: n.at + Math.max(65, n.duration + 35), down: false, lane: n.lane }]).sort((a, b) => a.at - b.at);
  for (const event of timeline) {
    while (frame + frameStep < event.at) { frame += frameStep; game.tick(frame); }
    game[event.down ? 'down' : 'up'](event.lane, event.at);
    frame = event.at;
  }
  game.tick(chart.end + 100);
  return game;
}
test('all three complete rhythm charts accept precise input at 10, 30 and 120 FPS, including held notes', () => {
  for (let stage = 0; stage < 3; stage++) for (const frame of [100, 33, 8]) {
    const game = playChart(stage, frame);
    assert.equal(game.hits, game.chart.notes.length); assert.equal(game.misses, 0); assert.equal(game.finished, true);
  }
  assert.ok(createRhythmChart(34, 2).notes.some(n => n.duration > 0));
  assert.notDeepEqual(createRhythmChart(34, 1), createRhythmChart(35, 1));
});

test('random presses, early hold release and missed notes cannot complete the forest', () => {
  const chart = createRhythmChart(22, 2), game = new ForestRhythm(chart);
  const first = chart.notes[0];
  game.down((first.lane + 1) % 4, first.at); game.up((first.lane + 1) % 4, first.at + 20);
  game.tick(first.at + chart.window + 1);
  game.down(first.lane, first.at + 500);
  assert.equal(game.failed, true); assert.equal(game.finished, false);
  const hold = chart.notes.find(n => n.duration);
  const held = new ForestRhythm({ ...chart, notes: [{ ...hold, id: 0 }] });
  held.down(hold.lane, hold.at); held.down(hold.lane, hold.at + 10);
  assert.equal(held.misses, 0);
  held.up(hold.lane, hold.at + 150);
  assert.equal(held.hits, 0); assert.equal(held.misses, 1);
});

test('pausing a hold replays it without a penalty; failing a later rhythm only restarts that checkpoint', () => {
  const chart = createRhythmChart(18, 2), note = chart.notes.find(n => n.duration);
  const game = new ForestRhythm({ ...chart, notes: [{ ...note, id: 0 }] });
  game.down(note.lane, note.at);
  const time = game.suspend(note.at + 400);
  assert.ok(time < note.at); assert.equal(game.states[0], 'pending'); assert.equal(game.misses, 0);
  game.down(note.lane, note.at); game.up(note.lane, note.at + note.duration); game.tick(chart.end);
  assert.equal(game.hits, 1);
  const rules = { phases: 3, attempts: 3, marks: 1, resetOnWrong: true };
  let session = advanceSession(initialSession(2), { type: 'start', seed: 24 }, rules);
  for (let i = 0; i < 2; i++) session = advanceSession(session, { type: 'wrong' }, rules);
  assert.equal(session.stage, 2); assert.equal(session.failures, 2);
  assert.equal(advanceSession(session, { type: 'correct' }, rules).status, 'complete');
});
