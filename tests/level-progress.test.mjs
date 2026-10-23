import test from 'node:test';
import assert from 'node:assert/strict';
import { levels, isLevelAvailable, canVisitLevel } from '../data/levels.js';
import { emptyProgress, normalizeProgress, mergeProgress, completeProgress, checkpointProgress, collectedClues } from '../lib/progressModel.js';
import { advanceSession, initialSession } from '../lib/levelSession.js';
import { createFireflyPuzzle } from '../lib/fireflyPuzzle.js';
import { stepParticle } from '../lib/interactiveParticles.js';
import { runePreviewTiming } from '../lib/runePreviewTiming.js';

test('only the current level opens, in sequence through the onion and forest', () => {
 const initial = emptyProgress();
 assert.deepEqual(levels.filter(l => isLevelAvailable(l.id, initial.completedLevels)).map(l=>l.id), ['luciernagas']);
 assert.equal(completeProgress(initial, 'castillo'), initial);
 const first = completeProgress(initial, 'luciernagas');
 assert.equal(completeProgress(first, 'luciernagas'), first);
 assert.deepEqual(first.completedLevels, ['luciernagas']);
 assert.deepEqual(collectedClues(first), []);
 assert.equal(isLevelAvailable('luciernagas', first.completedLevels), false);
 assert.equal(isLevelAvailable('pantano', first.completedLevels), true);
 assert.equal(isLevelAvailable('bosque', first.completedLevels), false);
 assert.equal(canVisitLevel('bosque', first.completedLevels), false);
 const second = completeProgress(first, 'pantano');
 assert.deepEqual(collectedClues(second), ['cebolla-encantada']);
 assert.equal(isLevelAvailable('bosque', second.completedLevels), true);
 assert.equal(isLevelAvailable('guardias', second.completedLevels), false);
 const third = completeProgress(second, 'bosque');
 assert.deepEqual(third.completedLevels, ['luciernagas', 'pantano', 'bosque']);
 assert.equal(isLevelAvailable('guardias', third.completedLevels), true);
});

test('onion and forest checkpoints persist only for their active level', () => {
 const afterFirst = completeProgress(emptyProgress(), 'luciernagas');
 const onion1 = checkpointProgress(afterFirst, 'pantano', 1);
 const onion2 = checkpointProgress(onion1, 'pantano', 2);
 assert.equal(checkpointProgress(onion1, 'bosque', 1), onion1);
 assert.deepEqual(normalizeProgress(onion2).checkpoints, { pantano: 2 });
 const afterOnion = completeProgress(onion2, 'pantano');
 assert.deepEqual(afterOnion.checkpoints, {});
 const forest1 = checkpointProgress(afterOnion, 'bosque', 1);
 const forest2 = checkpointProgress(forest1, 'bosque', 2);
 assert.equal(checkpointProgress(forest2, 'bosque', 2), forest2);
 assert.deepEqual(normalizeProgress(forest2).checkpoints, { bosque: 2 });
 assert.deepEqual(completeProgress(forest2, 'bosque').checkpoints, {});
});

test('old saves preserve only a continuous earned story; malformed checkpoints are discarded', () => {
 assert.equal(normalizeProgress(['cebolla-encantada']).completedLevels.length, 2);
 assert.equal(normalizeProgress(['cebolla-encantada','pergamino-real']).completedLevels.length, 5);
 assert.equal(normalizeProgress(['fragmento-espejo-magico']).completedLevels.length, 0);
 assert.equal(normalizeProgress({schemaVersion:2,completedLevels:['luciernagas','duloc']}).completedLevels.length, 1);
 assert.deepEqual(normalizeProgress({...emptyProgress(),checkpoints:{luciernagas:99,castillo:3}}).checkpoints, {});
});

test('a migrated or completed story can replay level one without changing progress', () => {
 const migrated = normalizeProgress(['cebolla-encantada','pergamino-real','fragmento-espejo-magico']);
 assert.equal(canVisitLevel('luciernagas', migrated.completedLevels), true);
 assert.equal(canVisitLevel('pantano', migrated.completedLevels), false);
 assert.equal(canVisitLevel('castillo', migrated.completedLevels), false);
 assert.equal(completeProgress(migrated, 'luciernagas'), migrated);
});

test('checkpoints advance one stage, merge with cloud, and a reset defeats stale cloud data', () => {
 const initial = emptyProgress();
 assert.equal(checkpointProgress(initial,'luciernagas',2),initial);
 const a = checkpointProgress(initial,'luciernagas',1);
 const b = checkpointProgress(a,'luciernagas',2);
 assert.equal(mergeProgress(a,b).checkpoints.luciernagas,2);
 assert.deepEqual(completeProgress(b,'luciernagas').checkpoints,{});
 const reset = emptyProgress(100,true);
 const old = normalizeProgress(['cebolla-encantada','pergamino-real','fragmento-espejo-magico']);
 assert.deepEqual(mergeProgress(reset,old),reset);
 assert.deepEqual(mergeProgress(old,reset),reset);
});

test('three errors reset only the active stage; completed sessions ignore extra input', () => {
 const rules = {marks:5,phases:3,attempts:3};
 let s=advanceSession(initialSession(1),{type:'start',seed:42},rules);
 s=advanceSession(s,{type:'correct'},rules);
 const seed=s.seed;
 for(let i=0;i<3;i++) s=advanceSession(s,{type:'wrong'},rules);
 assert.equal(s.stage,1); assert.equal(s.marks,0); assert.equal(s.mistakes,0); assert.equal(s.failures,3);assert.notEqual(s.seed,seed);
 for(let i=0;i<5;i++)s=advanceSession(s,{type:'correct'},rules);
 assert.equal(s.status,'checkpoint');assert.equal(s.stage,2);
 assert.equal(advanceSession(s,{type:'correct'},rules),s);
 s=advanceSession(s,{type:'continue'},rules);
 for(let i=0;i<5;i++)s=advanceSession(s,{type:'correct'},rules);
 assert.equal(s.status,'complete');assert.equal(advanceSession(s,{type:'correct'},rules),s);
});

test('varied puzzles always contain exactly five unique targets plus decoys and nonoverlapping sites', () => {
 for(let stage=0;stage<3;stage++)for(let seed=1;seed<30;seed++){
  const puzzle=createFireflyPuzzle(seed,stage);
  assert.equal(new Set(puzzle.order.map(s=>s.id)).size,5);
  assert.ok(puzzle.order.every(s=>puzzle.targets.some(t=>t.id===s.id)));
  assert.equal(new Set(puzzle.targets.map(s=>`${s.x},${s.y}`)).size,puzzle.targets.length);
  assert.ok(puzzle.targets.length>=8);
 }
 assert.notDeepEqual(createFireflyPuzzle(1,0),createFireflyPuzzle(2,0));
 const final = createFireflyPuzzle(42,2);
 assert.equal(final.targets.length,9);
 assert.equal(final.targets.filter(s=>s.id.endsWith('-eco')).length,4);
 assert.notDeepEqual(final.order.map(s=>s.id),createFireflyPuzzle(43,2).order.map(s=>s.id));
});

test('the rune circle retries its own stable sequence after a wrong mark or timeout', () => {
 const rules={marks:5,phases:3,attempts:3,runeFinal:true};
 let s=advanceSession(initialSession(2),{type:'start',seed:82},rules);
 const sequence=createFireflyPuzzle(s.seed,2).order.map(r=>r.id);
 s=advanceSession(s,{type:'correct'},rules);
 s=advanceSession(s,{type:'wrong'},rules);
 assert.equal(s.stage,2);assert.equal(s.marks,0);assert.equal(s.failures,1);assert.equal(s.feedback,'runeRetry');
 s=advanceSession(s,{type:'timeout'},rules);
 assert.equal(s.failures,2);assert.equal(s.feedback,'runeTimeout');
 assert.deepEqual(createFireflyPuzzle(s.seed,2).order.map(r=>r.id),sequence);
 for(let i=0;i<5;i++)s=advanceSession(s,{type:'correct'},rules);
 assert.equal(s.status,'complete');
});

test('the five rune lights gain exactly 3000 ms before the unchanged 40 second search begins', () => {
 const timing = runePreviewTiming(5);
 assert.deepEqual(timing.lights, [500,1950,3400,4850,6300]);
 assert.equal(timing.fadeAt, 7750);
 assert.equal(timing.finish - timing.fadeAt, 350);
 assert.equal(timing.finish, 500 + 5 * 850 + 350 + 3000);
 assert.equal(timing.finish, 8100);
});

test('particle repulsion is finite at zero distance and returns toward its root', () => {
 const p={x:0,y:0,homeX:0,homeY:0,vx:0,vy:0};
 for(let i=0;i<60;i++)stepParticle(p,{active:true,x:0,y:0},1/60,80);
 assert.ok(p.x>10);const displaced=Math.abs(p.x);
 for(let i=0;i<600;i++)stepParticle(p,{active:false,x:0,y:0},1/60,80);
 assert.ok(Math.abs(p.x)<displaced*.05);
 stepParticle(p,{active:true,x:0,y:0},1/60,80,true);assert.ok(Number.isFinite(p.x));
});
