import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoyalCipher, royalPhraseText, acceptsRoyalPhrase, directionForTurn } from '../lib/royalCipher.js';

test('the two existing royal phrases keep their words, order and orientation requirements', () => {
  const found = new Set();
  for (let seed = 1; seed <= 50; seed++) {
    const puzzle = createRoyalCipher(seed, 2);
    const phrase = royalPhraseText(puzzle);
    assert.equal(phrase, puzzle.variant ? 'EL CAMINO DEVUELVE LA MEMORIA AL REINO' : 'LA MEMORIA ABRE EL CAMINO AL REINO');
    found.add(phrase);
    const solution = puzzle.phrase.map((id, index) => ({ id, turn: puzzle.phraseTurns[index] }));
    assert.ok(acceptsRoyalPhrase(puzzle, solution));
    assert.ok(!acceptsRoyalPhrase(puzzle, [...solution].reverse()));
    assert.ok(!acceptsRoyalPhrase(puzzle, solution.map((s, i) => i ? s : { ...s, turn: (s.turn + 1) % 4 })));
  }
  assert.equal(found.size, 2);
});

test('the written compass matches the rotated arrow and the accepted quarter turn', () => {
  const expected = [['norte', '↑', 0], ['este', '→', 90], ['sur', '↓', 180], ['oeste', '←', 270]];
  for (const [turn, [name, arrow, rotation]] of expected.entries()) {
    assert.deepEqual(directionForTurn(turn), { name, arrow, rotation });
    assert.deepEqual(directionForTurn(turn + 4), { name, arrow, rotation });
  }
});
