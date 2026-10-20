import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceSession, initialSession } from '../lib/levelSession.js';
import { acceptsRoyalSeal, createRoyalCipher } from '../lib/royalCipher.js';
import { expectedSolution, isCorrectRoyalPhrase, nextPhraseDirection, phraseDirections, phraseSymbols } from '../lib/royalPhrase.js';

const rules = { phases: 3, attempts: 3, marksByStage: [4, 4, 1] };
const playing = advanceSession(initialSession(2), { type: 'start', seed: 1234 }, rules);

test('MEMORIA/OESTE + CAMINO/ESTE + REINO/NORTE completa la fase 3', () => {
  const placed = [
    { symbolId: 'memory', direction: 'west' },
    { symbolId: 'path', direction: 'east' },
    { symbolId: 'crown', direction: 'north' },
  ];
  assert.deepEqual(expectedSolution, placed);
  assert.equal(isCorrectRoyalPhrase(placed), true);
  const next = advanceSession(playing, { type: 'correct' }, rules);
  assert.equal(next.status, 'complete');
  assert.equal(next.stage, 2);
});

test('un símbolo, rumbo u orden incorrecto no completa la fase', () => {
  const incorrect = [
    [expectedSolution[1], expectedSolution[0], expectedSolution[2]],
    [{ symbolId: 'memory', direction: 'north' }, expectedSolution[1], expectedSolution[2]],
    [expectedSolution[0], { symbolId: 'echo', direction: 'east' }, expectedSolution[2]],
    [expectedSolution[0], expectedSolution[1], { symbolId: 'crown', direction: 'south' }],
    [expectedSolution[0], expectedSolution[1], { symbolId: 'crown', direction: 'norte' }],
    expectedSolution.slice(0, 2),
  ];
  for (const placed of incorrect) {
    assert.equal(isCorrectRoyalPhrase(placed), false);
    const next = advanceSession(playing, { type: 'wrong' }, rules);
    assert.equal(next.status, 'playing');
    assert.equal(next.stage, 2);
  }
});

test('el selector nombra cada símbolo y gira entre cuatro rumbos sin ángulos', () => {
  const names = Object.fromEntries(phraseSymbols.map(({ symbolId, name }) => [symbolId, name]));
  assert.deepEqual(names, { memory: 'MEMORIA', path: 'CAMINO', crown: 'REINO', layers: 'CAPAS', echo: 'ECO', tower: 'TORRE' });
  assert.deepEqual(Object.keys(phraseDirections), ['north', 'east', 'south', 'west']);
  assert.deepEqual(Object.values(phraseDirections).map(({ label, arrow }) => [label, arrow]), [
    ['NORTE', '↑'], ['ESTE', '→'], ['SUR', '↓'], ['OESTE', '←'],
  ]);
  let direction = 'north';
  for (const expected of ['east', 'south', 'west', 'north']) {
    direction = nextPhraseDirection(direction);
    assert.equal(direction, expected);
  }
});

test('la solución de la fase 2 conserva sus cuatro sellos y direcciones', () => {
  for (const seed of [0, 1, 1234]) {
    const puzzle = createRoyalCipher(seed, 1);
    puzzle.sealOrder.forEach((symbolId, index) => {
      assert.equal(acceptsRoyalSeal(puzzle, index, symbolId, puzzle.sealAngles[index]), true);
    });
  }
});
