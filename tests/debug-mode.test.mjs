import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { emptyProgress, completeProgress } from '../lib/progressModel.js';
import { emptyDebugProgress, normalizeDebugProgress, completeDebugProgress, checkpointDebugProgress } from '../lib/debugProgress.js';

test('the presentation flag opens all seven destinations and false restores progression', () => {
  const script = "import { levels, canVisitLevel } from './data/levels.js'; console.log(JSON.stringify(levels.filter(level => canVisitLevel(level.id, [])).map(level => level.id)))";
  for (const [value, expected] of [
    ['true', ['luciernagas', 'pantano', 'bosque', 'guardias', 'duloc', 'torre', 'castillo']],
    ['false', ['luciernagas']],
    [undefined, ['luciernagas']],
  ]) {
    const env = { ...process.env };
    if (value === undefined) delete env.NEXT_PUBLIC_DEBUG_UNLOCK_LEVELS;
    else env.NEXT_PUBLIC_DEBUG_UNLOCK_LEVELS = value;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: process.cwd(),
      env,
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout.trim()), expected);
  }
});

test('the Next build enables presentation mode unless false is explicit', () => {
  const script = "import config from './next.config.mjs'; console.log(config.env.NEXT_PUBLIC_DEBUG_UNLOCK_LEVELS)";
  for (const [value, expected] of [
    [undefined, 'true'],
    [' true\r\n', 'true'],
    [' false\r\n', 'false'],
  ]) {
    const env = { ...process.env };
    if (value === undefined) delete env.NEXT_PUBLIC_DEBUG_UNLOCK_LEVELS;
    else env.NEXT_PUBLIC_DEBUG_UNLOCK_LEVELS = value;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: process.cwd(),
      env,
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), expected);
  }
});

test('test completions and checkpoints can be out of order without changing linear progress', () => {
  const saved = emptyProgress();
  let trial = emptyDebugProgress();
  assert.equal(completeProgress(saved, 'castillo'), saved);
  assert.equal(checkpointDebugProgress(trial, 'castillo', 2), trial);
  trial = checkpointDebugProgress(trial, 'castillo', 1);
  assert.equal(trial.checkpoints.castillo, 1);
  trial = completeDebugProgress(trial, 'castillo');
  assert.deepEqual(trial.completedLevels, ['castillo']);
  assert.deepEqual(trial.checkpoints, {});
  assert.deepEqual(saved.completedLevels, []);
  assert.deepEqual(normalizeDebugProgress(trial), trial);
  assert.deepEqual(normalizeDebugProgress({ completedLevels: ['inventado'], checkpoints: { torre: 99 } }), emptyDebugProgress());
});

test('debug saves at the removed seal resume at the final playable phase', () => {
  assert.deepEqual(normalizeDebugProgress({ completedLevels: [], checkpoints: { castillo: 3 } }).checkpoints, { castillo: 2 });
});
